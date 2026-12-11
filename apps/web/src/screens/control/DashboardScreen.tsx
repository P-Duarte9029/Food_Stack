import { useState } from 'react';
import { formatPriceCents } from '@food-stack/shared';
import { BarChart } from '../../components/charts/BarChart';
import { seriesColor } from '../../components/charts/chart-colors';
import { DonutChart } from '../../components/charts/DonutChart';
import { HorizontalBars } from '../../components/charts/HorizontalBars';
import { ChartCard, Legend } from '../../components/ChartCard';
import { Change, MetricCard } from '../../components/MetricCard';
import { useAuth } from '../../auth/auth-store';
import {
  allDelivered,
  deliveredIn,
  monthToDateRange,
  openOrdersSummary,
  percentChange,
  previousMonthSameSpanRange,
  revenueSeries,
  salesByCategory,
  salesByHour,
  summarize,
  todayRange,
  topProducts,
  yesterdayRange,
  type Granularity,
} from '../../dashboard/metrics';
import { monthShortLabel } from '../../finance/period-label';
import { useFinanceSummary } from '../../finance/use-finance-summary';
import { useOrders } from '../../orders/orders-store';
import { useMenu, useModules, useTablesCount } from '../../restaurant/restaurant-store';
import { useTableSessions } from '../../table-sessions/table-sessions-store';

const GRANULARITY_OPTIONS: readonly { value: Granularity; label: string; subtitle: string }[] = [
  { value: 'day', label: 'Dia', subtitle: 'Últimos 14 dias' },
  { value: 'week', label: 'Semana', subtitle: 'Últimas 8 semanas, de segunda a domingo' },
  { value: 'month', label: 'Mês', subtitle: 'Últimos 6 meses' },
];

const TOP_PRODUCTS = 5;

const longDate = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

const money = (cents: number | null): string => (cents === null ? '—' : formatPriceCents(cents));

const countLabel = (count: number, one: string, many: string): string =>
  `${count} ${count === 1 ? one : many}`;

const firstName = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

/**
 * Com o Financeiro ligado: faturamento (pagamentos recebidos) e despesas (contas pagas) dos últimos 6 meses.
 * Vem do servidor, que corta os meses no fuso do restaurante. Difere do "Faturamento do mês" do painel, que
 * conta pedidos entregues.
 */
function RevenueAndExpensesChart() {
  const { state, retry } = useFinanceSummary();
  return (
    <ChartCard
      title="Faturamento e despesas"
      subtitle="Últimos 6 meses, pagamentos recebidos e contas pagas"
      source="real"
    >
      {state.status === 'loading' && (
        <p role="status" className="text-sm text-slate-600">
          Carregando...
        </p>
      )}
      {state.status === 'error' && (
        <div role="alert">
          <p className="text-sm text-red-700">{state.message}</p>
          <button
            type="button"
            onClick={retry}
            className="mt-2 min-h-11 rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Tentar de novo
          </button>
        </div>
      )}
      {state.status === 'ready' && (
        <>
          <Legend
            items={[
              { name: 'Faturamento', swatch: seriesColor(0).swatch },
              { name: 'Despesas', swatch: seriesColor(2).swatch },
            ]}
          />
          <BarChart
            groups={state.summary.monthly.map((point) => ({
              label: monthShortLabel(point.month),
              values: [point.revenueCents, point.expensesCents],
            }))}
            seriesNames={['Faturamento', 'Despesas']}
            ariaLabel="Faturamento e despesas dos últimos seis meses"
            colorIndexes={[0, 2]}
          />
        </>
      )}
    </ChartCard>
  );
}

