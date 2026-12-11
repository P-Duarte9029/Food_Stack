import { describe, expect, it } from 'vitest';
import { expectedCashCents, sampleCashClose } from './sample-data';

describe('números de exemplo do financeiro', () => {
  it('o caixa esperado soma abertura e vendas em dinheiro e tira as sangrias', () => {
    expect(expectedCashCents(sampleCashClose)).toBe(765000);
  });
});
