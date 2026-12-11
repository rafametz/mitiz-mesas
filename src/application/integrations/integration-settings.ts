import "server-only";
import { writeAuditLog } from "@/application/audit/write-audit-log";
import type { IntegrationProviderId } from "@/domain/integrations/providers";
import { prisma } from "@/lib/prisma";

export const DEFAULT_DISPATCH_DELAY_MINUTES = 30;
export const MAX_DISPATCH_DELAY_MINUTES = 180;

/** Sem linha no banco, a integração está desligada (com os valores padrão). */
export async function getIntegrationSetting(
  restaurantId: string,
  provider: IntegrationProviderId,
): Promise<{ enabled: boolean; dispatchDelayMinutes: number }> {
  const setting = await prisma.integrationSetting.findUnique({
    where: { restaurantId_provider: { restaurantId, provider } },
    select: { enabled: true, dispatchDelayMinutes: true },
  });
  return setting ?? { enabled: false, dispatchDelayMinutes: DEFAULT_DISPATCH_DELAY_MINUTES };
}

export async function isIntegrationEnabled(
  restaurantId: string,
  provider: IntegrationProviderId,
): Promise<boolean> {
  return (await getIntegrationSetting(restaurantId, provider)).enabled;
}

export async function setDispatchDelay(input: {
  restaurantId: string;
  provider: IntegrationProviderId;
  minutes: number;
  userId: string;
}): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.integrationSetting.upsert({
      where: {
        restaurantId_provider: { restaurantId: input.restaurantId, provider: input.provider },
      },
      create: {
        restaurantId: input.restaurantId,
        provider: input.provider,
        dispatchDelayMinutes: input.minutes,
        updatedById: input.userId,
      },
      update: { dispatchDelayMinutes: input.minutes, updatedById: input.userId },
    });
    await writeAuditLog(tx, {
      restaurantId: input.restaurantId,
      userId: input.userId,
      tableId: null,
      action: "integration.dispatch_delay_changed",
      entityType: "IntegrationSetting",
      entityId: input.provider,
      metadata: { provider: input.provider, minutes: input.minutes },
    });
  });
}

export async function setIntegrationEnabled(input: {
  restaurantId: string;
  provider: IntegrationProviderId;
  enabled: boolean;
  userId: string;
}): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.integrationSetting.upsert({
      where: {
        restaurantId_provider: { restaurantId: input.restaurantId, provider: input.provider },
      },
      create: {
        restaurantId: input.restaurantId,
        provider: input.provider,
        enabled: input.enabled,
        updatedById: input.userId,
      },
      update: { enabled: input.enabled, updatedById: input.userId },
    });
    await writeAuditLog(tx, {
      restaurantId: input.restaurantId,
      userId: input.userId,
      tableId: null,
      action: input.enabled ? "integration.enabled" : "integration.disabled",
      entityType: "IntegrationSetting",
      entityId: input.provider,
      metadata: { provider: input.provider },
    });
  });
}
