import { describe, expect, it } from 'vitest';
import { monthLabel } from './period-label';

describe('monthLabel', () => {
  it('nomeia o mês no fuso do restaurante, não no do navegador', () => {
    // Meia-noite de 1º de dezembro em São Paulo.
    expect(monthLabel('2026-12-01T03:00:00.000Z', 'America/Sao_Paulo')).toBe('dezembro de 2026');
    // O mesmo instante, em Tóquio, ainda é dezembro; em Los Angeles já era novembro.
    expect(monthLabel('2026-12-01T03:00:00.000Z', 'America/Los_Angeles')).toBe('novembro de 2026');
  });
});
