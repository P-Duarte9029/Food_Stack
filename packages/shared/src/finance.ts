import { z } from 'zod';
import { expenseCategorySchema, isoDateSchema } from './expense';
import { paymentMethodSchema } from './payment';

/** Fuso em que o restaurante corta os dias e os meses. Cada restaurante guarda o seu; este é o padrão. */
export const DEFAULT_TIMEZONE = 'America/Sao_Paulo';

const periodSchema = z.object({ from: z.string().datetime(), to: z.string().datetime() });

const moneyComparisonSchema = z.object({
  current: z.number().int().nonnegative(),
  previous: z.number().int().nonnegative(),
});
export type MoneyComparison = z.infer<typeof moneyComparisonSchema>;

const signedComparisonSchema = z.object({ current: z.number().int(), previous: z.number().int() });

/**
 * Resumo do Financeiro, calculado pelo servidor: receita pelos pagamentos recebidos e despesas pelas contas
 * pagas, ambas pela data em que o dinheiro se moveu. O período é o mês corrente até agora, comparado com os
 * mesmos dias corridos do mês anterior. Os campos de despesa têm padrão para tolerar servidor antigo.
 */
export const financeSummarySchema = z.object({
  timezone: z.string().min(1),
  period: periodSchema,
  previousPeriod: periodSchema,
  grossRevenue: moneyComparisonSchema,
  // Receita do período corrente por forma de pagamento; só as formas que tiveram pagamento.
  byMethod: z.array(z.object({ method: paymentMethodSchema, cents: z.number().int().positive() })),
  // Taxas cobradas sobre os pagamentos do período (a taxa de cada pagamento é a vigente quando ele foi feito) e o
  // que sobra da receita bruta depois delas.
  fees: moneyComparisonSchema.default({ current: 0, previous: 0 }),
  netRevenue: moneyComparisonSchema.default({ current: 0, previous: 0 }),
  // Taxas do período corrente por forma de pagamento; só as que cobraram algo.
  feesByMethod: z.array(z.object({ method: paymentMethodSchema, cents: z.number().int().positive() })).default([]),
  // Despesas pagas no período, e o que sobra da receita líquida depois delas (pode ser negativo).
  expenses: moneyComparisonSchema.default({ current: 0, previous: 0 }),
  profit: signedComparisonSchema.default({ current: 0, previous: 0 }),
  // Despesas pagas no período corrente por categoria; só as que tiveram gasto.
  expensesByCategory: z
    .array(z.object({ category: expenseCategorySchema, cents: z.number().int().positive() }))
    .default([]),
  // Últimos 6 meses (o atual até agora), do mais antigo ao mais novo, cortados no fuso do restaurante.
  monthly: z
    .array(
      z.object({
        month: z.string().regex(/^\d{4}-\d{2}$/),
        revenueCents: z.number().int().nonnegative(),
        expensesCents: z.number().int().nonnegative(),
      }),
    )
    .default([]),
  // Últimos 14 dias (hoje incluído): entradas = pagamentos recebidos, saídas = despesas pagas.
  daily: z
    .array(
      z.object({
        date: isoDateSchema,
        inflowCents: z.number().int().nonnegative(),
        outflowCents: z.number().int().nonnegative(),
      }),
    )
    .default([]),
  // Contas ainda não pagas, de qualquer mês; as vencidas já estão incluídas no total.
  payable: z
    .object({
      totalCents: z.number().int().nonnegative(),
      count: z.number().int().nonnegative(),
      overdueCents: z.number().int().nonnegative(),
      overdueCount: z.number().int().nonnegative(),
    })
    .default({ totalCents: 0, count: 0, overdueCents: 0, overdueCount: 0 }),
});
export type FinanceSummary = z.infer<typeof financeSummarySchema>;

/** Quantas movimentações o histórico do Financeiro traz. */
export const FINANCE_TRANSACTIONS_LIMIT = 30;

/**
 * Movimentações de dinheiro, da mais recente para a mais antiga: pagamentos recebidos ao fechar mesas e comandas
 * (`in`) e despesas pagas (`out`). Contas em aberto não entram: ainda não aconteceram.
 */
export const financeTransactionsSchema = z.object({
  // Fuso do restaurante, para mostrar a hora da movimentação no relógio dele.
  timezone: z.string().min(1),
  items: z.array(
    z.object({
      id: z.string().min(1),
      at: z.string().datetime(),
      kind: z.enum(['in', 'out']),
      description: z.string().min(1),
      // Categoria da despesa; nulo nas entradas (vendas).
      category: expenseCategorySchema.nullable(),
      // Como o cliente pagou; nulo nas saídas (o sistema não registra como a despesa foi paga).
      method: paymentMethodSchema.nullable(),
      amountCents: z.number().int().positive(),
    }),
  ),
});
export type FinanceTransactions = z.infer<typeof financeTransactionsSchema>;
