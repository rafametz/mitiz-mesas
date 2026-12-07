import { Plus, UtensilsCrossed } from "lucide-react";
import type { MenuProduct } from "@/domain/menu/public-menu";
import { formatMenuPrice } from "./product-card";

// Carrossel de novidades: foto grande e atalho para adicionar.
export function Highlights({
  products,
  ordering,
  onSelect,
}: {
  products: MenuProduct[];
  ordering: boolean;
  onSelect: (product: MenuProduct) => void;
}) {
  return (
    <ul className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1">
      {products.map((product) => (
        <li key={product.id} className="w-40 shrink-0 snap-start sm:w-48">
          <button
            type="button"
            onClick={() => onSelect(product)}
            className="flex w-full flex-col gap-1 rounded-card text-left"
          >
            <span className="relative block aspect-square w-full overflow-hidden rounded-card border border-line bg-surface">
              {product.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={product.imageUrl}
                  alt=""
                  loading="lazy"
                  className={`h-full w-full object-cover ${
                    product.available ? "" : "opacity-50 grayscale"
                  }`}
                />
              ) : (
                <span className="flex h-full items-center justify-center text-gold">
                  <UtensilsCrossed className="h-10 w-10" strokeWidth={1.25} aria-hidden />
                </span>
              )}
              {ordering && product.available && (
                <span
                  className="absolute bottom-2 right-2 flex h-10 w-10 items-center justify-center rounded-full bg-wine text-bg shadow-panel"
                  aria-hidden
                >
                  <Plus className="h-5 w-5" />
                </span>
              )}
            </span>
            <span className="line-clamp-2 text-sm font-semibold text-ink">{product.name}</span>
            <span className="tabular text-sm text-muted">
              {product.available ? formatMenuPrice(product) : "Esgotado"}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
