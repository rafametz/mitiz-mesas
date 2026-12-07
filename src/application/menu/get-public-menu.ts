import "server-only";
import { getCurrentRestaurant } from "@/application/restaurant/get-current-restaurant";
import type { MenuCategory } from "@/domain/menu/public-menu";
import { prisma } from "@/lib/prisma";

// Única leitura de banco feita para visitante sem login. `select` explícito em
// todos os níveis, de propósito: campo novo no cadastro nunca vaza sozinho
// (docs/product/cardapio-online.md, seção Segurança).
export async function getPublicMenu(): Promise<MenuCategory[]> {
  const restaurant = await getCurrentRestaurant();
  const categories = await prisma.category.findMany({
    where: {
      restaurantId: restaurant.id,
      active: true,
      visibleInOrders: true,
      products: { some: { active: true, onlineVisible: true } },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      products: {
        where: { active: true, onlineVisible: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          description: true,
          price: true,
          unit: true,
          imageUrl: true,
          available: true,
          onlineHighlight: true,
          modifierGroups: {
            where: { active: true },
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              name: true,
              required: true,
              minSelect: true,
              maxSelect: true,
              modifiers: {
                where: { active: true },
                orderBy: { sortOrder: "asc" },
                select: { id: true, name: true, priceDelta: true },
              },
            },
          },
        },
      },
    },
  });

  return categories.map((category) => ({
    id: category.id,
    name: category.name,
    products: category.products.map(({ onlineHighlight, price, modifierGroups, ...product }) => ({
      ...product,
      price: price.toString(),
      highlight: onlineHighlight,
      modifierGroups: modifierGroups.map((group) => ({
        ...group,
        modifiers: group.modifiers.map((modifier) => ({
          ...modifier,
          priceDelta: modifier.priceDelta.toString(),
        })),
      })),
    })),
  }));
}