export function DashboardScreen() {
  const { user } = useAuth();
  const orders = useOrders();
  const menu = useMenu();
  const tablesCount = useTablesCount();
  const { finance } = useModules();
  const openSessions = useTableSessions();
  const [granularity, setGranularity] = useState<Granularity>('day');

  const now = new Date();
  const today = summarize(deliveredIn(orders, todayRange(now)));
  const yesterday = summarize(deliveredIn(orders, yesterdayRange(now)));
  const month = summarize(deliveredIn(orders, monthToDateRange(now)));
  const previousMonth = summarize(deliveredIn(orders, previousMonthSameSpanRange(now)));
  const open = openOrdersSummary(orders);

  const todayDelivered = deliveredIn(orders, todayRange(now));
  const monthDelivered = deliveredIn(orders, monthToDateRange(now));
  const hours = salesByHour(todayDelivered);
  const peak = hours.reduce((best, bucket) => (bucket.cents > best.cents ? bucket : best), { hour: 0, cents: 0 });
  const series = revenueSeries(allDelivered(orders), granularity, now);
  const monthlyRevenue = revenueSeries(allDelivered(orders), 'month', now);
  const categories = salesByCategory(monthDelivered, menu);
  const ranking = topProducts(monthDelivered, TOP_PRODUCTS);
  const topToday = topProducts(todayDelivered, 1)[0];

  const occupied = openSessions.length;
  const free = tablesCount === null ? null : Math.max(0, tablesCount - occupied);
  const selected = GRANULARITY_OPTIONS.find((option) => option.value === granularity) ?? GRANULARITY_OPTIONS[0];

  return (
    <div className="space-y-5 p-4 lg:p-0">
      <header>
        <h2 className="text-2xl font-bold sm:text-3xl">
          {user ? `Bom serviço, ${firstName(user.name)}.` : 'Painel central'}
        </h2>
        <p className="text-sm text-slate-600">
          <span className="first-letter:uppercase">{longDate.format(now)}</span> · faturamento considera pedidos entregues.
        </p>
      </header>

      <section aria-label="Indicadores principais" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Faturamento de hoje"
          value={money(today.revenueCents)}
          highlight={<Change percent={percentChange(today.revenueCents, yesterday.revenueCents)} versus="vs. ontem" />}
          detail={`Ontem: ${money(yesterday.revenueCents)}`}
        />
        <MetricCard
          label="Faturamento do mês"
          value={money(month.revenueCents)}
          highlight={
            <Change
              percent={percentChange(month.revenueCents, previousMonth.revenueCents)}
              versus="vs. mês anterior"
            />
          }
          detail={`Mês anterior no mesmo período: ${money(previousMonth.revenueCents)}`}
        />
        <MetricCard
          label="Pedidos de hoje"
          value={String(today.orders)}
          highlight={<Change percent={percentChange(today.orders, yesterday.orders)} versus="vs. ontem" />}
          detail={`${countLabel(month.orders, 'pedido', 'pedidos')} no mês`}
        />
        <MetricCard
          label="Ticket médio de hoje"
          value={money(today.averageTicketCents)}
          highlight={
            today.averageTicketCents !== null && yesterday.averageTicketCents !== null ? (
              <Change
                percent={percentChange(today.averageTicketCents, yesterday.averageTicketCents)}
                versus="vs. ontem"
              />
            ) : undefined
          }
          detail={`No mês: ${money(month.averageTicketCents)}`}
        />
        <MetricCard
          label="Clientes atendidos hoje"
          value={String(today.customers)}
          highlight={<Change percent={percentChange(today.customers, yesterday.customers)} versus="vs. ontem" />}
          detail="Nomes distintos de comanda e balcão"
        />
        <MetricCard
          label="Pedidos em andamento"
          value={String(open.total)}
          highlight={
            <span className="text-xs font-medium text-success">
              {countLabel(open.ready, 'pronto para servir', 'prontos para servir')}
            </span>
          }
          detail={`${open.inKitchen} na cozinha agora`}
        />
        <MetricCard
          label="Mesas ocupadas"
          value={tablesCount === null ? String(occupied) : `${occupied} de ${tablesCount}`}
          highlight={
            free === null ? undefined : (
              <span className="text-xs font-medium text-slate-700">
                {countLabel(free, 'mesa disponível', 'mesas disponíveis')}
              </span>
            )
          }
          detail={tablesCount === null ? 'Número de mesas não carregado' : undefined}
        />
        <MetricCard
          label="Mais vendido hoje"
          value={topToday?.name ?? '—'}
          highlight={
            topToday ? (
              <span className="text-xs font-medium text-success">{countLabel(topToday.quantity, 'unidade', 'unidades')}</span>
            ) : undefined
          }
          detail={topToday ? money(topToday.cents) : 'Nenhum pedido entregue hoje'}
        />
      </section>

      <ChartCard
        title="Vendas por hora"
        subtitle="Pedidos entregues hoje, do almoço ao jantar"
        aside={
          peak.cents > 0 ? (
            <p className="text-[13px] font-semibold tabular-nums text-brand-strong">
              Pico {peak.hour}h · {formatPriceCents(peak.cents)}
            </p>
          ) : undefined
        }
      >
        <BarChart
          groups={hours.map((bucket) => ({ label: `${bucket.hour}h`, values: [bucket.cents] }))}
          seriesNames={['Faturamento']}
          ariaLabel="Faturamento de hoje por hora"
        />
      </ChartCard>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <ChartCard
          title="Faturamento por período"
          subtitle={selected?.subtitle}
          aside={
            <div role="group" aria-label="Agrupar faturamento por" className="flex rounded-full bg-slate-100 p-1">
              {GRANULARITY_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={granularity === option.value}
                  onClick={() => setGranularity(option.value)}
                  className={`min-h-11 rounded-full px-4 text-sm font-semibold transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                    granularity === option.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-700'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          }
        >
          <BarChart
            groups={series.map((point) => ({ label: point.label, values: [point.cents] }))}
            seriesNames={['Faturamento']}
            ariaLabel={`Faturamento por ${selected?.label.toLowerCase() ?? 'período'}`}
          />
        </ChartCard>

        <ChartCard title="Vendas por categoria" subtitle="Mês atual, pedidos entregues">
          {categories.length > 0 ? (
            <DonutChart
              slices={categories.map((entry) => ({ label: entry.category, cents: entry.cents }))}
              totalLabel="no mês"
              ariaLabel="Faturamento do mês por categoria do cardápio"
            />
          ) : (
            <p className="text-sm text-slate-600">Sem vendas entregues neste mês.</p>
          )}
        </ChartCard>

        <ChartCard title="Produtos mais vendidos" subtitle="Mês atual, por quantidade">
          {ranking.length > 0 ? (
            <HorizontalBars
              bars={ranking.map((product) => ({
                label: product.name,
                value: product.quantity,
                valueText: `${product.quantity} un. · ${formatPriceCents(product.cents)}`,
              }))}
            />
          ) : (
            <p className="text-sm text-slate-600">Sem vendas entregues neste mês.</p>
          )}
        </ChartCard>

        {finance ? (
          <RevenueAndExpensesChart />
        ) : (
          <ChartCard title="Faturamento" subtitle="Últimos 6 meses, pedidos entregues">
            <BarChart
              groups={monthlyRevenue.map((point) => ({ label: point.label, values: [point.cents] }))}
              seriesNames={['Faturamento']}
              ariaLabel="Faturamento dos últimos seis meses"
            />
          </ChartCard>
        )}
      </div>
    </div>
  );
}
