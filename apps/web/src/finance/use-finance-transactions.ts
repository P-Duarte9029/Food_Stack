import { financeTransactionsSchema, type FinanceTransactions } from '@food-stack/shared';
import { useLiveResource, type LiveState } from './use-live-resource';

/** Últimas movimentações (pagamentos recebidos e despesas pagas), atualizadas em tempo real. */
export function useFinanceTransactions(): { state: LiveState<FinanceTransactions>; retry: () => void } {
  return useLiveResource('/finance/transactions', financeTransactionsSchema);
}
