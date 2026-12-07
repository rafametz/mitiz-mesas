import { describe, expect, it } from "vitest";
import { modifierSelectionError, orderTotal, priceCart } from "@/domain/menu/cart";
import { checkoutSchema, maskPhone, normalizePhone, type CheckoutInput } from "@/domain/menu/checkout";
import type { MenuCategory, MenuProduct } from "@/domain/menu/public-menu";
import { buildOrderMessage, whatsappUrl } from "@/domain/menu/whatsapp-message";

const burger: MenuProduct = {
  id: "burger",
  name: "Burger",
  description: null,
  price: "29.90",
  unit: "UN",
  imageUrl: null,
  available: true,
  highlight: false,
  modifierGroups: [
    {
      id: "pao",
      name: "Pão",
      required: true,
      minSelect: 0,
      maxSelect: 1,
      modifiers: [
        { id: "brioche", name: "Brioche", priceDelta: "0" },
        { id: "australiano", name: "Australiano", priceDelta: "2.50" },
      ],
    },
  ],
};
const soldOut: MenuProduct = { ...burger, id: "fim", name: "Costela", available: false };
const menu: MenuCategory[] = [{ id: "l", name: "Lanches", products: [burger, soldOut] }];
const line = { productId: "burger", quantity: 3, modifierIds: ["australiano"], notes: "" };

describe("sacola", () => {
  it("soma adicional e quantidade sem erro de arredondamento", () => {
    const cart = priceCart(menu, [line]);
    expect(cart.lines[0]?.total).toBe("97.20");
    expect(cart.subtotal).toBe("97.20");
    expect(orderTotal(cart.subtotal, "6.00")).toBe("103.20");
  });

  it("exige a escolha obrigatória e respeita o máximo", () => {
    expect(modifierSelectionError(burger, [])).toBe('Escolha uma opção em "Pão".');
    expect(modifierSelectionError(burger, ["brioche", "australiano"])).toBe(
      'Escolha no máximo 1 em "Pão".',
    );
    expect(modifierSelectionError(burger, ["de-outro-produto"])).toContain("mudaram");
    expect(modifierSelectionError(burger, ["brioche"])).toBeNull();
  });

  it("não cobra item esgotado ou que saiu do cardápio", () => {
    const cart = priceCart(menu, [
      { ...line, productId: "fim" },
      { ...line, productId: "sumiu" },
    ]);
    expect(cart.subtotal).toBe("0.00");
    expect(cart.problems.map((p) => p.index)).toEqual([0, 1]);
  });
});

const checkout: CheckoutInput = {
  idempotencyKey: "3f2b8c1e-9a4d-4c6b-8e2f-1a7d5c9b0e34",
  customerName: "Cliente Teste",
  customerPhone: "+55 (43) 99999-0000",
  customerEmail: "",
  fulfillment: "DELIVERY",
  address: { street: "Rua A", streetNumber: "10", neighborhood: "Centro" },
  paymentMethodId: "pix",
  changeFor: "",
  notes: "",
  expectedTotal: "103.20",
  items: [line],
};

describe("dados da finalização", () => {
  it("normaliza o telefone", () => {
    expect(normalizePhone("+55 (43) 99999-0000")).toBe("43999990000");
    // DDD 55 não é confundido com o código do país.
    expect(normalizePhone("(55) 99999-0000")).toBe("55999990000");
  });

  it("exige endereço só na entrega", () => {
    const delivery = checkoutSchema.safeParse({ ...checkout, address: null });
    expect(delivery.success).toBe(false);
    const pickup = checkoutSchema.parse({ ...checkout, fulfillment: "PICKUP", address: null });
    expect(pickup.address).toBeNull();
  });

  it("recusa quantidade fora do limite e sacola vazia", () => {
    expect(checkoutSchema.safeParse({ ...checkout, items: [] }).success).toBe(false);
    expect(
      checkoutSchema.safeParse({ ...checkout, items: [{ ...line, quantity: 999 }] }).success,
    ).toBe(false);
  });
});

describe("mensagem do WhatsApp", () => {
  const message = buildOrderMessage({
    number: 7,
    fulfillment: "DELIVERY",
    customerName: "Cliente *Teste*",
    customerPhone: "43999990000",
    street: "Rua A",
    streetNumber: "10",
    complement: null,
    neighborhood: "Centro",
    reference: null,
    paymentMethodName: "Dinheiro",
    changeFor: "150.00",
    notes: "Portão azul\n*Total: R$ 1,00*",
    subtotalAmount: "97.20",
    deliveryFeeAmount: "6.00",
    totalAmount: "103.20",
    items: [
      {
        productNameAtOrder: "Burger",
        unitPrice: "29.90",
        quantity: 3,
        notes: "sem cebola",
        modifiers: [{ modifierNameAtOrder: "Australiano", priceDeltaAtOrder: "2.50" }],
      },
    ],
  }).replaceAll(String.fromCharCode(160), " ");

  it("traz itens, valores, entrega e troco", () => {
    expect(message).toContain("*Pedido #7 pelo cardápio online*");
    expect(message).toContain("3x Burger: R$ 97,20");
    expect(message).toContain("   + Australiano");
    expect(message).toContain("Taxa de entrega: R$ 6,00");
    expect(message).toContain("*Total: R$ 103,20*");
    expect(message).toContain("Rua A, 10");
    expect(message).toContain("Dinheiro (troco para R$ 150,00)");
    expect(message).toContain("Telefone: (43) 99999-0000");
  });

  it("impede que texto do cliente forje linhas ou negrito", () => {
    expect(message).toContain("Observação: Portão azul Total: R$ 1,00");
    expect(message).toContain("*Cliente:* Cliente Teste");
  });

  it("monta o link com o texto codificado", () => {
    expect(whatsappUrl("5543999990000", "a b&c")).toBe(
      "https://wa.me/5543999990000?text=a%20b%26c",
    );
  });
});

describe("máscara de telefone", () => {
  it("formata enquanto o cliente digita", () => {
    expect(maskPhone("4")).toBe("(4");
    expect(maskPhone("43")).toBe("(43");
    expect(maskPhone("439")).toBe("(43) 9");
    expect(maskPhone("4333334444")).toBe("(43) 3333-4444");
    expect(maskPhone("43991719477")).toBe("(43) 99171-9477");
  });

  it("permite apagar até o fim", () => {
    expect(maskPhone("(43) ")).toBe("(43");
    expect(maskPhone("(4")).toBe("(4");
    expect(maskPhone("(")).toBe("");
  });

  it("trata código do país sem confundir com o DDD 55", () => {
    expect(maskPhone("+55 43 99171-9477")).toBe("(43) 99171-9477");
    expect(maskPhone("5543991719477")).toBe("(43) 99171-9477");
    expect(maskPhone("(55) 99999-00001")).toBe("(55) 99999-0000");
  });
});
