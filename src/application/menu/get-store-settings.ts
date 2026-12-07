import "server-only";
import { getCurrentRestaurant } from "@/application/restaurant/get-current-restaurant";
import { prisma } from "@/lib/prisma";

export type StoreInfo = {
  acceptingOrders: boolean;
  deliveryEnabled: boolean;
  deliveryFee: string;
  minOrderAmount: string;
  notice: string | null;
  paymentMethods: { id: string; name: string }[];
};

/** O que o cliente precisa saber sobre a loja. Sem linha de configuração, só vitrine. */
export async function getStoreInfo(): Promise<StoreInfo> {
  const restaurant = await getCurrentRestaurant();
  const [settings, paymentMethods] = await Promise.all([
    prisma.onlineStoreSettings.findUnique({ where: { restaurantId: restaurant.id } }),
    prisma.paymentMethod.findMany({
      where: { restaurantId: restaurant.id, active: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
  ]);

  return {
    acceptingOrders: Boolean(settings?.acceptingOrders && settings.whatsappNumber),
    deliveryEnabled: settings?.deliveryEnabled ?? false,
    deliveryFee: settings?.deliveryFee.toFixed(2) ?? "0.00",
    minOrderAmount: settings?.minOrderAmount.toFixed(2) ?? "0.00",
    notice: settings?.notice ?? null,
    paymentMethods,
  };
}
