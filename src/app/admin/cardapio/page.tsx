import Link from "next/link";
import { ExternalLink, ImageOff, Settings, Star } from "lucide-react";
import { getCurrentRestaurant } from "@/application/restaurant/get-current-restaurant";
import { SubmitButton } from "@/components/form/submit-button";
import { Button } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatBRL } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { setCategoryPublished, setHighlight, setPublished } from "./actions";

export default async function CardapioAdminPage() {
  const restaurant = await getCurrentRestaurant();
  const categories = await prisma.category.findMany({
    where: { restaurantId: restaurant.id, active: true, visibleInOrders: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      products: {
        where: { active: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          price: true,
          description: true,
          imageUrl: true,
          available: true,
          onlineVisible: true,
          onlineHighlight: true,
        },
      },
    },
  });

  const settings = await prisma.onlineStoreSettings.findUnique({
    where: { restaurantId: restaurant.id },
    select: { acceptingOrders: true },
  });
  const products = categories.flatMap((category) => category.products);
  const published = products.filter((product) => product.onlineVisible);
  const withoutImage = published.filter((product) => !product.imageUrl).length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Cardápio online"
        subtitle={`${published.length} de ${products.length} produtos publicados${
          withoutImage > 0 ? ` · ${withoutImage} sem foto` : ""
        }`}
        action={
          <Button href="/cardapio" target="_blank" variant="outline">
            <ExternalLink className="h-4 w-4" /> Ver cardápio
          </Button>
        }
      />

      <Card className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold text-ink">
          {settings?.acceptingOrders
            ? "Recebendo pedidos pelo site"
            : "Pedidos desligados: o cardápio está só como vitrine"}
        </p>
        <Button href="/admin/cardapio/configuracoes" variant="secondary">
          <Settings className="h-4 w-4" /> Configurar pedidos
        </Button>
      </Card>

      {products.length === 0 && (
        <EmptyState title="Cadastre produtos para montar o cardápio online." />
      )}

      {categories
        .filter((category) => category.products.length > 0)
        .map((category) => {
          const allPublished = category.products.every((product) => product.onlineVisible);
          return (
            <section key={category.id} aria-labelledby={`categoria-${category.id}`}>
              <div className="mb-2 flex items-center justify-between gap-3">
                <h2 id={`categoria-${category.id}`} className="text-lg font-semibold text-ink">
                  {category.name}
                </h2>
                <form action={setCategoryPublished.bind(null, category.id, !allPublished)}>
                  <SubmitButton variant="outline" pendingLabel="Salvando...">
                    {allPublished ? "Ocultar todos" : "Publicar todos"}
                  </SubmitButton>
                </form>
              </div>

              <Card padding="sm">
                <ul className="divide-y divide-line">
                  {category.products.map((product) => (
                    <li key={product.id} className="flex flex-wrap items-center gap-3 py-3">
                      {/* A foto repete o link do nome: fora da ordem de Tab e
                          escondida de leitor de tela para não duplicar. */}
                      <Link
                        href={`/admin/cardapio/${product.id}`}
                        tabIndex={-1}
                        aria-hidden="true"
                        className="shrink-0 rounded-control-sm"
                      >
                        {product.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={product.imageUrl}
                            alt=""
                            className="h-14 w-14 rounded-control-sm object-cover"
                          />
                        ) : (
                          <span className="flex h-14 w-14 items-center justify-center rounded-control-sm bg-bg text-muted">
                            <ImageOff className="h-5 w-5" aria-hidden />
                          </span>
                        )}
                      </Link>

                      <div className="min-w-0 flex-1 basis-40">
                        <Link
                          href={`/admin/cardapio/${product.id}`}
                          className="font-semibold text-ink hover:text-wine hover:underline"
                        >
                          {product.name}
                        </Link>
                        <p className="tabular text-sm text-muted">
                          {formatBRL(product.price)}
                          {!product.available && " · Esgotado"}
                          {!product.description && " · Sem descrição"}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <form
                          action={setHighlight.bind(null, product.id, !product.onlineHighlight)}
                        >
                          <button
                            type="submit"
                            aria-pressed={product.onlineHighlight}
                            aria-label={`Destacar ${product.name} em Novidades`}
                            title="Destacar em Novidades"
                            className="flex h-11 w-11 items-center justify-center rounded-control-sm text-gold-dark hover:bg-ink/5"
                          >
                            <Star
                              className="h-5 w-5"
                              fill={product.onlineHighlight ? "currentColor" : "none"}
                            />
                          </button>
                        </form>
                        <form action={setPublished.bind(null, product.id, !product.onlineVisible)}>
                          <button
                            type="submit"
                            aria-pressed={product.onlineVisible}
                            aria-label={`Publicar ${product.name} no cardápio online`}
                            className={`h-11 w-28 rounded-control-sm text-sm font-semibold transition-colors ${
                              product.onlineVisible
                                ? "bg-free text-surface hover:bg-free-dark"
                                : "border border-ink/20 text-muted hover:bg-ink/5"
                            }`}
                          >
                            {product.onlineVisible ? "Publicado" : "Oculto"}
                          </button>
                        </form>
                        <Link
                          href={`/admin/cardapio/${product.id}`}
                          className="flex h-11 items-center px-2 text-sm font-medium text-wine underline"
                        >
                          Editar
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            </section>
          );
        })}
    </div>
  );
}
