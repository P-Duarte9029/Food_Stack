import { useEffect, useState } from 'react';
import type { TableBill } from '@food-stack/shared';
import { fetchTableBill } from './table-sessions-store';

export type BillState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; bill: TableBill };

/** Busca o consumo da mesa (ou de uma comanda) no servidor; `retry` tenta de novo após falha. */
export function useTableBill(sessionId: string, checkId?: string): { state: BillState; retry: () => void } {
  const [state, setState] = useState<BillState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    fetchTableBill(sessionId, checkId)
      .then((bill) => {
        if (!cancelled) setState({ status: 'ready', bill });
      })
      .catch((failure: unknown) => {
        if (cancelled) return;
        const message =
          failure instanceof Error ? failure.message : 'Não foi possível carregar o consumo.';
        setState({ status: 'error', message });
      });
    return () => {
      cancelled = true;
    };
  }, [sessionId, checkId, attempt]);

  return { state, retry: () => setAttempt((current) => current + 1) };
}
