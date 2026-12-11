import { describe, expect, it } from 'vitest';
import { cashDifferenceLabel } from './cash-label';

describe('cashDifferenceLabel', () => {
  it('zero é caixa conferido', () => {
    expect(cashDifferenceLabel(0)).toBe('Caixa conferido');
  });

  it('negativo é falta e positivo é sobra, sempre com o valor sem sinal', () => {
    expect(cashDifferenceLabel(-300)).toMatch(/^Falta R\$\s3,00$/);
    expect(cashDifferenceLabel(150)).toMatch(/^Sobra R\$\s1,50$/);
  });
});
