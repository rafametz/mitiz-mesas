import Link from "next/link";
import type { OnlineOrderStatus, Prisma } from "@prisma/client";
import { ReasonConfirmForm } from "@/components/form/reason-confirm-form";
import { buttonClassName } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusBadge, type StatusBadgeTone } from "@/components/ui/status-badge";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { formatPhone } from "@/domain/menu/checkout";
import {
  formatDeliveryAddress,
  nextOnlineOrderStep,
  ONLINE_ORDER_STATUS_LABELS,
} from "@/domain/menu/online-order-flow";
import {
  formatDuration,
  isOnlineOrderFinished,
  stageDurations,
  totalElapsedMs,
} from "@/domain/menu/online-order-timing";
import { buildDispatchedMessage, whatsappAppUrl } from "@/domain/menu/whatsapp-message";
import { formatTime } from "@/lib/datetime";
import { formatBRL } from "@/lib/money";
import { acceptAction, advanceAction, rejectAction } from "./actions";
import { CourierSection } from "./courier-section";
import { DispatchButton } from "./dispatch-button";
import { OrderActionButton } from "./order-action-button";
import { OrderTimer } from "./order-timer";

export type OnlineOrderWithItems = Prisma.OnlineOrderGetPayload<{
  include: { items: { include: { modifiers: true } }; statusEvents: true };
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

export function OrderCard({
  order,
  now,
  courierEnabled = false,
}: {
  order: OnlineOrderWithItems;
  now: Date;
  courierEnabled?: boolean;
}) {
  const finished = isOnlineOrderFinished(order.status);
  const stages = stageDurations(order.createdAt, order.statusEvents, now);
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

      {finished ? (
        <p className="text-sm text-muted">
          Tempo total:{" "}
          {formatDuration(totalElapsedMs(order.createdAt, order.status, order.statusEvents, now))}
        </p>
      ) : (
        <OrderTimer
          createdAt={order.createdAt.toISOString()}
          serverNow={now.toISOString()}
          status={order.status}
          fulfillment={order.fulfillment}
        />
      )}
      {stages.length > 1 && (
        <p className="text-xs text-muted">
          {stages.map((stage) => `${stage.label} ${formatDuration(stage.ms)}`).join(" · ")}
        </p>
      )}

      <div className="text-sm">
        <p className="font-semibold text-ink">{order.customerName}</p>
        {/* whatsapp:// abre direto a conversa no aplicativo, sem abrir aba. */}
        <a
          href={`whatsapp://send?phone=55${order.customerPhone}`}
          aria-label={`Abrir conversa no WhatsApp com ${order.customerName}`}
          className="inline-flex min-h-9 items-center gap-2 font-medium text-wine underline-offset-2 hover:underline"
        >
          <WhatsAppIcon />
          {formatPhone(order.customerPhone)}
        </a>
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

      {delivery && order.serviceSessionId && !finished && (
        <CourierSection
          orderId={order.id}
          enabled={courierEnabled}
          requestId={order.courierRequestId}
          scheduledFor={order.courierScheduledFor}
          now={now}
          error={order.courierError}
        />
      )}

      {step?.status === "OUT_FOR_DELIVERY" && (
        <DispatchButton
          action={advanceAction.bind(null, order.id, order.status)}
          label={step.label}
          customerName={order.customerName}
          notifyUrl={whatsappAppUrl(order.customerPhone, buildDispatchedMessage(order))}
        />
      )}

      {step && step.status !== "OUT_FOR_DELIVERY" && (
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
