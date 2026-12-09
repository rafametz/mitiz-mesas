"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/application/auth/get-current-user";
import { getCurrentRestaurant } from "@/application/restaurant/get-current-restaurant";
import { PERMISSIONS } from "@/domain/auth/permissions";
import { ORDER_ERROR_MESSAGE, orderedIdsSchema, type ReorderResult } from "@/lib/reorder";

const sectorSchema = z.object({
  name: z.string().trim().min(1, "Nome é obrigatório").max(80),
  hasPrinting: z.boolean(),
  active: z.boolean(),
});

function parseSectorForm(formData: FormData) {
  return sectorSchema.parse({
    name: formData.get("name"),
    hasPrinting: formData.get("hasPrinting") === "on",
    active: formData.get("active") === "on",
  });
}

export async function createSector(formData: FormData) {
  await requirePermission(PERMISSIONS.ADMIN_MANAGE);
  const data = parseSectorForm(formData);
  const restaurant = await getCurrentRestaurant();

  // Novo item entra no fim da lista; a ordem é ajustada arrastando na listagem.
  const last = await prisma.productionSector.aggregate({
    where: { restaurantId: restaurant.id },
    _max: { sortOrder: true },
  });
  const sortOrder = (last._max.sortOrder ?? -1) + 1;

  await prisma.productionSector.create({
    data: { ...data, sortOrder, restaurantId: restaurant.id },
  });

  revalidatePath("/admin/setores");
}

export async function updateSector(id: string, formData: FormData) {
  await requirePermission(PERMISSIONS.ADMIN_MANAGE);
  const data = parseSectorForm(formData);

  await prisma.productionSector.update({ where: { id }, data });

  revalidatePath("/admin/setores");
}

export async function reorderSectors(ids: string[]): Promise<ReorderResult> {
  await requirePermission(PERMISSIONS.ADMIN_MANAGE);
  const parsed = orderedIdsSchema.safeParse(ids);
  if (!parsed.success) return { error: ORDER_ERROR_MESSAGE };
  const restaurant = await getCurrentRestaurant();

  await prisma.$transaction(
    parsed.data.map((id, index) =>
      prisma.productionSector.updateMany({
        where: { id, restaurantId: restaurant.id },
        data: { sortOrder: index },
      }),
    ),
  );

  revalidatePath("/admin/setores");
  return { error: null };
}
