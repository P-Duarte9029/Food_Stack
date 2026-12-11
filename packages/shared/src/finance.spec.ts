import { describe, expect, it } from 'vitest';
import { DEFAULT_TIMEZONE, financeSummarySchema, financeTransactionsSchema } from './finance';

const summary = {
  timezone: DEFAULT_TIMEZONE,
  period: { from: '2026-12-01T03:00:00.000Z', to: '2026-12-11T18:00:00.000Z' },
  previousPeriod: { from: '2026-11-01T03:00:00.000Z', to: '2026-11-11T18:00:00.000Z' },
  grossRevenue: { current: 3750, previous: 0 },
  byMethod: [{ method: 'pix', cents: 1250 }],
};

describe('financeSummarySchema', () => {
  it('aceita o resumo do servidor', () => {
    expect(financeSummarySchema.safeParse(summary).success).toBe(true);
  });

  it('recusa forma de pagamento desconhecida e valor negativo', () => {
    expect(financeSummarySchema.safeParse({ ...summary, byMethod: [{ method: 'cheque', cents: 1 }] }).success).toBe(false);
    expect(financeSummarySchema.safeParse({ ...summary, grossRevenue: { current: -1, previous: 0 } }).success).toBe(false);
  });

  it('resposta de servidor antigo, sem despesas, vale como zero', () => {
    const parsed = financeSummarySchema.parse(summary);
    expect(parsed.expenses).toEqual({ current: 0, previous: 0 });
    expect(parsed.profit).toEqual({ current: 0, previous: 0 });
    expect(parsed.fees).toEqual({ current: 0, previous: 0 });
    expect(parsed.netRevenue).toEqual({ current: 0, previous: 0 });
    expect(parsed.feesByMethod).toEqual([]);
    expect(parsed.expensesByCategory).toEqual([]);
    expect(parsed.payable).toEqual({ totalCents: 0, count: 0, overdueCents: 0, overdueCount: 0 });
  });

  it('o lucro pode ser negativo, a despesa não', () => {
    expect(financeSummarySchema.safeParse({ ...summary, profit: { current: -500, previous: 0 } }).success).toBe(true);
    expect(financeSummarySchema.safeParse({ ...summary, expenses: { current: -1, previous: 0 } }).success).toBe(false);
  });

  it('recusa categoria de despesa desconhecida', () => {
    expect(
      financeSummarySchema.safeParse({ ...summary, expensesByCategory: [{ category: 'lazer', cents: 1 }] }).success,
    ).toBe(false);
  });
});


describe('financeTransactionsSchema', () => {
  const item = {
    id: 'p1',
    at: '2026-12-11T18:00:00.000Z',
    kind: 'in',
    description: 'Mesa 4 · Ana',
    category: null,
    method: 'pix',
    amountCents: 2360,
  };

  it('aceita entrada com forma e saída com categoria', () => {
    const out = { ...item, id: 'e1', kind: 'out', category: 'supplies', method: null, description: 'Hortifruti' };
    expect(financeTransactionsSchema.safeParse({ timezone: 'America/Sao_Paulo', items: [item, out] }).success).toBe(true);
  });

  it('recusa valor zero ou negativo, tipo desconhecido e forma inválida', () => {
    const parse = (extra: object) =>
      financeTransactionsSchema.safeParse({ timezone: 'UTC', items: [{ ...item, ...extra }] }).success;
    expect(parse({ amountCents: 0 })).toBe(false);
    expect(parse({ amountCents: -5 })).toBe(false);
    expect(parse({ kind: 'transfer' })).toBe(false);
    expect(parse({ method: 'cheque' })).toBe(false);
  });
});
