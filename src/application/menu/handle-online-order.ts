import "server-only";
import { Prisma, type OnlineOrderStatus } from "@prisma/client";
import { writeAuditLog } from "@/application/audit/write-audit-log";
import {
  createOrderInTx,
  createOrderSchema,
  createOrderTransactionOptions,
  dispatchOrderEffects,
} from "@/application/order/create-order";
import {
  buildPickupNote,
  formatDeliveryAddress,
  nextOnlineOrderStep,
} from "@/domain/menu/online-order-flow";
import { dispatchCourier } from "@/application/delivery/dispatch-courier";
import { prisma } from "@/lib/prisma";
import { restaurantOnlineOrdersChannel } from "@/lib/realtime/channels";
import { publishChange } from "@/lib/realtime/publish";
import { runAfterResponse } from "@/lib/run-after-response";

export class HandleOnlineOrderError extends Error {}

type Actor = { onlineOrderId: string; restaurantId: string; userId: string };

const notify = (restaurantId: string) =>
  runAfterResponse(() =>
    publishChange([restaurantOnlineOrdersChannel(restaurantId)], "online_order.updated"),
  );

// Aceitar: numa única transação cria o atendimento de retirada (ou entrega),
// lança o pedido com os preços que o cliente viu e marca o pedido online.
// Ou acontece tudo, ou nada. Impressão e tempo real vêm depois do commit.
async function acceptInTx(
  tx: Prisma.TransactionClient,
  { onlineOrderId, restaurantId, userId }: Actor,
) {
  const online = await tx.onlineOrder.findFirst({
    where: { id: onlineOrderId, restaurantId },
    include: { items: { include: { modifiers: true }, orderBy: { position: "asc" } } },
  });
  if (!online) throw new HandleOnlineOrderError("Pedido não encontrado.");
  // Duplo toque ou duas pessoas aceitando: o segundo não cria nada.
  if (online.serviceSessionId) return null;
  if (online.status !== "RECEIVED") {
    throw new HandleOnlineOrderError("Este pedido já foi respondido.");
  }

  const lastPickup = await tx.serviceSession.findFirst({
    where: { restaurantId, pickupNumber: { not: null } },
    orderBy: { pickupNumber: "desc" },
    select: { pickupNumber: true },
  });

  const session = await tx.serviceSession.create({
    data: {
      restaurantId,
      type: "PICKUP",
      waiterId: userId,
      guestCount: 1,
      customerName: online.customerName,
      customerPhone: online.customerPhone,
      pickupOrigin: "WHATSAPP",
      pickupNumber: (lastPickup?.pickupNumber ?? 0) + 1,
      pickupNote: buildPickupNote(online),
      deliveryAddress: online.fulfillment === "DELIVERY" ? formatDeliveryAddress(online) : null,
      deliveryFeeAmount: online.deliveryFeeAmount,
    },
  });

  const order = createOrderSchema.parse({
    serviceSessionId: session.id,
    waiterId: userId,
    idempotencyKey: `online-${online.id}`,
    items: online.items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
      notes: item.notes ?? undefined,
      modifierIds: item.modifiers.map((modifier) => modifier.modifierId),
    })),
  });

  const result = await createOrderInTx(tx, order, {
    agreedPrices: online.items.map((item) => ({
      unitPrice: item.unitPrice,
      modifierDeltas: new Map(item.modifiers.map((m) => [m.modifierId, m.priceDeltaAtOrder])),
    })),
  });

  const acceptedAt = new Date();
  await tx.onlineOrder.update({
    where: { id: online.id },
    data: {
      status: "ACCEPTED",
      serviceSessionId: session.id,
      handledById: userId,
      handledAt: acceptedAt,
      statusEvents: { create: { status: "ACCEPTED", changedById: userId, changedAt: acceptedAt } },
    },
  });
  await writeAuditLog(tx, {
    restaurantId,
    userId,
    tableId: null,
    action: "online_order.accepted",
    entityType: "OnlineOrder",
    entityId: online.id,
    metadata: { number: online.number, serviceSessionId: session.id },
  });

  // A observação geral do cliente também precisa chegar no papel da cozinha.
  if (result.created && result.header.pickup) result.header.pickup.note = online.notes;
  return result;
}

