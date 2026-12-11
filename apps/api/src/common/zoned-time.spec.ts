import { describe, expect, it } from 'vitest';
import { monthToDateRanges, zonedStartOfDay, zonedStartOfMonth, zonedToday } from './zoned-time';

const SP = 'America/Sao_Paulo';

describe('zonedStartOfMonth', () => {
  it('a meia-noite de São Paulo é 03:00 em UTC', () => {
    expect(zonedStartOfMonth(2026, 11, SP).toISOString()).toBe('2026-12-01T03:00:00.000Z');
  });

  it('UTC não muda', () => {
    expect(zonedStartOfMonth(2026, 11, 'UTC').toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });

  it('mês fora do intervalo rola o ano', () => {
    expect(zonedStartOfMonth(2026, -1, 'UTC').toISOString()).toBe('2025-12-01T00:00:00.000Z');
  });

  it('respeita horário de verão: Nova York muda o deslocamento entre janeiro e julho', () => {
    expect(zonedStartOfMonth(2026, 0, 'America/New_York').toISOString()).toBe('2026-01-01T05:00:00.000Z');
    expect(zonedStartOfMonth(2026, 6, 'America/New_York').toISOString()).toBe('2026-07-01T04:00:00.000Z');
  });
});

describe('monthToDateRanges', () => {
  it('compara o mês até agora com os mesmos dias do mês anterior', () => {
    // 11/12 às 15:00 em São Paulo.
    const { current, previous } = monthToDateRanges(new Date('2026-12-11T18:00:00.000Z'), SP);
    expect(current.from.toISOString()).toBe('2026-12-01T03:00:00.000Z');
    expect(current.to.toISOString()).toBe('2026-12-11T18:00:00.000Z');
    expect(previous.from.toISOString()).toBe('2026-11-01T03:00:00.000Z');
    expect(previous.to.toISOString()).toBe('2026-11-11T18:00:00.000Z');
  });

  it('o corte do mês é do fuso: 00:30 de 1º de dezembro em São Paulo ainda é novembro em UTC', () => {
    const now = new Date('2026-12-01T03:30:00.000Z');
    expect(monthToDateRanges(now, SP).current.from.toISOString()).toBe('2026-12-01T03:00:00.000Z');
    // Em UTC o mesmo instante já é dezembro, mas 23:30 do dia 30 em São Paulo ainda é novembro.
    const late = new Date('2026-12-01T02:30:00.000Z');
    expect(monthToDateRanges(late, SP).current.from.toISOString()).toBe('2026-11-01T03:00:00.000Z');
  });

  it('o mês anterior mais curto não passa do começo do mês corrente', () => {
    // 31/03: fevereiro tem só 28 dias.
    const { current, previous } = monthToDateRanges(new Date('2026-03-31T12:00:00.000Z'), 'UTC');
    expect(previous.to.getTime()).toBe(current.from.getTime());
  });

  it('janeiro compara com dezembro do ano anterior', () => {
    const { previous } = monthToDateRanges(new Date('2026-01-10T12:00:00.000Z'), 'UTC');
    expect(previous.from.toISOString()).toBe('2025-12-01T00:00:00.000Z');
  });
});

describe('zonedToday', () => {
  it('o dia é o do fuso, não o de UTC', () => {
    // 02:30 UTC de 1º de dezembro ainda é 30 de novembro em São Paulo.
    const instant = new Date('2026-12-01T02:30:00.000Z');
    expect(zonedToday(instant, SP)).toBe('2026-11-30');
    expect(zonedToday(instant, 'UTC')).toBe('2026-12-01');
  });

  it('completa mês e dia com zero', () => {
    expect(zonedToday(new Date('2026-03-05T15:00:00.000Z'), SP)).toBe('2026-03-05');
  });
});

describe('zonedStartOfDay', () => {
  it('a meia-noite do dia em São Paulo é 03:00 em UTC', () => {
    expect(zonedStartOfDay(2026, 11, 11, SP).toISOString()).toBe('2026-12-11T03:00:00.000Z');
  });

  it('dia fora do intervalo rola o mês', () => {
    expect(zonedStartOfDay(2026, 11, -1, 'UTC').toISOString()).toBe('2026-11-29T00:00:00.000Z');
  });
});
