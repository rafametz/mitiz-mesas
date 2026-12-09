import "server-only";
import { writeAuditLog } from "@/application/audit/write-audit-log";
import type { IntegrationProviderId } from "@/domain/integrations/providers";
import { prisma } from "@/lib/prisma";

/** Sem linha no banco, a integração está desligada. */
export async function isIntegrationEnabled(
  restaurantId: string,
  provider: IntegrationProviderId,
): Promise<boolean> {
  const setting = await prisma.integrationSetting.findUnique({
    where: { restaurantId_provider: { restaurantId, provider } },
    select: { enabled: true },
  });
  return setting?.enabled ?? false;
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
