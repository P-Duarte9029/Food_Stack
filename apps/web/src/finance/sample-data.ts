/**
 * Número de exemplo do fechamento de caixa do Financeiro: o sistema ainda não registra o caixa, então nada aqui
 * vem do banco.
 * Tudo em centavos. Quando houver modelagem real, esta é a única fonte a substituir.
 */

const brl = (reais: number): number => Math.round(reais * 100);

export interface Money {
  current: number;
  previous: number;
}

export const sampleCashClose = {
  openingCents: brl(500),
  cashSalesCents: brl(8350),
  withdrawalsCents: brl(1200),
  countedCents: brl(7630),
} as const;

/** Dinheiro que deveria estar na gaveta: abertura mais vendas em dinheiro menos sangrias. */
export const expectedCashCents = (close: typeof sampleCashClose): number =>
  close.openingCents + close.cashSalesCents - close.withdrawalsCents;
