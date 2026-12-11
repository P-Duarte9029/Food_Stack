import { PAYMENT_METHOD_LABEL, formatPriceCents } from '@food-stack/shared';
import { BarChart } from '../../components/charts/BarChart';
import { seriesColor } from '../../components/charts/chart-colors';
import { DonutChart } from '../../components/charts/DonutChart';
import { HorizontalBars } from '../../components/charts/HorizontalBars';
import { LineChart } from '../../components/charts/LineChart';
import { ChartCard, Legend, type DataSource } from '../../components/ChartCard';
import { Change, MetricCard } from '../../components/MetricCard';
import { percentChange } from '../../dashboard/metrics';
import { monthLabel } from '../../finance/period-label';
import { useFinanceSummary } from '../../finance/use-finance-summary';
import {
  SAMPLE_COMPARISON_LABEL,
  SAMPLE_PERIOD_LABEL,
  expectedCashCents,
  sampleBillsToPay,
  sampleBillsToReceive,
  sampleCashClose,
  sampleCashFlow,
  sampleExpenseCategories,
  sampleIndicators,
  sampleMonthly,
  samplePlatformFees,
  sampleTransactions,
  type DueBill,
  type Money,
  type TransactionStatus,
} from '../../finance/sample-data';

const STATUS_CLASSES: Record<TransactionStatus, string> = {
  Recebido: 'bg-success-soft text-success-strong',
  Pago: 'bg-slate-200 text-slate-800',
  Pendente: 'bg-amber-100 text-amber-900',
};

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);

const signed = (cents: number): string => `${cents > 0 ? '+' : ''}${formatPriceCents(cents)}`;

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

