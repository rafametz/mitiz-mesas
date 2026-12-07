import { describe, expect, it } from "vitest";
import { detectImageType } from "@/domain/menu/product-image";
import { filterMenu, type MenuCategory, type MenuProduct } from "@/domain/menu/public-menu";

function product(name: string, description: string | null = null): MenuProduct {
  return {
    id: name,
    name,
    description,
    price: "10",
    unit: "UN",
    imageUrl: null,
    available: true,
    highlight: false,
    modifierGroups: [],
  };
}

const menu: MenuCategory[] = [
  { id: "p", name: "Porções", products: [product("Porção de Ancho"), product("Batata")] },
  { id: "l", name: "Lanches", products: [product("Mitiz Burguer", "Pão, queijo e cebola")] },
];

const names = (categories: MenuCategory[]) =>
  categories.flatMap((category) => category.products.map((item) => item.name));

describe("busca do cardápio", () => {
  it("sem termo devolve tudo", () => {
    expect(filterMenu(menu, "  ")).toEqual(menu);
  });

  it("ignora acento e maiúscula", () => {
    expect(names(filterMenu(menu, "porcao de ANCHO"))).toEqual(["Porção de Ancho"]);
  });

  it("procura na descrição e no nome da categoria", () => {
    expect(names(filterMenu(menu, "queijo"))).toEqual(["Mitiz Burguer"]);
    expect(names(filterMenu(menu, "porções"))).toEqual(["Porção de Ancho", "Batata"]);
  });

  it("remove categorias sem resultado", () => {
    expect(filterMenu(menu, "sushi")).toEqual([]);
  });
});

describe("tipo da foto", () => {
  it("reconhece JPEG e WebP pelos primeiros bytes", () => {
    expect(detectImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.extension).toBe("jpg");
    const webp = new TextEncoder().encode("RIFF0000WEBPVP8 ");
    expect(detectImageType(webp)?.extension).toBe("webp");
  });

  it("recusa outros conteúdos", () => {
    expect(detectImageType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(detectImageType(new Uint8Array())).toBeNull();
  });
});
