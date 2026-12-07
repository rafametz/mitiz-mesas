"use server";

// Única Server Action sem login do sistema: é o envio do pedido pelo cliente.
// Toda a validação está em createOnlineOrder. Qualquer ação nova aqui precisa
// entrar conscientemente na exceção de tests/unit/server-actions-guard.test.ts.
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { createOnlineOrder, OnlineOrderError } from "@/application/menu/create-online-order";
import type { CheckoutInput } from "@/domain/menu/checkout";

export type SendOrderResult = { error: string } | { trackingToken: string };

const GENERIC_ERROR = "Não foi possível enviar o pedido. Confira a internet e tente de novo.";

async function hashClientIp(): Promise<string | null> {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim();
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return ip && secret ? createHmac("sha256", secret).update(ip).digest("hex") : null;
}

export async function sendOnlineOrder(
  input: CheckoutInput,
  honeypot: string,
): Promise<SendOrderResult> {
  // Campo invisível: gente não preenche, robô de formulário preenche.
  if (honeypot) return { error: GENERIC_ERROR };

  try {
    return await createOnlineOrder(input, { ipHash: await hashClientIp() });
  } catch (error) {
    if (error instanceof OnlineOrderError) return { error: error.message };
    // Sem o objeto de erro inteiro: ele pode carregar dados do cliente.
    console.error(
      "[cardapio] falha ao gravar pedido",
      error instanceof Error ? error.name : "erro desconhecido",
    );
    return { error: GENERIC_ERROR };
  }
}
