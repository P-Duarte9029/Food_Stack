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
