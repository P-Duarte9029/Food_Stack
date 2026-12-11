import { useEffect, useState, type FormEvent } from 'react';
import { CalendarClock, CloudOff, DoorClosed, DoorOpen } from 'lucide-react';
import {
  CUSTOMER_NAME_MAX_LENGTH,
  canCloseTableSession,
  billDueCents,
  customerNameSchema,
  type PaymentInput,
  type Reservation,
} from '@food-stack/shared';
import { useAuth } from '../../auth/auth-store';
import { submitOpenTable, useOutbox } from '../../offline/outbox';
import { useIsConnected } from '../../realtime/socket';
import { closeCheck, closeTableSession } from '../../table-sessions/table-sessions-store';
import type { OpenCheck, OpenTable } from '../../table-sessions/use-open-tables';
import { generateUuid } from '../../lib/uuid';
import { formatReservationTime } from '../../reservations/reservation-time';
import { useTableBill } from '../../table-sessions/use-table-bill';
import { checkPayments, firstLine, type PaymentLine } from '../../payments/payment-lines';
import { BillSummary } from './BillSummary';
import { PaymentForm } from './PaymentForm';
import { CheckPicker } from './CheckPicker';

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';
const secondaryButton = `flex min-h-11 items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-4 font-semibold text-slate-900 disabled:opacity-40 ${focusRing}`;
const dangerButton = `flex min-h-11 items-center gap-2 rounded-full bg-red-700 px-4 font-semibold text-white disabled:opacity-40 ${focusRing}`;

const messageOf = (failure: unknown, fallback: string): string =>
  failure instanceof Error ? failure.message : fallback;

