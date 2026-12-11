"use client";

import { useState, useTransition } from "react";
import { Button, type ButtonVariant } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import type { OnlineOrderActionState } from "./actions";

// Ação de um toque (aceitar, avançar): trava enquanto envia e deixa o erro
// visível no próprio cartão.
export function OrderActionButton({
  action,
  label,
  pendingLabel,
  successMessage,
  variant = "primary",
}: {
  action: () => Promise<OnlineOrderActionState>;
  label: string;
  pendingLabel: string;
  successMessage: string;
  variant?: ButtonVariant;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { showToast } = useToast();

  function run() {
    startTransition(async () => {
      setError(null);
      try {
        const result = await action();
        if (result.error) setError(result.error);
        else showToast(successMessage);
      } catch {
        setError("Sem conexão. Confira a internet e tente novamente.");
      }
    });
  }

  return (
    <div className="flex flex-1 flex-col gap-1">
      <Button className="w-full" variant={variant} onClick={run} disabled={isPending}>
        {isPending ? pendingLabel : label}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-wine">
          {error}
        </p>
      )}
    </div>
  );
}
