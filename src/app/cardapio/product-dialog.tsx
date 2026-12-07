"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import type { CartLine } from "@/domain/menu/cart";
import type { MenuProduct } from "@/domain/menu/public-menu";
import { formatBRL } from "@/lib/money";
import { AddToCart } from "./add-to-cart";
import { formatMenuPrice } from "./product-card";

// Detalhe do produto: folha inferior no celular, janela centralizada no
// desktop. <dialog> nativo, mesmo racional de ConfirmDialog (foco preso e Esc
// de graça). Sem `onAdd`, é só consulta (loja não está recebendo pedidos).
export function ProductDialog({
  product,
  onClose,
  onAdd,
}: {
  product: MenuProduct | null;
  onClose: () => void;
  onAdd?: (line: CartLine) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (product && !dialog.open) dialog.showModal();
    if (!product && dialog.open) dialog.close();
  }, [product]);

  // Venda por peso não entra na sacola: o valor só existe depois de pesar.
  const canAdd = Boolean(onAdd && product?.available && product.unit !== "KG");

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className="m-0 mt-auto max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-panel bg-surface p-0 shadow-panel backdrop:bg-ink/60 sm:m-auto sm:max-w-md sm:rounded-panel"
    >
      {product && (
        <div className="flex flex-col">
          <div className="sticky top-0 flex h-0 justify-end">
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="m-2 flex h-11 w-11 items-center justify-center rounded-full bg-surface text-ink shadow-panel"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          {product.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.imageUrl} alt="" className="aspect-[4/3] w-full object-cover" />
          )}
          <div className={`flex flex-col gap-3 p-5 ${product.imageUrl ? "" : "pt-16"}`}>
            <h2 id={titleId} className="text-xl font-semibold text-ink">
              {product.name}
            </h2>
            {product.description && <p className="text-muted">{product.description}</p>}
            <p className="tabular text-lg font-semibold text-ink">{formatMenuPrice(product)}</p>
            {!product.available && <p className="font-semibold text-wine">Esgotado no momento</p>}
            {canAdd && onAdd ? (
              <AddToCart key={product.id} product={product} onAdd={onAdd} />
            ) : (
              product.modifierGroups
                .filter((group) => group.modifiers.length > 0)
                .map((group) => (
                  <div key={group.id} className="border-t border-line pt-3">
                    <h3 className="font-semibold text-ink">{group.name}</h3>
                    <ul className="mt-1 flex flex-col gap-1 text-sm">
                      {group.modifiers.map((modifier) => (
                        <li key={modifier.id} className="flex justify-between gap-3">
                          <span className="text-muted">{modifier.name}</span>
                          {Number(modifier.priceDelta) !== 0 && (
                            <span className="tabular text-ink">
                              {Number(modifier.priceDelta) > 0 && "+ "}
                              {formatBRL(modifier.priceDelta)}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
