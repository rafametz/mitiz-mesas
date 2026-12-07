"use client";

import { useState } from "react";
import { SearchField } from "@/components/form/search-field";
import { EmptyState } from "@/components/ui/empty-state";
import { filterMenu, type MenuCategory, type MenuProduct } from "@/domain/menu/public-menu";
import { ProductCard } from "./product-card";
import { ProductDialog } from "./product-dialog";

const HIGHLIGHTS_ID = "novidades";

export function MenuView({ categories }: { categories: MenuCategory[] }) {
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

  return (
    <>
      <div className="sticky top-0 z-10 border-b border-line bg-bg">
        <div className="mx-auto flex max-w-4xl flex-col gap-2 px-4 py-3">
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Buscar no cardápio"
            ariaLabel="Buscar no cardápio"
          />
          <nav aria-label="Categorias" className="no-scrollbar flex gap-2 overflow-x-auto">
            {sections.map((section) => (
              <a
                key={section.id}
                href={`#categoria-${section.id}`}
                className="flex h-11 shrink-0 items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold text-ink hover:border-gold"
              >
                {section.name}
              </a>
            ))}
          </nav>
        </div>
      </div>

      <main className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-6">
        {sections.length === 0 && (
          <EmptyState title={`Nada encontrado para "${query}". Tente outro nome.`} />
        )}
        {sections.map((section) => (
          <section
            key={section.id}
            id={`categoria-${section.id}`}
            // Compensa a barra fixa de busca e categorias ao pular para cá.
            className="scroll-mt-32"
          >
            <h2 className="mb-3 text-xl font-semibold text-ink">{section.name}</h2>
            <ul className="grid gap-3 md:grid-cols-2">
              {section.products.map((product) => (
                <li key={product.id}>
                  <ProductCard product={product} onSelect={() => setSelected(product)} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>

      <ProductDialog product={selected} onClose={() => setSelected(null)} />
    </>
  );
}