function OpenTableForm({ table, reservations }: { table: number; reservations: readonly Reservation[] }) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Abrir sem usar a reserva do dia pede confirmação (não bloqueia: o cliente pode ter desistido).
  const [confirmingOverride, setConfirmingOverride] = useState(false);

  const open = async (customerName: string, reservationId?: string) => {
    setSaving(true);
    setError(null);
    try {
      await submitOpenTable({ table, customerName, checkId: generateUuid(), reservationId });
      setName('');
      setConfirmingOverride(false);
    } catch (failure) {
      setError(messageOf(failure, 'Não foi possível abrir a mesa.'));
    } finally {
      setSaving(false);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = customerNameSchema.safeParse(name);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Nome inválido');
      return;
    }
    if (reservations.length > 0 && !confirmingOverride) {
      setError(null);
      setConfirmingOverride(true);
      return;
    }
    await open(parsed.data);
  };

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="mt-4 space-y-3">
      {reservations.length > 0 && (
        <div role="group" aria-label={`Reservas da mesa ${table} hoje`} className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-amber-950">
            <CalendarClock aria-hidden className="size-4" />
            {reservations.length === 1 ? 'Mesa reservada hoje' : 'Mesa com reservas hoje'}
          </p>
          {reservations.map((reservation) => (
            <div key={reservation.id} className="flex flex-wrap items-center justify-between gap-2">
              <p className="min-w-0 break-words text-sm text-amber-950">
                {formatReservationTime(reservation.reservedAt)} · {reservation.customerName} ·{' '}
                {reservation.partySize} {reservation.partySize === 1 ? 'pessoa' : 'pessoas'}
              </p>
              <button
                type="button"
                disabled={saving}
                onClick={() => void open(reservation.customerName, reservation.id)}
                className={`flex min-h-11 items-center gap-2 rounded-full bg-brand px-3 text-sm font-semibold text-white disabled:bg-slate-300 disabled:text-slate-600 ${focusRing}`}
              >
                <DoorOpen aria-hidden className="size-4" />
                Abrir para {reservation.customerName}
              </button>
            </div>
          ))}
        </div>
      )}
      <div>
        <label htmlFor="cliente-nome" className="text-sm font-medium text-slate-700">
          Nome do cliente da mesa {table}
        </label>
        <input
          id="cliente-nome"
          type="text"
          autoComplete="off"
          maxLength={CUSTOMER_NAME_MAX_LENGTH}
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={error !== null}
          aria-describedby={error ? 'cliente-erro' : undefined}
          className={`min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-900 ${focusRing}`}
        />
        {error && (
          <p id="cliente-erro" role="alert" className="mt-1 text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
      <button
        type="submit"
        disabled={saving}
        className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-brand px-4 font-semibold text-white active:bg-brand-hover disabled:bg-slate-300 disabled:text-slate-600 ${focusRing}`}
      >
        <DoorOpen aria-hidden className="size-5" />
        {saving ? 'Abrindo...' : confirmingOverride ? 'Abrir mesmo assim' : 'Abrir mesa'}
      </button>
      {confirmingOverride && (
        <div className="space-y-2">
          <p role="status" className="text-sm text-slate-700">
            Esta mesa tem reserva hoje. Abrir para {name.trim()} mesmo assim?
          </p>
          <button type="button" onClick={() => setConfirmingOverride(false)} className={secondaryButton}>
            Voltar
          </button>
        </div>
      )}
    </form>
  );
}

type Confirming = 'check' | 'table' | null;

/** Passo de confirmação: mostra o consumo e o total antes de fechar a mesa ou a comanda. */
function ConfirmClose({
  session,
  activeCheck,
  confirming,
  isLastCheck,
  closing,
  onConfirm,
  onCancel,
}: {
  session: OpenTable;
  activeCheck: OpenCheck | undefined;
  confirming: 'check' | 'table';
  isLastCheck: boolean;
  closing: boolean;
  onConfirm: (payments: PaymentInput[]) => void;
  onCancel: () => void;
}) {
  const { state, retry } = useTableBill(
    session.id,
    confirming === 'check' ? activeCheck?.id : undefined,
  );
  const dueCents = state.status === 'ready' ? billDueCents(state.bill) : 0;
  const [lines, setLines] = useState<PaymentLine[]>([]);
  // Recomeça com uma linha cheia sempre que o valor a pagar mudar (consumo recarregado).
  useEffect(() => {
    setLines(state.status === 'ready' ? [firstLine(generateUuid(), dueCents)] : []);
  }, [state.status, dueCents]);
  const payment = checkPayments(dueCents, lines);

  return (
    <div>
      <p className="text-sm text-slate-800">
        {confirming === 'table'
          ? `Fechar a mesa ${session.table} encerra todas as comandas abertas.`
          : isLastCheck
            ? `Esta é a última comanda: fechar a de ${activeCheck?.name ?? ''} também fecha a mesa ${session.table}.`
            : `Fechar a comanda de ${activeCheck?.name ?? ''}. As outras continuam abertas.`}
      </p>
      {state.status === 'loading' && (
        <p role="status" className="mt-3 text-sm text-slate-600">
          Carregando o consumo...
        </p>
      )}
      {state.status === 'error' && (
        <div role="alert" className="mt-3">
          <p className="text-sm text-red-700">{state.message}</p>
          <button type="button" onClick={retry} className={`mt-2 ${secondaryButton}`}>
            Tentar de novo
          </button>
        </div>
      )}
      {state.status === 'ready' && <BillSummary bill={state.bill} />}
      {state.status === 'ready' && dueCents > 0 && (
        <PaymentForm dueCents={dueCents} lines={lines} onChange={setLines} disabled={closing} />
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={closing || state.status !== 'ready' || !payment.valid}
          onClick={() => onConfirm(payment.payments)}
          className={dangerButton}
        >
          {closing
            ? 'Fechando...'
            : confirming === 'table'
              ? 'Confirmar e fechar mesa'
              : 'Confirmar e fechar comanda'}
        </button>
        <button type="button" disabled={closing} onClick={onCancel} className={secondaryButton}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

function OpenTableSummary({
  session,
  activeCheck,
  onCheckChange,
}: {
  session: OpenTable;
  activeCheck: OpenCheck | undefined;
  onCheckChange: (checkId: string) => void;
}) {
  const connected = useIsConnected();
  const outbox = useOutbox();
  const { user } = useAuth();
  const canClose = canCloseTableSession(session, user);
  const [confirming, setConfirming] = useState<Confirming>(null);
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const queuedForTable = outbox.filter(
    (entry) =>
      (entry.kind === 'order' && entry.input.table === session.table) ||
      (entry.kind === 'add_check' && entry.input.tableSessionId === session.id),
  );
  const queuedForCheck = outbox.some(
    (entry) =>
      entry.kind === 'order' &&
      entry.input.table === session.table &&
      (entry.input.checkId === undefined || entry.input.checkId === activeCheck?.id),
  );
  const tableBlocked = session.pending
    ? 'Aguarde a abertura da mesa ser enviada.'
    : queuedForTable.length > 0
      ? 'Há pedidos ou comandas desta mesa aguardando envio.'
      : !connected
        ? 'Sem conexão com o servidor.'
        : null;
  const checkBlocked =
    activeCheck === undefined
      ? 'Esta mesa não tem comandas para fechar separadamente.'
      : activeCheck.pending
        ? 'Aguarde a comanda ser enviada.'
        : session.pending
          ? 'Aguarde a abertura da mesa ser enviada.'
          : queuedForCheck
            ? 'Há pedidos desta comanda aguardando envio.'
            : !connected
              ? 'Sem conexão com o servidor.'
              : null;
  const isLastCheck = session.checks.length <= 1;

  const run = async (action: () => Promise<void>, fallback: string) => {
    setClosing(true);
    setError(null);
    try {
      await action();
    } catch (failure) {
      setError(messageOf(failure, fallback));
    } finally {
      setConfirming(null);
      setClosing(false);
    }
  };

  return (
    <div>
      <CheckPicker session={session} activeId={activeCheck?.id} onChange={onCheckChange} />
      {session.pending && (
        <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-amber-900">
          <CloudOff aria-hidden className="size-4" />
          Abertura aguardando conexão para enviar
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mt-4 border-t border-slate-200 pt-4">
        {!canClose ? (
          <p className="text-sm text-slate-600">
            Só quem abriu a mesa ou o gerente pode fechar a mesa e as comandas.
          </p>
        ) : confirming === null ? (
          <div className="flex flex-wrap gap-2">
            {activeCheck && (
              <button
                type="button"
                disabled={checkBlocked !== null}
                onClick={() => setConfirming('check')}
                className={secondaryButton}
              >
                <DoorClosed aria-hidden className="size-5" />
                Fechar comanda de {activeCheck.name}
              </button>
            )}
            <button
              type="button"
              disabled={tableBlocked !== null}
              onClick={() => setConfirming('table')}
              className={secondaryButton}
            >
              <DoorClosed aria-hidden className="size-5" />
              Fechar mesa
            </button>
          </div>
        ) : (
          <ConfirmClose
            session={session}
            activeCheck={activeCheck}
            confirming={confirming}
            isLastCheck={isLastCheck}
            closing={closing}
            onConfirm={(payments) =>
              void run(
                confirming === 'table'
                  ? () => closeTableSession(session.id, payments)
                  : () => closeCheck(session.id, activeCheck?.id ?? '', payments),
                confirming === 'table'
                  ? 'Não foi possível fechar a mesa.'
                  : 'Não foi possível fechar a comanda.',
              )
            }
            onCancel={() => setConfirming(null)}
          />
        )}
        {canClose && confirming === null && (checkBlocked ?? tableBlocked) && (
          <p className="mt-2 text-sm text-slate-600">{checkBlocked ?? tableBlocked}</p>
        )}
      </div>
    </div>
  );
}

export function TableSessionPanel({
  table,
  session,
  reservations,
  activeCheck,
  onCheckChange,
}: {
  table: number;
  session: OpenTable | undefined;
  reservations: readonly Reservation[];
  activeCheck: OpenCheck | undefined;
  onCheckChange: (checkId: string) => void;
}) {
  return (
    <div className="mt-4 card-surface p-4">
      <h3 className="text-base font-bold text-slate-900">
        Mesa {table} · {session ? 'ocupada' : 'livre'}
      </h3>
      {session ? (
        <OpenTableSummary
          key={session.id}
          session={session}
          activeCheck={activeCheck}
          onCheckChange={onCheckChange}
        />
      ) : (
        <OpenTableForm key={table} table={table} reservations={reservations} />
      )}
    </div>
  );
}
