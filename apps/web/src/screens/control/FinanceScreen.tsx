import { TriangleAlert } from 'lucide-react';
import {
  EXPENSE_CATEGORY_LABEL,
  PAYMENT_METHOD_LABEL,
  formatPriceCents,
  type FinanceSummary,
} from '@food-stack/shared';
import { BarChart } from '../../components/charts/BarChart';
import { seriesColor } from '../../components/charts/chart-colors';
import { DonutChart } from '../../components/charts/DonutChart';
import { HorizontalBars } from '../../components/charts/HorizontalBars';
import { LineChart } from '../../components/charts/LineChart';
import { ChartCard, Legend, type DataSource } from '../../components/ChartCard';
import { Change, MetricCard } from '../../components/MetricCard';
import { percentChange } from '../../dashboard/metrics';
import { filterExpenses, formatIsoDate } from '../../expenses/expense-filter';
import { useExpenses } from '../../expenses/expenses-store';
import { dayShortLabel, momentLabel, monthLabel, monthShortLabel } from '../../finance/period-label';
import { useFinanceTransactions } from '../../finance/use-finance-transactions';
import { useHasUnsavedChanges } from '../../navigation/unsaved-changes';
import { PaymentFeesCard } from './PaymentFeesCard';
import { useFinanceSummary, type FinanceSummaryState } from '../../finance/use-finance-summary';
import {
  SAMPLE_COMPARISON_LABEL,
  expectedCashCents,
  sampleBillsToReceive,
  sampleCashClose,
  sampleIndicators,
  samplePlatformFees,
  type DueBill,
  type Money,
} from '../../finance/sample-data';

const TRANSACTION_STATUS: Record<'in' | 'out', { label: string; classes: string }> = {
  in: { label: 'Recebido', classes: 'bg-success-soft text-success-strong' },
  out: { label: 'Pago', classes: 'bg-slate-200 text-slate-800' },
};

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);

const signed = (cents: number): string => `${cents > 0 ? '+' : ''}${formatPriceCents(cents)}`;

const payableDetail = (payable: FinanceSummary['payable']): string => {
  if (payable.count === 0) return 'Nenhuma conta em aberto';
  const open = `${payable.count} ${payable.count === 1 ? 'conta em aberto' : 'contas em aberto'}`;
  return payable.overdueCount === 0
    ? open
    : `${open}, ${payable.overdueCount} ${payable.overdueCount === 1 ? 'vencida' : 'vencidas'}`;
};

const th = 'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-600';
const td = 'px-3 py-2.5 text-sm text-slate-800';

function Indicator({
  label,
  money,
  upIsGood = true,
  detail,
  source = 'sample',
  versus = SAMPLE_COMPARISON_LABEL,
}: {
  label: string;
  money: Money;
  upIsGood?: boolean;
  detail?: string;
  source?: DataSource;
  versus?: string;
}) {
  return (
    <MetricCard
      label={label}
      source={source}
      value={formatPriceCents(money.current)}
      highlight={
        <Change
          percent={percentChange(money.current, money.previous)}
          versus={versus}
          upIsGood={upIsGood}
        />
      }
      detail={detail}
    />
  );
}

const PAYABLE_PREVIEW = 6;

/** Próximas contas a pagar, vindas das despesas lançadas; as vencidas aparecem primeiro e com aviso. */
function PayableList() {
  const upcoming = filterExpenses(useExpenses(), 'open');
  const shown = upcoming.slice(0, PAYABLE_PREVIEW);
  if (shown.length === 0) return <p className="text-sm text-slate-600">Nenhuma conta em aberto.</p>;
  return (
    <div>
      <ul className="divide-y divide-slate-100 text-sm">
        {shown.map((expense) => (
          <li key={expense.id} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0 truncate text-slate-800">{expense.description}</span>
            <span
              className={`flex shrink-0 items-center gap-1 text-xs ${
                expense.status === 'overdue' ? 'font-semibold text-red-800' : 'text-slate-600'
              }`}
            >
              {expense.status === 'overdue' && <TriangleAlert aria-hidden className="size-3.5" />}
              {expense.status === 'overdue' ? 'vencida ' : 'vence '}
              {formatIsoDate(expense.dueDate).slice(0, 5)}
            </span>
            <span className="w-24 shrink-0 text-right tabular-nums text-slate-900">
              {formatPriceCents(expense.amountCents)}
            </span>
          </li>
        ))}
      </ul>
      {upcoming.length > shown.length && (
        <p className="mt-2 text-xs text-slate-600">
          e mais {upcoming.length - shown.length} em{' '}
          <a href="#/controle/despesas" className="font-semibold text-brand-strong underline">
            Despesas
          </a>
        </p>
      )}
    </div>
  );
}

