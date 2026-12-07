"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { modifierSelectionError, priceCart, type CartLine } from "@/domain/menu/cart";
import type { MenuProduct } from "@/domain/menu/public-menu";
import { formatBRL } from "@/lib/money";
import { QuantityControl } from "./quantity-control";

// Escolha de adicionais, quantidade e observação dentro do detalhe do produto.
export function AddToCart({
  product,
  onAdd,
}: {
  product: MenuProduct;
  onAdd: (line: CartLine) => void;
}) {
  const [quantity, setQuantity] = useState(1);
  const [modifierIds, setModifierIds] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const line: CartLine = { productId: product.id, quantity, modifierIds, notes: notes.trim() };
  // Prévia do valor, mesmo com escolha obrigatória ainda pendente.
  const preview = priceCart(
    [{ id: "", name: "", products: [{ ...product, modifierGroups: relaxed(product) }] }],
    [line],
  ).subtotal;

  function toggle(groupId: string, modifierId: string) {
    setError(null);
    const group = product.modifierGroups.find((g) => g.id === groupId);
    if (!group) return;
    setModifierIds((current) => {
      if (current.includes(modifierId)) return current.filter((id) => id !== modifierId);
      // Grupo de escolha única troca a opção em vez de somar.
      const inGroup = new Set(group.modifiers.map((m) => m.id));
      const others = group.maxSelect === 1 ? current.filter((id) => !inGroup.has(id)) : current;
      return [...others, modifierId];
    });
  }

  function submit() {
    const problem = modifierSelectionError(product, modifierIds);
    if (problem) return setError(problem);
    onAdd(line);
  }

  return (
    <div className="flex flex-col gap-4">
      {product.modifierGroups
        .filter((group) => group.modifiers.length > 0)
        .map((group) => (
          <fieldset key={group.id} className="border-t border-line pt-3">
            <legend className="float-left mb-1 w-full font-semibold text-ink">
              {group.name}
              <span className="font-normal text-muted">
                {group.required || group.minSelect > 0 ? " · obrigatório" : ""}
                {group.maxSelect > 1 ? ` · até ${group.maxSelect}` : ""}
              </span>
            </legend>
            {group.modifiers.map((modifier) => (
              <label key={modifier.id} className="clear-both flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  checked={modifierIds.includes(modifier.id)}
                  onChange={() => toggle(group.id, modifier.id)}
                  className="h-5 w-5 accent-wine"
                />
                <span className="flex-1 text-ink">{modifier.name}</span>
                {Number(modifier.priceDelta) !== 0 && (
                  <span className="tabular text-sm text-muted">
                    {Number(modifier.priceDelta) > 0 && "+ "}
                    {formatBRL(modifier.priceDelta)}
                  </span>
                )}
              </label>
            ))}
          </fieldset>
        ))}

      <label className="flex flex-col gap-1.5 border-t border-line pt-3">
        <span className="text-sm font-medium text-ink">Observação</span>
        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          maxLength={200}
          rows={2}
          placeholder="Ex.: sem cebola, carne ao ponto"
          className="rounded-control-sm border border-line bg-surface px-3 py-2 text-base text-ink placeholder:text-muted/70"
        />
      </label>

      {error && (
        <p role="alert" className="text-sm font-medium text-wine">
          {error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <QuantityControl value={quantity} onChange={setQuantity} label={product.name} />
        <Button onClick={submit} className="flex-1">
          Adicionar · {formatBRL(preview)}
        </Button>
      </div>
    </div>
  );
}

function relaxed(product: MenuProduct): MenuProduct["modifierGroups"] {
  return product.modifierGroups.map((group) => ({
    ...group,
    required: false,
    minSelect: 0,
    maxSelect: group.modifiers.length,
  }));
}
