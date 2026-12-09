import { Smartphone } from "lucide-react";
import { requirePermission } from "@/application/auth/get-current-user";
import { getCurrentRestaurant } from "@/application/restaurant/get-current-restaurant";
import { PageHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PERMISSIONS } from "@/domain/auth/permissions";
import { OPEN_ONLINE_STATUSES } from "@/domain/menu/online-order-flow";
import { isIntegrationEnabled } from "@/application/integrations/integration-settings";
import { prisma } from "@/lib/prisma";
import { OrderCard } from "./order-card";

const include = {
  items: { include: { modifiers: true }, orderBy: { position: "asc" as const } },
  statusEvents: { orderBy: { changedAt: "asc" as const } },
};

// A atualização em tempo real vem do OnlineOrderAlert, no layout da equipe.
export default async function PedidosOnlinePage() {
  await requirePermission(PERMISSIONS.ORDERS_CREATE);
  const restaurant = await getCurrentRestaurant();
  const now = new Date();

  const [courierEnabled, open, finished] = await Promise.all([
    isIntegrationEnabled(restaurant.id, "TAXIMACHINE"),
    prisma.onlineOrder.findMany({
      where: { restaurantId: restaurant.id, status: { in: OPEN_ONLINE_STATUSES } },
      include,
      orderBy: { createdAt: "asc" },
    }),
    prisma.onlineOrder.findMany({
      where: { restaurantId: restaurant.id, status: { notIn: OPEN_ONLINE_STATUSES } },
      include,
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);
  const waiting = open.filter((order) => order.status === "RECEIVED");
  const inProgress = open.filter((order) => order.status !== "RECEIVED");

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-5 p-4 pt-6">
      <PageHeader
        title="Pedidos online"
        subtitle={`${waiting.length} aguardando aceite · ${inProgress.length} em andamento`}
      />

      {open.length === 0 && (
        <EmptyState
          icon={Smartphone}
          title="Nenhum pedido em aberto. Os novos aparecem aqui sozinhos."
        />
      )}

      {[
        { title: "Aguardando aceite", orders: waiting },
        { title: "Em andamento", orders: inProgress },
      ].map(
        (group) =>
          group.orders.length > 0 && (
            <section key={group.title} className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold text-muted">{group.title}</h2>
              <div className="grid items-start gap-3 sm:grid-cols-2">
                {group.orders.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    now={now}
                    courierEnabled={courierEnabled}
                  />
                ))}
              </div>
            </section>
          ),
      )}

      {finished.length > 0 && (
        <details className="flex flex-col gap-3">
          <summary className="cursor-pointer py-2 text-sm font-semibold text-muted">
            Últimos encerrados ({finished.length})
          </summary>
          <div className="mt-2 grid items-start gap-3 sm:grid-cols-2">
            {finished.map((order) => (
              <OrderCard key={order.id} order={order} now={now} courierEnabled={courierEnabled} />
            ))}
          </div>
        </details>
      )}
    </main>
  );
}
