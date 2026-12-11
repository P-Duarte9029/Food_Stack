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

export interface DueBill {
  id: string;
  name: string;
  dueOn: string;
  cents: number;
}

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
