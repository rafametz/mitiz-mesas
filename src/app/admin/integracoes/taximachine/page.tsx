import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  getIntegrationSetting,
  MAX_DISPATCH_DELAY_MINUTES,
} from "@/application/integrations/integration-settings";
import { missingTaxiMachineSettings } from "@/application/integrations/taximachine/config";
import { getCurrentRestaurant } from "@/application/restaurant/get-current-restaurant";
import { Card, PageHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { DelayForm, TestConnection, ToggleForm } from "./controls";

export default async function TaxiMachinePage() {
  const restaurant = await getCurrentRestaurant();
  const { enabled, dispatchDelayMinutes } = await getIntegrationSetting(
    restaurant.id,
    "TAXIMACHINE",
  );
  const missing = missingTaxiMachineSettings();

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <Link
        href="/admin/integracoes"
        className="flex h-11 items-center gap-1 self-start text-sm font-semibold text-wine"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Integrações
      </Link>
      <PageHeader
        title="TaxiMachine"
        subtitle="Agenda o motoboy automaticamente quando um pedido online de entrega é aceito."
      />

      <Card className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold text-ink">Situação</h2>
          <StatusBadge tone={enabled ? "free" : "muted"}>
            {enabled ? "Ativa" : "Inativa"}
          </StatusBadge>
        </div>
        <p className="text-sm text-muted">
          {enabled
            ? "Ao aceitar um pedido de entrega, o motoboy é agendado sozinho pelo tempo abaixo. No card do pedido dá para chamar na hora. Se a chamada falhar, o pedido segue normalmente e o card mostra o motivo com um botão para tentar de novo."
            : "Desativada: os pedidos funcionam normalmente e nada é enviado ao motoboy."}
        </p>
        <ToggleForm enabled={enabled} />
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="font-semibold text-ink">Agendamento</h2>
        <DelayForm minutes={dispatchDelayMinutes} max={MAX_DISPATCH_DELAY_MINUTES} />
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="font-semibold text-ink">Conexão</h2>
        {missing.length === 0 ? (
          <p className="text-sm text-muted">Credenciais configuradas no servidor.</p>
        ) : (
          <div role="alert" className="text-sm text-wine">
            <p className="font-medium">Faltam variáveis de ambiente no servidor:</p>
            <ul className="mt-1 list-disc pl-5">
              {missing.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </div>
        )}
        <TestConnection />
        <p className="text-xs text-muted">
          O teste só consulta a conta. Nenhuma corrida é aberta e nada é cobrado.
        </p>
      </Card>

      <Card className="flex flex-col gap-2">
        <h2 className="font-semibold text-ink">Regras de cobrança</h2>
        <ul className="list-disc pl-5 text-sm text-ink">
          <li>Dinheiro: o motoboy cobra o total do pedido (com a entrega) e retorna.</li>
          <li>Cartão: leva a maquininha, cobra o total e retorna com ela.</li>
          <li>Pix: já está pago, valor a cobrar 0 e sem retorno.</li>
          <li>Outras formas: cobra o total e retorna.</li>
        </ul>
      </Card>
    </div>
  );
}
