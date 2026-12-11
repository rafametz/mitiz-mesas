import "server-only";
import { writeAuditLog } from "@/application/audit/write-audit-log";
import { getIntegrationSetting } from "@/application/integrations/integration-settings";
import {
  cancelScheduledDelivery,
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
  | { status: "SENT"; requestId: string; scheduledFor: Date | null }
  | { status: "SKIPPED"; reason: string }
  | { status: "FAILED"; message: string };

type Input = { onlineOrderId: string; restaurantId: string; userId: string | null };

// Trava vencida (processo caiu no meio da chamada) deixa de bloquear.
const CLAIM_TTL_MS = 2 * 60_000;
const ACTIVE_STATUSES = ["ACCEPTED", "IN_PREPARATION", "READY"] as const;

async function recordOutcome(
  input: Input,
  data: {
    courierRequestId?: string | null;
    courierDispatchedAt?: Date | null;
    courierScheduledFor?: Date | null;
    courierError: string | null;
  },
  action: string,
  metadata: Record<string, unknown>,
) {
  await prisma.$transaction(async (tx) => {
    await tx.onlineOrder.update({
      where: { id: input.onlineOrderId },
      data: { ...data, courierClaimedAt: null },
    });
    await writeAuditLog(tx, {
      restaurantId: input.restaurantId,
      userId: input.userId,
      tableId: null,
      action,
      entityType: "OnlineOrder",
      entityId: input.onlineOrderId,
      metadata,
    });
  });
  await publishChange([restaurantOnlineOrdersChannel(input.restaurantId)], "online_order.updated");
}

function failureMessage(error: unknown): { message: string; ambiguous: boolean } {
  if (error instanceof CourierApiError) {
    return {
      message: error.ambiguous
        ? `${error.message} A corrida pode ter sido criada: confira no painel do motoboy antes de tentar de novo.`
        : error.message,
      ambiguous: error.ambiguous,
    };
  }
  console.error("[courier]", error);
  return { message: "Não foi possível chamar o motoboy.", ambiguous: false };
}

/**
 * Pede o motoboy para um pedido online de entrega já aceito. Nunca lança:
 * qualquer falha vira `courierError` no pedido (visível no card, com botão
 * para tentar de novo) e o atendimento do pedido segue normalmente.
 *
 * `when: "SCHEDULED"` (usado no aceite) agenda para daqui a N minutos, o
 * tempo de preparo configurado na integração; `"NOW"` chama na hora.
 */
export async function dispatchCourier(
  input: Input & { when?: "SCHEDULED" | "NOW" },
): Promise<DispatchResult> {
  try {
    const setting = await getIntegrationSetting(input.restaurantId, "TAXIMACHINE");
    if (!setting.enabled) return { status: "SKIPPED", reason: "Integração desligada." };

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
      await recordOutcome(input, { courierError: message }, "courier.dispatch_failed", {
        reason: "config",
      });
      return { status: "FAILED", message };
    }

    const order = await prisma.onlineOrder.findUniqueOrThrow({
      where: { id: input.onlineOrderId },
    });
    const scheduledFor =
      input.when === "SCHEDULED" && setting.dispatchDelayMinutes > 0
        ? new Date(now.getTime() + setting.dispatchDelayMinutes * 60_000)
        : null;
    try {
      const coordinates = await getStoreCoordinates(config);
      const body = buildCourierRequest(
        {
          ...order,
          changeFor: order.changeFor?.toString() ?? null,
          totalAmount: order.totalAmount.toString(),
        },
        { ...config.setup, store: { ...config.setup.store, ...(coordinates ?? {}) } },
        scheduledFor ? { scheduleAt: scheduledFor } : {},
      );
      const requestId = await openDelivery(config, body);
      await recordOutcome(
        input,
        {
          courierRequestId: requestId,
          courierDispatchedAt: new Date(),
          courierScheduledFor: scheduledFor,
          courierError: null,
        },
        scheduledFor ? "courier.scheduled" : "courier.dispatched",
        { number: order.number, requestId, scheduledFor: scheduledFor?.toISOString() ?? null },
      );
      return { status: "SENT", requestId, scheduledFor };
    } catch (error) {
      const { message, ambiguous } = failureMessage(error);
      await recordOutcome(input, { courierError: message }, "courier.dispatch_failed", {
        number: order.number,
        ambiguous,
      });
      return { status: "FAILED", message };
    }
  } catch (error) {
    console.error("[courier]", error);
    return { status: "FAILED", message: "Não foi possível chamar o motoboy." };
  }
}

/**
 * "Chamar agora" em um motoboy agendado: cancela o agendamento e abre uma
 * chamada imediata. Se o cancelamento falhar, não abre outra (evita dois
 * motoboys) e o agendamento continua valendo.
 */
export async function callCourierNow(input: Input): Promise<DispatchResult> {
  try {
    const now = new Date();
    const order = await prisma.onlineOrder.findFirst({
      where: { id: input.onlineOrderId, restaurantId: input.restaurantId },
      select: { courierRequestId: true, courierScheduledFor: true, number: true },
    });
    if (!order?.courierRequestId) return dispatchCourier({ ...input, when: "NOW" });
    if (!order.courierScheduledFor || order.courierScheduledFor <= now) {
      return { status: "SKIPPED", reason: "O motoboy já foi chamado." };
    }

    const { count } = await prisma.onlineOrder.updateMany({
      where: {
        id: input.onlineOrderId,
        courierRequestId: order.courierRequestId,
        OR: [
          { courierClaimedAt: null },
          { courierClaimedAt: { lt: new Date(now.getTime() - CLAIM_TTL_MS) } },
        ],
      },
      data: { courierClaimedAt: now },
    });
    if (count === 0) return { status: "SKIPPED", reason: "Já tem uma chamada em andamento." };

    const config = getTaxiMachineConfig();
    try {
      if (!config) throw new CourierApiError("Credenciais não configuradas no servidor.", false);
      await cancelScheduledDelivery(config, order.courierRequestId);
    } catch (error) {
      const message = `Não foi possível antecipar: ${
        error instanceof CourierApiError ? error.message : "falha ao cancelar o agendamento."
      } O agendamento continua valendo. Se precisar, antecipe pelo painel do motoboy.`;
      if (!(error instanceof CourierApiError)) console.error("[courier]", error);
      await recordOutcome(input, { courierError: message }, "courier.call_now_failed", {
        number: order.number,
        requestId: order.courierRequestId,
      });
      return { status: "FAILED", message };
    }

    await recordOutcome(
      input,
      {
        courierRequestId: null,
        courierDispatchedAt: null,
        courierScheduledFor: null,
        courierError: null,
      },
      "courier.schedule_cancelled",
      { number: order.number, requestId: order.courierRequestId, reason: "call_now" },
    );
    return dispatchCourier({ ...input, when: "NOW" });
  } catch (error) {
    console.error("[courier]", error);
    return { status: "FAILED", message: "Não foi possível chamar o motoboy." };
  }
}
