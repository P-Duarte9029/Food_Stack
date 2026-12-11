/**
 * Números de exemplo do Financeiro e do comparativo de despesas do Painel.
 * O sistema ainda não registra despesas, contas, formas de pagamento nem caixa: nada aqui vem do banco.
 * Tudo em centavos. Quando houver modelagem real, esta é a única fonte a substituir.
 */

const brl = (reais: number): number => Math.round(reais * 100);

export interface Money {
  current: number;
  previous: number;
}

export const SAMPLE_PERIOD_LABEL = 'Dezembro de 2026';
export const SAMPLE_COMPARISON_LABEL = 'vs. novembro';

export const sampleIndicators = {
  grossRevenue: { current: brl(84250), previous: brl(74100) },
  platformFees: { current: brl(3980), previous: brl(3400) },
  netRevenue: { current: brl(80270), previous: brl(70700) },
  expenses: { current: brl(45200), previous: brl(41800) },
  estimatedProfit: { current: brl(35070), previous: brl(28900) },
  accountsPayable: { current: brl(12340), previous: brl(11200) },
  accountsReceivable: { current: brl(6890), previous: brl(7300) },
} as const satisfies Record<string, Money>;

export interface Slice {
  label: string;
  cents: number;
}

export const sampleExpenseCategories: readonly Slice[] = [
  { label: 'Insumos', cents: brl(26450) },
  { label: 'Pessoal', cents: brl(9850) },
  { label: 'Aluguel e contas', cents: brl(3450) },
  { label: 'Marketing', cents: brl(2150) },
  { label: 'Outros', cents: brl(3300) },
];

export const samplePaymentMethods: readonly Slice[] = [
  { label: 'Pix', cents: brl(31200) },
  { label: 'Cartão de crédito', cents: brl(27800) },
  { label: 'Cartão de débito', cents: brl(14600) },
  { label: 'Dinheiro', cents: brl(8350) },
  { label: 'Vale-refeição', cents: brl(2300) },
];

export interface MonthPoint {
  label: string;
  revenue: number;
  expenses: number;
}

export const sampleMonthly: readonly MonthPoint[] = [
  { label: 'jul', revenue: brl(61200), expenses: brl(38900) },
  { label: 'ago', revenue: brl(66800), expenses: brl(40100) },
  { label: 'set', revenue: brl(70400), expenses: brl(41300) },
  { label: 'out', revenue: brl(72900), expenses: brl(42800) },
  { label: 'nov', revenue: brl(74100), expenses: brl(41800) },
  { label: 'dez', revenue: brl(84250), expenses: brl(45200) },
];

export interface CashFlowPoint {
  label: string;
  inflow: number;
  outflow: number;
}

export const sampleCashFlow: readonly CashFlowPoint[] = [
  { label: '28/11', inflow: brl(2400), outflow: brl(1200) },
  { label: '29/11', inflow: brl(2900), outflow: brl(900) },
  { label: '30/11', inflow: brl(3100), outflow: brl(1600) },
  { label: '01/12', inflow: brl(2600), outflow: brl(1100) },
  { label: '02/12', inflow: brl(3300), outflow: brl(1500) },
  { label: '03/12', inflow: brl(4200), outflow: brl(1300) },
  { label: '04/12', inflow: brl(4600), outflow: brl(2100) },
  { label: '05/12', inflow: brl(2500), outflow: brl(1000) },
  { label: '06/12', inflow: brl(2800), outflow: brl(1400) },
  { label: '07/12', inflow: brl(3000), outflow: brl(1200) },
  { label: '08/12', inflow: brl(2700), outflow: brl(1100) },
  { label: '09/12', inflow: brl(3400), outflow: brl(1500) },
  { label: '10/12', inflow: brl(4400), outflow: brl(1700) },
  { label: '11/12', inflow: brl(4800), outflow: brl(2300) },
];

export interface PlatformFee {
  name: string;
  salesCents: number;
  rate: string;
  feeCents: number;
}

export const samplePlatformFees: readonly PlatformFee[] = [
  { name: 'iFood', salesCents: brl(12600), rate: '12%', feeCents: brl(1512) },
  { name: 'Rappi', salesCents: brl(5200), rate: '15%', feeCents: brl(780) },
  { name: '99Food', salesCents: brl(3100), rate: '13%', feeCents: brl(403) },
  { name: 'Cartão (crédito e débito)', salesCents: brl(42400), rate: '3%', feeCents: brl(1285) },
];

export type TransactionStatus = 'Recebido' | 'Pago' | 'Pendente';

export interface Transaction {
  id: string;
  when: string;
  description: string;
  category: string;
  method: string;
  /** Positivo é entrada, negativo é saída. */
  cents: number;
  status: TransactionStatus;
}

export const sampleTransactions: readonly Transaction[] = [
  { id: 't1', when: '11/12 · 21:40', description: 'Fechamento da mesa 4', category: 'Vendas', method: 'Pix', cents: brl(236), status: 'Recebido' },
  { id: 't2', when: '11/12 · 20:55', description: 'Pedido de balcão', category: 'Vendas', method: 'Cartão de crédito', cents: brl(87.9), status: 'Recebido' },
  { id: 't3', when: '11/12 · 18:10', description: 'Hortifruti Sol', category: 'Insumos', method: 'Pix', cents: -brl(2840), status: 'Pago' },
  { id: 't4', when: '11/12 · 14:32', description: 'Repasse iFood', category: 'Plataformas', method: 'Transferência', cents: brl(1900), status: 'Pendente' },
  { id: 't5', when: '10/12 · 22:05', description: 'Fechamento da mesa 9', category: 'Vendas', method: 'Dinheiro', cents: brl(142.5), status: 'Recebido' },
  { id: 't6', when: '10/12 · 16:20', description: 'Conta de energia', category: 'Aluguel e contas', method: 'Boleto', cents: -brl(1180), status: 'Pendente' },
  { id: 't7', when: '10/12 · 12:48', description: 'Fechamento da mesa 2', category: 'Vendas', method: 'Cartão de débito', cents: brl(198), status: 'Recebido' },
  { id: 't8', when: '09/12 · 09:15', description: 'Anúncios online', category: 'Marketing', method: 'Cartão de crédito', cents: -brl(450), status: 'Pago' },
];

export interface DueBill {
  id: string;
  name: string;
  dueOn: string;
  cents: number;
}

export const sampleBillsToPay: readonly DueBill[] = [
  { id: 'p1', name: 'Hortifruti Sol', dueOn: '12/12', cents: brl(2840) },
  { id: 'p2', name: 'Aluguel do salão', dueOn: '15/12', cents: brl(3450) },
  { id: 'p3', name: 'Conta de energia', dueOn: '18/12', cents: brl(1180) },
  { id: 'p4', name: 'Folha de pagamento', dueOn: '20/12', cents: brl(4870) },
];

export const sampleBillsToReceive: readonly DueBill[] = [
  { id: 'r1', name: 'Cartão de crédito a liquidar', dueOn: '14/12', cents: brl(4990) },
  { id: 'r2', name: 'Repasse iFood', dueOn: '13/12', cents: brl(1900) },
];

export const sampleCashClose = {
  openingCents: brl(500),
  cashSalesCents: brl(8350),
  withdrawalsCents: brl(1200),
  countedCents: brl(7630),
} as const;

/** Dinheiro que deveria estar na gaveta: abertura mais vendas em dinheiro menos sangrias. */
export const expectedCashCents = (close: typeof sampleCashClose): number =>
  close.openingCents + close.cashSalesCents - close.withdrawalsCents;
