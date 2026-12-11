import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cancelScheduledDelivery,
  CourierApiError,
  openDelivery,
} from "@/application/integrations/taximachine/client";
import type { TaxiMachineConfig } from "@/application/integrations/taximachine/config";
import { buildCourierRequest } from "@/domain/delivery/courier-request";

const config: TaxiMachineConfig = {
  baseUrlV1: "https://api.example.test/api/integracao",
  baseUrlV2: "https://api.example.test/api/v2/integracao",
  apiKey: "chave-teste",
  user: "usuario",
  password: "senha",
  setup: {
    empresaId: 1,
    categoriaId: 2,
    formaPagamento: "R",
    store: { endereco: "Rua A, 1", bairro: "B", cidade: "C", estado: "PR" },
  },
};

const body = buildCourierRequest(
  {
    number: 1,
    customerName: "Teste",
    customerPhone: "43999998888",
    street: "Rua X",
    streetNumber: "10",
    complement: null,
    neighborhood: "Centro",
    reference: null,
    paymentMethodName: "Pix",
    changeFor: null,
    totalAmount: "50.00",
  },
  config.setup,
);

function mockFetch(status: number, json: unknown) {
  const fn = vi.fn().mockResolvedValue(new Response(JSON.stringify(json), { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe("openDelivery", () => {
  it("devolve o id e envia a chave e o login", async () => {
    const fn = mockFetch(200, { success: true, response: { id_mch: "70171435" } });
    await expect(openDelivery(config, body)).resolves.toBe("70171435");
    const [url, init] = fn.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.example.test/api/integracao/abrirSolicitacao");
    const headers = init.headers as Record<string, string>;
    expect(headers["api-key"]).toBe("chave-teste");
    expect(headers.Authorization).toBe(`Basic ${Buffer.from("usuario:senha").toString("base64")}`);
  });

  it("recusa com mensagem da API: não é ambíguo", async () => {
    mockFetch(400, { success: false, errors: [{ code: 24, message: "Formato inválido" }] });
    await expect(openDelivery(config, body)).rejects.toMatchObject({
      ambiguous: false,
      message: expect.stringContaining("Formato inválido"),
    });
  });

  it("credencial recusada: não é ambíguo", async () => {
    mockFetch(401, {});
    await expect(openDelivery(config, body)).rejects.toMatchObject({ ambiguous: false });
  });

  it("erro 500 e resposta 200 sem id podem ter criado a corrida: ambíguo", async () => {
    mockFetch(500, {});
    await expect(openDelivery(config, body)).rejects.toMatchObject({ ambiguous: true });
    mockFetch(200, { success: true, response: {} });
    await expect(openDelivery(config, body)).rejects.toBeInstanceOf(CourierApiError);
  });

  it("falha de rede ou tempo esgotado: ambíguo", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));
    await expect(openDelivery(config, body)).rejects.toMatchObject({ ambiguous: true });
  });
});

describe("cancelScheduledDelivery", () => {
  it("cancela pela rota de programadas", async () => {
    const fn = mockFetch(200, { success: true, data: { id_mch_programada: "70172615" } });
    await expect(cancelScheduledDelivery(config, "70172615")).resolves.toBeUndefined();
    const [url, init] = fn.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      "https://api.example.test/api/v2/integracao/entregas/programadas/70172615/cancelar",
    );
    expect(init.method).toBe("POST");
  });

  it("recusa (ex.: já virou corrida): não é ambíguo", async () => {
    mockFetch(400, { success: false, errors: [{ message: "Programada não encontrada" }] });
    await expect(cancelScheduledDelivery(config, "1")).rejects.toMatchObject({ ambiguous: false });
  });

  it("sem resposta: ambíguo", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));
    await expect(cancelScheduledDelivery(config, "1")).rejects.toMatchObject({ ambiguous: true });
  });
});
