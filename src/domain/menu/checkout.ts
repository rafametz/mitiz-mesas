// Dados enviados pelo cliente ao finalizar. Tudo é entrada pública: limites de
// tamanho em todos os campos.
import { z } from "zod";
import { MAX_CART_LINES, MAX_LINE_QUANTITY } from "./cart";

const text = (max: number) => z.string().trim().max(max).default("");
const required = (max: number, message: string) => z.string().trim().min(1, message).max(max);

/** Só dígitos, sem o 55 do país: DDD + número (10 ou 11 dígitos). */
export function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits.length > 11 && digits.startsWith("55") ? digits.slice(2) : digits;
}

export function formatPhone(digits: string): string {
  const match = /^(\d{2})(\d{4,5})(\d{4})$/.exec(digits);
  return match ? `(${match[1]}) ${match[2]}-${match[3]}` : digits;
}

/**
 * Máscara aplicada enquanto o cliente digita. Os separadores só entram quando
 * há dígito depois deles, senão o apagar travaria neles.
 */
export function maskPhone(value: string): string {
  let digits = value.replace(/\D/g, "");
  // Preenchimento automático e colagem costumam trazer o código do país.
  const hasCountryCode = value.trim().startsWith("+55") || digits.length >= 13;
  if (hasCountryCode && digits.startsWith("55")) digits = digits.slice(2);
  digits = digits.slice(0, 11);

  if (!digits) return "";
  if (digits.length <= 2) return `(${digits}`;
  const area = `(${digits.slice(0, 2)}) `;
  const local = digits.slice(2);
  if (local.length <= 4) return area + local;
  const split = digits.length === 11 ? 5 : 4;
  return `${area}${local.slice(0, split)}-${local.slice(split)}`;
}

const addressSchema = z.object({
  street: required(120, "Informe a rua."),
  streetNumber: required(20, "Informe o número (ou S/N)."),
  complement: text(80),
  neighborhood: required(80, "Informe o bairro."),
  reference: text(120),
});

export type Address = z.infer<typeof addressSchema>;

export const checkoutSchema = z
  .object({
    idempotencyKey: z.string().uuid(),
    customerName: required(80, "Informe seu nome."),
    customerPhone: z
      .string()
      .max(30)
      .transform(normalizePhone)
      .refine((v) => v.length === 10 || v.length === 11, "Informe o telefone com DDD."),
    customerEmail: z.union([z.literal(""), z.string().trim().email("E-mail inválido.").max(120)]),
    fulfillment: z.enum(["DELIVERY", "PICKUP"]),
    address: z.unknown().optional(),
    paymentMethodId: z.string().min(1, "Escolha a forma de pagamento."),
    changeFor: z.union([
      z.literal(""),
      z.string().regex(/^\d{1,6}(\.\d{1,2})?$/, "Troco inválido."),
    ]),
    notes: text(300),
    // Total que o cliente viu. Se o preço mudou no meio do caminho, o pedido
    // não é gravado sem ele conferir de novo.
    expectedTotal: z.string().max(12),
    items: z
      .array(
        z.object({
          productId: z.string().min(1).max(40),
          quantity: z.number().int().min(1).max(MAX_LINE_QUANTITY),
          modifierIds: z.array(z.string().max(40)).max(20),
          notes: text(200),
        }),
      )
      .min(1, "Sua sacola está vazia.")
      .max(MAX_CART_LINES),
  })
  // Endereço só é validado (e só é guardado) quando for entrega.
  .transform((data, context) => {
    if (data.fulfillment === "PICKUP") return { ...data, address: null };
    const address = addressSchema.safeParse(data.address ?? {});
    if (!address.success) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: address.error.issues[0]?.message ?? "Informe o endereço.",
      });
      return z.NEVER;
    }
    return { ...data, address: address.data };
  });

export type CheckoutInput = z.input<typeof checkoutSchema>;

/** "Dinheiro" é a única forma em que faz sentido perguntar troco. */
export function isCash(paymentMethodName: string): boolean {
  return /dinheiro/i.test(paymentMethodName);
}
