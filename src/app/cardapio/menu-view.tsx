"use client";

import { useState } from "react";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { SearchField } from "@/components/form/search-field";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { priceCart } from "@/domain/menu/cart";
import { filterMenu, type MenuCategory, type MenuProduct } from "@/domain/menu/public-menu";
import { CategoryNav, sectionElementId } from "./category-nav";
import { Highlights } from "./highlights";
import { ProductCard } from "./product-card";
import { ProductDialog } from "./product-dialog";
import { useCart } from "./use-cart";
import { formatBRL } from "@/lib/money";

const HIGHLIGHTS_ID = "novidades";

export function MenuView({
  categories,
  ordering,
  notice,
}: {
  categories: MenuCategory[];
  // Falso quando a loja não está recebendo pedidos: o cardápio vira vitrine.
  ordering: boolean;
  notice: string | null;
}) {
  const cart = useCart();
  const { showToast } = useToast();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<MenuProduct | null>(null);

  const highlights = categories
    .flatMap((category) => category.products)
    .filter((product) => product.highlight);
  const sections = [
    ...(highlights.length > 0 && !query
      ? [{ id: HIGHLIGHTS_ID, name: "Novidades", products: highlights }]
      : []),
    ...filterMenu(categories, query),
  ];

  const priced = priceCart(categories, cart.lines);
  const itemCount = cart.lines.reduce((total, line) => total + line.quantity, 0);

  return (
    <>
      {(notice || !ordering) && (
        <p className="border-b border-line bg-surface px-4 py-3 text-center text-sm font-medium text-ink">
          {notice ?? "No momento não estamos recebendo pedidos pelo site."}
        </p>
      )}
      <div className="sticky top-0 z-10 border-b border-line bg-bg">
        <div className="mx-auto flex max-w-4xl flex-col gap-2 px-4 py-3">
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Buscar no cardápio"
            ariaLabel="Buscar no cardápio"
          />
          <CategoryNav sections={sections} />
        </div>
      </div>

      <main className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-6">
        {sections.length === 0 && (
          <EmptyState title={`Nada encontrado para "${query}". Tente outro nome.`} />
        )}
        {sections.map((section) => (
          <section
            key={section.id}
            id={sectionElementId(section.id)}
            // Compensa a barra fixa de busca e categorias ao pular para cá.
            className="scroll-mt-32"
          >
            <h2 className="mb-3 text-xl font-semibold text-ink">{section.name}</h2>
            {section.id === HIGHLIGHTS_ID ? (
              <Highlights products={section.products} ordering={ordering} onSelect={setSelected} />
            ) : (
              <ul className="grid gap-3 md:grid-cols-2">
                {section.products.map((product) => (
                  <li key={product.id}>
                    <ProductCard product={product} onSelect={() => setSelected(product)} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </main>

      {ordering && itemCount > 0 && (
        <div className="sticky bottom-0 z-10 border-t border-line bg-bg p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Link
            href="/cardapio/finalizar"
            className="mx-auto flex h-12 max-w-4xl items-center justify-between gap-3 rounded-control bg-wine px-4 font-semibold text-bg hover:bg-wine-dark"
          >
            <span className="flex items-center gap-2">
              <ShoppingBag className="h-5 w-5" /> Ver sacola ({itemCount})
            </span>
            <span className="tabular">{formatBRL(priced.subtotal)}</span>
          </Link>
        </div>
      )}

      <ProductDialog
        product={selected}
        onClose={() => setSelected(null)}
        onAdd={
          ordering
            ? (line) => {
                cart.add(line);
                setSelected(null);
                showToast("Adicionado à sacola.");
              }
            : undefined
        }
      />
    </>
  );
}
