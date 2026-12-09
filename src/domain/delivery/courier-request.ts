// Monta a solicitação de motoboy (API de entregas da TaxiMachine) a partir de
// um pedido online de entrega. Regras puras, sem acesso a rede ou banco.
//
// Regras de cobrança definidas pelo dono da loja (2026-12-09):
//  - Dinheiro: cobra o total (com taxa de entrega) e o motoboy retorna.
//  - Cartão: cobra o total, leva a maquininha e retorna com ela.
//  - Pix: já foi pago antes de sair, valor a cobrar 0 e sem retorno.
//  - Forma não reconhecida: caminho seguro, cobra o total e retorna.
import { formatBRL, toDecimal } from "@/lib/money";

export type PaymentKind = "CASH" | "CARD" | "PIX" | "OTHER";

export function classifyPayment(paymentMethodName: string): PaymentKind {
  if (/pix/i.test(paymentMethodName)) return "PIX";
  if (/dinheiro/i.test(paymentMethodName)) return "CASH";
  if (/cart[aã]o|cr[eé]dito|d[eé]bito|maquin/i.test(paymentMethodName)) return "CARD";
  return "OTHER";
}

export type CourierOrder = {
  number: number;
  customerName: string;
  customerPhone: string;
  street: string | null;
  streetNumber: string | null;
  complement: string | null;
  neighborhood: string | null;
  reference: string | null;
  paymentMethodName: string;
  changeFor: string | null;
  totalAmount: string;
};

export type CourierSetup = {
  empresaId: number;
  categoriaId: number;
  // Todas as entregas são na cidade da loja (o checkout não pede cidade).
  store: {
    endereco: string;
    bairro: string;
    cidade: string;
    estado: string;
    lat?: number;
    lng?: number;
  };
  // Forma de pagamento aceita pela conta da MITIZ (a única liberada é "R").
  formaPagamento: string;
};

// A API corta a observação em cerca de 70 caracteres e o identificador
// externo em 15: o essencial vai sempre no começo.
export const COURIER_NOTE_MAX = 70;
export const COURIER_EXTERNAL_ID_MAX = 15;

// Intl usa espaço não separável em "R$ 98,00"; no texto do motoboy vira espaço comum.
const money = (value: string) => formatBRL(value).replace(/\s/g, " ");

export function buildCourierNote(order: CourierOrder): string {
  const total = money(order.totalAmount);
  let note: string;
  switch (classifyPayment(order.paymentMethodName)) {
    case "PIX":
      note = "Pedido pago via Pix. Nao cobrar.";
      break;
    case "CASH":
      note = `Receber ${total} em dinheiro.${
        order.changeFor ? ` Troco p/ ${money(order.changeFor)}.` : ""
      } Retornar`;
      break;
    case "CARD":
      note = `Levar maquininha. Cobrar ${total} no cartao e retornar com ela`;
      break;
    default:
      note = `Cobrar ${total} (${order.paymentMethodName}). Retornar`;
  }
  return note.slice(0, COURIER_NOTE_MAX);
}

export type CourierRequestBody = ReturnType<typeof buildCourierRequest>;

export function buildCourierRequest(
  order: CourierOrder,
  setup: CourierSetup,
  options: { scheduleAt?: Date } = {},
) {
  if (!order.street || !order.streetNumber || !order.neighborhood) {
    throw new Error("Pedido sem endereço de entrega completo.");
  }
  const isPix = classifyPayment(order.paymentMethodName) === "PIX";
  const phoneDigits = order.customerPhone.replace(/\D/g, "");

  return {
    forma_pagamento: setup.formaPagamento,
    empresa_id: setup.empresaId,
    categoria_id: setup.categoriaId,
    partida: { ...setup.store },
    paradas: [
      {
        endereco_parada: `${order.street}, ${order.streetNumber}`,
        bairro_parada: order.neighborhood,
        cidade_parada: setup.store.cidade,
        estado_parada: setup.store.estado,
        ...(order.complement ? { complemento_parada: order.complement } : {}),
        ...(order.reference ? { referencia_parada: order.reference } : {}),
        nome_cliente_parada: order.customerName,
        telefone_cliente_parada: `+55${phoneDigits}`,
        observacao_parada: buildCourierNote(order),
        id_externo: `PO${order.number}`.slice(0, COURIER_EXTERNAL_ID_MAX),
        valor_cobrar: isPix ? 0 : toDecimal(order.totalAmount).toDecimalPlaces(2).toNumber(),
      },
    ],
    retorno: !isPix,
    // Sem data_hora a solicitação abre na hora. Com ela vira programada
    // (usado só em testes). Fuso fixo de São Paulo (-03:00, sem horário de verão).
    ...(options.scheduleAt ? { data_hora: toSaoPauloIso(options.scheduleAt) } : {}),
  };
}

function toSaoPauloIso(date: Date): string {
  const local = new Date(date.getTime() - 3 * 3600_000);
  return `${local.toISOString().slice(0, 19)}-03:00`;
}

/** "Rua, número, bairro, cidade, UF" vira os campos da partida. */
export function parseStoreAddress(
  value: string | undefined,
): { endereco: string; bairro: string; cidade: string; estado: string } | null {
  const parts = (value ?? "").split(",").map((part) => part.trim());
  if (parts.length < 5 || parts.slice(0, 5).some((part) => !part)) return null;
  const [street, number, neighborhood, city, state] = parts as [
    string,
    string,
    string,
    string,
    string,
  ];
  return { endereco: `${street}, ${number}`, bairro: neighborhood, cidade: city, estado: state };
}
