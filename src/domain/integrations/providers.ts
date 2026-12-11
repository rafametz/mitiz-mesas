// Integrações externas conhecidas. Para acrescentar outra, entra aqui e ganha
// a própria página em /admin/integracoes/<slug>.
export const INTEGRATION_PROVIDERS = [
  {
    id: "TAXIMACHINE",
    slug: "taximachine",
    name: "TaxiMachine",
    description: "Agenda o motoboy automaticamente ao aceitar um pedido online de entrega.",
  },
] as const;

export type IntegrationProviderId = (typeof INTEGRATION_PROVIDERS)[number]["id"];
