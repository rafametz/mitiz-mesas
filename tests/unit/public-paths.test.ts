import { describe, expect, it } from "vitest";
import { isCustomerPath, isPublicPath } from "@/domain/auth/public-paths";

describe("rotas públicas", () => {
  it.each([
    "/cardapio",
    "/cardapio/finalizar",
    "/cardapio/pedido/abc",
    "/login",
    "/login/esqueci-senha",
  ])("libera %s", (path) => expect(isPublicPath(path)).toBe(true));

  it.each([
    "/",
    "/mesas",
    "/admin",
    "/admin/cardapio",
    "/pdv",
    "/historico",
    "/cardapio-interno",
    "/cardapioadmin",
    "/loginx",
  ])("exige login em %s", (path) => expect(isPublicPath(path)).toBe(false));

  it("login não conta como página do cliente", () => {
    expect(isCustomerPath("/login")).toBe(false);
  });
});
