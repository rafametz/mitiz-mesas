import { describe, expect, it } from "vitest";
import { isAllCaps, normalizeProductName } from "@/domain/product/normalize-name";

describe("isAllCaps", () => {
  it("reconhece caixa alta, ignorando medidas coladas no número", () => {
    expect(isAllCaps("PICANHA DO CHEF")).toBe(true);
    expect(isAllCaps("EDEN LAGER LATA 473ml")).toBe(true);
    expect(isAllCaps("CUPIM")).toBe(true);
  });

  it("não considera nomes que já têm minúscula", () => {
    expect(isAllCaps("Pão de Alho")).toBe(false);
    expect(isAllCaps("Lenha 6KG BBQ")).toBe(false);
    expect(isAllCaps("Tabua de Carne Artesanal B8 - AXT WOOD")).toBe(false);
    expect(isAllCaps("123")).toBe(false);
  });
});

describe("normalizeProductName", () => {
  it.each([
    ["PICANHA DO CHEF", "Picanha do Chef"],
    ["PÃO DE ALHO - EXTRA", "Pão de Alho - Extra"],
    ["CAIPIRINHA ABACAXI - 350ML", "Caipirinha Abacaxi - 350ml"],
    [
      "BARBECUE MINEIRO COM GOIABADA CAIPIRA - 240 ML",
      "Barbecue Mineiro com Goiabada Caipira - 240 ml",
    ],
    ["FAROFA CROCANTE DE BACON 200G", "Farofa Crocante de Bacon 200g"],
    ["GUARANÁ - 1,5L", "Guaraná - 1,5L"],
    ["HEINEKEN BARRIL - 5L", "Heineken Barril - 5L"],
    ["PULLED PORK 500 GR - CONSUMIDOR", "Pulled Pork 500 gr - Consumidor"],
    ["TORRESMO PRONTO 80 GR.", "Torresmo Pronto 80 gr."],
    ["BUFFALO 5 L", "Buffalo 5 L"],
    ["COCA-COLA ZERO 1L", "Coca-Cola Zero 1L"],
    ["PATINHO (STROGONOFF)", "Patinho (Strogonoff)"],
    ["HAMBURGUER PACOTE C/2", "Hamburguer Pacote C/2"],
    ["PORÇÃO ANCHO C/ FAROFA E CHIMICHURRI", "Porção Ancho C/ Farofa e Chimichurri"],
    ["SOBREPALETA S/O C/G IWP CG", "Sobrepaleta S/O C/G Iwp Cg"],
    ["EDEN PILSEN LATA 473ml", "Eden Pilsen Lata 473ml"],
    ["SUPER KUNK IPA LATA", "Super Kunk IPA Lata"],
    ["MOLHO BARBECUE BBQ", "Molho Barbecue BBQ"],
    ["T-BONE IRMAOS VICENTE", "T-Bone Irmaos Vicente"],
    [
      "MESA EM ACO INOX 430 DE 1300X600X900 PLANO LISO",
      "Mesa em Aco Inox 430 de 1300x600x900 Plano Liso",
    ],
    ["FACA 7'' - RESINA", "Faca 7'' - Resina"],
    ["DE BOA NA LAGOA LATA 473ml", "De Boa na Lagoa Lata 473ml"],
  ])("%s -> %s", (input, expected) => {
    expect(normalizeProductName(input)).toBe(expected);
  });

  it("mantém os espaços e acentos do original", () => {
    expect(normalizeProductName("ASSADO DE TIRAS  ANGUS")).toBe("Assado de Tiras  Angus");
    expect(normalizeProductName("LINGUIÇA TOSCANA COM QUEIJO NA BRASA")).toBe(
      "Linguiça Toscana com Queijo na Brasa",
    );
  });

  it("não mexe em nomes que já estão certos e é idempotente", () => {
    for (const name of ["Pão de Alho", "Coca-cola 1L", "Mitiz Burguer BBQ", "Lenha 6KG BBQ"]) {
      expect(normalizeProductName(name)).toBe(name);
    }
    const once = normalizeProductName("PICANHA DO CHEF");
    expect(normalizeProductName(once)).toBe(once);
  });
});
