// Texto do pedido que o cliente envia para o WhatsApp da loja. A equipe lê e
// lança a partir dele, então a ordem segue o que se confere primeiro.
import { formatBRL, sumDecimals } from "@/lib/money";
import { formatPhone } from "./checkout";

export type OrderMessageData = {
  number: number;
  fulfillment: "DELIVERY" | "PICKUP";
  customerName: string;
  customerPhone: string;
  street: string | null;
  streetNumber: string | null;
  complement: string | null;
  neighborhood: string | null;
  reference: string | null;
  paymentMethodName: string;
  changeFor: string | null;
  notes: string | null;
  subtotalAmount: string;
  deliveryFeeAmount: string;
  totalAmount: string;
  items: {
    productNameAtOrder: string;
    unitPrice: string;
    quantity: number;
    notes: string | null;
    modifiers: { modifierNameAtOrder: string; priceDeltaAtOrder: string }[];
  }[];
};

// Texto do cliente não pode forjar linhas ou formatação na mensagem.
function clean(value: string): string {
  return value
    .replace(/\s+/g, " ")
    .replace(/[*_~`]/g, "")
    .trim();
}

export function buildOrderMessage(order: OrderMessageData): string {
  const items = order.items.flatMap((item) => {
    const unit = sumDecimals([item.unitPrice, ...item.modifiers.map((m) => m.priceDeltaAtOrder)]);
    return [
      `${item.quantity}x ${item.productNameAtOrder}: ${formatBRL(unit.mul(item.quantity))}`,
      ...item.modifiers.map((m) => `   + ${m.modifierNameAtOrder}`),
      ...(item.notes ? [`   Obs: ${clean(item.notes)}`] : []),
    ];
  });

  const delivery =
    order.fulfillment === "DELIVERY"
      ? [
          "*Entrega*",
          clean([order.street, order.streetNumber, order.complement].filter(Boolean).join(", ")),
          `Bairro: ${clean(order.neighborhood ?? "")}`,
          ...(order.reference ? [`Referência: ${clean(order.reference)}`] : []),
        ]
      : ["*Retirada na loja*"];

  const change = order.changeFor ? ` (troco para ${formatBRL(order.changeFor)})` : "";

  return [
    `*Pedido #${order.number} pelo cardápio online*`,
    "",
    ...items,
    "",
    `Subtotal: ${formatBRL(order.subtotalAmount)}`,
    ...(order.fulfillment === "DELIVERY"
      ? [`Taxa de entrega: ${formatBRL(order.deliveryFeeAmount)}`]
      : []),
    `*Total: ${formatBRL(order.totalAmount)}*`,
    "",
    ...delivery,
    "",
    `*Pagamento:* ${order.paymentMethodName}${change}`,
    `*Cliente:* ${clean(order.customerName)}`,
    `Telefone: ${formatPhone(order.customerPhone)}`,
    ...(order.notes ? [`Observação: ${clean(order.notes)}`] : []),
  ].join("\n");
}

export function whatsappUrl(number: string, message: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

// Aviso para o cliente quando o pedido sai para entrega. A equipe só confere
// e toca em enviar no WhatsApp.
export function buildDispatchedMessage(order: { number: number; customerName: string }): string {
  const firstName = clean(order.customerName).split(" ")[0] ?? "";
  const greeting = firstName ? `Olá, ${firstName}!` : "Olá!";
  return [
    `${greeting} Seu pedido #${order.number} da MITIZ acabou de sair para entrega e chega em breve.`,
    "Qualquer dúvida é só responder por aqui.",
  ].join("\n");
}

// Abre a conversa direto no aplicativo do WhatsApp, com o texto já escrito.
export function whatsappAppUrl(phoneDigits: string, message: string): string {
  return `whatsapp://send?phone=55${phoneDigits}&text=${encodeURIComponent(message)}`;
}
