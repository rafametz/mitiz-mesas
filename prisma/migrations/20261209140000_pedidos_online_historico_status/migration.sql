-- CreateTable
CREATE TABLE "online_order_status_events" (
    "id" TEXT NOT NULL,
    "onlineOrderId" TEXT NOT NULL,
    "status" "OnlineOrderStatus" NOT NULL,
    "changedById" TEXT,
    "changedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "online_order_status_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "online_order_status_events_onlineOrderId_changedAt_idx" ON "online_order_status_events"("onlineOrderId", "changedAt");

-- CreateIndex
CREATE INDEX "online_order_status_events_status_changedAt_idx" ON "online_order_status_events"("status", "changedAt");

-- AddForeignKey
ALTER TABLE "online_order_status_events" ADD CONSTRAINT "online_order_status_events_onlineOrderId_fkey" FOREIGN KEY ("onlineOrderId") REFERENCES "online_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "online_order_status_events" ADD CONSTRAINT "online_order_status_events_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Pedidos que já existem: o recebimento tem hora exata (createdAt). O status
-- atual, quando não é o inicial, só tem aproximação (handledAt ou a última
-- atualização), pois a hora de cada passo antigo nunca foi gravada.
INSERT INTO "online_order_status_events" ("id", "onlineOrderId", "status", "changedById", "changedAt")
SELECT 'bf_r_' || "id", "id", 'RECEIVED', NULL, "createdAt" FROM "online_orders";

INSERT INTO "online_order_status_events" ("id", "onlineOrderId", "status", "changedById", "changedAt")
SELECT 'bf_c_' || "id", "id", "status", "handledById", GREATEST(COALESCE("handledAt", "updatedAt"), "createdAt")
FROM "online_orders" WHERE "status" <> 'RECEIVED';
