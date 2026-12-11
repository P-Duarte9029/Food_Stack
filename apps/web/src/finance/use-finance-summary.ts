import { useEffect, useState } from 'react';
import { REALTIME_EVENTS, financeSummarySchema, type FinanceSummary } from '@food-stack/shared';
import { request } from '../api/client';
import { socket } from '../realtime/socket';

export type FinanceSummaryState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; summary: FinanceSummary };

/**
 * Receita do Financeiro, calculada pelo servidor. Recarrega quando uma mesa ou comanda fecha (entra um
 * pagamento) e quando uma despesa muda; `retry` tenta de novo após falha.
 */
export function useFinanceSummary(): { state: FinanceSummaryState; retry: () => void } {
  const [state, setState] = useState<FinanceSummaryState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = (initial: boolean) => {
      if (initial) setState({ status: 'loading' });
      request('GET', '/finance/summary', financeSummarySchema)
        .then((summary) => {
          if (!cancelled) setState({ status: 'ready', summary });
        })
        .catch((failure: unknown) => {
          if (cancelled || !initial) return;
          setState({
            status: 'error',
            message: failure instanceof Error ? failure.message : 'Não foi possível carregar o financeiro.',
          });
        });
    };
    load(true);
    const reload = () => load(false);
    socket.on(REALTIME_EVENTS.tableSessionsChanged, reload);
    socket.on(REALTIME_EVENTS.expensesChanged, reload);
    return () => {
      cancelled = true;
      socket.off(REALTIME_EVENTS.tableSessionsChanged, reload);
      socket.off(REALTIME_EVENTS.expensesChanged, reload);
    };
  }, [attempt]);

  return { state, retry: () => setAttempt((current) => current + 1) };
}
