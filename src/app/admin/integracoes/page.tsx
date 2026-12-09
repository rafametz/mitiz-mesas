import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { getCurrentRestaurant } from "@/application/restaurant/get-current-restaurant";
import { PageHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { INTEGRATION_PROVIDERS } from "@/domain/integrations/providers";
import { prisma } from "@/lib/prisma";

export default async function IntegracoesPage() {
  const restaurant = await getCurrentRestaurant();
  const settings = await prisma.integrationSetting.findMany({
    where: { restaurantId: restaurant.id },
    select: { provider: true, enabled: true },
  });
  const enabledByProvider = new Map(settings.map((setting) => [setting.provider, setting.enabled]));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Integrações"
        subtitle="Conexões com sistemas externos. Cada uma pode ser ligada ou desligada."
      />
      <ul aria-label="Integrações" className="flex flex-col gap-2">
        {INTEGRATION_PROVIDERS.map((provider) => {
          const enabled = enabledByProvider.get(provider.id) ?? false;
          return (
            <li key={provider.id}>
              <Link
                href={`/admin/integracoes/${provider.slug}`}
                className="flex min-h-14 items-center gap-3 rounded-card border border-line bg-surface p-3 transition-colors hover:bg-ink/5"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">{provider.name}</p>
                  <p className="text-sm text-muted">{provider.description}</p>
                </div>
                <StatusBadge tone={enabled ? "free" : "muted"}>
                  {enabled ? "Ativa" : "Inativa"}
                </StatusBadge>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
