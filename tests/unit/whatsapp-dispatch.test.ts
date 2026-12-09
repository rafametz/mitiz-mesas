import { describe, expect, it } from "vitest";
import { buildDispatchedMessage, whatsappAppUrl } from "@/domain/menu/whatsapp-message";

describe("aviso de saída para entrega", () => {
  it("usa o primeiro nome e o número do pedido", () => {
    const text = buildDispatchedMessage({ number: 42, customerName: "  Maria   da Silva " });
    expect(text).toContain("Olá, Maria!");
    expect(text).toContain("pedido #42");
  });

  it("não deixa o nome do cliente forjar formatação", () => {
    expect(buildDispatchedMessage({ number: 1, customerName: "*Jo_ão*" })).toContain("Olá, João!");
    expect(buildDispatchedMessage({ number: 1, customerName: "" }).startsWith("Olá! ")).toBe(true);
  });

  it("monta o link do aplicativo com o texto codificado", () => {
    const url = whatsappAppUrl("11999998888", "Olá!\nOk");
    expect(url).toBe("whatsapp://send?phone=5511999998888&text=Ol%C3%A1!%0AOk");
  });
});
