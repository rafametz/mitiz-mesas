-- AlterTable
ALTER TABLE "service_sessions" ADD COLUMN     "deliveryAddress" TEXT,
ADD COLUMN     "deliveryFeeAmount" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "online_orders" ADD COLUMN     "handledAt" TIMESTAMPTZ(6),
ADD COLUMN     "handledById" TEXT,
ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "serviceSessionId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "online_orders_serviceSessionId_key" ON "online_orders"("serviceSessionId");

-- AddForeignKey
ALTER TABLE "online_orders" ADD CONSTRAINT "online_orders_serviceSessionId_fkey" FOREIGN KEY ("serviceSessionId") REFERENCES "service_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "online_orders" ADD CONSTRAINT "online_orders_handledById_fkey" FOREIGN KEY ("handledById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

