-- AlterTable
ALTER TABLE "online_orders" ADD COLUMN     "courierClaimedAt" TIMESTAMPTZ(6),
ADD COLUMN     "courierDispatchedAt" TIMESTAMPTZ(6),
ADD COLUMN     "courierError" TEXT,
ADD COLUMN     "courierRequestId" TEXT;

-- CreateTable
CREATE TABLE "integration_settings" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "updatedById" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "integration_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "integration_settings_restaurantId_provider_key" ON "integration_settings"("restaurantId", "provider");

-- AddForeignKey
ALTER TABLE "integration_settings" ADD CONSTRAINT "integration_settings_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
