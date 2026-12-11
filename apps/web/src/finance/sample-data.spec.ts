import { describe, expect, it } from 'vitest';
import {
  expectedCashCents,
  sampleBillsToReceive,
  sampleCashClose,
  sampleIndicators,
  samplePlatformFees,
} from './sample-data';

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);

// Os exemplos precisam fechar a conta: um indicador que não bate com o detalhe passa a imagem de erro.
describe('números de exemplo do financeiro', () => {
  it('o detalhe bate com os indicadores', () => {
    expect(sum(samplePlatformFees.map((fee) => fee.feeCents))).toBe(sampleIndicators.platformFees.current);
    expect(sum(sampleBillsToReceive.map((bill) => bill.cents))).toBe(sampleIndicators.accountsReceivable.current);
  });

  it('todo valor é um inteiro em centavos', () => {
    const cents = [
      ...samplePlatformFees.flatMap((fee) => [fee.salesCents, fee.feeCents]),
    ];
    expect(cents.every(Number.isInteger)).toBe(true);
  });

  it('o caixa esperado soma abertura e vendas em dinheiro e tira as sangrias', () => {
    expect(expectedCashCents(sampleCashClose)).toBe(765000);
  });
});
