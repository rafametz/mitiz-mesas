"use client";

import { useCallback, useEffect, useState } from "react";
import { MAX_CART_LINES, MAX_LINE_QUANTITY, type CartLine } from "@/domain/menu/cart";

const STORAGE_KEY = "mitiz-sacola";

function isCartLine(value: unknown): value is CartLine {
  const line = value as CartLine;
  return (
    typeof line?.productId === "string" &&
    Number.isInteger(line.quantity) &&
    line.quantity >= 1 &&
    line.quantity <= MAX_LINE_QUANTITY &&
    Array.isArray(line.modifierIds) &&
    typeof line.notes === "string"
  );
}

// A sacola fica no aparelho do cliente: sobrevive a fechar a aba ou perder a
// conexão. Nada dela é confiável para o servidor.
export function useCart() {
  const [lines, setLines] = useState<CartLine[]>([]);
  // Antes de ler o armazenamento, a sacola não está "vazia", está carregando.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
      if (Array.isArray(saved)) setLines(saved.filter(isCartLine).slice(0, MAX_CART_LINES));
    } catch {
      // Armazenamento bloqueado ou corrompido: começa vazia.
    }
    setReady(true);
  }, []);

  const update = useCallback((change: (current: CartLine[]) => CartLine[]) => {
    setLines((current) => {
      const next = change(current).slice(0, MAX_CART_LINES);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Modo privado sem armazenamento: a sacola vale só nesta página.
      }
      return next;
    });
  }, []);

  return {
    lines,
    ready,
    add: useCallback((line: CartLine) => update((all) => [...all, line]), [update]),
    remove: useCallback(
      (index: number) => update((all) => all.filter((_, i) => i !== index)),
      [update],
    ),
    setQuantity: useCallback(
      (index: number, quantity: number) =>
        update((all) =>
          all.map((line, i) =>
            i === index
              ? { ...line, quantity: Math.min(MAX_LINE_QUANTITY, Math.max(1, quantity)) }
              : line,
          ),
        ),
      [update],
    ),
    clear: useCallback(() => update(() => []), [update]),
  };
}
