import type { Reservation } from '@food-stack/shared';
import { useOutbox } from '../offline/outbox';
import { useReservations } from './reservations-store';

/** Reservas ativas, sem as que já têm a abertura da mesa na fila local (ainda não confirmada). */
export function useActiveReservations(): readonly Reservation[] {
  const reservations = useReservations();
  const outbox = useOutbox();
  const seating = new Set(
    outbox.flatMap((entry) =>
      entry.kind === 'open_table' && entry.status === 'pending' && entry.input.reservationId
        ? [entry.input.reservationId]
        : [],
    ),
  );
  return reservations.filter((reservation) => !seating.has(reservation.id));
}
