import { useState, type FormEvent } from 'react';
import { CalendarPlus, CalendarClock, DoorOpen } from 'lucide-react';
import {
  CUSTOMER_NAME_MAX_LENGTH,
  RESERVATION_NOTES_MAX_LENGTH,
  RESERVATION_PARTY_MAX,
  RESERVATION_PAST_TOLERANCE_MS,
  RESERVATION_PHONE_MAX_LENGTH,
  createReservationInputSchema,
  type Reservation,
} from '@food-stack/shared';
import { AttendantTabs } from '../components/AttendantTabs';
import { SectionLayout } from '../components/SectionLayout';
import { localDayKey } from '../orders/history-period';
import { generateUuid } from '../lib/uuid';
import { submitOpenTable } from '../offline/outbox';
import {
  formatReservationDay,
  formatReservationTime,
  reservedAtFromInputs,
} from '../reservations/reservation-time';
import { cancelReservation, createReservation } from '../reservations/reservations-store';
import { useActiveReservations } from '../reservations/use-active-reservations';
import { useTablesCount } from '../restaurant/restaurant-store';
import { useOpenTables } from '../table-sessions/use-open-tables';

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700';
const fieldClasses = `mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-900 ${focusRing}`;
const labelClasses = 'text-sm font-medium text-slate-700';
const secondaryButton = `flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 font-semibold text-slate-900 disabled:opacity-40 ${focusRing}`;
const primaryButton = `flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 font-semibold text-white active:bg-brand-700 disabled:bg-slate-300 disabled:text-slate-600 ${focusRing}`;

const messageOf = (failure: unknown, fallback: string): string =>
  failure instanceof Error ? failure.message : fallback;

