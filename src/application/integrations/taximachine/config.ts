import "server-only";
import { parseStoreAddress, type CourierSetup } from "@/domain/delivery/courier-request";

// Credenciais e dados fixos da conta, só das variáveis de ambiente (servidor).
// Nada daqui vai para o navegador nem para o banco.
export type TaxiMachineConfig = {
  baseUrlV1: string;
  baseUrlV2: string;
  apiKey: string;
  user: string;
  password: string;
  setup: CourierSetup;
};

const REQUIRED = [
  "TAXIMACHINE_API_KEY",
  "TAXIMACHINE_USER",
  "TAXIMACHINE_PASSWORD",
  "TAXIMACHINE_EMPRESA_ID",
  "TAXIMACHINE_CATEGORIA_ID",
  "TAXIMACHINE_STORE_ADDRESS",
] as const;

/** Nomes (nunca valores) das variáveis que ainda estão vazias. */
export function missingTaxiMachineSettings(): string[] {
  const missing: string[] = REQUIRED.filter((name) => !process.env[name]?.trim());
  if (
    !missing.includes("TAXIMACHINE_STORE_ADDRESS") &&
    !parseStoreAddress(process.env.TAXIMACHINE_STORE_ADDRESS)
  ) {
    missing.push("TAXIMACHINE_STORE_ADDRESS (formato: Rua, número, bairro, cidade, UF)");
  }
  return missing;
}

export function getTaxiMachineConfig(): TaxiMachineConfig | null {
  if (missingTaxiMachineSettings().length > 0) return null;
  const env = process.env;
  const store = parseStoreAddress(env.TAXIMACHINE_STORE_ADDRESS)!;
  const baseUrlV1 = (
    env.TAXIMACHINE_BASE_URL?.trim() || "https://api.taximachine.com.br/api/integracao"
  ).replace(/\/+$/, "");

  return {
    baseUrlV1,
    baseUrlV2: baseUrlV1.replace(/\/api\/integracao$/, "/api/v2/integracao"),
    apiKey: env.TAXIMACHINE_API_KEY!.trim(),
    user: env.TAXIMACHINE_USER!.trim(),
    password: env.TAXIMACHINE_PASSWORD!,
    setup: {
      empresaId: Number(env.TAXIMACHINE_EMPRESA_ID),
      categoriaId: Number(env.TAXIMACHINE_CATEGORIA_ID),
      // A conta da MITIZ só tem a forma "R" liberada (consulta de 2026-12-09).
      formaPagamento: "R",
      store,
    },
  };
}
