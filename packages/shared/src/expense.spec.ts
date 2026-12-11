import { describe, expect, it } from 'vitest';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABEL,
  expenseInputSchema,
  expenseStatus,
  isoDateSchema,
  nextMonthDate,
} from './expense';

const valid = { description: 'Aluguel', category: 'rent_utilities', amountCents: 350000, dueDate: '2026-12-05' } as const;

describe('categorias', () => {
  it('são as cinco do gráfico, cada uma com rótulo', () => {
    expect(EXPENSE_CATEGORIES).toEqual(['supplies', 'payroll', 'rent_utilities', 'marketing', 'other']);
    for (const category of EXPENSE_CATEGORIES) expect(EXPENSE_CATEGORY_LABEL[category]).toBeTruthy();
  });
});

describe('isoDateSchema', () => {
  it.each(['2026-12-31', '2028-02-29'])('aceita %s', (value) => {
    expect(isoDateSchema.safeParse(value).success).toBe(true);
  });

  it.each(['2026-02-30', '2027-02-29', '2026-13-01', '2026-1-1', '31/12/2026', '', '2026-12-31T00:00'])(
    'recusa %s',
    (value) => {
      expect(isoDateSchema.safeParse(value).success).toBe(false);
    },
  );
});

describe('expenseInputSchema', () => {
  it('aceita a despesa e assume que não é recorrente', () => {
    expect(expenseInputSchema.parse(valid)).toEqual({ ...valid, recurring: false });
  });

  it('apara a descrição e recusa vazia ou longa demais', () => {
    expect(expenseInputSchema.parse({ ...valid, description: '  Luz  ' }).description).toBe('Luz');
    expect(expenseInputSchema.safeParse({ ...valid, description: '   ' }).success).toBe(false);
    expect(expenseInputSchema.safeParse({ ...valid, description: 'x'.repeat(81) }).success).toBe(false);
  });

  it.each([0, -5, 10.5, 100_000_000])('recusa o valor %s', (amountCents) => {
    expect(expenseInputSchema.safeParse({ ...valid, amountCents }).success).toBe(false);
  });

  it('recusa categoria desconhecida e data inválida', () => {
    expect(expenseInputSchema.safeParse({ ...valid, category: 'lazer' }).success).toBe(false);
    expect(expenseInputSchema.safeParse({ ...valid, dueDate: '2026-02-30' }).success).toBe(false);
  });

  it('descarta campos que o cliente não manda, como o pagamento e o status', () => {
    const parsed = expenseInputSchema.parse({ ...valid, paidAt: '2026-12-01T00:00:00.000Z', status: 'paid' });
    expect(parsed).not.toHaveProperty('paidAt');
    expect(parsed).not.toHaveProperty('status');
  });
});

describe('expenseStatus', () => {
  it('paga é paga, mesmo vencida', () => {
    expect(expenseStatus('2026-01-01', true, '2026-12-11')).toBe('paid');
  });

  it('vence antes de hoje e não paga: vencida; hoje ou depois: a pagar', () => {
    expect(expenseStatus('2026-12-10', false, '2026-12-11')).toBe('overdue');
    expect(expenseStatus('2026-12-11', false, '2026-12-11')).toBe('open');
    expect(expenseStatus('2026-12-12', false, '2026-12-11')).toBe('open');
  });
});

describe('nextMonthDate', () => {
  it('mantém o dia no mês seguinte', () => {
    expect(nextMonthDate('2026-12-05')).toBe('2027-01-05');
    expect(nextMonthDate('2026-03-15')).toBe('2026-04-15');
  });

  it('dia que o mês seguinte não tem cai no último dia dele', () => {
    expect(nextMonthDate('2026-01-31')).toBe('2026-02-28');
    expect(nextMonthDate('2028-01-31')).toBe('2028-02-29');
    expect(nextMonthDate('2026-03-31')).toBe('2026-04-30');
  });

  it('dezembro vira janeiro do ano seguinte', () => {
    expect(nextMonthDate('2026-12-31')).toBe('2027-01-31');
  });
});
