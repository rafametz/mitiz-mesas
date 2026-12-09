"use client";

import { useRef, useState, useTransition } from "react";
import { ChevronDown, ChevronUp, GripVertical } from "lucide-react";
import { moveItem, type ReorderResult } from "@/lib/reorder";
import { IconButton } from "./icon-button";

export type SortableItem = {
  id: string;
  // Nome usado só nos rótulos de acessibilidade ("Mover Chopp para cima").
  label: string;
  content: React.ReactNode;
};

const SAVE_FAILED = "Não foi possível salvar a nova ordem. Confira a conexão e tente de novo.";

// Lista reordenável: arrastar pela alça (mouse) ou usar as setas subir/descer
// (toque e teclado, que o arrastar nativo do navegador não cobre). Toda
// mudança é gravada na hora pela ação `onReorder`; se falhar, a lista volta
// ao estado anterior e o erro fica visível aqui mesmo.
export function SortableList({
  items,
  onReorder,
  ariaLabel,
  emptyMessage,
}: {
  items: SortableItem[];
  onReorder: (ids: string[]) => Promise<ReorderResult>;
  ariaLabel: string;
  emptyMessage?: string;
}) {
  const incomingIds = items.map((item) => item.id);
  const incomingKey = incomingIds.join("|");

  const [order, setOrder] = useState(incomingIds);
  const [syncedKey, setSyncedKey] = useState(incomingKey);
  // Quando o servidor devolve outra lista (item novo, outra pessoa mexendo),
  // a lista do servidor vence.
  if (syncedKey !== incomingKey) {
    setSyncedKey(incomingKey);
    setOrder(incomingIds);
  }

  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [, startTransition] = useTransition();
  const requestId = useRef(0);

  const [armedId, setArmedId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const byId = new Map(items.map((item) => [item.id, item]));
  const ordered = order.map((id) => byId.get(id)).filter((item): item is SortableItem => !!item);

  function commit(movedId: string, from: number, to: number) {
    if (from === to) return;
    const previous = order;
    const next = moveItem(order, from, to);
    const thisRequest = ++requestId.current;
    setOrder(next);
    setError(null);
    setAnnouncement(
      `${byId.get(movedId)?.label ?? "Item"} movido para a posição ${to + 1} de ${next.length}.`,
    );
    startTransition(async () => {
      let message: string | null = null;
      try {
        message = (await onReorder(next)).error;
      } catch {
        message = SAVE_FAILED;
      }
      if (message && thisRequest === requestId.current) {
        setOrder(previous);
        setError(message);
        setAnnouncement("");
      }
    });
  }

  function resetDrag() {
    setArmedId(null);
    setDragId(null);
    setOverId(null);
  }

  if (ordered.length === 0) {
    return emptyMessage ? <p className="text-sm text-muted">{emptyMessage}</p> : null;
  }

  return (
    <div className="flex flex-col gap-2">
      <ul aria-label={ariaLabel} className="flex flex-col gap-2">
        {ordered.map((item, index) => {
          const isDragging = dragId === item.id;
          const isOver = overId === item.id && dragId !== null && dragId !== item.id;
          return (
            <li
              key={item.id}
              draggable={armedId === item.id}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", item.id);
                setDragId(item.id);
              }}
              onDragOver={(event) => {
                if (!dragId) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                if (overId !== item.id) setOverId(item.id);
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (dragId && dragId !== item.id) {
                  commit(dragId, order.indexOf(dragId), order.indexOf(item.id));
                }
                resetDrag();
              }}
              onDragEnd={resetDrag}
              className={`flex items-center gap-1 rounded-card border bg-surface p-2 text-sm transition-colors ${
                isOver ? "border-wine" : "border-line"
              } ${isDragging ? "opacity-50" : ""}`}
            >
              {/* Arrastar só existe com mouse; no toque ficam as setas. */}
              <span
                aria-hidden="true"
                onMouseDown={() => setArmedId(item.id)}
                onMouseUp={() => setArmedId(null)}
                className="hidden h-10 w-6 shrink-0 cursor-grab items-center justify-center text-muted active:cursor-grabbing [@media(pointer:fine)]:inline-flex"
              >
                <GripVertical className="h-4 w-4" />
              </span>
              <span className="tabular w-6 shrink-0 text-center text-xs text-muted">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">{item.content}</div>
              <IconButton
                label={`Mover ${item.label} para cima`}
                icon={ChevronUp}
                size="md"
                disabled={index === 0}
                onClick={() => commit(item.id, index, index - 1)}
              />
              <IconButton
                label={`Mover ${item.label} para baixo`}
                icon={ChevronDown}
                size="md"
                disabled={index === ordered.length - 1}
                onClick={() => commit(item.id, index, index + 1)}
              />
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="text-sm text-wine">
          {error}
        </p>
      )}
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
