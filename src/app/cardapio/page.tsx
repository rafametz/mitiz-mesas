import { UtensilsCrossed } from "lucide-react";
import { getPublicMenu } from "@/application/menu/get-public-menu";
import { getStoreInfo } from "@/application/menu/get-store-settings";
import { EmptyState } from "@/components/ui/empty-state";
import { MenuView } from "./menu-view";

// Sempre do banco: preço e disponibilidade precisam valer na hora.
export const dynamic = "force-dynamic";

export default async function CardapioPage() {
  const [categories, store] = await Promise.all([getPublicMenu(), getStoreInfo()]);

  if (categories.length === 0) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-8">
        <EmptyState
          icon={UtensilsCrossed}
          title="Nosso cardápio online está sendo preparado. Volte em breve."
        />
      </main>
    );
  }

  return (
    <MenuView categories={categories} ordering={store.acceptingOrders} notice={store.notice} />
  );
}
