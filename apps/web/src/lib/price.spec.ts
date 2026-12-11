import { describe, expect, it } from 'vitest';
import { centsToInput, maskMoneyInput, parsePriceToCents } from './price';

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

describe('maskMoneyInput', () => {
  it('tira letras e símbolos e troca o ponto por vírgula', () => {
    expect(maskMoneyInput('abc')).toBe('');
    expect(maskMoneyInput('R$ 12a,5')).toBe('12,5');
    expect(maskMoneyInput('12.5')).toBe('12,5');
    expect(maskMoneyInput('-3')).toBe('3');
  });

  it('só uma vírgula, duas casas e seis dígitos inteiros', () => {
    expect(maskMoneyInput('1,2,3')).toBe('1,23');
    expect(maskMoneyInput('12,3456')).toBe('12,34');
    expect(maskMoneyInput('12345678')).toBe('123456');
  });

  it('vírgula no começo ganha o zero e a vírgula solta é permitida', () => {
    expect(maskMoneyInput(',5')).toBe('0,5');
    expect(maskMoneyInput('12,')).toBe('12,');
  });

  it('o que sai da máscara é aceito por parsePriceToCents (exceto a vírgula solta)', () => {
    expect(parsePriceToCents(maskMoneyInput('120,5'))).toBe(12050);
    expect(parsePriceToCents(maskMoneyInput('0'))).toBe(0);
  });
});
