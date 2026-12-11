import { describe, expect, it } from 'vitest';
import { bpsToInput, maskPercentInput, parsePercentToBps } from './percent';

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

describe('maskPercentInput', () => {
  it('tira letras e símbolos', () => {
    expect(maskPercentInput('abc')).toBe('');
    expect(maskPercentInput('3a,2b')).toBe('3,2');
    expect(maskPercentInput('3%')).toBe('3');
    expect(maskPercentInput('-1')).toBe('1');
    expect(maskPercentInput('1 2')).toBe('12');
  });

  it('o ponto vira vírgula e só vale uma vírgula', () => {
    expect(maskPercentInput('3.2')).toBe('3,2');
    expect(maskPercentInput('3,2,1')).toBe('3,21');
  });

  it('limita a duas casas e a dois dígitos inteiros', () => {
    expect(maskPercentInput('1,2345')).toBe('1,23');
    expect(maskPercentInput('123')).toBe('12');
  });

  it('vírgula no começo ganha o zero', () => {
    expect(maskPercentInput(',5')).toBe('0,5');
    expect(maskPercentInput(',')).toBe('0,');
  });

  it('permite digitar a vírgula antes das casas', () => {
    expect(maskPercentInput('3,')).toBe('3,');
  });

  it('recusa o que passa de 30% e mantém o texto anterior', () => {
    expect(maskPercentInput('31', '3')).toBe('3');
    expect(maskPercentInput('30,01', '30,0')).toBe('30,0');
    expect(maskPercentInput('45')).toBe('');
    expect(maskPercentInput('30')).toBe('30');
    expect(maskPercentInput('30,00')).toBe('30,00');
  });
});
