import { describe, expect, it } from 'vitest';
import {
  RESERVATION_PARTY_MAX,
  createReservationInputSchema,
  reservationSchema,
  reservationsTodayFor,
  type Reservation,
} from './reservation';

const base = {
  table: 3,
  customerName: ' Maria ',
  partySize: 4,
  reservedAt: '2026-12-04T22:30:00.000Z',
};

describe('createReservationInputSchema', () => {
  it('remove espaços do nome e deixa telefone e observação vazios como nulos', () => {
    expect(createReservationInputSchema.parse({ ...base, phone: '  ', notes: '' })).toEqual({
      ...base,
      customerName: 'Maria',
      phone: null,
      notes: null,
    });
    expect(createReservationInputSchema.parse({ ...base, phone: ' (11) 99999-0000 ' }).phone).toBe('(11) 99999-0000');
  });

  it('exige de 1 pessoa até o limite, inteiro', () => {
    for (const partySize of [0, 1.5, RESERVATION_PARTY_MAX + 1]) {
      expect(createReservationInputSchema.safeParse({ ...base, partySize }).success).toBe(false);
    }
    expect(createReservationInputSchema.safeParse({ ...base, partySize: RESERVATION_PARTY_MAX }).success).toBe(true);
  });

  it('exige nome, mesa e instante válidos', () => {
    expect(createReservationInputSchema.safeParse({ ...base, customerName: ' ' }).success).toBe(false);
    expect(createReservationInputSchema.safeParse({ ...base, table: 0 }).success).toBe(false);
    expect(createReservationInputSchema.safeParse({ ...base, reservedAt: '04/12/2026 19:30' }).success).toBe(false);
  });

  it('limita telefone e observação', () => {
    expect(createReservationInputSchema.safeParse({ ...base, phone: '1'.repeat(21) }).success).toBe(false);
    expect(createReservationInputSchema.safeParse({ ...base, notes: 'a'.repeat(201) }).success).toBe(false);
  });
});

describe('reservationsTodayFor', () => {
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 0).toISOString();
  const reservation = (patch: Partial<Reservation>): Reservation =>
    reservationSchema.parse({
      id: 'r',
      table: 3,
      customerName: 'Ana',
      partySize: 2,
      reservedAt: at(4, 19),
      status: 'active',
      ...patch,
    });
  const now = new Date(2026, 11, 4, 12, 0);

  it('traz só reservas ativas da mesa no dia local, da mais cedo para a mais tarde', () => {
    const late = reservation({ id: 'late', reservedAt: at(4, 21) });
    const early = reservation({ id: 'early', reservedAt: at(4, 18) });
    const list = [
      late,
      early,
      reservation({ id: 'amanha', reservedAt: at(5, 19) }),
      reservation({ id: 'outra-mesa', table: 4 }),
      reservation({ id: 'cancelada', status: 'cancelled' }),
      reservation({ id: 'atendida', status: 'seated' }),
    ];
    expect(reservationsTodayFor(list, 3, now).map((item) => item.id)).toEqual(['early', 'late']);
  });
});
