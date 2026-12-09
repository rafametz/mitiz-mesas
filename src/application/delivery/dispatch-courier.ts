import "server-only";
import { writeAuditLog } from "@/application/audit/write-audit-log";
import { isIntegrationEnabled } from "@/application/integrations/integration-settings";
import {
  CourierApiError,
  getStoreCoordinates,
  openDelivery,
} from "@/application/integrations/taximachine/client";
import { getTaxiMachineConfig } from "@/application/integrations/taximachine/config";
import { buildCourierRequest } from "@/domain/delivery/courier-request";
import { prisma } from "@/lib/prisma";
import { restaurantOnlineOrdersChannel } from "@/lib/realtime/channels";
import { publishChange } from "@/lib/realtime/publish";

export type DispatchResult =
  | { status: "SENT"; requestId: string }
  | { status: "SKIPPED"; reason: string }
  | { status: "FAILED"; message: string };

// Trava vencida (processo caiu no meio da chamada) deixa de bloquear.
const CLAIM_TTL_MS = 2 * 60_000;
const ACTIVE_STATUSES = ["ACCEPTED", "IN_PREPARATION", "READY"] as const;

async function recordOutcome(
  restaurantId: string,
  onlineOrderId: string,
  userId: string | null,
  data: { courierRequestId?: string; courierDispatchedAt?: Date; courierError: string | null },
  action: string,
  metadata: Record<string, unknown>,
) {
  await prisma.$transaction(async (tx) => {
    await tx.onlineOrder.update({
      where: { id: onlineOrderId },
      data: { ...data, courierClaimedAt: null },
    });
    await writeAuditLog(tx, {
      restaurantId,
      userId,
      tableId: null,
      action,
      entityType: "OnlineOrder",
      entityId: onlineOrderId,
      metadata,
    });
  });
  await publishChange([restaurantOnlineOrdersChannel(restaurantId)], "online_order.updated");
}

/**
 * Chama o motoboy para um pedido online de entrega já aceito. Nunca lança:
 * qualquer falha vira `courierError` no pedido (visível no card, com botão
 * para tentar de novo) e o atendimento do pedido segue normalmente.
 */
export async function dispatchCourier(input: {
  onlineOrderId: string;
  restaurantId: string;
  userId: string | null;
}): Promise<DispatchResult> {
  try {
    if (!(await isIntegrationEnabled(input.restaurantId, "TAXIMACHINE"))) {
      return { status: "SKIPPED", reason: "Integração desligada." };
    }

    // Só quem conseguir marcar a trava segue: duplo clique ou duas pessoas
    // ao mesmo tempo não abrem duas corridas.
    const now = new Date();
    const { count } = await prisma.onlineOrder.updateMany({
      where: {
        id: input.onlineOrderId,
        restaurantId: input.restaurantId,
        fulfillment: "DELIVERY",
        serviceSessionId: { not: null },
        status: { in: [...ACTIVE_STATUSES] },
        courierRequestId: null,
        OR: [
          { courierClaimedAt: null },
          { courierClaimedAt: { lt: new Date(now.getTime() - CLAIM_TTL_MS) } },
        ],
      },
      data: { courierClaimedAt: now },
    });
    if (count === 0) return { status: "SKIPPED", reason: "Pedido não elegível ou já enviado." };

    const config = getTaxiMachineConfig();
    if (!config) {
      const message =
        "A integração está ligada, mas as credenciais não estão configuradas no servidor.";
      await recordOutcome(
        input.restaurantId,
        input.onlineOrderId,
        input.userId,
        { courierError: message },
        "courier.dispatch_failed",
        { reason: "config" },
      );
      return { status: "FAILED", message };
    }

    const order = await prisma.onlineOrder.findUniqueOrThrow({
      where: { id: input.onlineOrderId },
    });
    try {
      const coordinates = await getStoreCoordinates(config);
      const body = buildCourierRequest(
        {
          ...order,
          changeFor: order.changeFor?.toString() ?? null,
          totalAmount: order.totalAmount.toString(),
        },
        { ...config.setup, store: { ...config.setup.store, ...(coordinates ?? {}) } },
      );
      const requestId = await openDelivery(config, body);
      await recordOutcome(
        input.restaurantId,
        input.onlineOrderId,
        input.userId,
        { courierRequestId: requestId, courierDispatchedAt: new Date(), courierError: null },
        "courier.dispatched",
        { number: order.number, requestId },
      );
      return { status: "SENT", requestId };
    } catch (error) {
      const known = error instanceof CourierApiError;
      let message = known ? error.message : "Não foi possível chamar o motoboy.";
      if (known && error.ambiguous) {
        message +=
          " A corrida pode ter sido criada: confira no painel do motoboy antes de tentar de novo.";
      }
      if (!known) console.error("[courier]", error);
      await recordOutcome(
        input.restaurantId,
        input.onlineOrderId,
        input.userId,
        { courierError: message },
        "courier.dispatch_failed",
        { number: order.number, ambiguous: known && error.ambiguous },
      );
      return { status: "FAILED", message };
    }
  } catch (error) {
    console.error("[courier]", error);
    return { status: "FAILED", message: "Não foi possível chamar o motoboy." };
  }
}
