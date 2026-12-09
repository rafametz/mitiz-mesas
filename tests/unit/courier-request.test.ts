import { describe, expect, it } from "vitest";
import {
  buildCourierNote,
  buildCourierRequest,
  classifyPayment,
  parseStoreAddress,
  type CourierOrder,
  type CourierSetup,
} from "@/domain/delivery/courier-request";

const order: CourierOrder = {
  number: 42,
  customerName: "Maria da Silva",
  customerPhone: "43999998888",
  street: "Rua das Flores",
  streetNumber: "120",
  complement: "Apto 3",
  neighborhood: "Centro",
  reference: "Perto da praça",
  paymentMethodName: "Cartão de crédito",
  changeFor: null,
  totalAmount: "98.00",
};

const setup: CourierSetup = {
  empresaId: 127208,
  categoriaId: 45453,
  formaPagamento: "R",
  store: {
    endereco: "Rua Amazonas, 37",
    bairro: "Parque Atenas",
    cidade: "Rolândia",
    estado: "PR",
  },
};

describe("classifyPayment", () => {
  it.each([
    ["Pix", "PIX"],
    ["PIX na entrega", "PIX"],
    ["Dinheiro", "CASH"],
    ["Cartão de crédito", "CARD"],
    ["Cartão de débito", "CARD"],
    ["Débito", "CARD"],
    ["Vale refeição", "OTHER"],
  ])("%s -> %s", (name, kind) => {
    expect(classifyPayment(name)).toBe(kind);
  });
});

describe("buildCourierRequest", () => {
  it("cartão: cobra o total e retorna", () => {
    const body = buildCourierRequest(order, setup);
    expect(body.forma_pagamento).toBe("R");
    expect(body.retorno).toBe(true);
    expect(body.paradas[0]?.valor_cobrar).toBe(98);
    expect(body.paradas[0]?.observacao_parada).toBe(
      "Levar maquininha. Cobrar R$ 98,00 no cartao e retornar com ela",
    );
  });

  it("dinheiro: cobra o total, informa o troco e retorna", () => {
    const body = buildCourierRequest(
      { ...order, paymentMethodName: "Dinheiro", changeFor: "100.00" },
      setup,
    );
    expect(body.retorno).toBe(true);
    expect(body.paradas[0]?.valor_cobrar).toBe(98);
    expect(body.paradas[0]?.observacao_parada).toBe(
      "Receber R$ 98,00 em dinheiro. Troco p/ R$ 100,00. Retornar",
    );
  });

  it("pix: valor a cobrar 0 e sem retorno", () => {
    const body = buildCourierRequest({ ...order, paymentMethodName: "Pix" }, setup);
    expect(body.retorno).toBe(false);
    expect(body.paradas[0]?.valor_cobrar).toBe(0);
    expect(body.paradas[0]?.observacao_parada).toBe("Pedido pago via Pix. Nao cobrar.");
  });

  it("forma desconhecida: caminho seguro, cobra e retorna", () => {
    const body = buildCourierRequest({ ...order, paymentMethodName: "Vale refeição" }, setup);
    expect(body.retorno).toBe(true);
    expect(body.paradas[0]?.valor_cobrar).toBe(98);
  });

  it("monta endereço, telefone e identificador dentro dos limites da API", () => {
    const stop = buildCourierRequest({ ...order, number: 1234567890123 }, setup).paradas[0];
    expect(stop?.endereco_parada).toBe("Rua das Flores, 120");
    expect(stop?.cidade_parada).toBe("Rolândia");
    expect(stop?.telefone_cliente_parada).toBe("+5543999998888");
    expect(stop?.complemento_parada).toBe("Apto 3");
    expect(stop?.referencia_parada).toBe("Perto da praça");
    expect(stop?.id_externo.length).toBeLessThanOrEqual(15);
  });

  it("a observação nunca passa de 70 caracteres", () => {
    const note = buildCourierNote({
      ...order,
      paymentMethodName: "Vale refeição de um nome muito comprido para estourar o limite da API",
    });
    expect(note.length).toBeLessThanOrEqual(70);
  });

  it("sem data_hora abre na hora; com data_hora programa em UTC-3", () => {
    expect("data_hora" in buildCourierRequest(order, setup)).toBe(false);
    const scheduled = buildCourierRequest(order, setup, {
      scheduleAt: new Date("2026-12-09T22:00:00Z"),
    });
    expect(scheduled.data_hora).toBe("2026-12-09T19:00:00-03:00");
  });

  it("recusa pedido sem endereço completo", () => {
    expect(() => buildCourierRequest({ ...order, street: null }, setup)).toThrow();
  });
});

describe("parseStoreAddress", () => {
  it("lê rua, número, bairro, cidade e UF", () => {
    expect(parseStoreAddress("Rua Amazonas, 37, Parque Atenas, Rolândia, PR")).toEqual({
      endereco: "Rua Amazonas, 37",
      bairro: "Parque Atenas",
      cidade: "Rolândia",
      estado: "PR",
    });
  });

  it("recusa formato incompleto", () => {
    expect(parseStoreAddress("Rua Amazonas, 37")).toBeNull();
    expect(parseStoreAddress(undefined)).toBeNull();
  });
});
