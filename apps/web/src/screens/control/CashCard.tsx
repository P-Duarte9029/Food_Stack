import { useId, useState, type FormEvent } from 'react';
import { Lock, Minus, Plus } from 'lucide-react';
import {
  CASH_MOVEMENT_LABEL,
  CASH_NOTE_MAX_LENGTH,
  cashDifferenceCents,
  cashMovementInputSchema,
  cashStateSchema,
  closeCashInputSchema,
  formatPriceCents,
  openCashInputSchema,
  type CashMovementKind,
  type CashState,
  type ClosedCashSession,
  type OpenCashSession,
} from '@food-stack/shared';
import { request } from '../../api/client';
import { ChartCard } from '../../components/ChartCard';
import { Collapsible } from '../../components/Collapsible';
import { cashDifferenceLabel } from '../../finance/cash-label';
import { momentLabel } from '../../finance/period-label';
import { useLiveResource } from '../../finance/use-live-resource';
import { maskMoneyInput, parsePriceToCents } from '../../lib/price';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';
const labelClasses = 'text-[13px] font-medium text-slate-700';
const fieldClasses = `min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-[15px] text-slate-900 ${focusRing}`;
const primaryButton = `flex min-h-11 items-center justify-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white active:bg-brand-hover disabled:bg-slate-300 disabled:text-slate-600 ${focusRing}`;
const secondaryButton = `flex min-h-11 items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 disabled:opacity-40 ${focusRing}`;

type Panel = CashMovementKind | 'close';

/** Campo de valor em reais, com máscara: só dígitos e vírgula. */
function MoneyField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={labelClasses}>
        {label}
      </label>
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className="text-sm text-slate-600">
          R$
        </span>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          value={value}
          onChange={(event) => onChange(maskMoneyInput(event.target.value))}
          className={`${fieldClasses} text-right tabular-nums`}
        />
      </div>
    </div>
  );
}

function Row({ label, cents, strong = false }: { label: string; cents: number; strong?: boolean }) {
  return (
    <div
      className={`flex items-baseline justify-between gap-3 ${strong ? 'border-t border-slate-200 pt-2 font-semibold' : ''}`}
    >
      <dt className={strong ? undefined : 'text-slate-700'}>{label}</dt>
      <dd className="tabular-nums text-slate-900">{formatPriceCents(cents)}</dd>
    </div>
  );
}

