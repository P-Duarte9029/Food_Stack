import { describe, expect, it } from 'vitest';
import { centsToInput, parsePriceToCents } from './price';

describe('parsePriceToCents', () => {
  it('aceita vírgula, ponto e inteiro', () => {
    expect(parsePriceToCents('12,50')).toBe(1250);
    expect(parsePriceToCents('12.5')).toBe(1250);
    expect(parsePriceToCents('12')).toBe(1200);
    expect(parsePriceToCents(' R$ 0,99 ')).toBe(99);
  });

  it('não sofre com ponto flutuante', () => {
    expect(parsePriceToCents('1,15')).toBe(115);
    expect(parsePriceToCents('19,90')).toBe(1990);
  });

  it('rejeita vazio, texto, negativo e mais de duas casas', () => {
    for (const text of ['', 'abc', '-5', '12,345', '1.234,50', '1,2,3']) {
      expect(parsePriceToCents(text)).toBeNull();
    }
  });
});

describe('centsToInput', () => {
  it('formata com vírgula e duas casas', () => {
    expect(centsToInput(1250)).toBe('12,50');
    expect(centsToInput(5)).toBe('0,05');
  });
});
