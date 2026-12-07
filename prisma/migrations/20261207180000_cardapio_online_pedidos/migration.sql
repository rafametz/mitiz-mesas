-- Cardápio online, etapa 2 (docs/product/cardapio-online.md). Só tabelas
-- novas, com RLS ligado e sem política (acesso apenas pelo servidor).

-- CreateEnum
CREATE TYPE "OnlineOrderStatus" AS ENUM ('RECEIVED', 'ACCEPTED', 'IN_PREPARATION', 'READY', 'OUT_FOR_DELIVERY', 'COMPLETED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "OnlineFulfillment" AS ENUM ('DELIVERY', 'PICKUP');

-- CreateTable
CREATE TABLE "online_store_settings" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "acceptingOrders" BOOLEAN NOT NULL DEFAULT false,
    "whatsappNumber" TEXT,
    "deliveryEnabled" BOOLEAN NOT NULL DEFAULT true,
    "deliveryFee" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "minOrderAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "notice" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "online_store_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "online_orders" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "trackingToken" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "status" "OnlineOrderStatus" NOT NULL DEFAULT 'RECEIVED',
    "fulfillment" "OnlineFulfillment" NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "customerEmail" TEXT,
    "street" TEXT,
    "streetNumber" TEXT,
    "complement" TEXT,
    "neighborhood" TEXT,
    "reference" TEXT,
    "paymentMethodName" TEXT NOT NULL,
    "changeFor" DECIMAL(10,2),
    "notes" TEXT,
    "subtotalAmount" DECIMAL(10,2) NOT NULL,
    "deliveryFeeAmount" DECIMAL(10,2) NOT NULL,
    "totalAmount" DECIMAL(10,2) NOT NULL,
    "ipHash" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "online_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "online_order_items" (
    "id" TEXT NOT NULL,
    "onlineOrderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "productNameAtOrder" TEXT NOT NULL,
    "unitPrice" DECIMAL(10,2) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "notes" TEXT,
    "position" INTEGER NOT NULL,

    CONSTRAINT "online_order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "online_order_item_modifiers" (
    "id" TEXT NOT NULL,
    "onlineOrderItemId" TEXT NOT NULL,
    "modifierId" TEXT NOT NULL,
    "modifierNameAtOrder" TEXT NOT NULL,
    "priceDeltaAtOrder" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "online_order_item_modifiers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "online_store_settings_restaurantId_key" ON "online_store_settings"("restaurantId");

-- CreateIndex
CREATE UNIQUE INDEX "online_orders_trackingToken_key" ON "online_orders"("trackingToken");

-- CreateIndex
CREATE UNIQUE INDEX "online_orders_idempotencyKey_key" ON "online_orders"("idempotencyKey");

-- CreateIndex
CREATE INDEX "online_orders_restaurantId_status_idx" ON "online_orders"("restaurantId", "status");

-- CreateIndex
CREATE INDEX "online_orders_customerPhone_createdAt_idx" ON "online_orders"("customerPhone", "createdAt");

-- CreateIndex
CREATE INDEX "online_orders_ipHash_createdAt_idx" ON "online_orders"("ipHash", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "online_orders_restaurantId_number_key" ON "online_orders"("restaurantId", "number");

-- CreateIndex
CREATE INDEX "online_order_items_onlineOrderId_idx" ON "online_order_items"("onlineOrderId");

-- CreateIndex
CREATE INDEX "online_order_item_modifiers_onlineOrderItemId_idx" ON "online_order_item_modifiers"("onlineOrderItemId");

-- AddForeignKey
ALTER TABLE "online_store_settings" ADD CONSTRAINT "online_store_settings_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "online_orders" ADD CONSTRAINT "online_orders_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "online_order_items" ADD CONSTRAINT "online_order_items_onlineOrderId_fkey" FOREIGN KEY ("onlineOrderId") REFERENCES "online_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "online_order_items" ADD CONSTRAINT "online_order_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "online_order_item_modifiers" ADD CONSTRAINT "online_order_item_modifiers_onlineOrderItemId_fkey" FOREIGN KEY ("onlineOrderItemId") REFERENCES "online_order_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "online_order_item_modifiers" ADD CONSTRAINT "online_order_item_modifiers_modifierId_fkey" FOREIGN KEY ("modifierId") REFERENCES "product_modifiers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "online_store_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "online_orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "online_order_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "online_order_item_modifiers" ENABLE ROW LEVEL SECURITY;

-- Configuração inicial informada pelo usuário (WhatsApp e taxa de entrega).
-- Começa sem receber pedidos: quem liga é o administrador.
INSERT INTO "online_store_settings" ("id", "restaurantId", "whatsappNumber", "deliveryFee", "updatedAt")
SELECT 'online-' || "id", "id", '5543991719477', 6.00, CURRENT_TIMESTAMP FROM "restaurants";
