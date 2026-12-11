import { describe, expect, it } from 'vitest';
import { bpsToInput, parsePercentToBps } from './percent';

describe('parsePercentToBps', () => {
  it('aceita vírgula, ponto, inteiro e o símbolo de porcento', () => {
    expect(parsePercentToBps('3,2')).toBe(320);
    expect(parsePercentToBps('3.2')).toBe(320);
    expect(parsePercentToBps('3')).toBe(300);
    expect(parsePercentToBps(' 1,99 % ')).toBe(199);
    expect(parsePercentToBps('0')).toBe(0);
  });

  it('recusa vazio, negativo, texto e mais de duas casas', () => {
    for (const text of ['', ' ', '-1', 'abc', '1,234', '1,2,3']) expect(parsePercentToBps(text)).toBeNull();
  });

  it('aceita até 30% e recusa acima', () => {
    expect(parsePercentToBps('30')).toBe(3000);
    expect(parsePercentToBps('30,01')).toBeNull();
    expect(parsePercentToBps('31')).toBeNull();
  });
});

describe('bpsToInput', () => {
  it('formata com vírgula, sem zeros sobrando', () => {
    expect(bpsToInput(320)).toBe('3,2');
    expect(bpsToInput(300)).toBe('3');
    expect(bpsToInput(0)).toBe('0');
    expect(bpsToInput(199)).toBe('1,99');
  });

  it('é o inverso de parsePercentToBps', () => {
    for (const bps of [0, 1, 50, 199, 320, 3000]) expect(parsePercentToBps(bpsToInput(bps))).toBe(bps);
  });
});