function DueList({ title, bills, tone }: { title: string; bills: readonly DueBill[]; tone: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
        <span className={`text-sm font-semibold tabular-nums ${tone}`}>
          {formatPriceCents(sum(bills.map((bill) => bill.cents)))}
        </span>
      </div>
      <ul className="mt-2 divide-y divide-slate-100 text-sm">
        {bills.map((bill) => (
          <li key={bill.id} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0 truncate text-slate-800">{bill.name}</span>
            <span className="w-20 shrink-0 text-xs text-slate-600">vence {bill.dueOn}</span>
            <span className="w-24 shrink-0 text-right tabular-nums text-slate-900">
              {formatPriceCents(bill.cents)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Indicador calculado pelo servidor: enquanto o resumo não chega (ou falha), mostra o estado no lugar do número. */
function LiveIndicator({
  state,
  label,
  money,
  upIsGood = true,
  detail,
}: {
  state: FinanceSummaryState;
  label: string;
  money: (summary: FinanceSummary) => Money;
  upIsGood?: boolean;
  detail?: string;
}) {
  if (state.status !== 'ready') {
    return (
      <MetricCard
        label={label}
        source="real"
        value={state.status === 'loading' ? 'Carregando...' : 'Indisponível'}
        detail={state.status === 'error' ? state.message : undefined}
      />
    );
  }
  return (
    <Indicator
      label={label}
      source="real"
      money={money(state.summary)}
      upIsGood={upIsGood}
      versus="vs. mesmos dias do mês anterior"
      detail={detail}
    />
  );
}

export function FinanceScreen() {
  const { platformFees, accountsReceivable } = sampleIndicators;
  const { state: finance, retry } = useFinanceSummary();
  // A barra de salvar das taxas é fixa no rodapé: com ela aberta, o fim da tela ganha folga.
  const editingFees = useHasUnsavedChanges();
  const { state: transactions, retry: retryTransactions } = useFinanceTransactions();
  const cashNet =
    finance.status === 'ready'
      ? sum(finance.summary.daily.map((point) => point.inflowCents - point.outflowCents))
      : 0;
  const expectedCash = expectedCashCents(sampleCashClose);
  const cashDifference = sampleCashClose.countedCents - expectedCash;

  const cashRows: readonly { label: string; cents: number }[] = [
    { label: 'Abertura', cents: sampleCashClose.openingCents },
    { label: 'Vendas em dinheiro', cents: sampleCashClose.cashSalesCents },
    { label: 'Sangrias', cents: -sampleCashClose.withdrawalsCents },
    { label: 'Esperado em caixa', cents: expectedCash },
    { label: 'Contado', cents: sampleCashClose.countedCents },
  ];

  const report: readonly { label: string; money: Money; upIsGood: boolean }[] =
    finance.status === 'ready'
      ? [
          { label: 'Receita bruta', money: finance.summary.grossRevenue, upIsGood: true },
          { label: 'Taxas de pagamento', money: finance.summary.fees, upIsGood: false },
          { label: 'Receita líquida', money: finance.summary.netRevenue, upIsGood: true },
          { label: 'Despesas', money: finance.summary.expenses, upIsGood: false },
          { label: 'Lucro estimado', money: finance.summary.profit, upIsGood: true },
        ]
      : [];

  return (
    <div className={`space-y-5 p-4 lg:p-0 ${editingFees ? 'pb-28' : ''}`}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold sm:text-3xl">Financeiro</h2>
          <p className="text-sm text-slate-600">
            {finance.status === 'ready'
              ? `${monthLabel(finance.summary.period.from, finance.summary.timezone)}, até agora · comparação com os mesmos dias do mês anterior`
              : 'Mês atual até agora'}
          </p>
        </div>
      </header>
      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Receita, taxas de pagamento, despesas, lucro, contas a pagar, gráficos e histórico vêm do que o sistema registra.
        Plataformas de delivery, contas a receber e fechamento de caixa ainda não existem no sistema, então aparecem como exemplo.
      </p>

      <section aria-label="Indicadores financeiros" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <LiveIndicator
          state={finance}
          label="Receita bruta"
          money={(summary) => summary.grossRevenue}
          detail="Soma dos pagamentos do mês"
        />
        <LiveIndicator
          state={finance}
          label="Receita líquida"
          money={(summary) => summary.netRevenue}
          detail="Bruta menos as taxas das formas de pagamento"
        />
        <LiveIndicator
          state={finance}
          label="Despesas"
          money={(summary) => summary.expenses}
          upIsGood={false}
          detail="Contas pagas no mês"
        />
        <LiveIndicator
          state={finance}
          label="Lucro estimado"
          money={(summary) => summary.profit}
          detail="Receita líquida menos despesas pagas"
        />
        {finance.status === 'ready' ? (
          <MetricCard
            label="Contas a pagar"
            source="real"
            value={formatPriceCents(finance.summary.payable.totalCents)}
            detail={payableDetail(finance.summary.payable)}
          />
        ) : (
          <MetricCard
            label="Contas a pagar"
            source="real"
            value={finance.status === 'loading' ? 'Carregando...' : 'Indisponível'}
          />
        )}
        <Indicator label="Contas a receber" money={accountsReceivable} detail="2 recebimentos a liquidar" />
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <ChartCard
          className="xl:col-span-2"
          source="real"
          title="Fluxo de caixa"
          subtitle="Últimos 14 dias"
          aside={
            finance.status === 'ready' ? (
              <p className={`text-[13px] font-semibold tabular-nums ${cashNet < 0 ? 'text-danger' : 'text-success'}`}>
                Saldo do período {signed(cashNet)}
              </p>
            ) : undefined
          }
        >
          {finance.status === 'loading' && (
            <p role="status" className="text-sm text-slate-600">
              Carregando...
            </p>
          )}
          {finance.status === 'error' && <p role="alert" className="text-sm text-red-700">{finance.message}</p>}
          {finance.status === 'ready' && (
            <>
              <Legend
                items={[
                  { name: 'Entradas (pagamentos recebidos)', swatch: seriesColor(1).swatch },
                  { name: 'Saídas (despesas pagas)', swatch: seriesColor(0).swatch, dashed: true },
                ]}
              />
              <LineChart
                labels={finance.summary.daily.map((point) => dayShortLabel(point.date))}
                series={[
                  { name: 'Entradas', values: finance.summary.daily.map((point) => point.inflowCents), colorIndex: 1, area: true },
                  { name: 'Saídas', values: finance.summary.daily.map((point) => point.outflowCents), colorIndex: 0, dashed: true },
                ]}
                ariaLabel="Entradas e saídas de caixa nos últimos 14 dias"
              />
            </>
          )}
        </ChartCard>

        <ChartCard source="real" title="Despesas por categoria" subtitle="Contas pagas no mês">
          {finance.status === 'loading' && (
            <p role="status" className="text-sm text-slate-600">
              Carregando...
            </p>
          )}
          {finance.status === 'error' && <p role="alert" className="text-sm text-red-700">{finance.message}</p>}
          {finance.status === 'ready' &&
            (finance.summary.expensesByCategory.length === 0 ? (
              <p className="text-sm text-slate-600">Nenhuma despesa paga neste mês.</p>
            ) : (
              <DonutChart
                slices={finance.summary.expensesByCategory.map((slice) => ({
                  label: EXPENSE_CATEGORY_LABEL[slice.category],
                  cents: slice.cents,
                }))}
                totalLabel="em despesas"
                layout="stack"
                ariaLabel="Despesas pagas no mês por categoria"
              />
            ))}
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <ChartCard title="Formas de pagamento" subtitle="Receita bruta do mês" source="real">
          {finance.status === 'loading' && (
            <p role="status" className="text-sm text-slate-600">
              Carregando...
            </p>
          )}
          {finance.status === 'error' && (
            <div role="alert">
              <p className="text-sm text-red-700">{finance.message}</p>
              <button
                type="button"
                onClick={retry}
                className="mt-2 min-h-11 rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                Tentar de novo
              </button>
            </div>
          )}
          {finance.status === 'ready' &&
            (finance.summary.byMethod.length === 0 ? (
              <p className="text-sm text-slate-600">Nenhum pagamento registrado neste mês.</p>
            ) : (
              <HorizontalBars
                money
                bars={finance.summary.byMethod.map((method) => ({
                  label: PAYMENT_METHOD_LABEL[method.method],
                  value: method.cents,
                }))}
              />
            ))}
        </ChartCard>

        <ChartCard
          className="xl:col-span-2"
          source="real"
          title="Receitas e despesas"
          subtitle="Comparação dos últimos 6 meses"
        >
          {finance.status === 'loading' && (
            <p role="status" className="text-sm text-slate-600">
              Carregando...
            </p>
          )}
          {finance.status === 'error' && <p role="alert" className="text-sm text-red-700">{finance.message}</p>}
          {finance.status === 'ready' && (
            <>
              <Legend
                items={[
                  { name: 'Receita', swatch: seriesColor(1).swatch },
                  { name: 'Despesas', swatch: seriesColor(2).swatch },
                ]}
              />
              <BarChart
                groups={finance.summary.monthly.map((point) => ({
                  label: monthShortLabel(point.month),
                  values: [point.revenueCents, point.expensesCents],
                }))}
                seriesNames={['Receita', 'Despesas']}
                colorIndexes={[1, 2]}
                ariaLabel="Receita e despesas dos últimos seis meses"
              />
            </>
          )}
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <ChartCard
          source="real"
          title="Relatório do período"
          subtitle={
            finance.status === 'ready'
              ? `${monthLabel(finance.summary.period.from, finance.summary.timezone)}, até agora, comparado com os mesmos dias do mês anterior`
              : 'Mês atual até agora'
          }
        >
          {finance.status !== 'ready' && (
            <p role={finance.status === 'error' ? 'alert' : 'status'} className="text-sm text-slate-600">
              {finance.status === 'loading' ? 'Carregando...' : finance.message}
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-96">
              <caption className="sr-only">Comparação de receitas e despesas com o mês anterior</caption>
              <thead className="border-b border-slate-200">
                <tr>
                  <th scope="col" className={th}>Indicador</th>
                  <th scope="col" className={`${th} text-right`}>Atual</th>
                  <th scope="col" className={`${th} text-right`}>Anterior</th>
                  <th scope="col" className={`${th} text-right`}>Variação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.map((row) => (
                  <tr key={row.label}>
                    <th scope="row" className={`${td} text-left font-medium`}>{row.label}</th>
                    <td className={`${td} text-right tabular-nums`}>{formatPriceCents(row.money.current)}</td>
                    <td className={`${td} text-right tabular-nums text-slate-600`}>{formatPriceCents(row.money.previous)}</td>
                    <td className={`${td} text-right`}>
                      <Change
                        percent={percentChange(row.money.current, row.money.previous)}
                        versus=""
                        upIsGood={row.upIsGood}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>

        <PaymentFeesCard
          charged={new Map(finance.status === 'ready' ? finance.summary.feesByMethod.map((row) => [row.method, row.cents]) : [])}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <ChartCard source="sample" title="Taxas de delivery e plataformas" subtitle="Quanto cada canal custou no mês">
          <div className="overflow-x-auto">
            <table className="w-full min-w-96">
              <caption className="sr-only">Taxas cobradas por plataforma de delivery</caption>
              <thead className="border-b border-slate-200">
                <tr>
                  <th scope="col" className={th}>Canal</th>
                  <th scope="col" className={`${th} text-right`}>Vendas</th>
                  <th scope="col" className={`${th} text-right`}>Taxa</th>
                  <th scope="col" className={`${th} text-right`}>Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {samplePlatformFees.map((fee) => (
                  <tr key={fee.name}>
                    <th scope="row" className={`${td} text-left font-medium`}>{fee.name}</th>
                    <td className={`${td} text-right tabular-nums`}>{formatPriceCents(fee.salesCents)}</td>
                    <td className={`${td} text-right tabular-nums`}>{fee.rate}</td>
                    <td className={`${td} text-right tabular-nums`}>{formatPriceCents(fee.feeCents)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-slate-200">
                <tr>
                  <th scope="row" colSpan={3} className={`${td} text-left font-semibold`}>Total em taxas</th>
                  <td className={`${td} text-right font-semibold tabular-nums`}>
                    {formatPriceCents(platformFees.current)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <ChartCard
          className="xl:col-span-2"
          source="real"
          title="Histórico de transações"
          subtitle="Pagamentos recebidos e despesas pagas, mais recentes primeiro"
        >
          {transactions.status === 'loading' && (
            <p role="status" className="text-sm text-slate-600">
              Carregando...
            </p>
          )}
          {transactions.status === 'error' && (
            <div role="alert">
              <p className="text-sm text-red-700">{transactions.message}</p>
              <button
                type="button"
                onClick={retryTransactions}
                className="mt-2 min-h-11 rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                Tentar de novo
              </button>
            </div>
          )}
          {transactions.status === 'ready' &&
            (transactions.data.items.length === 0 ? (
              <p className="text-sm text-slate-600">Nenhuma movimentação ainda.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-xl">
                  <caption className="sr-only">Histórico de transações financeiras</caption>
                  <thead className="border-b border-slate-200">
                    <tr>
                      <th scope="col" className={th}>Quando</th>
                      <th scope="col" className={th}>Descrição</th>
                      <th scope="col" className={th}>Forma</th>
                      <th scope="col" className={th}>Situação</th>
                      <th scope="col" className={`${th} text-right`}>Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transactions.data.items.map((item) => {
                      const status = TRANSACTION_STATUS[item.kind];
                      return (
                        <tr key={item.id}>
                          <td className={`${td} whitespace-nowrap text-slate-600`}>
                            {momentLabel(item.at, transactions.data.timezone)}
                          </td>
                          <th scope="row" className={`${td} text-left font-medium`}>
                            {item.description}
                            <span className="block text-xs font-normal text-slate-600">
                              {item.category ? EXPENSE_CATEGORY_LABEL[item.category] : 'Vendas'}
                            </span>
                          </th>
                          <td className={td}>{item.method ? PAYMENT_METHOD_LABEL[item.method] : '—'}</td>
                          <td className={td}>
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${status.classes}`}
                            >
                              {status.label}
                            </span>
                          </td>
                          <td
                            className={`${td} text-right font-semibold tabular-nums ${
                              item.kind === 'in' ? 'text-success' : 'text-slate-900'
                            }`}
                          >
                            {signed(item.kind === 'in' ? item.amountCents : -item.amountCents)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ))}
        </ChartCard>

        <div className="space-y-5">
          <ChartCard source="sample" title="Fechamento de caixa" subtitle="Dinheiro na gaveta, hoje">
            <dl className="space-y-2 text-sm">
              {cashRows.map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-3">
                  <dt className="text-slate-700">{row.label}</dt>
                  <dd className="tabular-nums text-slate-900">{formatPriceCents(row.cents)}</dd>
                </div>
              ))}
              <div className="flex items-baseline justify-between gap-3 border-t border-slate-200 pt-2 font-semibold">
                <dt>Diferença</dt>
                <dd className={`tabular-nums ${cashDifference === 0 ? 'text-success' : 'text-danger'}`}>
                  {cashDifference === 0
                    ? 'Caixa conferido'
                    : `${signed(cashDifference)} (${cashDifference < 0 ? 'falta' : 'sobra'} no caixa)`}
                </dd>
              </div>
            </dl>
          </ChartCard>

          <ChartCard
            source="real"
            title="Contas a pagar"
            subtitle="Próximos vencimentos"
            aside={
              <a href="#/controle/despesas" className="text-[13px] font-semibold text-brand-strong underline">
                Gerenciar
              </a>
            }
          >
            <PayableList />
          </ChartCard>

          <ChartCard source="sample" title="Contas a receber" subtitle="Próximos recebimentos">
            <DueList title="A receber" bills={sampleBillsToReceive} tone="text-success" />
          </ChartCard>
        </div>
      </div>
    </div>
  );
}
