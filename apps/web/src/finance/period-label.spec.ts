import { describe, expect, it } from 'vitest';
import { dayShortLabel, monthLabel, monthShortLabel } from './period-label';

describe('monthLabel', () => {
  it('nomeia o mês no fuso do restaurante, não no do navegador', () => {
    // Meia-noite de 1º de dezembro em São Paulo.
    expect(monthLabel('2026-12-01T03:00:00.000Z', 'America/Sao_Paulo')).toBe('dezembro de 2026');
    // O mesmo instante, em Tóquio, ainda é dezembro; em Los Angeles já era novembro.
    expect(monthLabel('2026-12-01T03:00:00.000Z', 'America/Los_Angeles')).toBe('novembro de 2026');
  });
});

describe('monthShortLabel', () => {
  it('abrevia o mês em português, sem ponto', () => {
    expect(monthShortLabel('2026-12')).toBe('dez');
    expect(monthShortLabel('2026-09')).toBe('set');
    expect(monthShortLabel('2026-01')).toBe('jan');
  });
});

describe('dayShortLabel', () => {
  it('vira dia/mês', () => {
    expect(dayShortLabel('2026-12-11')).toBe('11/12');
    expect(dayShortLabel('2026-11-28')).toBe('28/11');
  });
});
