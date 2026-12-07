import { describe, expect, it } from "vitest";
import {
  buildPickupNote,
  formatDeliveryAddress,
  nextOnlineOrderStep,
} from "@/domain/menu/online-order-flow";
import { sessionTotals } from "@/domain/service-session/totals";

// Intl usa espaço não separável entre "R$" e o valor.
const plain = (text: string) => text.replaceAll(String.fromCharCode(160), " ");

describe("total com taxa de entrega", () => {
  const base = {
    subtotalAmount: "63.00",
    discountAmount: "0",
    serviceChargeAmount: "0",
    deliveryFeeAmount: "6.00",
    paidAmount: "0",
  };

  it("soma a taxa no total e no saldo", () => {
    const totals = sessionTotals(base);
    expect(totals.totalAmount.toFixed(2)).toBe("69.00");
    expect(totals.balanceAmount.toFixed(2)).toBe("69.00");
  });

  it("combina com desconto, taxa de serviço e pagamento parcial", () => {
    const totals = sessionTotals({
      ...base,
      discountAmount: "3.10",
      serviceChargeAmount: "6.30",
      paidAmount: "50.00",
    });
    expect(totals.totalAmount.toFixed(2)).toBe("72.20");
    expect(totals.balanceAmount.toFixed(2)).toBe("22.20");
  });

  it("sem entrega o total não muda e o saldo nunca fica negativo", () => {
    const totals = sessionTotals({ ...base, deliveryFeeAmount: "0", paidAmount: "70" });
    expect(totals.totalAmount.toFixed(2)).toBe("63.00");
    expect(totals.balanceAmount.toFixed(2)).toBe("0.00");
  });
});

describe("andamento do pedido online", () => {
  it("entrega passa por saiu para entrega", () => {
    expect(nextOnlineOrderStep("ACCEPTED", "DELIVERY")?.status).toBe("READY");
    expect(nextOnlineOrderStep("READY", "DELIVERY")?.status).toBe("OUT_FOR_DELIVERY");
    expect(nextOnlineOrderStep("OUT_FOR_DELIVERY", "DELIVERY")?.status).toBe("COMPLETED");
  });

  it("retirada conclui direto quando pronto", () => {
    expect(nextOnlineOrderStep("READY", "PICKUP")?.status).toBe("COMPLETED");
  });

  it("não avança pedido sem aceite nem encerrado", () => {
    expect(nextOnlineOrderStep("RECEIVED", "DELIVERY")).toBeNull();
    expect(nextOnlineOrderStep("REJECTED", "DELIVERY")).toBeNull();
    expect(nextOnlineOrderStep("COMPLETED", "PICKUP")).toBeNull();
  });
});

describe("textos que vão para o atendimento", () => {
  it("monta o endereço sem partes vazias", () => {
    expect(
      formatDeliveryAddress({
        street: "Rua A",
        streetNumber: "10",
        complement: null,
        neighborhood: "Centro",
        reference: "portão azul",
      }),
    ).toBe("Rua A, 10 · Centro · Ref: portão azul");
  });

  it("leva pagamento, troco e observação para a comanda", () => {
    const note = buildPickupNote({
      number: 2,
      paymentMethodName: "Dinheiro",
      changeFor: "100",
      notes: "sem cebola",
    });
    expect(plain(note)).toBe(
      "Pedido online #2 · Pagamento: Dinheiro · Troco para R$ 100,00 · Obs: sem cebola",
    );
  });
});
