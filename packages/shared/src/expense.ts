import { z } from 'zod';
import { MAX_PAYMENT_CENTS } from './payment';

export const expenseCategorySchema = z.enum(['supplies', 'payroll', 'rent_utilities', 'marketing', 'other']);
export type ExpenseCategory = z.infer<typeof expenseCategorySchema>;

/** Na ordem em que aparecem para o gerente. */
export const EXPENSE_CATEGORIES = expenseCategorySchema.options;

export const EXPENSE_CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  supplies: 'Insumos',
  payroll: 'Pessoal',
  rent_utilities: 'Aluguel e contas',
  marketing: 'Marketing',
  other: 'Outros',
};

export const EXPENSE_DESCRIPTION_MAX_LENGTH = 80;

/** Data de calendário, sem hora: "2026-12-31". O vencimento não depende de fuso. */
export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida')
  .refine((value) => {
    const [year, month, day] = value.split('-').map(Number) as [number, number, number];
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  }, 'Data inválida');

export const expenseInputSchema = z.object({
  description: z.string().trim().min(1, 'Informe a descrição').max(EXPENSE_DESCRIPTION_MAX_LENGTH),
  category: expenseCategorySchema,
  amountCents: z
    .number()
    .int('Valor inválido')
    .positive('Informe um valor maior que zero')
    .max(MAX_PAYMENT_CENTS, 'Valor acima do limite'),
  dueDate: isoDateSchema,
  // Ao pagar, gera a conta do mês seguinte.
  recurring: z.boolean().default(false),
});
export type ExpenseInput = z.infer<typeof expenseInputSchema>;

export const expenseStatusSchema = z.enum(['open', 'overdue', 'paid']);
export type ExpenseStatus = z.infer<typeof expenseStatusSchema>;

export const EXPENSE_STATUS_LABEL: Record<ExpenseStatus, string> = {
  open: 'A pagar',
  overdue: 'Vencida',
  paid: 'Paga',
};

export const expenseSchema = expenseInputSchema.extend({
  id: z.string().min(1),
  // Instante do pagamento; nulo enquanto a conta está em aberto.
  paidAt: z.string().datetime().nullable(),
  // Calculado pelo servidor, com "hoje" no fuso do restaurante.
  status: expenseStatusSchema,
});
export type Expense = z.infer<typeof expenseSchema>;

/** Vence antes de hoje e não foi paga. Vencer hoje ainda é "a pagar". */
export const expenseStatus = (dueDate: string, paid: boolean, today: string): ExpenseStatus =>
  paid ? 'paid' : dueDate < today ? 'overdue' : 'open';

/** O mesmo dia no mês seguinte; se o mês não tem esse dia (31), usa o último dia dele. */
export function nextMonthDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const target = new Date(Date.UTC(year, month, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  const next = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(day, lastDay)));
  return next.toISOString().slice(0, 10);
}
