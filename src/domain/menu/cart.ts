// Sacola do cardápio online. Os mesmos cálculos rodam no navegador (para
// mostrar) e no servidor (que é quem vale): o navegador envia só ids,
// quantidades e observações, nunca preços.
import { sumDecimals, toDecimal } from "@/lib/money";
import type { MenuCategory, MenuProduct } from "./public-menu";

export const MAX_LINE_QUANTITY = 20;
export const MAX_CART_LINES = 30;

export type CartLine = {
  productId: string;
  quantity: number;
  modifierIds: string[];
  notes: string;
};

export type PricedLine = CartLine & {
  product: MenuProduct;
  modifiers: { id: string; name: string; priceDelta: string }[];
  total: string;
};

/** Primeira regra de adicionais violada, ou null quando a escolha é válida. */
export function modifierSelectionError(product: MenuProduct, modifierIds: string[]): string | null {
  const known = new Set(product.modifierGroups.flatMap((g) => g.modifiers.map((m) => m.id)));
  if (
    new Set(modifierIds).size !== modifierIds.length ||
    modifierIds.some((id) => !known.has(id))
  ) {
    return `As opções de "${product.name}" mudaram. Escolha novamente.`;
  }

  for (const group of product.modifierGroups) {
    const selected = group.modifiers.filter((m) => modifierIds.includes(m.id)).length;
    const minimum = Math.max(group.minSelect, group.required ? 1 : 0);
    if (selected < minimum) {
      return minimum === 1
        ? `Escolha uma opção em "${group.name}".`
        : `Escolha ao menos ${minimum} opções em "${group.name}".`;
    }
    if (selected > group.maxSelect) {
      return `Escolha no máximo ${group.maxSelect} em "${group.name}".`;
    }
  }
  return null;
}

function priceLine(product: MenuProduct, line: CartLine): PricedLine {
  const modifiers = product.modifierGroups
    .flatMap((group) => group.modifiers)
    .filter((modifier) => line.modifierIds.includes(modifier.id));
  const unit = sumDecimals([product.price, ...modifiers.map((m) => m.priceDelta)]);
  return { ...line, product, modifiers, total: unit.mul(line.quantity).toFixed(2) };
}

/**
 * Confere cada linha contra o cardápio atual. Linha que deixou de ser válida
 * (produto oculto, esgotado, opção removida) volta em `problems`.
 */
export function priceCart(categories: MenuCategory[], cart: CartLine[]) {
  const products = new Map(categories.flatMap((c) => c.products).map((p) => [p.id, p]));
  const lines: PricedLine[] = [];
  const problems: { index: number; message: string }[] = [];

  cart.forEach((line, index) => {
    const product = products.get(line.productId);
    if (!product) {
      problems.push({ index, message: "Um item da sacola saiu do cardápio." });
      return;
    }
    const message = !product.available
      ? `"${product.name}" está esgotado no momento.`
      : modifierSelectionError(product, line.modifierIds);
    if (message) problems.push({ index, message });
    else lines.push(priceLine(product, line));
  });

  const subtotal = sumDecimals(lines.map((line) => line.total)).toFixed(2);
  return { lines, problems, subtotal };
}

export function orderTotal(subtotal: string, deliveryFee: string): string {
  return toDecimal(subtotal).add(deliveryFee).toFixed(2);
}