function NewReservationForm() {
  const tablesCount = useTablesCount() ?? 0;
  const [table, setTable] = useState('');
  const [name, setName] = useState('');
  const [partySize, setPartySize] = useState('2');
  const [date, setDate] = useState(() => localDayKey(new Date()));
  const [time, setTime] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const reservedAt = reservedAtFromInputs(date, time);
    if (table === '') {
      setError('Escolha a mesa.');
      return;
    }
    if (reservedAt === null) {
      setError('Informe a data e a hora da reserva.');
      return;
    }
    if (new Date(reservedAt).getTime() < Date.now() - RESERVATION_PAST_TOLERANCE_MS) {
      setError('A reserva precisa ser para um horário futuro.');
      return;
    }
    const parsed = createReservationInputSchema.safeParse({
      id: generateUuid(),
      table: Number(table),
      customerName: name,
      partySize: partySize.trim() === '' ? Number.NaN : Number(partySize),
      reservedAt,
      phone,
      notes,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Dados inválidos');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createReservation(parsed.data);
      setName('');
      setPartySize('2');
      setTime('');
      setPhone('');
      setNotes('');
    } catch (failure) {
      setError(messageOf(failure, 'Não foi possível salvar a reserva.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section aria-labelledby="nova-reserva-titulo" className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 id="nova-reserva-titulo" className="text-lg font-bold text-slate-900">
        Nova reserva
      </h2>
      <form onSubmit={(event) => void submit(event)} noValidate className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="reserva-mesa" className={labelClasses}>
            Mesa
          </label>
          <select id="reserva-mesa" value={table} onChange={(event) => setTable(event.target.value)} className={fieldClasses}>
            <option value="">Escolha</option>
            {Array.from({ length: tablesCount }, (_, index) => index + 1).map((number) => (
              <option key={number} value={number}>
                Mesa {number}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="reserva-pessoas" className={labelClasses}>
            Pessoas
          </label>
          <input
            id="reserva-pessoas"
            type="number"
            inputMode="numeric"
            min={1}
            max={RESERVATION_PARTY_MAX}
            value={partySize}
            onChange={(event) => setPartySize(event.target.value)}
            className={fieldClasses}
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="reserva-nome" className={labelClasses}>
            Nome do cliente
          </label>
          <input
            id="reserva-nome"
            type="text"
            autoComplete="off"
            maxLength={CUSTOMER_NAME_MAX_LENGTH}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={fieldClasses}
          />
        </div>
        <div>
          <label htmlFor="reserva-data" className={labelClasses}>
            Data
          </label>
          <input
            id="reserva-data"
            type="date"
            min={localDayKey(new Date())}
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className={fieldClasses}
          />
        </div>
        <div>
          <label htmlFor="reserva-hora" className={labelClasses}>
            Hora
          </label>
          <input id="reserva-hora" type="time" value={time} onChange={(event) => setTime(event.target.value)} className={fieldClasses} />
        </div>
        <div>
          <label htmlFor="reserva-telefone" className={labelClasses}>
            Telefone (opcional)
          </label>
          <input
            id="reserva-telefone"
            type="tel"
            autoComplete="off"
            maxLength={RESERVATION_PHONE_MAX_LENGTH}
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            className={fieldClasses}
          />
        </div>
        <div>
          <label htmlFor="reserva-obs" className={labelClasses}>
            Observação (opcional)
          </label>
          <input
            id="reserva-obs"
            type="text"
            autoComplete="off"
            maxLength={RESERVATION_NOTES_MAX_LENGTH}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            className={fieldClasses}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-700 sm:col-span-2">
            {error}
          </p>
        )}
        <div className="sm:col-span-2">
          <button type="submit" disabled={saving} className={`${primaryButton} w-full sm:w-auto`}>
            <CalendarPlus aria-hidden className="size-5" />
            {saving ? 'Salvando...' : 'Reservar'}
          </button>
        </div>
      </form>
    </section>
  );
}

function ReservationItem({ reservation, tableBusy }: { reservation: Reservation; tableBusy: boolean }) {
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const overdue = new Date(reservation.reservedAt).getTime() < Date.now() - RESERVATION_PAST_TOLERANCE_MS;

  const run = async (action: () => Promise<unknown>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (failure) {
      setError(messageOf(failure, fallback));
    } finally {
      setBusy(false);
    }
  };

  const openTable = () =>
    run(
      () =>
        submitOpenTable({
          table: reservation.table,
          customerName: reservation.customerName,
          checkId: generateUuid(),
          reservationId: reservation.id,
        }),
      'Não foi possível abrir a mesa.',
    );

  return (
    <li className="py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold text-slate-900">
          {formatReservationTime(reservation.reservedAt)} · Mesa {reservation.table}
          <span className="font-semibold text-slate-700"> · {reservation.customerName}</span>
        </p>
        {overdue && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
            Passou do horário
          </span>
        )}
      </div>
      <p className="mt-1 break-words text-sm text-slate-700">
        {reservation.partySize} {reservation.partySize === 1 ? 'pessoa' : 'pessoas'}
        {reservation.phone && ` · ${reservation.phone}`}
      </p>
      {reservation.notes && (
        <p className="mt-1 break-words text-sm text-slate-700">
          <span className="font-semibold">Obs.:</span> {reservation.notes}
        </p>
      )}
      {reservation.createdByName && (
        <p className="mt-1 break-words text-sm text-slate-600">Reservado por {reservation.createdByName}</p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {confirmingCancel ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => void run(() => cancelReservation(reservation.id), 'Não foi possível cancelar a reserva.')}
              className={`flex min-h-11 items-center rounded-lg bg-red-700 px-4 font-semibold text-white disabled:opacity-40 ${focusRing}`}
            >
              Cancelar reserva de {reservation.customerName}
            </button>
            <button type="button" disabled={busy} onClick={() => setConfirmingCancel(false)} className={secondaryButton}>
              Manter
            </button>
          </>
        ) : (
          <>
            {tableBusy ? (
              <span className="text-sm text-slate-600">Mesa {reservation.table} ocupada no momento</span>
            ) : (
              <button type="button" disabled={busy} onClick={() => void openTable()} className={primaryButton}>
                <DoorOpen aria-hidden className="size-5" />
                Abrir mesa
              </button>
            )}
            <button type="button" disabled={busy} onClick={() => setConfirmingCancel(true)} className={secondaryButton}>
              Cancelar
            </button>
          </>
        )}
      </div>
    </li>
  );
}

export function ReservationsScreen() {
  const reservations = useActiveReservations();
  const openTables = useOpenTables();

  // Um grupo por dia, do mais próximo ao mais distante; a lista já vem por horário.
  const days = new Map<string, Reservation[]>();
  for (const reservation of reservations) {
    const day = localDayKey(new Date(reservation.reservedAt));
    days.set(day, [...(days.get(day) ?? []), reservation]);
  }

  return (
    <div className="mx-auto max-w-md pb-8 lg:max-w-none">
      <SectionLayout nav={<AttendantTabs />}>
        <div className="space-y-4 p-4 lg:p-0">
          <NewReservationForm />
          <section aria-labelledby="reservas-titulo" className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 id="reservas-titulo" className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <CalendarClock aria-hidden className="size-5" />
              Reservas <span className="text-slate-600">({reservations.length})</span>
            </h2>
            {reservations.length === 0 && (
              <p className="mt-3 text-sm text-slate-600">Nenhuma reserva ativa.</p>
            )}
            {[...days].map(([day, dayReservations]) => (
              <section key={day} aria-labelledby={`reservas-dia-${day}`} className="mt-4">
                <h3
                  id={`reservas-dia-${day}`}
                  className="border-b border-slate-300 pb-1 text-base font-bold capitalize text-slate-900"
                >
                  {formatReservationDay(day)}
                </h3>
                <ul className="divide-y divide-slate-200">
                  {dayReservations.map((reservation) => (
                    <ReservationItem
                      key={reservation.id}
                      reservation={reservation}
                      tableBusy={openTables.some((open) => open.table === reservation.table)}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </section>
        </div>
      </SectionLayout>
    </div>
  );
}