function History({ history, timezone }: { history: readonly ClosedCashSession[]; timezone: string }) {
  if (history.length === 0) return null;
  return (
    <div>
      <h4 className="text-sm font-semibold text-slate-900">Últimos fechamentos</h4>
      <ul className="mt-2 divide-y divide-slate-100 text-sm">
        {history.map((session) => (
          <li key={session.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2">
            <span className="text-slate-800">{momentLabel(session.closedAt, timezone)}</span>
            <span className="text-xs text-slate-600 tabular-nums">
              Contado {formatPriceCents(session.countedCents)} de {formatPriceCents(session.expectedCents)}
            </span>
            <span
              className={`text-xs font-semibold ${session.differenceCents === 0 ? 'text-success-strong' : 'text-red-800'}`}
            >
              {cashDifferenceLabel(session.differenceCents)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Caixa do restaurante (só gerente): abre com o troco da gaveta, registra sangrias e suprimentos e fecha com a
 * contagem. O esperado e as vendas em dinheiro são calculados pelo servidor.
 */
export function CashCard() {
  const { state, retry, apply } = useLiveResource('/finance/cash', cashStateSchema);
  const id = useId();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [opening, setOpening] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [counted, setCounted] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (path: string, body: unknown, after: () => void) => {
    setBusy(true);
    setError(null);
    try {
      apply(await request('POST', path, cashStateSchema, body));
      after();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível concluir.');
    } finally {
      setBusy(false);
    }
  };

  const togglePanel = (next: Panel) => {
    setError(null);
    setPanel((current) => (current === next ? null : next));
  };

  const open = (event: FormEvent) => {
    event.preventDefault();
    const openingCents = parsePriceToCents(opening === '' ? '0' : opening);
    if (openingCents === null) return setError('Informe um valor válido, como 50,00.');
    const parsed = openCashInputSchema.safeParse({ openingCents });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Confira o valor.');
    void run('/finance/cash/open', parsed.data, () => setOpening(''));
  };

  const addMovement = (event: FormEvent, kind: CashMovementKind) => {
    event.preventDefault();
    const amountCents = parsePriceToCents(amount);
    if (amountCents === null) return setError('Informe um valor válido, como 12,50.');
    const parsed = cashMovementInputSchema.safeParse({ kind, amountCents, note });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Confira os campos.');
    void run('/finance/cash/movements', parsed.data, () => {
      setAmount('');
      setNote('');
      setPanel(null);
    });
  };

  const closeCash = (event: FormEvent) => {
    event.preventDefault();
    const countedCents = parsePriceToCents(counted === '' ? '0' : counted);
    if (countedCents === null) return setError('Informe um valor válido, como 105,00.');
    const parsed = closeCashInputSchema.safeParse({ countedCents });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Confira o valor.');
    void run('/finance/cash/close', parsed.data, () => {
      setCounted('');
      setPanel(null);
    });
  };

  return (
    <ChartCard source="real" title="Fechamento de caixa" subtitle="Dinheiro na gaveta">
      {state.status === 'loading' && (
        <p role="status" className="text-sm text-slate-600">
          Carregando...
        </p>
      )}
      {state.status === 'error' && (
        <div role="alert">
          <p className="text-sm text-red-700">{state.message}</p>
          <button type="button" onClick={retry} className={`mt-2 ${secondaryButton}`}>
            Tentar de novo
          </button>
        </div>
      )}
      {state.status === 'ready' && (
        <>
          {state.data.open === null ? (
            <form onSubmit={open} noValidate className="space-y-3">
              <p className="text-sm text-slate-700">Caixa fechado. Informe o troco na gaveta para abrir.</p>
              <MoneyField id={`${id}-opening`} label="Troco inicial" value={opening} onChange={setOpening} />
              <button type="submit" disabled={busy} className={primaryButton}>
                {busy ? 'Abrindo...' : 'Abrir caixa'}
              </button>
            </form>
          ) : (
            <OpenView
              session={state.data.open}
              timezone={state.data.timezone}
              panel={panel}
              onToggle={togglePanel}
              busy={busy}
              id={id}
              amount={amount}
              note={note}
              counted={counted}
              onAmount={setAmount}
              onNote={setNote}
              onCounted={setCounted}
              onMovement={addMovement}
              onClose={closeCash}
            />
          )}
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          <History history={state.data.history} timezone={state.data.timezone} />
        </>
      )}
    </ChartCard>
  );
}

function OpenView({
  session,
  timezone,
  panel,
  onToggle,
  busy,
  id,
  amount,
  note,
  counted,
  onAmount,
  onNote,
  onCounted,
  onMovement,
  onClose,
}: {
  session: OpenCashSession;
  timezone: CashState['timezone'];
  panel: Panel | null;
  onToggle: (panel: Panel) => void;
  busy: boolean;
  id: string;
  amount: string;
  note: string;
  counted: string;
  onAmount: (value: string) => void;
  onNote: (value: string) => void;
  onCounted: (value: string) => void;
  onMovement: (event: FormEvent, kind: CashMovementKind) => void;
  onClose: (event: FormEvent) => void;
}) {
  const countedCents = parsePriceToCents(counted === '' ? '0' : counted);
  const preview = countedCents === null ? null : cashDifferenceLabel(cashDifferenceCents(countedCents, session.expectedCents));
  const panelId = (name: Panel) => `${id}-panel-${name}`;

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-600">Aberto desde {momentLabel(session.openedAt, timezone)}</p>
      <dl className="space-y-2 text-sm">
        <Row label="Abertura" cents={session.openingCents} />
        <Row label="Vendas em dinheiro" cents={session.cashSalesCents} />
        <Row label="Suprimentos" cents={session.suppliesCents} />
        <Row label="Sangrias" cents={-session.withdrawalsCents} />
        <Row label="Fundo de caixa" cents={session.expectedCents} strong />
      </dl>

      {session.movements.length > 0 && (
        <ul className="divide-y divide-slate-100 text-sm">
          {session.movements.map((move) => (
            <li key={move.id} className="flex items-baseline justify-between gap-3 py-2">
              <span className="min-w-0 truncate text-slate-800">
                {CASH_MOVEMENT_LABEL[move.kind]}
                {move.note ? ` · ${move.note}` : ''}
                <span className="ml-2 text-xs text-slate-600">{momentLabel(move.at, timezone).slice(-5)}</span>
              </span>
              <span className="shrink-0 tabular-nums text-slate-900">
                {move.kind === 'withdrawal' ? '−' : '+'}
                {formatPriceCents(move.amountCents)}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap gap-2">
        {(['withdrawal', 'supply'] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            onClick={() => onToggle(kind)}
            aria-expanded={panel === kind}
            aria-controls={panelId(kind)}
            className={secondaryButton}
          >
            {kind === 'withdrawal' ? <Minus aria-hidden className="size-4" /> : <Plus aria-hidden className="size-4" />}
            {CASH_MOVEMENT_LABEL[kind]}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onToggle('close')}
          aria-expanded={panel === 'close'}
          aria-controls={panelId('close')}
          className={secondaryButton}
        >
          <Lock aria-hidden className="size-4" />
          Fechar caixa
        </button>
      </div>

      {(['withdrawal', 'supply'] as const).map((kind) => (
        <Collapsible key={kind} id={panelId(kind)} open={panel === kind}>
          <form onSubmit={(event) => onMovement(event, kind)} noValidate className="space-y-3 rounded-xl bg-slate-50 p-3">
            <MoneyField id={`${id}-${kind}-amount`} label={`Valor da ${CASH_MOVEMENT_LABEL[kind].toLowerCase()}`} value={amount} onChange={onAmount} />
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-${kind}-note`} className={labelClasses}>
                Motivo (opcional)
              </label>
              <input
                id={`${id}-${kind}-note`}
                maxLength={CASH_NOTE_MAX_LENGTH}
                autoComplete="off"
                value={note}
                onChange={(event) => onNote(event.target.value)}
                className={fieldClasses}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={busy} className={primaryButton}>
                {busy ? 'Registrando...' : `Registrar ${CASH_MOVEMENT_LABEL[kind].toLowerCase()}`}
              </button>
              <button type="button" onClick={() => onToggle(kind)} className={secondaryButton}>
                Cancelar
              </button>
            </div>
          </form>
        </Collapsible>
      ))}

      <Collapsible id={panelId('close')} open={panel === 'close'}>
        <form onSubmit={onClose} noValidate className="space-y-3 rounded-xl bg-slate-50 p-3">
          <MoneyField id={`${id}-counted`} label="Valor contado na gaveta" value={counted} onChange={onCounted} />
          <p role="status" className="text-sm font-semibold text-slate-900">
            Fundo de caixa {formatPriceCents(session.expectedCents)}
            {preview ? ` · ${preview}` : ''}
          </p>
          <p className="text-xs text-slate-600">Ao fechar, a contagem fica registrada e não pode ser alterada.</p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy || countedCents === null} className={primaryButton}>
              {busy ? 'Fechando...' : 'Confirmar fechamento'}
            </button>
            <button type="button" onClick={() => onToggle('close')} className={secondaryButton}>
              Cancelar
            </button>
          </div>
        </form>
      </Collapsible>
    </div>
  );
}
