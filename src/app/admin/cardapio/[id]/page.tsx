import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentRestaurant } from "@/application/restaurant/get-current-restaurant";
import { Card, PageHeader } from "@/components/ui/card";
import { formatBRL } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { DetailsForm } from "./details-form";
import { ImageForm } from "./image-form";

export default async function CardapioProdutoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const restaurant = await getCurrentRestaurant();
  const product = await prisma.product.findUnique({
    where: { id, restaurantId: restaurant.id },
    select: {
      id: true,
      name: true,
      price: true,
      description: true,
      imageUrl: true,
      onlineVisible: true,
      onlineHighlight: true,
    },
  });
  if (!product) notFound();

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/admin/cardapio"
        className="flex items-center gap-1 text-sm font-medium text-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> Cardápio online
      </Link>
      <PageHeader
        title={product.name}
        subtitle={`${formatBRL(product.price)} · Nome e preço vêm do cadastro de produtos.`}
        action={
          <Link
            href={`/admin/produtos/${product.id}/editar`}
            className="text-sm font-medium text-wine underline"
          >
            Editar cadastro
          </Link>
        }
      />
      <Card>
        <ImageForm productId={product.id} imageUrl={product.imageUrl} />
      </Card>
      <Card>
        <DetailsForm
          productId={product.id}
          description={product.description ?? ""}
          onlineVisible={product.onlineVisible}
          onlineHighlight={product.onlineHighlight}
        />
      </Card>
    </div>
  );
}
