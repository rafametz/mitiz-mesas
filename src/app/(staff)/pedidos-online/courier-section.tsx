import { Bike, Clock, TriangleAlert } from "lucide-react";
import { formatTime } from "@/lib/datetime";
import { OrderActionButton } from "./order-action-button";
import { dispatchCourierAction } from "./actions";

// Situação do motoboy no card de um pedido de entrega já aceito. Só aparece
// com a integração ligada (ou se o motoboy já foi chamado antes).
//  - agendado: mostra o horário e oferece "Chamar motoboy agora";
//  - chamado: só informa;
//  - sem chamada (falhou ou integração ligada depois): botão para chamar.
export function CourierSection({
  orderId,
  enabled,
  requestId,
  scheduledFor,
  now,
  error,
}: {
  orderId: string;
  enabled: boolean;
  requestId: string | null;
  scheduledFor: Date | null;
  now: Date;
  error: string | null;
}) {
  const scheduled = requestId && scheduledFor && scheduledFor > now;

  if (requestId && !scheduled) {
    return (
      <p className="flex items-center gap-2 rounded-control-sm bg-free/10 px-3 py-2 text-sm font-medium text-free-dark">
        <Bike className="h-4 w-4 shrink-0" aria-hidden="true" />
        Motoboy chamado · nº {requestId}
      </p>
    );
  }
  if (!requestId && !enabled) return null;

  return (
    <div className="flex flex-col gap-2">
      {scheduled && (
        <p className="flex items-center gap-2 rounded-control-sm bg-gold/10 px-3 py-2 text-sm font-medium text-ink">
          <Clock className="h-4 w-4 shrink-0 text-gold-dark" aria-hidden="true" />
          Motoboy agendado para {formatTime(scheduledFor)} · nº {requestId}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-control-sm bg-wine/10 px-3 py-2 text-sm font-medium text-wine"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
      {enabled && (
        <OrderActionButton
          action={dispatchCourierAction.bind(null, orderId)}
          label={scheduled || !error ? "Chamar motoboy agora" : "Tentar chamar o motoboy de novo"}
          pendingLabel="Chamando..."
          successMessage="Motoboy chamado."
          variant={scheduled ? "outline" : "primary"}
        />
      )}
    </div>
  );
}
