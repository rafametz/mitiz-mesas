import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getCurrentRestaurant } from "@/application/restaurant/get-current-restaurant";
import { Card, PageHeader } from "@/components/ui/card";
import { normalizePhone } from "@/domain/menu/checkout";
import { prisma } from "@/lib/prisma";
import { SettingsForm } from "./settings-form";

export default async function CardapioConfiguracoesPage() {
  const restaurant = await getCurrentRestaurant();
  const settings = await prisma.onlineStoreSettings.findUnique({
    where: { restaurantId: restaurant.id },
  });

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/admin/cardapio"
        className="flex items-center gap-1 text-sm font-medium text-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> Cardápio online
      </Link>
      <PageHeader title="Pedidos online" subtitle="WhatsApp, entrega e abertura da loja." />
      <Card>
        <SettingsForm
          defaults={{
            acceptingOrders: settings?.acceptingOrders ?? false,
            deliveryEnabled: settings?.deliveryEnabled ?? true,
            whatsapp: normalizePhone(settings?.whatsappNumber ?? ""),
            deliveryFee: settings?.deliveryFee.toFixed(2) ?? "",
            minOrderAmount: settings?.minOrderAmount.toFixed(2) ?? "",
            notice: settings?.notice ?? "",
          }}
        />
      </Card>
    </div>
  );
}
