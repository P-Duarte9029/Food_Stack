import { REALTIME_EVENTS, expenseSchema, type Expense, type ExpenseInput } from '@food-stack/shared';
import { z } from 'zod';
import { request } from '../api/client';
import { socket } from '../realtime/socket';
import { createRemoteStore } from '../store/remote-store';

const expensesSchema = z.array(expenseSchema);

const store = createRemoteStore<Expense[]>([], () => request('GET', '/expenses', expensesSchema));

socket.on(REALTIME_EVENTS.expensesChanged, (payload: unknown) => {
  const parsed = expensesSchema.safeParse(payload);
  if (parsed.success) store.set(parsed.data);
});

/** Despesas e contas do restaurante, calculadas pelo servidor (status inclusive). Só o gerente lê. */
export const useExpenses = store.use;
export const useExpensesLoaded = store.useLoaded;

const reload = async (): Promise<void> => store.set(await request('GET', '/expenses', expensesSchema));

export async function addExpense(input: ExpenseInput): Promise<void> {
  await request('POST', '/expenses', expenseSchema, input);
  await reload();
}

export async function updateExpense(id: string, input: ExpenseInput): Promise<void> {
  await request('PUT', `/expenses/${id}`, expenseSchema, input);
  await reload();
}

export async function payExpense(id: string): Promise<void> {
  await request('POST', `/expenses/${id}/pay`, expenseSchema);
  await reload();
}

export async function unpayExpense(id: string): Promise<void> {
  await request('POST', `/expenses/${id}/unpay`, expenseSchema);
  await reload();
}

export async function removeExpense(id: string): Promise<void> {
  await request('DELETE', `/expenses/${id}`, z.null());
  await reload();
}
