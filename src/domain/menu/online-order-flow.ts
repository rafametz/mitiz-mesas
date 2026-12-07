// Regras puras do pedido online do lado da equipe: andamento e textos que
// seguem para o atendimento interno.
import type { OnlineFulfillment, OnlineOrderStatus } from "@prisma/client";
import { formatBRL } from "@/lib/money";

export const ONLINE_ORDER_STATUS_LABELS: Record<OnlineOrderStatus, string> = {
  RECEIVED: "Aguardando aceite",
  ACCEPTED: "Na cozinha",
  IN_PREPARATION: "Na cozinha",
  READY: "Pronto",
  OUT_FOR_DELIVERY: "Saiu para entrega",
  COMPLETED: "Concluído",
  REJECTED: "Recusado",
  CANCELLED: "Cancelado",
};

/** Pedidos que ainda pedem alguma ação da equipe. */
export const OPEN_ONLINE_STATUSES: OnlineOrderStatus[] = [
  "RECEIVED",
  "ACCEPTED",
  "IN_PREPARATION",
  "READY",
  "OUT_FOR_DELIVERY",
];

export type OnlineOrderStep = { status: OnlineOrderStatus; label: string };

/** Próximo passo depois do aceite. Aceitar e recusar têm ações próprias. */
export function nextOnlineOrderStep(
  status: OnlineOrderStatus,
  fulfillment: OnlineFulfillment,
): OnlineOrderStep | null {
  const delivery = fulfillment === "DELIVERY";
  switch (status) {
    case "ACCEPTED":
    case "IN_PREPARATION":
      return { status: "READY", label: "Marcar como pronto" };
    case "READY":
      return delivery
        ? { status: "OUT_FOR_DELIVERY", label: "Saiu para entrega" }
        : { status: "COMPLETED", label: "Cliente retirou" };
    case "OUT_FOR_DELIVERY":
      return { status: "COMPLETED", label: "Marcar como entregue" };
    default:
      return null;
  }
}

export function formatDeliveryAddress(address: {
  street: string | null;
  streetNumber: string | null;
  complement: string | null;
  neighborhood: string | null;
  reference: string | null;
}): string | null {
  if (!address.street) return null;
  return [
    `${address.street}, ${address.streetNumber}`,
    address.complement,
    address.neighborhood,
    address.reference && `Ref: ${address.reference}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Observação do atendimento: o que o caixa precisa saber para cobrar. */
export function buildPickupNote(order: {
  number: number;
  paymentMethodName: string;
  changeFor: { toString(): string } | null;
  notes: string | null;
}): string {
  return [
    `Pedido online #${order.number}`,
    `Pagamento: ${order.paymentMethodName}`,
    order.changeFor && `Troco para ${formatBRL(order.changeFor.toString())}`,
    order.notes && `Obs: ${order.notes}`,
  ]
    .filter(Boolean)
    .join(" · ");
}
