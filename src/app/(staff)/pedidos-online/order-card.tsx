import Link from "next/link";
import type { OnlineOrderStatus, Prisma } from "@prisma/client";
import { ReasonConfirmForm } from "@/components/form/reason-confirm-form";
import { buttonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusBadge, type StatusBadgeTone } from "@/components/ui/status-badge";
import { formatPhone } from "@/domain/menu/checkout";
import {
  formatDeliveryAddress,
  nextOnlineOrderStep,
  ONLINE_ORDER_STATUS_LABELS,
} from "@/domain/menu/online-order-flow";
import { formatTime } from "@/lib/datetime";
import { formatBRL } from "@/lib/money";
import { acceptAction, advanceAction, rejectAction } from "./actions";
import { OrderActionButton } from "./order-action-button";

export type OnlineOrderWithItems = Prisma.OnlineOrderGetPayload<{
  include: { items: { include: { modifiers: true } } };
}>;

const TONE: Record<OnlineOrderStatus, StatusBadgeTone> = {
  RECEIVED: "wine",
  ACCEPTED: "gold",
  IN_PREPARATION: "gold",
  READY: "free",
  OUT_FOR_DELIVERY: "gold",
  COMPLETED: "muted",
  REJECTED: "muted",
  CANCELLED: "muted",
};

export function OrderCard({ order }: { order: OnlineOrderWithItems }) {
  const delivery = order.fulfillment === "DELIVERY";
  const address = formatDeliveryAddress(order);
  const step = nextOnlineOrderStep(order.status, order.fulfillment);

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold text-ink">
            #{order.number} · {delivery ? "Entrega" : "Retirada"}
          </h3>
          <p className="text-sm text-muted">Recebido às {formatTime(order.createdAt)}</p>
        </div>
        <StatusBadge tone={TONE[order.status]}>
          {ONLINE_ORDER_STATUS_LABELS[order.status]}
        </StatusBadge>
      </div>

      <div className="text-sm">
        <p className="font-semibold text-ink">{order.customerName}</p>
        <p className="text-ink">{formatPhone(order.customerPhone)}</p>
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          {/* whatsapp:// abre direto o aplicativo, sem abrir aba. O nome do alvo
              faz os cliques seguintes reaproveitarem a mesma aba do WhatsApp Web. */}
          <a
            href={`whatsapp://send?phone=55${order.customerPhone}`}
            className="text-wine underline underline-offset-2"
          >
            Abrir no aplicativo
          </a>
          <a
            href={`https://web.whatsapp.com/send?phone=55${order.customerPhone}`}
            target="mitiz-whatsapp"
            className="text-wine underline underline-offset-2"
          >
            Abrir no WhatsApp Web
          </a>
        </p>
        {address && <p className="mt-1 text-ink">{address}</p>}
      </div>

      <ul className="flex flex-col gap-1.5 border-y border-line py-3 text-sm">
        {order.items.map((item) => (
          <li key={item.id}>
            <p className="font-medium text-ink">
              {item.quantity}x {item.productNameAtOrder}
            </p>
            {item.modifiers.length > 0 && (
              <p className="text-muted">
                {item.modifiers.map((modifier) => modifier.modifierNameAtOrder).join(", ")}
              </p>
            )}
            {item.notes && <p className="font-medium text-gold-dark">Obs: {item.notes}</p>}
          </li>
        ))}
      </ul>

      {order.notes && <p className="text-sm font-medium text-gold-dark">Obs: {order.notes}</p>}

      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-muted">
          {order.paymentMethodName}
          {order.changeFor && ` · troco para ${formatBRL(order.changeFor)}`}
          {order.deliveryFeeAmount.greaterThan(0) &&
            ` · entrega ${formatBRL(order.deliveryFeeAmount)}`}
        </span>
        <span className="tabular shrink-0 text-lg font-semibold text-ink">
          {formatBRL(order.totalAmount)}
        </span>
      </div>

      {order.rejectionReason && (
        <p className="text-sm text-muted">Motivo da recusa: {order.rejectionReason}</p>
      )}

      {order.status === "RECEIVED" && (
        <div className="flex items-start gap-2">
          <ReasonConfirmForm
            action={rejectAction.bind(null, order.id)}
            triggerLabel="Recusar"
            dialogTitle={`Recusar pedido #${order.number}`}
            itemLabel="Avise o cliente pelo WhatsApp"
            pendingLabel="Recusando..."
            successMessage="Pedido recusado."
            triggerClassName={buttonClassName({ variant: "danger" })}
          />
          <OrderActionButton
            action={acceptAction.bind(null, order.id)}
            label="Aceitar e enviar para a cozinha"
            pendingLabel="Enviando..."
            successMessage="Pedido aceito e enviado para a cozinha."
          />
        </div>
      )}

      {step && (
        <OrderActionButton
          action={advanceAction.bind(null, order.id, order.status)}
          label={step.label}
          pendingLabel="Salvando..."
          successMessage="Status atualizado."
        />
      )}

      {order.serviceSessionId && (
        <Link
          href={`/retiradas/${order.serviceSessionId}`}
          className="text-center text-sm font-medium text-wine underline underline-offset-2"
        >
          Abrir comanda para receber o pagamento
        </Link>
      )}
    </Card>
  );
}
