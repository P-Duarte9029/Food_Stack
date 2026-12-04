import { describe, expect, it } from 'vitest';
import { formatReservationTime, reservedAtFromInputs } from './reservation-time';

describe('reservedAtFromInputs', () => {
  it('converte data e hora locais para o instante ISO', () => {
    expect(reservedAtFromInputs('2026-12-04', '19:30')).toBe(new Date(2026, 11, 4, 19, 30).toISOString());
  });

  it('é nulo quando falta data ou hora', () => {
    expect(reservedAtFromInputs('', '19:30')).toBeNull();
    expect(reservedAtFromInputs('2026-12-04', '')).toBeNull();
  });

  it('a hora volta como a digitada, no fuso local', () => {
    const iso = reservedAtFromInputs('2026-12-04', '07:05');
    expect(iso && formatReservationTime(iso)).toBe('07:05');
  });
});
