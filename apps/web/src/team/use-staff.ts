import { useEffect, useState } from 'react';
import { z } from 'zod';
import { userSummarySchema, type UserSummary } from '@food-stack/shared';
import { request } from '../api/client';

const usersSchema = z.array(userSummarySchema);

export type StaffState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; staff: readonly UserSummary[] };

/** Equipe do restaurante (gerente), lida uma vez ao abrir a tela. */
export function useStaff(): { state: StaffState; retry: () => void } {
  const [state, setState] = useState<StaffState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    request('GET', '/users', usersSchema)
      .then((staff) => {
        if (!cancelled) setState({ status: 'ready', staff });
      })
      .catch((failure: unknown) => {
        if (cancelled) return;
        setState({
          status: 'error',
          message: failure instanceof Error ? failure.message : 'Não foi possível carregar a equipe.',
        });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  return { state, retry: () => setAttempt((current) => current + 1) };
}
