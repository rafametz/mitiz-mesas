-- Motoboy agendado pelo tempo de preparo em vez de chamado na hora do aceite.
ALTER TABLE "online_orders" ADD COLUMN "courierScheduledFor" TIMESTAMPTZ(6);
ALTER TABLE "integration_settings" ADD COLUMN "dispatchDelayMinutes" INTEGER NOT NULL DEFAULT 30;
