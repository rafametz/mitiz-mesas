"use client";

import { useActionState, useEffect } from "react";
import { CheckboxField, TextAreaField, TextField } from "@/components/form/field";
import { MoneyField } from "@/components/form/money-field";
import { SubmitButton } from "@/components/form/submit-button";
import { useToast } from "@/components/ui/toast";
import { saveStoreSettings, type SettingsFormState } from "./actions";

export type SettingsDefaults = {
  acceptingOrders: boolean;
  deliveryEnabled: boolean;
  whatsapp: string;
  deliveryFee: string;
  minOrderAmount: string;
  notice: string;
};

const initialState: SettingsFormState = { error: null };

export function SettingsForm({ defaults }: { defaults: SettingsDefaults }) {
  const { showToast } = useToast();
  const [state, formAction] = useActionState(saveStoreSettings, initialState);

  useEffect(() => {
    if (state.success) showToast("Configurações salvas.");
  }, [state, showToast]);

  return (
    // `key` remonta com os valores salvos (o React limpa campos não
    // controlados depois de uma ação).
    <form key={JSON.stringify(defaults)} action={formAction} className="flex flex-col gap-4">
      <CheckboxField
        label="Receber pedidos pelo cardápio online"
        name="acceptingOrders"
        defaultChecked={defaults.acceptingOrders}
      />
      <TextField
        label="WhatsApp que recebe os pedidos"
        name="whatsapp"
        type="tel"
        defaultValue={defaults.whatsapp}
        hint="Com DDD, só o número da loja."
        required
      />
      <CheckboxField
        label="Fazemos entrega"
        name="deliveryEnabled"
        defaultChecked={defaults.deliveryEnabled}
      />
      <MoneyField label="Taxa de entrega" name="deliveryFee" defaultValue={defaults.deliveryFee} />
      <MoneyField
        label="Pedido mínimo"
        name="minOrderAmount"
        defaultValue={defaults.minOrderAmount}
        hint="Zero para não exigir mínimo."
      />
      <TextAreaField
        label="Aviso no topo do cardápio"
        name="notice"
        defaultValue={defaults.notice}
        maxLength={200}
        hint="Ex.: horário de entrega. Deixe vazio para não mostrar."
      />
      {state.error && (
        <p role="alert" className="text-sm text-wine">
          {state.error}
        </p>
      )}
      <SubmitButton pendingLabel="Salvando...">Salvar</SubmitButton>
    </form>
  );
}
