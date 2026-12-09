import { Bike, TriangleAlert } from "lucide-react";
import { OrderActionButton } from "./order-action-button";
import { dispatchCourierAction } from "./actions";

// Situação do motoboy no card de um pedido de entrega já aceito. Só aparece
// com a integração ligada (ou se o motoboy já foi chamado antes).
export function CourierSection({
  orderId,
  enabled,
  requestId,
  error,
}: {
  orderId: string;
  enabled: boolean;
  requestId: string | null;
  error: string | null;
}) {
  if (requestId) {
    return (
      <p className="flex items-center gap-2 rounded-control-sm bg-free/10 px-3 py-2 text-sm font-medium text-free-dark">
        <Bike className="h-4 w-4 shrink-0" aria-hidden="true" />
        Motoboy chamado · nº {requestId}
      </p>
    );
  }
  if (!enabled) return null;

  return (
    <div className="flex flex-col gap-2">
      {error && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-control-sm bg-wine/10 px-3 py-2 text-sm font-medium text-wine"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
      <OrderActionButton
        action={dispatchCourierAction.bind(null, orderId)}
        label={error ? "Tentar chamar o motoboy de novo" : "Chamar motoboy"}
        pendingLabel="Chamando..."
        successMessage="Motoboy chamado."
      />
    </div>
  );
}
