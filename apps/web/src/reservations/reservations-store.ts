import {
  REALTIME_EVENTS,
  reservationSchema,
  type CreateReservationInput,
  type Reservation,
} from '@food-stack/shared';
import { z } from 'zod';
import { request } from '../api/client';
import { socket } from '../realtime/socket';
import { createRemoteStore } from '../store/remote-store';

const reservationsSchema = z.array(reservationSchema);

const store = createRemoteStore<Reservation[]>(
  [],
  () => request('GET', '/reservations', reservationsSchema),
  { key: 'reservations', schema: reservationsSchema },
);

socket.on(REALTIME_EVENTS.reservationsChanged, (payload: unknown) => {
  const parsed = reservationsSchema.safeParse(payload);
  if (parsed.success) store.set(parsed.data);
});

/** Reservas que ainda aguardam o cliente (cópia local para uso offline). */
export const useReservations = store.use;

const reload = async (): Promise<void> =>
  store.set(await request('GET', '/reservations', reservationsSchema));

export async function createReservation(input: Omit<CreateReservationInput, 'id'>): Promise<void> {
  await request('POST', '/reservations', reservationSchema, input);
  await reload();
}

export async function cancelReservation(id: string): Promise<void> {
  await request('PATCH', `/reservations/${id}/cancel`, z.null());
  await reload();
}
