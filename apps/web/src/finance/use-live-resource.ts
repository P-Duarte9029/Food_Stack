import { useEffect, useState } from 'react';
import { REALTIME_EVENTS } from '@food-stack/shared';
import type { ZodType } from 'zod';
import { request } from '../api/client';
import { subscribeAuth } from '../auth/auth-store';
import { socket } from '../realtime/socket';
import { forgetAllResources, recallResource, rememberResource } from './last-seen';

export type LiveState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: T };

// Quem entra ou sai não herda o que o anterior viu.
subscribeAuth(forgetAllResources);

/**
 * Lê uma rota do Financeiro e a mantém atualizada: recarrega quando uma mesa ou comanda fecha (entra um
 * pagamento), quando uma despesa muda e quando o caixa muda. `retry` tenta de novo após falha; `apply` mostra
 * já a resposta de uma ação (a recarga por evento chega depois e confirma). Ao voltar para uma rota já vista, mostra
 * na hora a última resposta e a atualiza em segundo plano, sem passar por "carregando".
 */
export function useLiveResource<T>(
  path: string,
  schema: ZodType<T>,
): { state: LiveState<T>; retry: () => void; apply: (data: T) => void } {
  const seenState = (): LiveState<T> => {
    const seen = recallResource(path, schema);
    return seen === null ? { status: 'loading' } : { status: 'ready', data: seen };
  };
  const [state, setState] = useState<LiveState<T>>(seenState);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = (initial: boolean) => {
      const showing = initial ? seenState() : null;
      if (showing) setState(showing);
      request('GET', path, schema)
        .then((data) => {
          rememberResource(path, data);
          if (!cancelled) setState({ status: 'ready', data });
        })
        .catch((failure: unknown) => {
          // Com algo na tela, uma falha de atualização não o troca por erro; sem nada, mostra o erro.
          if (cancelled || !initial || showing?.status === 'ready') return;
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
    apply: (data) => {
      rememberResource(path, data);
      setState({ status: 'ready', data });
    },
  };
}
