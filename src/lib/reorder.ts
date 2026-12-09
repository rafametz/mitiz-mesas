import { z } from "zod";

// Contrato comum das ações de "reordenar lista" do admin: o cliente manda
// os ids na ordem final desejada e o servidor grava a posição (0, 1, 2...)
// em `sortOrder`. Substitui o campo numérico "Ordem de exibição", que
// obrigava a renumerar vários itens à mão para mover um só.
export type ReorderResult = { error: string | null };

export const ORDER_ERROR_MESSAGE = "Ordem inválida. Recarregue a página e tente de novo.";

export const orderedIdsSchema = z
  .array(z.string().min(1))
  .min(1)
  .max(500)
  .refine((ids) => new Set(ids).size === ids.length);

// Move o item de `from` para `to` sem mutar o array original.
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) {
    return [...list];
  }
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item as T);
  return next;
}
