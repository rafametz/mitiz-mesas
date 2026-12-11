import "server-only";
import type { CourierRequestBody } from "@/domain/delivery/courier-request";
import type { TaxiMachineConfig } from "./config";

// `ambiguous` = não dá para saber se a corrida foi criada (tempo esgotado,
// falha de rede ou erro 5xx). A API não tem chave de idempotência, então
// nesses casos a equipe confere no painel antes de tentar de novo.
export class CourierApiError extends Error {
  constructor(
    message: string,
    readonly ambiguous: boolean,
  ) {
    super(message);
  }
}

const TIMEOUT_MS = 15_000;

function authHeaders(config: TaxiMachineConfig): Record<string, string> {
  return {
    "api-key": config.apiKey,
    Authorization: `Basic ${Buffer.from(`${config.user}:${config.password}`).toString("base64")}`,
    Accept: "application/json",
    "Content-Type": "application/json",
  };
}

type ApiJson = {
  success?: boolean;
  message?: string;
  errors?: { code?: number | string; message?: string }[];
  response?: { id_mch?: string | number };
  data?: Record<string, unknown>;
};

async function call(
  config: TaxiMachineConfig,
  method: "GET" | "POST",
  url: string,
  body?: unknown,
): Promise<{ status: number; json: ApiJson }> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: authHeaders(config),
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    throw new CourierApiError(
      "Sem resposta do sistema do motoboy (tempo esgotado ou sem conexão).",
      true,
    );
  }
  const text = await response.text();
  let json: ApiJson = {};
  try {
    json = JSON.parse(text) as ApiJson;
  } catch {
    // Corpo que não é JSON (ex.: 403 em texto puro) fica como erro genérico.
  }
  return { status: response.status, json };
}

function describeFailure(status: number, json: ApiJson): CourierApiError {
  const detail = json.errors?.[0]?.message ?? json.message;
  if (status === 401 || status === 403) {
    return new CourierApiError(
      "O sistema do motoboy recusou as credenciais. Confira a chave e o login.",
      false,
    );
  }
  if (status === 429) {
    return new CourierApiError(
      "Muitas chamadas seguidas ao sistema do motoboy. Aguarde um instante.",
      false,
    );
  }
  if (status >= 500) {
    return new CourierApiError("O sistema do motoboy falhou ao responder.", true);
  }
  return new CourierApiError(
    detail
      ? `O sistema do motoboy recusou: ${detail}`
      : "O sistema do motoboy recusou a solicitação.",
    false,
  );
}

/** Abre a solicitação de entrega. Devolve o identificador do motoboy (id_mch). */
export async function openDelivery(
  config: TaxiMachineConfig,
  body: CourierRequestBody,
): Promise<string> {
  const { status, json } = await call(config, "POST", `${config.baseUrlV1}/abrirSolicitacao`, body);
  const id = json.response?.id_mch;
  if (status === 200 && json.success && id !== undefined && id !== null && String(id) !== "") {
    return String(id);
  }
  // 200 sem identificador: a resposta veio estranha e a corrida pode existir.
  if (status === 200) {
    throw new CourierApiError("Resposta inesperada do sistema do motoboy.", true);
  }
  throw describeFailure(status, json);
}

/** Cancela uma solicitação programada que ainda não virou corrida. */
export async function cancelScheduledDelivery(
  config: TaxiMachineConfig,
  requestId: string,
): Promise<void> {
  const { status, json } = await call(
    config,
    "POST",
    `${config.baseUrlV2}/entregas/programadas/${encodeURIComponent(requestId)}/cancelar`,
  );
  if (status === 200 && json.success) return;
  if (status === 200 || status >= 500) {
    throw new CourierApiError("Não deu para confirmar o cancelamento do agendamento.", true);
  }
  throw describeFailure(status, json);
}

export type CompanyInfo = { name: string; active: boolean; lat?: number; lng?: number };

/** Consulta só de leitura: valida credenciais e devolve dados da conta. */
export async function getCompany(config: TaxiMachineConfig): Promise<CompanyInfo> {
  const { status, json } = await call(config, "GET", `${config.baseUrlV2}/empresas`);
  if (status !== 200 || !json.success || !json.data) throw describeFailure(status, json);
  const data = json.data as { nome?: string; status_empresa?: string; lat?: string; lng?: string };
  const lat = Number(data.lat);
  const lng = Number(data.lng);
  return {
    name: data.nome ?? "Conta sem nome",
    active: data.status_empresa === "A",
    ...(Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 ? { lat, lng } : {}),
  };
}

let cachedCoordinates: { at: number; lat: number; lng: number } | null = null;

/** Coordenadas da loja na conta (guardadas por 1h para não consultar a cada pedido). */
export async function getStoreCoordinates(
  config: TaxiMachineConfig,
): Promise<{ lat: number; lng: number } | null> {
  if (cachedCoordinates && Date.now() - cachedCoordinates.at < 3600_000) return cachedCoordinates;
  try {
    const company = await getCompany(config);
    if (company.lat === undefined || company.lng === undefined) return null;
    cachedCoordinates = { at: Date.now(), lat: company.lat, lng: company.lng };
    return cachedCoordinates;
  } catch {
    return null;
  }
}
