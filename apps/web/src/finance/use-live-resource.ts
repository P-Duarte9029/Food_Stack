import { useEffect, useState } from 'react';
import { REALTIME_EVENTS } from '@food-stack/shared';
import type { ZodType } from 'zod';
import { request } from '../api/client';
import { socket } from '../realtime/socket';

export type LiveState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: T };

/**
 * Lê uma rota do Financeiro e a mantém atualizada: recarrega quando uma mesa ou comanda fecha (entra um
 * pagamento), quando uma despesa muda e quando o caixa muda. `retry` tenta de novo após falha; `apply` mostra
 * já a resposta de uma ação (a recarga por evento chega depois e confirma).
 */
export function useLiveResource<T>(
  path: string,
  schema: ZodType<T>,
): { state: LiveState<T>; retry: () => void; apply: (data: T) => void } {
  const [state, setState] = useState<LiveState<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = (initial: boolean) => {
      if (initial) setState({ status: 'loading' });
      request('GET', path, schema)
        .then((data) => {
          if (!cancelled) setState({ status: 'ready', data });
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
    socket.on(REALTIME_EVENTS.cashChanged, reload);
    return () => {
      cancelled = true;
      socket.off(REALTIME_EVENTS.tableSessionsChanged, reload);
      socket.off(REALTIME_EVENTS.expensesChanged, reload);
      socket.off(REALTIME_EVENTS.cashChanged, reload);
    };
  }, [path, schema, attempt]);

  return {
    state,
    retry: () => setAttempt((current) => current + 1),
    apply: (data) => setState({ status: 'ready', data }),
  };
}
