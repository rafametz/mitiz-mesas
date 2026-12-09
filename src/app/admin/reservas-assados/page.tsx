import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentRestaurant } from "@/application/restaurant/get-current-restaurant";
import { CheckboxField, TextField } from "@/components/form/field";
import { SubmitButton } from "@/components/form/submit-button";
import { PageHeader } from "@/components/ui/card";
import { SortableList } from "@/components/ui/sortable-list";
import { StatusBadge } from "@/components/ui/status-badge";
import { createRoastProduct, reorderRoastProducts } from "./actions";

export default async function ReservasAssadosProdutosPage() {
  const restaurant = await getCurrentRestaurant();
  const products = await prisma.roastProduct.findMany({
    where: { restaurantId: restaurant.id },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Reservas de Assados"
        subtitle="Catálogo de produtos que podem ser reservados por dia. Arraste ou use as setas para mudar a ordem."
      />
      <Link
        href="/admin/reservas-assados/producao"
        className="text-sm font-medium text-wine underline underline-offset-2"
      >
        Configurar produção por dia →
      </Link>

      <SortableList
        ariaLabel="Produtos assados"
        emptyMessage="Nenhum produto assado cadastrado ainda."
        onReorder={reorderRoastProducts}
        items={products.map((product) => ({
          id: product.id,
          label: product.name,
          content: (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-semibold text-ink">{product.name}</span>
              <span className="text-muted">{product.unit}</span>
              <StatusBadge tone={product.active ? "free" : "muted"}>
                {product.active ? "Ativo" : "Inativo"}
              </StatusBadge>
              <Link
                href={`/admin/reservas-assados/${product.id}/editar`}
                className="ml-auto text-sm font-medium text-wine underline"
              >
                Editar
              </Link>
            </div>
          ),
        }))}
      />

      <div className="border-t border-line pt-6">
        <h2 className="mb-3 text-base font-semibold text-ink">Novo produto</h2>
        <form action={createRoastProduct} className="flex max-w-sm flex-col gap-4">
          <TextField label="Nome" name="name" required maxLength={80} placeholder="Côstela de boi" />
          <TextField label="Unidade" name="unit" required maxLength={20} placeholder="kg" />
          <CheckboxField label="Ativo" name="active" defaultChecked />
          <SubmitButton>Criar produto</SubmitButton>
        </form>
      </div>
    </div>
  );
}
