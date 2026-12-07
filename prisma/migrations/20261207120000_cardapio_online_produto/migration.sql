-- Cardápio online, etapa 1 (docs/product/cardapio-online.md). Só colunas
-- novas e com padrão: o app em produção continua funcionando sem mudança.
-- "products" já tem RLS ligado, nada novo a habilitar aqui.
ALTER TABLE "products"
  ADD COLUMN "onlineVisible" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "onlineHighlight" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "imageUrl" TEXT;
