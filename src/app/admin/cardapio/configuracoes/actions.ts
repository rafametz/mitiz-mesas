"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/application/auth/get-current-user";
import { getCurrentRestaurant } from "@/application/restaurant/get-current-restaurant";
import { PERMISSIONS } from "@/domain/auth/permissions";
import { normalizePhone } from "@/domain/menu/checkout";
import { prisma } from "@/lib/prisma";

export type SettingsFormState = { error: string | null; success?: boolean };

const money = z.string().regex(/^\d{1,6}(\.\d{1,2})?$/, "Valor inválido.");

const settingsSchema = z.object({
  acceptingOrders: z.boolean(),
  deliveryEnabled: z.boolean(),
  whatsapp: z
    .string()
    .transform(normalizePhone)
    .refine((v) => v.length === 10 || v.length === 11, "Informe o WhatsApp com DDD."),
  deliveryFee: money,
  minOrderAmount: money,
  notice: z.string().trim().max(200, "O aviso pode ter até 200 caracteres."),
});

export async function saveStoreSettings(
  _prevState: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  await requirePermission(PERMISSIONS.ADMIN_MANAGE);

  const parsed = settingsSchema.safeParse({
    acceptingOrders: formData.get("acceptingOrders") === "on",
    deliveryEnabled: formData.get("deliveryEnabled") === "on",
    whatsapp: String(formData.get("whatsapp") ?? ""),
    deliveryFee: String(formData.get("deliveryFee") || "0"),
    minOrderAmount: String(formData.get("minOrderAmount") || "0"),
    notice: String(formData.get("notice") ?? ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };

  const { whatsapp, notice, ...rest } = parsed.data;
  const data = { ...rest, whatsappNumber: `55${whatsapp}`, notice: notice || null };
  const restaurant = await getCurrentRestaurant();
  await prisma.onlineStoreSettings.upsert({
    where: { restaurantId: restaurant.id },
    create: { ...data, restaurantId: restaurant.id },
    update: data,
  });

  revalidatePath("/admin/cardapio");
  return { error: null, success: true };
}
