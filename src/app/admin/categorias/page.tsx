import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentRestaurant } from "@/application/restaurant/get-current-restaurant";
import { CheckboxField, TextField } from "@/components/form/field";
import { SubmitButton } from "@/components/form/submit-button";
import { PageHeader } from "@/components/ui/card";
import { SortableList } from "@/components/ui/sortable-list";
import { StatusBadge } from "@/components/ui/status-badge";
import { createCategory, reorderCategories } from "./actions";

export default async function CategoriasPage() {
  const restaurant = await getCurrentRestaurant();
  const categories = await prisma.category.findMany({
    where: { restaurantId: restaurant.id },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Categorias" subtitle="Agrupam os produtos no cardápio. Arraste ou use as setas para mudar a ordem." />

      <SortableList
        ariaLabel="Categorias"
        emptyMessage="Nenhuma categoria cadastrada ainda."
        onReorder={reorderCategories}
        items={categories.map((category) => ({
          id: category.id,
          label: category.name,
          content: (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-semibold text-ink">{category.name}</span>
              <StatusBadge tone={category.active ? "free" : "muted"}>
                {category.active ? "Ativa" : "Inativa"}
              </StatusBadge>
              <StatusBadge tone={category.visibleInOrders ? "free" : "muted"}>
                {category.visibleInOrders ? "No pedido" : "Fora do pedido"}
              </StatusBadge>
              <Link
                href={`/admin/categorias/${category.id}/editar`}
                className="ml-auto text-sm font-medium text-wine underline"
              >
                Editar
              </Link>
            </div>
          ),
        }))}
      />

      <div className="border-t border-line pt-6">
        <h2 className="mb-3 text-base font-semibold text-ink">Nova categoria</h2>
        <form action={createCategory} className="flex max-w-sm flex-col gap-4">
          <TextField label="Nome" name="name" required maxLength={80} />
          <CheckboxField label="Ativa" name="active" defaultChecked />
          <CheckboxField
            label="Mostrar produtos no novo pedido (mesas e retiradas)"
            name="visibleInOrders"
            defaultChecked
          />
          <SubmitButton>Criar categoria</SubmitButton>
        </form>
      </div>
    </div>
  );
}
