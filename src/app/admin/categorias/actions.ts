"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/application/auth/get-current-user";
import { getCurrentRestaurant } from "@/application/restaurant/get-current-restaurant";
import { PERMISSIONS } from "@/domain/auth/permissions";
import { ORDER_ERROR_MESSAGE, orderedIdsSchema, type ReorderResult } from "@/lib/reorder";

const categorySchema = z.object({
  name: z.string().trim().min(1, "Nome é obrigatório").max(80),
  active: z.boolean(),
  visibleInOrders: z.boolean(),
});

function parseCategoryForm(formData: FormData) {
  return categorySchema.parse({
    name: formData.get("name"),
    active: formData.get("active") === "on",
    visibleInOrders: formData.get("visibleInOrders") === "on",
  });
}

export async function createCategory(formData: FormData) {
  await requirePermission(PERMISSIONS.ADMIN_MANAGE);
  const data = parseCategoryForm(formData);
  const restaurant = await getCurrentRestaurant();

  // Novo item entra no fim da lista; a ordem é ajustada arrastando na listagem.
  const last = await prisma.category.aggregate({
    where: { restaurantId: restaurant.id },
    _max: { sortOrder: true },
  });
  const sortOrder = (last._max.sortOrder ?? -1) + 1;

  await prisma.category.create({ data: { ...data, sortOrder, restaurantId: restaurant.id } });

  revalidatePath("/admin/categorias");
}

export async function updateCategory(id: string, formData: FormData) {
  await requirePermission(PERMISSIONS.ADMIN_MANAGE);
  const data = parseCategoryForm(formData);

  await prisma.category.update({ where: { id }, data });

  revalidatePath("/admin/categorias");
}

export async function reorderCategories(ids: string[]): Promise<ReorderResult> {
  await requirePermission(PERMISSIONS.ADMIN_MANAGE);
  const parsed = orderedIdsSchema.safeParse(ids);
  if (!parsed.success) return { error: ORDER_ERROR_MESSAGE };
  const restaurant = await getCurrentRestaurant();

  await prisma.$transaction(
    parsed.data.map((id, index) =>
      prisma.category.updateMany({
        where: { id, restaurantId: restaurant.id },
        data: { sortOrder: index },
      }),
    ),
  );

  revalidatePath("/admin/categorias");
  return { error: null };
}
