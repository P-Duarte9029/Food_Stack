import { useState } from 'react';
import type { Order } from '@food-stack/shared';
import { filterByPeriod, filterByTimeRange, isInvertedPeriod, localDayKey } from './history-period';

export interface PeriodFilterState {
  from: string;
  to: string;
  timeFrom: string;
  timeTo: string;
  setFrom: (value: string) => void;
  setTo: (value: string) => void;
  setTimeFrom: (value: string) => void;
  setTimeTo: (value: string) => void;
  /** Data inicial depois da final: nada é mostrado até o período ser corrigido. */
  inverted: boolean;
  showToday: () => void;
  clear: () => void;
  /** Pedidos dentro do período e da faixa de horário (vazio se o período estiver invertido). */
  apply: <T extends Pick<Order, 'createdAt'>>(orders: readonly T[]) => T[];
}

/**
 * Filtro de período e horário do histórico e da performance da equipe: abre no dia de hoje; data ou hora vazia
 * deixa aquela ponta em aberto. As regras puras ficam em `history-period.ts`.
 */
export function usePeriodFilter(): PeriodFilterState {
  const [from, setFrom] = useState(() => localDayKey(new Date()));
  const [to, setTo] = useState(() => localDayKey(new Date()));
  const [timeFrom, setTimeFrom] = useState('');
  const [timeTo, setTimeTo] = useState('');
  const inverted = isInvertedPeriod(from, to);

  return {
    from,
    to,
    timeFrom,
    timeTo,
    setFrom,
    setTo,
    setTimeFrom,
    setTimeTo,
    inverted,
    showToday: () => {
      const today = localDayKey(new Date());
      setFrom(today);
      setTo(today);
    },
    clear: () => {
      setFrom('');
      setTo('');
      setTimeFrom('');
      setTimeTo('');
    },
    apply: (orders) => (inverted ? [] : filterByTimeRange(filterByPeriod(orders, from, to), timeFrom, timeTo)),
  };
}
