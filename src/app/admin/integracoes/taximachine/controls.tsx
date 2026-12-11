"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { TextField } from "@/components/form/field";
import { SubmitButton } from "@/components/form/submit-button";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  saveDispatchDelay,
  testTaxiMachine,
  toggleTaxiMachine,
  type DelayState,
  type TestState,
  type ToggleState,
} from "./actions";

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

export function DelayForm({ minutes, max }: { minutes: number; max: number }) {
  const { showToast } = useToast();
  const [state, formAction, isPending] = useActionState(saveDispatchDelay, {
    error: null,
  } as DelayState);
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !isPending && state.success) showToast("Salvo com sucesso.");
    wasPending.current = isPending;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPending, state.success]);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <TextField
        label="Tempo até o motoboy chegar (minutos)"
        name="minutes"
        type="number"
        inputMode="numeric"
        min={0}
        max={max}
        step={1}
        required
        defaultValue={minutes}
        hint="Ao aceitar um pedido de entrega, o motoboy é agendado para daqui a esse tempo. Use 0 para chamar na hora."
      />
      {state.error && (
        <p role="alert" className="text-sm text-wine">
          {state.error}
        </p>
      )}
      <SubmitButton variant="outline" pendingLabel="Salvando...">
        Salvar tempo
      </SubmitButton>
    </form>
  );
}
