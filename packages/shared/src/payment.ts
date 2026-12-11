import { z } from 'zod';

export const paymentMethodSchema = z.enum(['pix', 'credit', 'debit', 'cash', 'meal_voucher']);
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;

/** Na ordem em que aparecem para o atendente. */
export const PAYMENT_METHODS = paymentMethodSchema.options;

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  pix: 'Pix',
  credit: 'Cartão de crédito',
  debit: 'Cartão de débito',
  cash: 'Dinheiro',
  meal_voucher: 'Vale-refeição',
};

/** Quantas formas de pagamento uma conta pode dividir. */
export const MAX_PAYMENTS_PER_CLOSE = 5;

// Teto de segurança de uma linha de pagamento: bem acima de qualquer conta de mesa.
export const MAX_PAYMENT_CENTS = 99_999_999;

export const paymentInputSchema = z.object({
  method: paymentMethodSchema,
  amountCents: z
    .number()
    .int('Valor inválido')
    .positive('Informe um valor maior que zero')
    .max(MAX_PAYMENT_CENTS, 'Valor acima do limite'),
});
export type PaymentInput = z.infer<typeof paymentInputSchema>;

/**
 * Corpo opcional de fechar a mesa ou a comanda. Sem `payments` o fechamento funciona como antes
 * (clientes antigos); com ele, a soma tem que bater com o valor a pagar calculado pelo servidor.
 */
export const closeTableInputSchema = z.object({
  payments: z.array(paymentInputSchema).max(MAX_PAYMENTS_PER_CLOSE, 'Divida em no máximo 5 formas').optional(),
});
export type CloseTableInput = z.infer<typeof closeTableInputSchema>;

export const paymentsTotalCents = (payments: readonly Pick<PaymentInput, 'amountCents'>[]): number =>
  payments.reduce((sum, payment) => sum + payment.amountCents, 0);

/** Quanto falta pagar (positivo) ou sobra (negativo). Zero quando a conta está certa. */
export const paymentDifferenceCents = (
  dueCents: number,
  payments: readonly Pick<PaymentInput, 'amountCents'>[],
): number => dueCents - paymentsTotalCents(payments);

/** Taxa em pontos-base: 100 = 1%. Evita decimal: 3,2% é 320. */
export const MAX_FEE_BPS = 3000;

/** Valor da taxa de um pagamento. Arredonda por pagamento (meio centavo sobe), a mesma conta do servidor. */
export const paymentFeeCents = (amountCents: number, feeBps: number): number =>
  Math.round((amountCents * feeBps) / 10_000);

export const feeBpsSchema = z
  .number()
  .int('Taxa inválida')
  .min(0, 'A taxa não pode ser negativa')
  .max(MAX_FEE_BPS, 'Taxa acima de 30%');

export const paymentFeeRateSchema = z.object({ method: paymentMethodSchema, rateBps: feeBpsSchema });
export type PaymentFeeRate = z.infer<typeof paymentFeeRateSchema>;

/** Uma taxa por forma de pagamento; a que não vier vale zero. Sem forma repetida. */
export const updatePaymentFeesInputSchema = z.object({
  rates: z
    .array(paymentFeeRateSchema)
    .max(PAYMENT_METHODS.length)
    .refine((rates) => new Set(rates.map((rate) => rate.method)).size === rates.length, 'Forma de pagamento repetida'),
});
export type UpdatePaymentFeesInput = z.infer<typeof updatePaymentFeesInputSchema>;

/** Taxas vigentes, sempre com as cinco formas (zero quando não configuradas). */
export const paymentFeesViewSchema = z.object({ rates: z.array(paymentFeeRateSchema) });
export type PaymentFeesView = z.infer<typeof paymentFeesViewSchema>;