function isRetryableConflict(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return error.code === "P2002" || error.code === "P2034" || error.code === "P2028";
  }
  if (error instanceof Prisma.PrismaClientUnknownRequestError) {
    return /could not serialize|deadlock detected/i.test(error.message);
  }
  return false;
}

export async function acceptOnlineOrder(actor: Actor) {
  for (let attempt = 1; ; attempt++) {
    try {
      const result = await prisma.$transaction(
        (tx) => acceptInTx(tx, actor),
        createOrderTransactionOptions,
      );
      if (result) {
        await dispatchOrderEffects(result);
        await notify(actor.restaurantId);
        // Agenda o motoboy pelo tempo de preparo depois da resposta: o aceite
        // nunca espera nem falha por causa da integração (desligada, sem
        // credencial ou fora do ar).
        await runAfterResponse(async () => {
          await dispatchCourier({
            onlineOrderId: actor.onlineOrderId,
            restaurantId: actor.restaurantId,
            userId: actor.userId,
            when: "SCHEDULED",
          });
        });
      }
      return;
    } catch (error) {
      if (attempt >= 3 || !isRetryableConflict(error)) throw error;
    }
  }
}

export async function rejectOnlineOrder(actor: Actor & { reason: string }) {
  const reason = actor.reason.trim().slice(0, 300);
  if (reason.length < 3) throw new HandleOnlineOrderError("Informe o motivo da recusa.");

  const rejectedAt = new Date();
  await prisma.$transaction(async (tx) => {
    // A condição no próprio update impede recusar um pedido recém-aceito.
    const { count } = await tx.onlineOrder.updateMany({
      where: { id: actor.onlineOrderId, restaurantId: actor.restaurantId, status: "RECEIVED" },
      data: {
        status: "REJECTED",
        rejectionReason: reason,
        handledById: actor.userId,
        handledAt: rejectedAt,
      },
    });
    if (count === 0) throw new HandleOnlineOrderError("Este pedido já foi respondido.");
    await tx.onlineOrderStatusEvent.create({
      data: {
        onlineOrderId: actor.onlineOrderId,
        status: "REJECTED",
        changedById: actor.userId,
        changedAt: rejectedAt,
      },
    });
    await writeAuditLog(tx, {
      restaurantId: actor.restaurantId,
      userId: actor.userId,
      tableId: null,
      action: "online_order.rejected",
      entityType: "OnlineOrder",
      entityId: actor.onlineOrderId,
      metadata: { reason },
    });
  });
  await notify(actor.restaurantId);
}

export async function advanceOnlineOrder(actor: Actor & { from: OnlineOrderStatus }) {
  const order = await prisma.onlineOrder.findFirst({
    where: { id: actor.onlineOrderId, restaurantId: actor.restaurantId },
    select: { fulfillment: true },
  });
  const step = order && nextOnlineOrderStep(actor.from, order.fulfillment);
  if (!step) throw new HandleOnlineOrderError("Este pedido não pode avançar.");

  // `from` é o que a pessoa via na tela: se outra já avançou, não pula etapa.
  // Mudança e registro no histórico andam juntos: sem um, não há o outro.
  const changedAt = new Date();
  const changed = await prisma.$transaction(async (tx) => {
    const { count } = await tx.onlineOrder.updateMany({
      where: { id: actor.onlineOrderId, restaurantId: actor.restaurantId, status: actor.from },
      data: { status: step.status },
    });
    if (count === 0) return false;
    await tx.onlineOrderStatusEvent.create({
      data: {
        onlineOrderId: actor.onlineOrderId,
        status: step.status,
        changedById: actor.userId,
        changedAt,
      },
    });
    return true;
  });
  if (!changed) throw new HandleOnlineOrderError("O pedido mudou. Confira o status atual.");
  await notify(actor.restaurantId);
}
