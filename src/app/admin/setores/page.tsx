import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentRestaurant } from "@/application/restaurant/get-current-restaurant";
import { CheckboxField, TextField } from "@/components/form/field";
import { SubmitButton } from "@/components/form/submit-button";
import { PageHeader } from "@/components/ui/card";
import { SortableList } from "@/components/ui/sortable-list";
import { StatusBadge } from "@/components/ui/status-badge";
import { createSector, reorderSectors } from "./actions";

export default async function SetoresPage() {
  const restaurant = await getCurrentRestaurant();
  const sectors = await prisma.productionSector.findMany({
    where: { restaurantId: restaurant.id },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Setores de produção"
        subtitle="Cozinha, Parrilla, Bar, Caixa, Sem impressão etc. Arraste ou use as setas para mudar a ordem."
      />

      <SortableList
        ariaLabel="Setores de produção"
        emptyMessage="Nenhum setor cadastrado ainda."
        onReorder={reorderSectors}
        items={sectors.map((sector) => ({
          id: sector.id,
          label: sector.name,
          content: (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-semibold text-ink">{sector.name}</span>
              <StatusBadge tone={sector.hasPrinting ? "free" : "muted"}>
                {sector.hasPrinting ? "Imprime" : "Sem impressão"}
              </StatusBadge>
              <StatusBadge tone={sector.active ? "free" : "muted"}>
                {sector.active ? "Ativo" : "Inativo"}
              </StatusBadge>
              <Link
                href={`/admin/setores/${sector.id}/editar`}
                className="ml-auto text-sm font-medium text-wine underline"
              >
                Editar
              </Link>
            </div>
          ),
        }))}
      />

      <div className="border-t border-line pt-6">
        <h2 className="mb-3 text-base font-semibold text-ink">Novo setor</h2>
        <form action={createSector} className="flex max-w-sm flex-col gap-4">
          <TextField label="Nome" name="name" required maxLength={80} />
          <CheckboxField label="Gera impressão" name="hasPrinting" defaultChecked />
          <CheckboxField label="Ativo" name="active" defaultChecked />
          <SubmitButton>Criar setor</SubmitButton>
        </form>
      </div>
    </div>
  );
}
