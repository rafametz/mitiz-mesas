import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { buildOrderMessage, whatsappUrl } from "@/domain/menu/whatsapp-message";
import { formatBRL } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { WhatsappButton } from "./whatsapp-button";

export const dynamic = "force-dynamic";
// Endereço pessoal do pedido: fora de buscadores.
export const metadata: Metadata = { robots: { index: false, follow: false } };

// Quem tem o token vê o pedido. A tela mostra o mínimo; nome, telefone e
// endereço só vão dentro da mensagem que o próprio cliente envia.
export default async function PedidoPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const order = await prisma.onlineOrder.findUnique({
    where: { trackingToken: token },
    include: {
      items: { orderBy: { position: "asc" }, include: { modifiers: true } },
      restaurant: { select: { onlineStoreSettings: { select: { whatsappNumber: true } } } },
    },
  });
  if (!order) redirect("/cardapio");

  const number = order.restaurant.onlineStoreSettings?.whatsappNumber;
  const message = buildOrderMessage({
    ...order,
    changeFor: order.changeFor?.toFixed(2) ?? null,
    subtotalAmount: order.subtotalAmount.toFixed(2),
    deliveryFeeAmount: order.deliveryFeeAmount.toFixed(2),
    totalAmount: order.totalAmount.toFixed(2),
    items: order.items.map((item) => ({
      ...item,
      unitPrice: item.unitPrice.toFixed(2),
      modifiers: item.modifiers.map((m) => ({
        ...m,
        priceDeltaAtOrder: m.priceDeltaAtOrder.toFixed(2),
      })),
    })),
  });

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-6">
      <h1 className="text-2xl font-semibold text-ink">Pedido #{order.number}</h1>
      <p className="text-muted">
        Falta um passo: envie a mensagem no WhatsApp. O pedido só é confirmado quando a gente
        responder.
      </p>
      {number ? (
        <WhatsappButton url={whatsappUrl(number, message)} orderToken={token} />
      ) : (
        <p role="alert" className="font-medium text-wine">
          Fale com a loja e informe o número do pedido.
        </p>
      )}

      <Card>
        <ul className="flex flex-col gap-2">
          {order.items.map((item) => (
            <li key={item.id}>
              <p className="font-semibold text-ink">
                {item.quantity}x {item.productNameAtOrder}
              </p>
              {item.modifiers.map((m) => (
                <p key={m.id} className="text-sm text-muted">
                  + {m.modifierNameAtOrder}
                </p>
              ))}
            </li>
          ))}
        </ul>
        <p className="tabular mt-3 flex justify-between border-t border-line pt-3 text-lg font-semibold text-ink">
          <span>Total</span>
          <span>{formatBRL(order.totalAmount)}</span>
        </p>
        <p className="text-sm text-muted">
          {order.fulfillment === "DELIVERY" ? "Entrega" : "Retirada na loja"} ·{" "}
          {order.paymentMethodName}
        </p>
      </Card>

      <Button href="/cardapio" variant="outline">
        Voltar ao cardápio
      </Button>
    </main>
  );
}
