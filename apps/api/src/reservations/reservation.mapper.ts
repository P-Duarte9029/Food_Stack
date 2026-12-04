import type { Reservation, ReservationStatus } from '@food-stack/shared';

export interface ReservationRecord {
  id: string;
  table: number;
  customerName: string;
  partySize: number;
  reservedAt: Date;
  phone: string | null;
  notes: string | null;
  status: ReservationStatus;
  tableSessionId: string | null;
  createdBy: { name: string } | null;
}

export const reservationSelect = {
  id: true,
  table: true,
  customerName: true,
  partySize: true,
  reservedAt: true,
  phone: true,
  notes: true,
  status: true,
  tableSessionId: true,
  createdBy: { select: { name: true } },
} as const;

export const toReservation = (record: ReservationRecord): Reservation => ({
  id: record.id,
  table: record.table,
  customerName: record.customerName,
  partySize: record.partySize,
  reservedAt: record.reservedAt.toISOString(),
  phone: record.phone,
  notes: record.notes,
  status: record.status,
  tableSessionId: record.tableSessionId,
  createdByName: record.createdBy?.name ?? null,
});
