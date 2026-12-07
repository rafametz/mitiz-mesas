"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/application/auth/get-current-user";
import { getCurrentRestaurant } from "@/application/restaurant/get-current-restaurant";
import { PERMISSIONS } from "@/domain/auth/permissions";
import { detectImageType, MAX_IMAGE_BYTES } from "@/domain/menu/product-image";
import { prisma } from "@/lib/prisma";
import { removeProductImage, uploadProductImage } from "@/lib/storage/product-images";

export type MenuFormState = { error: string | null; success?: boolean };

const detailsSchema = z.object({
  description: z.string().trim().max(400, "A descrição pode ter até 400 caracteres."),
  onlineVisible: z.boolean(),
  onlineHighlight: z.boolean(),
});

// Toda escrita filtra também pelo restaurante: o id que vem do navegador
// nunca é suficiente sozinho.
async function updateOwnProduct(
  id: string,
  data: Parameters<typeof prisma.product.update>[0]["data"],
) {
  const restaurant = await getCurrentRestaurant();
  await prisma.product.update({ where: { id, restaurantId: restaurant.id }, data });
  revalidatePath("/admin/cardapio");
}

export async function setPublished(id: string, onlineVisible: boolean) {
  await requirePermission(PERMISSIONS.ADMIN_MANAGE);
  await updateOwnProduct(id, { onlineVisible });
}

export async function setHighlight(id: string, onlineHighlight: boolean) {
  await requirePermission(PERMISSIONS.ADMIN_MANAGE);
  await updateOwnProduct(id, { onlineHighlight });
}

export async function setCategoryPublished(categoryId: string, onlineVisible: boolean) {
  await requirePermission(PERMISSIONS.ADMIN_MANAGE);
  const restaurant = await getCurrentRestaurant();
  await prisma.product.updateMany({
    where: { categoryId, restaurantId: restaurant.id, active: true },
    data: { onlineVisible },
  });
  revalidatePath("/admin/cardapio");
}

export async function saveMenuDetails(
  id: string,
  _prevState: MenuFormState,
  formData: FormData,
): Promise<MenuFormState> {
  await requirePermission(PERMISSIONS.ADMIN_MANAGE);

  const parsed = detailsSchema.safeParse({
    description: String(formData.get("description") ?? ""),
    onlineVisible: formData.get("onlineVisible") === "on",
    onlineHighlight: formData.get("onlineHighlight") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };

  await updateOwnProduct(id, {
    ...parsed.data,
    description: parsed.data.description || null,
  });
  return { error: null, success: true };
}

export async function saveProductImage(
  id: string,
  _prevState: MenuFormState,
  formData: FormData,
): Promise<MenuFormState> {
  await requirePermission(PERMISSIONS.ADMIN_MANAGE);

  const file = formData.get("image");
  if (!(file instanceof File) || file.size === 0) return { error: "Escolha uma foto." };
  if (file.size > MAX_IMAGE_BYTES) {
    return { error: "A foto ficou grande demais. Tente uma imagem menor." };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectImageType(bytes);
  if (!type) return { error: "Formato não aceito. Envie uma foto JPG, PNG ou WebP." };

  const restaurant = await getCurrentRestaurant();
  const product = await prisma.product.findUnique({
    where: { id, restaurantId: restaurant.id },
    select: { imageUrl: true },
  });
  if (!product) return { error: "Produto não encontrado." };

  let imageUrl: string;
  try {
    imageUrl = await uploadProductImage(id, bytes, type);
  } catch (error) {
    console.error("[cardapio] envio de foto falhou", error);
    return { error: "Não foi possível enviar a foto. Tente de novo." };
  }

  await updateOwnProduct(id, { imageUrl });
  if (product.imageUrl) await removeProductImage(product.imageUrl);
  return { error: null, success: true };
}

export async function deleteProductImage(id: string) {
  await requirePermission(PERMISSIONS.ADMIN_MANAGE);
  const restaurant = await getCurrentRestaurant();
  const product = await prisma.product.findUnique({
    where: { id, restaurantId: restaurant.id },
    select: { imageUrl: true },
  });
  if (!product?.imageUrl) return;

  await updateOwnProduct(id, { imageUrl: null });
  await removeProductImage(product.imageUrl);
}
