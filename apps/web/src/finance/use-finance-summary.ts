import { financeSummarySchema, type FinanceSummary } from '@food-stack/shared';
import { useLiveResource } from './use-live-resource';

export type FinanceSummaryState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; summary: FinanceSummary };

/** Resumo do Financeiro, calculado pelo servidor e atualizado quando entra pagamento ou muda despesa. */
export function useFinanceSummary(): { state: FinanceSummaryState; retry: () => void } {
  const { state, retry } = useLiveResource('/finance/summary', financeSummarySchema);
  return { state: state.status === 'ready' ? { status: 'ready', summary: state.data } : state, retry };
}
