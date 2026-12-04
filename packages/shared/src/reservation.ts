import { z } from 'zod';
import { customerNameSchema } from './table-session';

export const RESERVATION_PARTY_MAX = 50;
export const RESERVATION_PHONE_MAX_LENGTH = 20;
export const RESERVATION_NOTES_MAX_LENGTH = 200;

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .nullish()
    .transform((value) => (value ? value : null));

/** Reserva de mesa: nome, pessoas, data e hora, para uma mesa específica. */
export const createReservationInputSchema = z.object({
  // Gerado no cliente: torna o reenvio idempotente.
  id: z.string().uuid().optional(),
  table: z.number().int().positive(),
  customerName: customerNameSchema,
  partySize: z
    .number()
    .int('Informe um número inteiro de pessoas')
    .min(1, 'Informe ao menos 1 pessoa')
    .max(RESERVATION_PARTY_MAX, `Máximo de ${RESERVATION_PARTY_MAX} pessoas`),
  // Instante da reserva (ISO); o cliente converte data e hora locais.
  reservedAt: z.string().datetime(),
  phone: optionalText(RESERVATION_PHONE_MAX_LENGTH, `Máximo de ${RESERVATION_PHONE_MAX_LENGTH} caracteres`),
  notes: optionalText(RESERVATION_NOTES_MAX_LENGTH, `Máximo de ${RESERVATION_NOTES_MAX_LENGTH} caracteres`),
});
export type CreateReservationInput = z.infer<typeof createReservationInputSchema>;

/** `active` aguarda o cliente; `seated` virou mesa aberta; `cancelled` foi desmarcada. */
export const reservationStatusSchema = z.enum(['active', 'seated', 'cancelled']);
export type ReservationStatus = z.infer<typeof reservationStatusSchema>;

export const reservationSchema = createReservationInputSchema.omit({ id: true }).extend({
  id: z.string().min(1),
  status: reservationStatusSchema,
  createdByName: z.string().nullable().default(null),
  // Mesa aberta a partir da reserva; nulo enquanto não foi atendida.
  tableSessionId: z.string().nullable().default(null),
});
export type Reservation = z.infer<typeof reservationSchema>;

/** Tolerância para o relógio do cliente andar um pouco à frente do servidor. */
export const RESERVATION_PAST_TOLERANCE_MS = 5 * 60 * 1000;

/** Reservas ativas de uma mesa que caem no dia local de `now`, da mais cedo para a mais tarde. */
export const reservationsTodayFor = (
  reservations: readonly Reservation[],
  table: number,
  now: Date,
): Reservation[] =>
  reservations
    .filter((reservation) => {
      if (reservation.status !== 'active' || reservation.table !== table) return false;
      const at = new Date(reservation.reservedAt);
      return (
        at.getFullYear() === now.getFullYear() &&
        at.getMonth() === now.getMonth() &&
        at.getDate() === now.getDate()
      );
    })
    .sort((a, b) => a.reservedAt.localeCompare(b.reservedAt));
