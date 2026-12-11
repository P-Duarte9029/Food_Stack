import { describe, expect, it } from 'vitest';
import { dayShortLabel, momentLabel, monthLabel, monthShortLabel } from './period-label';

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

describe('momentLabel', () => {
  it('mostra dia e hora no fuso do restaurante', () => {
    // 21:40 UTC é 18:40 em São Paulo.
    expect(momentLabel('2026-12-11T21:40:00.000Z', 'America/Sao_Paulo')).toBe('11/12 · 18:40');
  });

  it('a virada do dia depende do fuso', () => {
    expect(momentLabel('2026-12-12T01:30:00.000Z', 'America/Sao_Paulo')).toBe('11/12 · 22:30');
    expect(momentLabel('2026-12-12T01:30:00.000Z', 'UTC')).toBe('12/12 · 01:30');
  });

  it('meia-noite é 00:00, não 24:00', () => {
    expect(momentLabel('2026-12-11T03:00:00.000Z', 'America/Sao_Paulo')).toBe('11/12 · 00:00');
  });
});
