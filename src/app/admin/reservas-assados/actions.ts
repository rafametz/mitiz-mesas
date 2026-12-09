"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/application/auth/get-current-user";
import { getCurrentRestaurant } from "@/application/restaurant/get-current-restaurant";
import { PERMISSIONS } from "@/domain/auth/permissions";
import { ORDER_ERROR_MESSAGE, orderedIdsSchema, type ReorderResult } from "@/lib/reorder";

const roastProductSchema = z.object({
  name: z.string().trim().min(1, "Nome é obrigatório").max(80),
  unit: z.string().trim().min(1, "Unidade é obrigatória").max(20),
  active: z.boolean(),
});

function parseRoastProductForm(formData: FormData) {
  return roastProductSchema.parse({
    name: formData.get("name"),
    unit: formData.get("unit"),
    active: formData.get("active") === "on",
  });
}

export async function createRoastProduct(formData: FormData) {
  await requirePermission(PERMISSIONS.ADMIN_MANAGE);
  const data = parseRoastProductForm(formData);
  const restaurant = await getCurrentRestaurant();

  // Novo item entra no fim da lista; a ordem é ajustada arrastando na listagem.
  const last = await prisma.roastProduct.aggregate({
    where: { restaurantId: restaurant.id },
    _max: { sortOrder: true },
  });
  const sortOrder = (last._max.sortOrder ?? -1) + 1;

  await prisma.roastProduct.create({ data: { ...data, sortOrder, restaurantId: restaurant.id } });

  revalidatePath("/admin/reservas-assados");
}

export async function updateRoastProduct(id: string, formData: FormData) {
  await requirePermission(PERMISSIONS.ADMIN_MANAGE);
  const data = parseRoastProductForm(formData);

  await prisma.roastProduct.update({ where: { id }, data });

  revalidatePath("/admin/reservas-assados");
}

export async function reorderRoastProducts(ids: string[]): Promise<ReorderResult> {
  await requirePermission(PERMISSIONS.ADMIN_MANAGE);
  const parsed = orderedIdsSchema.safeParse(ids);
  if (!parsed.success) return { error: ORDER_ERROR_MESSAGE };
  const restaurant = await getCurrentRestaurant();

  await prisma.$transaction(
    parsed.data.map((id, index) =>
      prisma.roastProduct.updateMany({
        where: { id, restaurantId: restaurant.id },
        data: { sortOrder: index },
      }),
    ),
  );

  revalidatePath("/admin/reservas-assados");
  return { error: null };
}
