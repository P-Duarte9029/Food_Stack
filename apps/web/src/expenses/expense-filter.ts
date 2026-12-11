import type { Expense } from '@food-stack/shared';

export type ExpenseFilter = 'open' | 'overdue' | 'paid' | 'all';

export const EXPENSE_FILTERS: readonly { value: ExpenseFilter; label: string }[] = [
  { value: 'open', label: 'Em aberto' },
  { value: 'overdue', label: 'Vencidas' },
  { value: 'paid', label: 'Pagas' },
  { value: 'all', label: 'Todas' },
];

/** "Em aberto" inclui as vencidas: são contas ainda por pagar. */
const matches = (expense: Expense, filter: ExpenseFilter): boolean => {
  if (filter === 'all') return true;
  if (filter === 'paid') return expense.status === 'paid';
  if (filter === 'overdue') return expense.status === 'overdue';
  return expense.status !== 'paid';
};

/** Em aberto e vencidas: as que vencem primeiro no topo. Pagas e "todas": as mais recentes no topo. */
export function filterExpenses(expenses: readonly Expense[], filter: ExpenseFilter): Expense[] {
  const chosen = expenses.filter((expense) => matches(expense, filter));
  const unpaidFirst = filter === 'open' || filter === 'overdue';
  const byDue = (a: Expense, b: Expense) => a.dueDate.localeCompare(b.dueDate);
  return [...chosen].sort(unpaidFirst ? byDue : (a, b) => byDue(b, a));
}

export interface ExpenseTotals {
  openCents: number;
  openCount: number;
  overdueCents: number;
  overdueCount: number;
}

/** O que ainda falta pagar (inclui as vencidas) e, desse total, o que já venceu. */
export function expenseTotals(expenses: readonly Expense[]): ExpenseTotals {
  const totals: ExpenseTotals = { openCents: 0, openCount: 0, overdueCents: 0, overdueCount: 0 };
  for (const expense of expenses) {
    if (expense.status === 'paid') continue;
    totals.openCents += expense.amountCents;
    totals.openCount += 1;
    if (expense.status === 'overdue') {
      totals.overdueCents += expense.amountCents;
      totals.overdueCount += 1;
    }
  }
  return totals;
}

/** "2026-12-31" como "31/12/2026", sem passar por fuso. */
export const formatIsoDate = (isoDate: string): string => isoDate.split('-').reverse().join('/');
