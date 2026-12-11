"use server";

import type { OnlineOrderStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { requirePermission } from "@/application/auth/get-current-user";
import {
  acceptOnlineOrder,
  advanceOnlineOrder,
  HandleOnlineOrderError,
  rejectOnlineOrder,
} from "@/application/menu/handle-online-order";
import { callCourierNow } from "@/application/delivery/dispatch-courier";
import { CreateOrderError } from "@/application/order/create-order";
import { getCurrentRestaurant } from "@/application/restaurant/get-current-restaurant";
import { PERMISSIONS } from "@/domain/auth/permissions";

export type OnlineOrderActionState = { error: string | null };

async function run(task: () => Promise<void>): Promise<OnlineOrderActionState> {
  try {
    await task();
  } catch (error) {
    if (error instanceof HandleOnlineOrderError || error instanceof CreateOrderError) {
      return { error: error.message };
    }
    console.error("[pedidos-online]", error);
    return { error: "Não foi possível concluir. Tente novamente." };
  }
  revalidatePath("/pedidos-online");
  return { error: null };
}

export async function acceptAction(onlineOrderId: string): Promise<OnlineOrderActionState> {
  const user = await requirePermission(PERMISSIONS.ORDERS_CREATE);
  const restaurant = await getCurrentRestaurant();
  return run(() =>
    acceptOnlineOrder({ onlineOrderId, restaurantId: restaurant.id, userId: user.id }),
  );
}

export async function rejectAction(
  onlineOrderId: string,
  _previous: OnlineOrderActionState,
  formData: FormData,
): Promise<OnlineOrderActionState> {
  const user = await requirePermission(PERMISSIONS.ORDERS_CREATE);
  const restaurant = await getCurrentRestaurant();
  return run(() =>
    rejectOnlineOrder({
      onlineOrderId,
      restaurantId: restaurant.id,
      userId: user.id,
      reason: String(formData.get("reason") ?? ""),
    }),
  );
}

export async function advanceAction(
  onlineOrderId: string,
  from: OnlineOrderStatus,
): Promise<OnlineOrderActionState> {
  const user = await requirePermission(PERMISSIONS.ORDERS_CREATE);
  const restaurant = await getCurrentRestaurant();
  return run(() =>
    advanceOnlineOrder({ onlineOrderId, from, restaurantId: restaurant.id, userId: user.id }),
  );
}

// Botão "Chamar motoboy agora" no card: chama na hora, ou antecipa um
// motoboy agendado (cancela o agendamento e chama na hora). Se a integração falhar,
// o motivo volta para a tela, sem afetar o andamento do pedido.
export async function dispatchCourierAction(
  onlineOrderId: string,
): Promise<OnlineOrderActionState> {
  const user = await requirePermission(PERMISSIONS.ORDERS_CREATE);
  const restaurant = await getCurrentRestaurant();
  const result = await callCourierNow({
    onlineOrderId,
    restaurantId: restaurant.id,
    userId: user.id,
  });
  revalidatePath("/pedidos-online");
  if (result.status === "FAILED") return { error: result.message };
  if (result.status === "SKIPPED") return { error: result.reason };
  return { error: null };
}
