import { describe, expect, it } from "vitest";
import { cepDigits, maskCep, parseViaCep } from "@/domain/menu/cep";

describe("cep", () => {
  it("aplica a máscara enquanto digita", () => {
    expect(maskCep("01001")).toBe("01001");
    expect(maskCep("010010")).toBe("01001-0");
    expect(maskCep("01001-000999")).toBe("01001-000");
    expect(cepDigits("01001-000")).toBe("01001000");
  });

  it("lê a resposta do ViaCEP", () => {
    expect(
      parseViaCep({ cep: "01001-000", logradouro: "Praça da Sé", bairro: "Sé", uf: "SP" }),
    ).toEqual({ street: "Praça da Sé", neighborhood: "Sé" });
    expect(parseViaCep({ logradouro: "", bairro: "" })).toEqual({ street: "", neighborhood: "" });
  });

  it("trata CEP inexistente e resposta inválida", () => {
    expect(parseViaCep({ erro: true })).toBeNull();
    expect(parseViaCep(null)).toBeNull();
    expect(parseViaCep("x")).toBeNull();
  });
});
