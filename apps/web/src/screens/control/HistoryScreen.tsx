import {
  PAYMENT_METHOD_LABEL,
  formatPriceCents,
  orderItemDescription,
  orderPlaceLabel,
  orderTotalCents,
} from '@food-stack/shared';
import { PeriodFilter } from '../../components/PeriodFilter';
import { StatusBadge } from '../../components/StatusBadge';
import { groupByDay } from '../../orders/history-period';
import { useOrders } from '../../orders/orders-store';
import { usePeriodFilter } from '../../orders/use-period-filter';

const timeFormatter = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const dayFormatter = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

/** "AAAA-MM-DD" (dia local) para o cabeçalho do grupo. */
const formatDay = (day: string): string => {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  return dayFormatter.format(new Date(year, month - 1, date));
};

const countLabel = (count: number): string => `${count} ${count === 1 ? 'pedido' : 'pedidos'}`;

export function HistoryScreen() {
  const orders = useOrders();
  const filter = usePeriodFilter();
  const inPeriod = filter.apply(orders);
  const days = groupByDay(inPeriod);

  return (
    <div className="p-4 lg:p-0">
      <section aria-labelledby="historico-titulo" className="card-surface p-4">
        <h2 id="historico-titulo" className="text-lg font-bold">
          Histórico de pedidos <span className="text-slate-600">({inPeriod.length})</span>
        </h2>

        <PeriodFilter idPrefix="historico" label="Período do histórico" filter={filter} />

        {!filter.inverted && days.length === 0 && (
          <p className="mt-3 text-sm text-slate-600">
            {orders.length === 0
              ? 'Nenhum pedido registrado.'
              : 'Nenhum pedido com esses filtros. Ajuste a busca, o horário ou use "Limpar filtros".'}
          </p>
        )}

        {days.map(({ day, orders: dayOrders }) => (
          <section key={day} aria-labelledby={`dia-${day}`} className="mt-5">
            <h3
              id={`dia-${day}`}
              className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-300 pb-1 text-base font-bold capitalize text-slate-900"
            >
              {formatDay(day)}
              <span className="text-sm font-medium normal-case text-slate-600">
                {countLabel(dayOrders.length)}
              </span>
            </h3>
            <ul className="divide-y divide-slate-200">
              {dayOrders.map((order) => (
                <li key={order.id} className="py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-slate-900">
                      {orderPlaceLabel(order)}
                      {order.customerName && (
                        <span className="font-semibold text-slate-700"> · {order.customerName}</span>
                      )}
                      <span className="ml-2 text-sm font-normal text-slate-600">
                        {timeFormatter.format(new Date(order.createdAt))}
                      </span>
                    </p>
                    <StatusBadge status={order.status} />
                  </div>
                  <p className="mt-1 break-words text-sm text-slate-700">
                    {order.items.map((item) => `${item.quantity}x ${orderItemDescription(item)}`).join(', ')}
                  </p>
                  {orderTotalCents(order.items) !== null && (
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      Total: {formatPriceCents(orderTotalCents(order.items) ?? 0)}
                    </p>
                  )}
                  {order.notes && (
                    <p className="mt-1 break-words text-sm text-slate-700">
                      <span className="font-semibold">Obs.:</span> {order.notes}
                    </p>
                  )}
                  {order.payments.length > 0 && (
                    <p className="mt-1 break-words text-sm text-slate-600">
                      {order.paymentScope === 'check' ? 'Pago na comanda' : 'Pago na mesa'}:{' '}
                      {order.payments
                        .map((payment) => `${PAYMENT_METHOD_LABEL[payment.method]} ${formatPriceCents(payment.amountCents)}`)
                        .join(' + ')}
                    </p>
                  )}
                  {order.createdByName && (
                    <p className="mt-1 break-words text-sm text-slate-600">
                      Atendente: {order.createdByName}
                    </p>
                  )}
                  {order.advancedByName && (
                    <p className="mt-1 break-words text-sm text-slate-600">
                      Cozinha: {order.advancedByName}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </section>
    </div>
  );
}