export function FinanceScreen() {
  const { grossRevenue, platformFees, netRevenue, expenses, estimatedProfit, accountsPayable, accountsReceivable } =
    sampleIndicators;
  const { state: finance, retry } = useFinanceSummary();
  const cashNet = sum(sampleCashFlow.map((point) => point.inflow - point.outflow));
  const expectedCash = expectedCashCents(sampleCashClose);
  const cashDifference = sampleCashClose.countedCents - expectedCash;

  const cashRows: readonly { label: string; cents: number }[] = [
    { label: 'Abertura', cents: sampleCashClose.openingCents },
    { label: 'Vendas em dinheiro', cents: sampleCashClose.cashSalesCents },
    { label: 'Sangrias', cents: -sampleCashClose.withdrawalsCents },
    { label: 'Esperado em caixa', cents: expectedCash },
    { label: 'Contado', cents: sampleCashClose.countedCents },
  ];

  const comparison: readonly { label: string; money: Money; upIsGood: boolean }[] = [
    { label: 'Receita bruta', money: grossRevenue, upIsGood: true },
    { label: 'Taxas de plataformas e cartão', money: platformFees, upIsGood: false },
    { label: 'Receita líquida', money: netRevenue, upIsGood: true },
    { label: 'Despesas', money: expenses, upIsGood: false },
    { label: 'Lucro estimado', money: estimatedProfit, upIsGood: true },
  ];

  return (
    <div className="space-y-5 p-4 lg:p-0">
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
        A receita bruta e as formas de pagamento vêm dos pagamentos registrados ao fechar mesas e comandas.
        O sistema ainda não registra despesas, contas nem caixa, então os demais números são de exemplo.
      </p>

      <section aria-label="Indicadores financeiros" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {finance.status === 'ready' ? (
          <Indicator
            label="Receita bruta"
            source="real"
            money={finance.summary.grossRevenue}
            versus="vs. mesmos dias do mês anterior"
            detail="Soma dos pagamentos do mês"
          />
        ) : (
          <MetricCard
            label="Receita bruta"
            source="real"
            value={finance.status === 'loading' ? 'Carregando...' : 'Indisponível'}
            detail={finance.status === 'error' ? finance.message : undefined}
          />
        )}
        <Indicator label="Receita líquida" money={netRevenue} detail="Bruta menos taxas de plataformas e cartão" />
        <Indicator label="Despesas" money={expenses} upIsGood={false} />
        <Indicator label="Lucro estimado" money={estimatedProfit} detail="Receita líquida menos despesas" />
        <Indicator label="Contas a pagar" money={accountsPayable} upIsGood={false} detail="4 contas nos próximos 10 dias" />
        <Indicator label="Contas a receber" money={accountsReceivable} detail="2 recebimentos a liquidar" />
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <ChartCard
          className="xl:col-span-2"
          source="sample"
          title="Fluxo de caixa"
          subtitle="Últimos 14 dias"
          aside={
            <p className="text-[13px] font-semibold tabular-nums text-success">
              Saldo do período {signed(cashNet)}
            </p>
          }
        >
          <Legend
            items={[
              { name: 'Entradas', swatch: seriesColor(1).swatch },
              { name: 'Saídas', swatch: seriesColor(0).swatch, dashed: true },
            ]}
          />
          <LineChart
            labels={sampleCashFlow.map((point) => point.label)}
            series={[
              { name: 'Entradas', values: sampleCashFlow.map((point) => point.inflow), colorIndex: 1, area: true },
              { name: 'Saídas', values: sampleCashFlow.map((point) => point.outflow), colorIndex: 0, dashed: true },
            ]}
            ariaLabel="Entradas e saídas de caixa nos últimos 14 dias, dados de exemplo"
          />
        </ChartCard>

        <ChartCard source="sample" title="Despesas por categoria" subtitle="Estrutura de custos do mês">
          <DonutChart
            slices={sampleExpenseCategories.map((slice) => ({ label: slice.label, cents: slice.cents }))}
            totalLabel="em despesas"
            layout="stack"
            ariaLabel="Despesas do mês por categoria, dados de exemplo"
          />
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
          source="sample" title="Receitas e despesas"
          subtitle="Comparação dos últimos 6 meses"
        >
          <Legend
            items={[
              { name: 'Receita', swatch: seriesColor(1).swatch },
              { name: 'Despesas', swatch: seriesColor(2).swatch },
            ]}
          />
          <BarChart
            groups={sampleMonthly.map((point) => ({ label: point.label, values: [point.revenue, point.expenses] }))}
            seriesNames={['Receita', 'Despesas']}
            colorIndexes={[1, 2]}
            ariaLabel="Receita e despesas dos últimos seis meses, dados de exemplo"
          />
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <ChartCard source="sample" title="Relatório do período" subtitle={`${SAMPLE_PERIOD_LABEL} ${SAMPLE_COMPARISON_LABEL}`}>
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
                {comparison.map((row) => (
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

        <ChartCard source="sample" title="Taxas de delivery e plataformas" subtitle="Quanto cada canal custou no mês">
          <div className="overflow-x-auto">
            <table className="w-full min-w-96">
              <caption className="sr-only">Taxas cobradas por plataforma de delivery e por cartão</caption>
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
        <ChartCard className="xl:col-span-2" source="sample" title="Histórico de transações" subtitle="Movimentações mais recentes">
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
                {sampleTransactions.map((transaction) => (
                  <tr key={transaction.id}>
                    <td className={`${td} whitespace-nowrap text-slate-600`}>{transaction.when}</td>
                    <th scope="row" className={`${td} text-left font-medium`}>
                      {transaction.description}
                      <span className="block text-xs font-normal text-slate-600">{transaction.category}</span>
                    </th>
                    <td className={td}>{transaction.method}</td>
                    <td className={td}>
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_CLASSES[transaction.status]}`}
                      >
                        {transaction.status}
                      </span>
                    </td>
                    <td
                      className={`${td} text-right font-semibold tabular-nums ${
                        transaction.cents > 0 ? 'text-success' : 'text-slate-900'
                      }`}
                    >
                      {signed(transaction.cents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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

          <ChartCard source="sample" title="Contas" subtitle="Próximos vencimentos">
            <DueList title="A pagar" bills={sampleBillsToPay} tone="text-danger" />
            <DueList title="A receber" bills={sampleBillsToReceive} tone="text-success" />
          </ChartCard>
        </div>
      </div>
    </div>
  );
}
