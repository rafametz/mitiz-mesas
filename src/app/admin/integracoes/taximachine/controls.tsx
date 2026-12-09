"use client";

import { useActionState, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { testTaxiMachine, toggleTaxiMachine, type TestState, type ToggleState } from "./actions";

export function ToggleForm({ enabled }: { enabled: boolean }) {
  const { showToast } = useToast();
  const [state, formAction, isPending] = useActionState(
    async (previous: ToggleState) => {
      const next = await toggleTaxiMachine(!enabled, previous);
      if (!next.error) showToast(enabled ? "Integração desativada." : "Integração ativada.");
      return next;
    },
    { error: null } as ToggleState,
  );

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <Button type="submit" variant={enabled ? "outline" : "primary"} disabled={isPending}>
        {isPending ? "Salvando..." : enabled ? "Desativar integração" : "Ativar integração"}
      </Button>
      {state.error && (
        <p role="alert" className="text-sm text-wine">
          {state.error}
        </p>
      )}
    </form>
  );
}

export function TestConnection() {
  const [result, setResult] = useState<TestState>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="outline"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            setResult(null);
            try {
              setResult(await testTaxiMachine());
            } catch {
              setResult({ ok: false, message: "Sem conexão. Tente novamente." });
            }
          })
        }
      >
        {isPending ? "Testando..." : "Testar conexão"}
      </Button>
      {result && (
        <p
          role={result.ok ? "status" : "alert"}
          className={`text-sm font-medium ${result.ok ? "text-free-dark" : "text-wine"}`}
        >
          {result.message}
        </p>
      )}
    </div>
  );
}
