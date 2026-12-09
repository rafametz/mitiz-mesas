// Tempo do pedido online: contador na tela, alerta de atraso e tempo em cada
// status. Regras puras, sem acesso a banco, para testar com valores exatos.
import type { OnlineFulfillment, OnlineOrderStatus } from "@prisma/client";
import { ONLINE_ORDER_STATUS_LABELS } from "./online-order-flow";

/** Passou disso sem a equipe concluir a etapa: o pedido fica em vermelho. */
export const ONLINE_ORDER_LATE_AFTER_MINUTES = 40;

const FINISHED: OnlineOrderStatus[] = ["COMPLETED", "REJECTED", "CANCELLED"];

export function isOnlineOrderFinished(status: OnlineOrderStatus): boolean {
  return FINISHED.includes(status);
}

// O alerta vale enquanto o pedido ainda está com a equipe: até sair para
// entrega (entrega) ou até ficar pronto (retirada, depois disso quem demora
// é o cliente). Depois disso o contador segue, mas sem vermelho.
const LATE_ALERT_STATUSES: Record<OnlineFulfillment, OnlineOrderStatus[]> = {
  DELIVERY: ["RECEIVED", "ACCEPTED", "IN_PREPARATION", "READY"],
  PICKUP: ["RECEIVED", "ACCEPTED", "IN_PREPARATION"],
};

export function isOnlineOrderLate(input: {
  status: OnlineOrderStatus;
  fulfillment: OnlineFulfillment;
  elapsedMs: number;
}): boolean {
  return (
    LATE_ALERT_STATUSES[input.fulfillment].includes(input.status) &&
    input.elapsedMs >= ONLINE_ORDER_LATE_AFTER_MINUTES * 60_000
  );
}

/** "07:05" até uma hora, "1:02:09" depois. */
export function formatStopwatch(elapsedMs: number): string {
  const total = Math.max(0, Math.floor(elapsedMs / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const two = (n: number) => n.toString().padStart(2, "0");
  return hours > 0 ? `${hours}:${two(minutes)}:${two(seconds)}` : `${two(minutes)}:${two(seconds)}`;
}

export type StatusEvent = { status: OnlineOrderStatus; changedAt: Date };
export type StageDuration = { status: OnlineOrderStatus; label: string; ms: number };

/**
 * Quanto tempo o pedido ficou em cada status, a partir do histórico. O
 * status atual conta até `now` (pedido aberto) ou fica sem tempo (encerrado,
 * pois o último evento é o fim). O recebimento conta desde `createdAt`.
 */
export function stageDurations(createdAt: Date, events: StatusEvent[], now: Date): StageDuration[] {
  const sorted = [...events].sort((a, b) => a.changedAt.getTime() - b.changedAt.getTime());
  const stages: StageDuration[] = [];
  sorted.forEach((event, index) => {
    if (isOnlineOrderFinished(event.status)) return;
    const start = index === 0 ? createdAt : event.changedAt;
    const end = sorted[index + 1]?.changedAt ?? now;
    stages.push({
      status: event.status,
      label: ONLINE_ORDER_STATUS_LABELS[event.status],
      ms: Math.max(0, end.getTime() - start.getTime()),
    });
  });
  return stages;
}

/** Tempo total do pedido: até o encerramento, ou até agora se ainda aberto. */
export function totalElapsedMs(
  createdAt: Date,
  status: OnlineOrderStatus,
  events: StatusEvent[],
  now: Date,
): number {
  if (isOnlineOrderFinished(status)) {
    const end = events
      .filter((event) => isOnlineOrderFinished(event.status))
      .map((event) => event.changedAt.getTime())
      .sort((a, b) => b - a)[0];
    if (end !== undefined) return Math.max(0, end - createdAt.getTime());
  }
  return Math.max(0, now.getTime() - createdAt.getTime());
}

export function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return "menos de 1 min";
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)}h${(minutes % 60).toString().padStart(2, "0")}`;
}
