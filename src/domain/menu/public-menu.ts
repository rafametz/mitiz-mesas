// Formato do cardápio que vai para o navegador do cliente. Só o que está aqui
// é público: custo, estoque, fornecedor e dados fiscais ficam de fora.
export type MenuProduct = {
  id: string;
  name: string;
  description: string | null;
  price: string;
  unit: string;
  imageUrl: string | null;
  available: boolean;
  highlight: boolean;
  modifierGroups: {
    id: string;
    name: string;
    required: boolean;
    minSelect: number;
    maxSelect: number;
    modifiers: { id: string; name: string; priceDelta: string }[];
  }[];
};

export type MenuCategory = { id: string; name: string; products: MenuProduct[] };

// Busca sem diferenciar acento nem maiúscula ("porcao" acha "Porção").
function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export function filterMenu(categories: MenuCategory[], query: string): MenuCategory[] {
  const term = normalize(query);
  if (!term) return categories;

  return categories
    .map((category) => ({
      ...category,
      products: category.products.filter((product) =>
        normalize(`${product.name} ${product.description ?? ""} ${category.name}`).includes(term),
      ),
    }))
    .filter((category) => category.products.length > 0);
}
