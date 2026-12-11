import { z } from 'zod';

/** Teto de qualquer valor do caixa: R$ 999.999,99. */
export const MAX_CASH_CENTS = 99_999_999;
export const CASH_NOTE_MAX_LENGTH = 80;
/** Quantos caixas já fechados a tela mostra. */
export const CASH_HISTORY_LIMIT = 5;

const cashAmountSchema = z
  .number()
  .int('Valor inválido')
  .min(0, 'O valor não pode ser negativo')
  .max(MAX_CASH_CENTS, 'Valor acima do limite');

export const CASH_MOVEMENT_KINDS = ['withdrawal', 'supply'] as const;
export const cashMovementKindSchema = z.enum(CASH_MOVEMENT_KINDS);
export type CashMovementKind = z.infer<typeof cashMovementKindSchema>;

export const CASH_MOVEMENT_LABEL: Record<CashMovementKind, string> = {
  withdrawal: 'Sangria',
  supply: 'Suprimento',
};

/** Abrir o caixa: o troco inicial na gaveta (pode ser zero). */
export const openCashInputSchema = z.object({ openingCents: cashAmountSchema });
export type OpenCashInput = z.infer<typeof openCashInputSchema>;

/** Sangria tira dinheiro da gaveta; suprimento coloca. O motivo é opcional. */
export const cashMovementInputSchema = z.object({
  kind: cashMovementKindSchema,
  amountCents: cashAmountSchema.refine((value) => value > 0, 'Informe um valor maior que zero'),
  note: z
    .string()
    .trim()
    .max(CASH_NOTE_MAX_LENGTH, `O motivo aceita até ${CASH_NOTE_MAX_LENGTH} caracteres`)
    .optional(),
});
export type CashMovementInput = z.infer<typeof cashMovementInputSchema>;

/** Fechar o caixa: o que foi contado na gaveta (pode ser zero). */
export const closeCashInputSchema = z.object({ countedCents: cashAmountSchema });
export type CloseCashInput = z.infer<typeof closeCashInputSchema>;

export interface CashTotals {
  openingCents: number;
  cashSalesCents: number;
  suppliesCents: number;
  withdrawalsCents: number;
}

/** Dinheiro que deveria estar na gaveta: abertura mais vendas em dinheiro e suprimentos, menos sangrias. */
export const expectedCashCents = (totals: CashTotals): number =>
  totals.openingCents + totals.cashSalesCents + totals.suppliesCents - totals.withdrawalsCents;

/** Contado menos esperado: negativo é falta, positivo é sobra. */
export const cashDifferenceCents = (countedCents: number, expectedCents: number): number =>
  countedCents - expectedCents;

const cashTotalsShape = {
  openingCents: z.number().int(),
  cashSalesCents: z.number().int(),
  suppliesCents: z.number().int(),
  withdrawalsCents: z.number().int(),
  expectedCents: z.number().int(),
};

export const cashMovementSchema = z.object({
  id: z.string().min(1),
  at: z.string().datetime(),
  kind: cashMovementKindSchema,
  amountCents: z.number().int().positive(),
  note: z.string().nullable(),
});
export type CashMovement = z.infer<typeof cashMovementSchema>;

export const openCashSessionSchema = z.object({
  id: z.string().min(1),
  openedAt: z.string().datetime(),
  ...cashTotalsShape,
  movements: z.array(cashMovementSchema),
});
export type OpenCashSession = z.infer<typeof openCashSessionSchema>;

export const closedCashSessionSchema = z.object({
  id: z.string().min(1),
  openedAt: z.string().datetime(),
  closedAt: z.string().datetime(),
  ...cashTotalsShape,
  countedCents: z.number().int(),
  differenceCents: z.number().int(),
});
export type ClosedCashSession = z.infer<typeof closedCashSessionSchema>;

/** Estado do caixa: o aberto agora (se houver) e os últimos fechados, do mais recente ao mais antigo. */
export const cashStateSchema = z.object({
  // Fuso do restaurante, para mostrar as horas no relógio dele.
  timezone: z.string().min(1),
  open: openCashSessionSchema.nullable(),
  history: z.array(closedCashSessionSchema),
});
export type CashState = z.infer<typeof cashStateSchema>;
