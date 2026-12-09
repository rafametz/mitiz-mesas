"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { CheckboxField, TextAreaField } from "@/components/form/field";
import { SubmitButton } from "@/components/form/submit-button";
import { useToast } from "@/components/ui/toast";
import { saveMenuDetails, type MenuFormState } from "../actions";

const initialState: MenuFormState = { error: null };

export function DetailsForm({
  productId,
  description,
  onlineVisible,
  onlineHighlight,
}: {
  productId: string;
  description: string;
  onlineVisible: boolean;
  onlineHighlight: boolean;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [state, formAction, isPending] = useActionState(
    saveMenuDetails.bind(null, productId),
    initialState,
  );

  // Salvou: confirma e volta para a listagem do cardápio.
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !isPending && state.success) {
      showToast("Salvo com sucesso.");
      router.push("/admin/cardapio");
    }
    wasPending.current = isPending;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPending, state.success]);

  return (
    // `key` remonta o formulário quando o servidor devolve valores novos, já
    // que o React limpa campos não controlados depois de uma ação.
    <form
      key={`${description}|${onlineVisible}|${onlineHighlight}`}
      action={formAction}
      className="flex flex-col gap-4"
    >
      <TextAreaField
        label="Descrição"
        name="description"
        defaultValue={description}
        maxLength={400}
        hint="Ingredientes, tamanho, acompanhamentos. Até 400 caracteres."
      />
      <CheckboxField
        label="Publicar no cardápio online"
        name="onlineVisible"
        defaultChecked={onlineVisible}
      />
      <CheckboxField
        label="Destacar em Novidades"
        name="onlineHighlight"
        defaultChecked={onlineHighlight}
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
