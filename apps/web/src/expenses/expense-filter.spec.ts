import { describe, expect, it } from 'vitest';
import type { Expense } from '@food-stack/shared';
import { expenseTotals, filterExpenses, formatIsoDate } from './expense-filter';

const expense = (id: string, dueDate: string, status: Expense['status'], amountCents = 1000): Expense => ({
  id,
  description: id,
  category: 'other',
  amountCents,
  dueDate,
  recurring: false,
  paidAt: status === 'paid' ? '2026-12-01T10:00:00.000Z' : null,
  status,
});

const all = [
  expense('luz', '2026-12-20', 'open', 12000),
  expense('aluguel', '2026-12-05', 'overdue', 350000),
  expense('gas', '2026-11-10', 'paid', 8000),
  expense('internet', '2026-12-25', 'open', 9000),
];
const ids = (list: Expense[]) => list.map((item) => item.id);

describe('filterExpenses', () => {
  it('em aberto inclui as vencidas e mostra primeiro o que vence antes', () => {
    expect(ids(filterExpenses(all, 'open'))).toEqual(['aluguel', 'luz', 'internet']);
  });

  it('vencidas mostra só as vencidas', () => {
    expect(ids(filterExpenses(all, 'overdue'))).toEqual(['aluguel']);
  });

  it('pagas mostra só as pagas', () => {
    expect(ids(filterExpenses(all, 'paid'))).toEqual(['gas']);
  });

  it('todas mostra tudo, das mais recentes para as mais antigas', () => {
    expect(ids(filterExpenses(all, 'all'))).toEqual(['internet', 'luz', 'aluguel', 'gas']);
  });

  it('não altera a lista original', () => {
    const copy = [...all];
    filterExpenses(all, 'all');
    expect(all).toEqual(copy);
  });
});

describe('expenseTotals', () => {
  it('soma o que falta pagar e, desse total, o que já venceu', () => {
    expect(expenseTotals(all)).toEqual({ openCents: 371000, openCount: 3, overdueCents: 350000, overdueCount: 1 });
  });

  it('sem despesas, tudo zero', () => {
    expect(expenseTotals([])).toEqual({ openCents: 0, openCount: 0, overdueCents: 0, overdueCount: 0 });
  });
});

describe('formatIsoDate', () => {
  it('vira dia/mês/ano', () => {
    expect(formatIsoDate('2026-12-31')).toBe('31/12/2026');
  });
});
