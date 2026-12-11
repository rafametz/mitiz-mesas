"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/application/auth/get-current-user";
import {
  MAX_DISPATCH_DELAY_MINUTES,
  setDispatchDelay,
  setIntegrationEnabled,
} from "@/application/integrations/integration-settings";
import { getCompany } from "@/application/integrations/taximachine/client";
import {
  getTaxiMachineConfig,
  missingTaxiMachineSettings,
} from "@/application/integrations/taximachine/config";
import { getCurrentRestaurant } from "@/application/restaurant/get-current-restaurant";
import { PERMISSIONS } from "@/domain/auth/permissions";

export type ToggleState = { error: string | null };

export async function toggleTaxiMachine(
  enable: boolean,
  _previous: ToggleState,
): Promise<ToggleState> {
  const user = await requirePermission(PERMISSIONS.ADMIN_MANAGE);
  const restaurant = await getCurrentRestaurant();

  if (enable) {
    const missing = missingTaxiMachineSettings();
    if (missing.length > 0) {
      return { error: `Antes de ativar, preencha no servidor: ${missing.join(", ")}.` };
    }
  }
  await setIntegrationEnabled({
    restaurantId: restaurant.id,
    provider: "TAXIMACHINE",
    enabled: enable,
    userId: user.id,
  });
  revalidatePath("/admin/integracoes", "layout");
  return { error: null };
}

export type TestState = { ok: boolean; message: string } | null;

// Consulta só de leitura (lista a empresa da conta): confere chave, login e
// senha sem abrir nenhuma corrida.
export async function testTaxiMachine(): Promise<TestState> {
  await requirePermission(PERMISSIONS.ADMIN_MANAGE);
  const config = getTaxiMachineConfig();
  if (!config) {
    return {
      ok: false,
      message: `Faltam variáveis no servidor: ${missingTaxiMachineSettings().join(", ")}.`,
    };
  }
  try {
    const company = await getCompany(config);
    return {
      ok: company.active,
      message: company.active
        ? `Conexão ok. Conta: ${company.name}.`
        : `Conectou, mas a conta "${company.name}" não está ativa no sistema do motoboy.`,
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Não foi possível conectar.",
    };
  }
}

export type DelayState = { error: string | null; success?: boolean };

export async function saveDispatchDelay(
  _previous: DelayState,
  formData: FormData,
): Promise<DelayState> {
  const user = await requirePermission(PERMISSIONS.ADMIN_MANAGE);
  const restaurant = await getCurrentRestaurant();
  const raw = String(formData.get("minutes") ?? "").trim();
  const minutes = Number(raw);
  if (!raw || !Number.isInteger(minutes) || minutes < 0 || minutes > MAX_DISPATCH_DELAY_MINUTES) {
    return {
      error: `Informe um número inteiro de minutos entre 0 e ${MAX_DISPATCH_DELAY_MINUTES}.`,
    };
  }
  await setDispatchDelay({
    restaurantId: restaurant.id,
    provider: "TAXIMACHINE",
    minutes,
    userId: user.id,
  });
  revalidatePath("/admin/integracoes/taximachine");
  return { error: null, success: true };
}
