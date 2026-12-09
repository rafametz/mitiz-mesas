import { prisma } from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SortableList } from "@/components/ui/sortable-list";
import { CreateModifierForm } from "./create-modifier-form";
import { UpdateGroupForm } from "./update-group-form";
import { reorderModifierGroups, reorderModifiers } from "./modifiers-actions";
import { UpdateModifierForm } from "./update-modifier-form";

// Seção de adicionais/modificadores, dentro da edição do produto — não é
// tela própria porque só faz sentido no contexto de um produto (CLAUDE.md
// seção 4: "Cadastro de adicionais e modificadores").
export async function ModifiersSection({ productId }: { productId: string }) {
  const groups = await prisma.productModifierGroup.findMany({
    where: { productId },
    include: { modifiers: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }] } },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  return (
    <div className="flex flex-col gap-6 border-t border-line pt-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-base font-semibold text-ink">
          Adicionais / modificadores
        </h2>
        <Button href={`/admin/produtos/${productId}/grupos/novo`} size="sm">
          + Novo grupo
        </Button>
      </div>

      {/* Sem estado vazio aqui de propósito (relato do usuário,
          2026-11-05): o cabeçalho já tem "+ Novo grupo" — um EmptyState
          com CTA própria embaixo duplicava a mesma ação, mesmo padrão já
          corrigido antes em (staff)/retiradas/page.tsx. */}
      <SortableList
        ariaLabel="Grupos de adicionais"
        onReorder={reorderModifierGroups.bind(null, productId)}
        items={groups.map((group) => ({
          id: group.id,
          label: group.name,
          content: (
            <Card>
              <UpdateGroupForm groupId={group.id} group={group} />

              <div className="mt-4 flex flex-col gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Adicionais
                </h3>
                <SortableList
                  ariaLabel={`Adicionais do grupo ${group.name}`}
                  emptyMessage="Nenhum adicional neste grupo ainda."
                  onReorder={reorderModifiers.bind(null, group.id)}
                  items={group.modifiers.map((modifier) => ({
                    id: modifier.id,
                    label: modifier.name,
                    content: (
                      <UpdateModifierForm
                        modifierId={modifier.id}
                        modifier={{
                          name: modifier.name,
                          priceDelta: modifier.priceDelta.toString(),
                          active: modifier.active,
                        }}
                      />
                    ),
                  }))}
                />
              </div>

              <CreateModifierForm groupId={group.id} />
            </Card>
          ),
        }))}
      />
    </div>
  );
}
