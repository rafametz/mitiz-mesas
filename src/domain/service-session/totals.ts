import { Prisma } from "@prisma/client";
import { toDecimal, ZERO } from "@/lib/money";

// Única fórmula de total e saldo da comanda:
// total = subtotal - desconto + taxa de serviço + taxa de entrega.
export function sessionTotals(amounts: {
  subtotalAmount: Prisma.Decimal.Value;
  discountAmount: Prisma.Decimal.Value;
  serviceChargeAmount: Prisma.Decimal.Value;
  deliveryFeeAmount: Prisma.Decimal.Value;
  paidAmount: Prisma.Decimal.Value;
}) {
  const totalAmount = toDecimal(amounts.subtotalAmount)
    .sub(toDecimal(amounts.discountAmount))
    .add(toDecimal(amounts.serviceChargeAmount))
    .add(toDecimal(amounts.deliveryFeeAmount));
  const balance = totalAmount.sub(toDecimal(amounts.paidAmount));
  return { totalAmount, balanceAmount: balance.lessThan(ZERO) ? ZERO : balance };
}
