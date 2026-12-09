import "server-only";
import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { getPublicMenu } from "@/application/menu/get-public-menu";
import { getStoreInfo } from "@/application/menu/get-store-settings";
import { getCurrentRestaurant } from "@/application/restaurant/get-current-restaurant";
import { orderTotal, priceCart } from "@/domain/menu/cart";
import { checkoutSchema, isCash, type CheckoutInput } from "@/domain/menu/checkout";
import { formatBRL, toDecimal } from "@/lib/money";
import { restaurantOnlineOrdersChannel } from "@/lib/realtime/channels";
import { publishChange } from "@/lib/realtime/publish";
import { runAfterResponse } from "@/lib/run-after-response";
import { prisma } from "@/lib/prisma";

/** Erro com mensagem pensada para o cliente. */
export class OnlineOrderError extends Error {}

// Freio contra abuso de um formulário sem login. Generoso para cliente de
// verdade, curto para um script.
export const PHONE_LIMIT = { orders: 3, minutes: 10 };
export const IP_LIMIT = { orders: 10, minutes: 60 };

async function assertWithinLimits(customerPhone: string, ipHash: string | null) {
  const since = (minutes: number) => new Date(Date.now() - minutes * 60_000);
  const [byPhone, byIp] = await Promise.all([
    prisma.onlineOrder.count({
      where: { customerPhone, createdAt: { gte: since(PHONE_LIMIT.minutes) } },
    }),
    ipHash
      ? prisma.onlineOrder.count({
          where: { ipHash, createdAt: { gte: since(IP_LIMIT.minutes) } },
        })
      : 0,
  ]);
  if (byPhone >= PHONE_LIMIT.orders || byIp >= IP_LIMIT.orders) {
    throw new OnlineOrderError(
      "Recebemos vários pedidos seguidos. Aguarde alguns minutos ou fale com a gente no WhatsApp.",
    );
  }
}

function isRetryableConflict(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return ["P2002", "P2034", "P2028"].includes(error.code);
  }
  return (
    error instanceof Prisma.PrismaClientUnknownRequestError &&
    /could not serialize|deadlock detected/i.test(error.message)
  );
}

export async function createOnlineOrder(
  input: CheckoutInput,
  { ipHash = null }: { ipHash?: string | null } = {},
): Promise<{ trackingToken: string }> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    throw new OnlineOrderError(parsed.error.issues[0]?.message ?? "Confira os dados do pedido.");
  }
  const data = parsed.data;

  // Reenvio do mesmo pedido (duplo toque, rede instável) devolve o original.
  const findExisting = () =>
    prisma.onlineOrder.findUnique({
      where: { idempotencyKey: data.idempotencyKey },
      select: { trackingToken: true },
    });
  const existing = await findExisting();
  if (existing) return existing;

  const [restaurant, store, menu] = await Promise.all([
    getCurrentRestaurant(),
    getStoreInfo(),
    getPublicMenu(),
  ]);
  if (!store.acceptingOrders) {
    throw new OnlineOrderError("Não estamos recebendo pedidos pelo site agora.");
  }
  if (data.fulfillment === "DELIVERY" && !store.deliveryEnabled) {
    throw new OnlineOrderError("A entrega não está disponível agora. Escolha retirar na loja.");
  }
  const paymentMethod = store.paymentMethods.find((m) => m.id === data.paymentMethodId);
  if (!paymentMethod) throw new OnlineOrderError("Escolha a forma de pagamento.");

  const cart = priceCart(menu, data.items);
  if (cart.problems[0]) throw new OnlineOrderError(cart.problems[0].message);
  if (toDecimal(cart.subtotal).lessThan(store.minOrderAmount)) {
    throw new OnlineOrderError(`O pedido mínimo é ${formatBRL(store.minOrderAmount)}.`);
  }

  const deliveryFee = data.fulfillment === "DELIVERY" ? store.deliveryFee : "0.00";
  const total = orderTotal(cart.subtotal, deliveryFee);
  if (total !== data.expectedTotal) {
    throw new OnlineOrderError(
      "Os valores do cardápio mudaram. Atualize a página e confira o total.",
    );
  }

  const changeFor = isCash(paymentMethod.name) && data.changeFor ? data.changeFor : null;
  if (changeFor && toDecimal(changeFor).lessThan(total)) {
    throw new OnlineOrderError("O valor para troco precisa ser maior que o total do pedido.");
  }

  await assertWithinLimits(data.customerPhone, ipHash);

  const create = () =>
    prisma.$transaction(
      async (tx) => {
        const last = await tx.onlineOrder.findFirst({
          where: { restaurantId: restaurant.id },
          orderBy: { number: "desc" },
          select: { number: true },
        });
        return tx.onlineOrder.create({
          data: {
            restaurantId: restaurant.id,
            number: (last?.number ?? 0) + 1,
            trackingToken: randomBytes(24).toString("base64url"),
            idempotencyKey: data.idempotencyKey,
            fulfillment: data.fulfillment,
            customerName: data.customerName,
            customerPhone: data.customerPhone,
            customerEmail: data.customerEmail || null,
            street: data.address?.street,
            streetNumber: data.address?.streetNumber,
            complement: data.address?.complement || null,
            neighborhood: data.address?.neighborhood,
            reference: data.address?.reference || null,
            paymentMethodName: paymentMethod.name,
            changeFor,
            notes: data.notes || null,
            subtotalAmount: cart.subtotal,
            deliveryFeeAmount: deliveryFee,
            totalAmount: total,
            ipHash,
            statusEvents: { create: { status: "RECEIVED" } },
            items: {
              create: cart.lines.map((line, position) => ({
                productId: line.productId,
                productNameAtOrder: line.product.name,
                unitPrice: line.product.price,
                quantity: line.quantity,
                notes: line.notes || null,
                position,
                modifiers: {
                  create: line.modifiers.map((modifier) => ({
                    modifierId: modifier.id,
                    modifierNameAtOrder: modifier.name,
                    priceDeltaAtOrder: modifier.priceDelta,
                  })),
                },
              })),
            },
          },
          select: { trackingToken: true },
        });
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 5000,
        timeout: 15000,
      },
    );

  for (let attempt = 1; ; attempt++) {
    try {
      const created = await create();
      await runAfterResponse(() =>
        publishChange([restaurantOnlineOrdersChannel(restaurant.id)], "online_order.created"),
      );
      return created;
    } catch (error) {
      if (!isRetryableConflict(error)) throw error;
      const duplicate = await findExisting();
      if (duplicate) return duplicate;
      if (attempt >= 3) throw error;
    }
  }
}
