import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { formatPriceCents } from '@food-stack/shared';
import { PeriodFilter } from '../../components/PeriodFilter';
import { useOrders } from '../../orders/orders-store';
import { usePeriodFilter } from '../../orders/use-period-filter';
import { cookPerformance, waiterPerformance, type WaiterMetric } from '../../team/performance';
import { useStaff } from '../../team/use-staff';

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';
const th = 'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600';
const td = 'px-3 py-2.5 text-sm text-slate-800';

type Group = 'waiters' | 'cooks';

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);

/** Grupo de botões de escolha única: o estado vai em `aria-pressed`, além do destaque visual. */
function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { id: T; label: string }[];
  onChange: (next: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
          className={`min-h-11 rounded-full px-4 text-sm font-semibold ${focusRing} ${
            value === option.id
              ? 'bg-brand-soft text-brand-strong'
              : 'border border-slate-300 bg-white text-slate-900'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Cabeçalho de coluna; a ordenada ganha `aria-sort` e a seta, além do destaque. */
function SortedHeader({ children, sorted }: { children: string; sorted: boolean }) {
  return (
    <th scope="col" aria-sort={sorted ? 'descending' : undefined} className={`${th} text-right`}>
      <span className={`inline-flex items-center gap-1 ${sorted ? 'text-slate-900' : ''}`}>
        {sorted && <ChevronDown aria-hidden className="size-3.5" />}
        {children}
      </span>
    </th>
  );
}

const inactiveNote = (active: boolean) =>
  active ? null : <span className="ml-2 text-xs font-normal text-slate-600">(inativo)</span>;

/**
 * Performance da equipe (gerente): ranking de atendentes por atendimentos ou valor arrecadado e de cozinheiros por
 * pratos preparados, sobre os pedidos do período e da faixa de horário escolhidos (pela hora de criação do
 * pedido, como no histórico).
 */
export function PerformanceScreen() {
  const orders = useOrders();
  const { state, retry } = useStaff();
  const filter = usePeriodFilter();
  const [group, setGroup] = useState<Group>('waiters');
  const [metric, setMetric] = useState<WaiterMetric>('attendances');

  const inPeriod = filter.apply(orders);
  const staff = state.status === 'ready' ? state.staff : [];
  const waiters = waiterPerformance(inPeriod, staff, metric);
  const cooks = cookPerformance(inPeriod, staff);

  return (
    <section aria-labelledby="performance-titulo" className="card-surface p-4">
      <h2 id="performance-titulo" className="text-lg font-bold">
        Performance da equipe <span className="text-slate-600">({inPeriod.length} {inPeriod.length === 1 ? 'pedido' : 'pedidos'})</span>
      </h2>

      <PeriodFilter idPrefix="performance" label="Período da performance" filter={filter} />

      <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-3">
        <Choice
          label="Equipe"
          value={group}
          onChange={setGroup}
          options={[
            { id: 'waiters', label: 'Atendentes' },
            { id: 'cooks', label: 'Cozinheiros' },
          ]}
        />
        {group === 'waiters' && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-slate-700">Ordenar por</span>
            <Choice
              label="Ordenar atendentes por"
              value={metric}
              onChange={setMetric}
              options={[
                { id: 'attendances', label: 'Atendimentos' },
                { id: 'revenue', label: 'Valor arrecadado' },
              ]}
            />
          </div>
        )}
      </div>

      {state.status === 'loading' && (
        <p role="status" className="mt-4 text-sm text-slate-600">
          Carregando...
        </p>
      )}
      {state.status === 'error' && (
        <div role="alert" className="mt-4">
          <p className="text-sm text-red-700">{state.message}</p>
          <button
            type="button"
            onClick={retry}
            className={`mt-2 min-h-11 rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 ${focusRing}`}
          >
            Tentar de novo
          </button>
        </div>
      )}

      {state.status === 'ready' && group === 'waiters' && (
        <>
          {waiters.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">Nenhum atendente cadastrado. Cadastre na aba Equipe.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-96">
                <caption className="sr-only">Atendimentos e valor arrecadado por atendente no período</caption>
                <thead className="border-b border-slate-200">
                  <tr>
                    <th scope="col" className={`${th} w-10`}>#</th>
                    <th scope="col" className={th}>Atendente</th>
                    <SortedHeader sorted={metric === 'attendances'}>Atendimentos</SortedHeader>
                    <SortedHeader sorted={metric === 'revenue'}>Valor arrecadado</SortedHeader>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {waiters.map((row, index) => (
                    <tr key={row.id}>
                      <td className={`${td} tabular-nums text-slate-600`}>{index + 1}</td>
                      <th scope="row" className={`${td} text-left font-medium`}>
                        {row.name}
                        {inactiveNote(row.active)}
                      </th>
                      <td className={`${td} text-right tabular-nums ${metric === 'attendances' ? 'font-semibold' : ''}`}>
                        {row.attendances}
                      </td>
                      <td className={`${td} text-right tabular-nums ${metric === 'revenue' ? 'font-semibold' : ''}`}>
                        {formatPriceCents(row.revenueCents)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-slate-200">
                  <tr>
                    <th scope="row" colSpan={2} className={`${td} text-left font-semibold`}>Total</th>
                    <td className={`${td} text-right font-semibold tabular-nums`}>
                      {sum(waiters.map((row) => row.attendances))}
                    </td>
                    <td className={`${td} text-right font-semibold tabular-nums`}>
                      {formatPriceCents(sum(waiters.map((row) => row.revenueCents)))}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
          <p className="mt-3 text-xs text-slate-600">
            Atendimento é uma mesa ou um balcão em que a pessoa lançou pedidos: várias entradas na mesma mesa contam
            uma vez. O valor arrecadado soma os pedidos que ela lançou e que já foram entregues; pedido sem preço
            completo não entra na soma.
          </p>
        </>
      )}

      {state.status === 'ready' && group === 'cooks' && (
        <>
          {cooks.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">Nenhum cozinheiro cadastrado. Cadastre na aba Equipe.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-96">
                <caption className="sr-only">Pratos e pedidos preparados por cozinheiro no período</caption>
                <thead className="border-b border-slate-200">
                  <tr>
                    <th scope="col" className={`${th} w-10`}>#</th>
                    <th scope="col" className={th}>Cozinheiro</th>
                    <SortedHeader sorted>Pratos preparados</SortedHeader>
                    <th scope="col" className={`${th} text-right`}>Pedidos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cooks.map((row, index) => (
                    <tr key={row.id}>
                      <td className={`${td} tabular-nums text-slate-600`}>{index + 1}</td>
                      <th scope="row" className={`${td} text-left font-medium`}>
                        {row.name}
                        {inactiveNote(row.active)}
                      </th>
                      <td className={`${td} text-right font-semibold tabular-nums`}>{row.dishes}</td>
                      <td className={`${td} text-right tabular-nums`}>{row.orders}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-slate-200">
                  <tr>
                    <th scope="row" colSpan={2} className={`${td} text-left font-semibold`}>Total</th>
                    <td className={`${td} text-right font-semibold tabular-nums`}>{sum(cooks.map((row) => row.dishes))}</td>
                    <td className={`${td} text-right font-semibold tabular-nums`}>{sum(cooks.map((row) => row.orders))}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
          <p className="mt-3 text-xs text-slate-600">
            A produção conta os pedidos que a pessoa levou até "pronto" e os pratos deles. O sistema guarda só quem deu o
            último avanço do pedido, então ele conta para quem o terminou.
          </p>
        </>
      )}
    </section>
  );
}
