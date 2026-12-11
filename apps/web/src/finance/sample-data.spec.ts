import { describe, expect, it } from 'vitest';
import {
  expectedCashCents,
  sampleBillsToPay,
  sampleBillsToReceive,
  sampleCashClose,
  sampleExpenseCategories,
  sampleIndicators,
  samplePaymentMethods,
  samplePlatformFees,
  sampleMonthly,
  sampleTransactions,
} from './sample-data';

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);

// Os exemplos precisam fechar a conta: um indicador que não bate com o detalhe passa a imagem de erro.
describe('números de exemplo do financeiro', () => {
  it('receita líquida é a bruta menos as taxas, nos dois períodos', () => {
    const { grossRevenue, platformFees, netRevenue } = sampleIndicators;
    expect(grossRevenue.current - platformFees.current).toBe(netRevenue.current);
    expect(grossRevenue.previous - platformFees.previous).toBe(netRevenue.previous);
  });

  it('lucro estimado é a receita líquida menos as despesas, nos dois períodos', () => {
    const { netRevenue, expenses, estimatedProfit } = sampleIndicators;
    expect(netRevenue.current - expenses.current).toBe(estimatedProfit.current);
    expect(netRevenue.previous - expenses.previous).toBe(estimatedProfit.previous);
  });

  it('o detalhe bate com os indicadores', () => {
    expect(sum(sampleExpenseCategories.map((slice) => slice.cents))).toBe(sampleIndicators.expenses.current);
    expect(sum(samplePaymentMethods.map((slice) => slice.cents))).toBe(sampleIndicators.grossRevenue.current);
    expect(sum(samplePlatformFees.map((fee) => fee.feeCents))).toBe(sampleIndicators.platformFees.current);
    expect(sum(sampleBillsToPay.map((bill) => bill.cents))).toBe(sampleIndicators.accountsPayable.current);
    expect(sum(sampleBillsToReceive.map((bill) => bill.cents))).toBe(sampleIndicators.accountsReceivable.current);
  });

  it('o último mês da série é o período atual', () => {
    const last = sampleMonthly.at(-1);
    expect(last?.revenue).toBe(sampleIndicators.grossRevenue.current);
    expect(last?.expenses).toBe(sampleIndicators.expenses.current);
  });

  it('todo valor é um inteiro em centavos', () => {
    const cents = [
      ...sampleTransactions.map((transaction) => transaction.cents),
      ...samplePlatformFees.flatMap((fee) => [fee.salesCents, fee.feeCents]),
    ];
    expect(cents.every(Number.isInteger)).toBe(true);
  });

  it('o caixa esperado soma abertura e vendas em dinheiro e tira as sangrias', () => {
    expect(expectedCashCents(sampleCashClose)).toBe(765000);
  });
});
