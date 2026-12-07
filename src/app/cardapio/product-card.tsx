import type { MenuProduct } from "@/domain/menu/public-menu";
import { formatBRL } from "@/lib/money";

export function formatMenuPrice(product: MenuProduct): string {
  const price = formatBRL(product.price);
  return product.unit === "KG" ? `${price}/kg` : price;
}

export function ProductCard({ product, onSelect }: { product: MenuProduct; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex h-full w-full items-start gap-3 rounded-card border border-line bg-surface p-3 text-left shadow-card transition-colors hover:border-gold"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-semibold text-ink">{product.name}</span>
        {product.description && (
          <span className="line-clamp-2 text-sm text-muted">{product.description}</span>
        )}
        <span className="tabular mt-1 font-semibold text-ink">{formatMenuPrice(product)}</span>
        {!product.available && (
          <span className="text-sm font-semibold text-wine">Esgotado no momento</span>
        )}
      </span>
      {product.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={product.imageUrl}
          alt=""
          loading="lazy"
          className={`h-28 w-28 shrink-0 rounded-control object-cover ${
            product.available ? "" : "opacity-50 grayscale"
          }`}
        />
      )}
    </button>
  );
}
