import { z } from 'zod';
import { paymentMethodSchema } from './payment';

/** Fuso em que o restaurante corta os dias e os meses. Cada restaurante guarda o seu; este é o padrão. */
export const DEFAULT_TIMEZONE = 'America/Sao_Paulo';

const periodSchema = z.object({ from: z.string().datetime(), to: z.string().datetime() });

const moneyComparisonSchema = z.object({
  current: z.number().int().nonnegative(),
  previous: z.number().int().nonnegative(),
});

/**
 * Resumo da receita do Financeiro, calculado pelo servidor a partir dos pagamentos registrados.
 * O período é o mês corrente até agora, comparado com os mesmos dias corridos do mês anterior.
 */
export const financeSummarySchema = z.object({
  timezone: z.string().min(1),
  period: periodSchema,
  previousPeriod: periodSchema,
  grossRevenue: moneyComparisonSchema,
  // Receita do período corrente por forma de pagamento; só as formas que tiveram pagamento.
  byMethod: z.array(z.object({ method: paymentMethodSchema, cents: z.number().int().positive() })),
});
export type FinanceSummary = z.infer<typeof financeSummarySchema>;
