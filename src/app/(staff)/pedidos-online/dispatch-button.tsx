"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import type { OnlineOrderActionState } from "./actions";

// "Saiu para entrega": antes de marcar, pergunta se a equipe quer avisar o
// cliente pelo WhatsApp. Em qualquer resposta o status é marcado; só "Sim"
// abre o aplicativo com a mensagem pronta (a pessoa só toca em enviar).
export function DispatchButton({
  action,
  label,
  notifyUrl,
  customerName,
}: {
  action: () => Promise<OnlineOrderActionState>;
  label: string;
  notifyUrl: string;
  customerName: string;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { showToast } = useToast();

  function confirm(notify: boolean) {
    setOpen(false);
    setError(null);
    // O navegador só deixa abrir o aplicativo logo após o toque, antes de
    // qualquer espera. Por isso abre aqui, e a gravação do status vem em seguida.
    if (notify) window.location.href = notifyUrl;
    startTransition(async () => {
      try {
        const result = await action();
        if (result.error) setError(result.error);
        else showToast("Status atualizado.");
      } catch {
        setError("Sem conexão. Confira a internet e tente novamente.");
      }
    });
  }

  return (
    <div className="flex flex-1 flex-col gap-1">
      <Button className="w-full" onClick={() => setOpen(true)} disabled={isPending}>
        {isPending ? "Salvando..." : label}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-wine">
          {error}
        </p>
      )}
      <ConfirmDialog
        open={open}
        title="Avisar o cliente?"
        description={`Abrir o WhatsApp com a mensagem pronta para ${customerName} saber que o pedido saiu para entrega. Você só precisa tocar em enviar.`}
        cancelLabel="Voltar"
        onCancel={() => setOpen(false)}
        confirmSlot={
          <>
            <Button variant="outline" onClick={() => confirm(false)}>
              Não avisar
            </Button>
            <Button onClick={() => confirm(true)}>Sim, avisar</Button>
          </>
        }
      />
    </div>
  );
}
