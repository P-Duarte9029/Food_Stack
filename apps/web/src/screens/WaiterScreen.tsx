import { useState } from 'react';
import { CalendarClock, Minus, Plus, Send, SlidersHorizontal, Store } from 'lucide-react';
import {
  COUNTER_NAME_MAX_LENGTH,
  addonAppliesToDish,
  distinctCategories,
  formatPriceCents,
  ORDER_NOTES_MAX_LENGTH,
  orderItemExtras,
  orderItemLabel,
  orderTotalCents,
  reservationsTodayFor,
  sameCategory,
} from '@food-stack/shared';
import { useAddons } from '../restaurant/addons-store';
import { useMenu, useMenuLoaded, useTablesCount } from '../restaurant/restaurant-store';
import { CategoryAccordion } from '../components/CategoryAccordion';
import { AttendantTabs } from '../components/AttendantTabs';
import { SectionLayout } from '../components/SectionLayout';
import { customUnitCents, newUnit, toOrderItem, type CustomUnit } from '../orders/custom-units';
import { menuLines, type MenuLine } from '../orders/order-lines';
import { submitOrder, type SubmitResult } from '../offline/outbox';
import { useIsConnected } from '../realtime/socket';
import { formatReservationTime } from '../reservations/reservation-time';
import { useActiveReservations } from '../reservations/use-active-reservations';
import { useOpenTables } from '../table-sessions/use-open-tables';
import { CustomizePanel } from './waiter/CustomizePanel';
import { TableSessionPanel } from './waiter/TableSessionPanel';

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700';

export function WaiterScreen() {
  const [table, setTable] = useState<number | null>(null);
  const [checkId, setCheckId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  // Retirada no balcão: sem mesa, só o nome do cliente.
  const [counter, setCounter] = useState(false);
  const [counterName, setCounterName] = useState('');
  const [sentPlace, setSentPlace] = useState<string | null>(null);
  const [sentResult, setSentResult] = useState<SubmitResult>('sent');
  const connected = useIsConnected();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Uma entrada por unidade pedida: a quantidade de um prato é quantas unidades dele existem.
  const [units, setUnits] = useState<readonly CustomUnit[]>([]);
  const [customizingId, setCustomizingId] = useState<string | null>(null);
  const addons = useAddons();
  const menu = useMenu();
  const menuLoaded = useMenuLoaded();
  const tablesCount = useTablesCount();
  const tables = Array.from({ length: tablesCount ?? 0 }, (_, index) => index + 1);
  const categories = distinctCategories(menu.map((item) => item.category));
  const openTables = useOpenTables();
  const reservations = useActiveReservations();
  const session = openTables.find((open) => open.table === table);
  const activeCheck = session?.checks.find((check) => check.id === checkId) ?? session?.checks[0];

  const totalUnits = units.length;
  const counterReady = counter && counterName.trim() !== '';
  const canSend = (counterReady || (!counter && session !== undefined)) && totalUnits > 0;
  const totalCents = orderTotalCents(
    units.map((unit) => ({
      quantity: 1,
      unitPriceCents: unit.line.priceCents,
      addons: unit.addons,
    })),
  );

  const unitsOf = (line: MenuLine) => units.filter((unit) => unit.line.key === line.key);
  const addUnit = (line: MenuLine) => setUnits((current) => [...current, newUnit(line)]);
  const removeLastUnit = (line: MenuLine) =>
    setUnits((current) => {
      const last = current.findLast((unit) => unit.line.key === line.key);
      return last ? current.filter((unit) => unit.id !== last.id) : current;
    });
  const updateUnit = (updated: CustomUnit) =>
    setUnits((current) => current.map((unit) => (unit.id === updated.id ? updated : unit)));

  const send = async () => {
    if (!canSend || sending) return;
    setSending(true);
    setError(null);
    try {
      const common = { notes: notes.trim() || undefined, items: units.map(toOrderItem) };
      const result =
        counter || table === null || !session
          ? await submitOrder({ counterName: counterName.trim(), ...common })
          : await submitOrder({
              table,
              tableSessionId: session.id,
              checkId: activeCheck?.id,
              ...common,
            });
      setSentPlace(counter ? 'Balcão' : `Mesa ${table}`);
      setSentResult(result);
      setTable(null);
      setCounter(false);
      setCounterName('');
      setUnits([]);
      setCustomizingId(null);
      setNotes('');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível enviar o pedido.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-md pb-28 lg:max-w-none">
      <SectionLayout nav={<AttendantTabs />}>
        {error && (
          <p
            role="alert"
            className="mx-4 mt-4 rounded-lg lg:mx-0 lg:mb-4 lg:mt-0 bg-red-100 px-4 py-3 text-sm font-medium text-red-900"
          >
            {error}
          </p>
        )}
        {sentPlace !== null && (
          <p
            role="status"
            className={`mx-4 mt-4 rounded-lg lg:mx-0 lg:mb-4 lg:mt-0 px-4 py-3 text-sm font-medium ${
              sentResult === 'sent' ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'
            }`}
          >
            {sentResult === 'sent'
              ? `Pedido (${sentPlace}) enviado para a cozinha.`
              : `Sem conexão. O pedido (${sentPlace}) foi salvo e será enviado ao reconectar.`}{' '}
            <a href="#/atendente/enviados" className="underline">
              Acompanhar
            </a>
          </p>
        )}

        <section aria-labelledby="mesa-titulo" className="px-4 pt-6 lg:p-0">
          <h2 id="mesa-titulo" className="text-lg font-bold text-slate-900">
            1. Mesa
          </h2>
          <button
            type="button"
            aria-pressed={counter}
            onClick={() => {
              setCounter(true);
              setTable(null);
              setSentPlace(null);
            }}
            className={`mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border px-3 font-semibold ${focusRing} ${
              counter
                ? 'border-brand-700 bg-brand-600 text-white'
                : 'border-slate-300 bg-white text-slate-900 active:bg-slate-100'
            }`}
          >
            <Store aria-hidden className="size-5" />
            Balcão (retirada, sem mesa)
          </button>
          <div className="mt-3 grid grid-cols-4 gap-2 lg:grid-cols-8">
            {tables.map((number) => {
              const occupant = openTables.find((open) => open.table === number);
              const extraPeople = occupant ? Math.max(0, occupant.checks.length - 1) : 0;
              const nextReservation = occupant
                ? undefined
                : reservationsTodayFor(reservations, number, new Date())[0];
              return (
                <button
                  key={number}
                  type="button"
                  aria-pressed={table === number}
                  aria-label={
                    occupant
                      ? `Mesa ${number}, ocupada por ${occupant.checks[0]?.name ?? occupant.customerName}${extraPeople > 0 ? ` e mais ${extraPeople}` : ''}`
                      : nextReservation
                        ? `Mesa ${number}, livre, reservada para ${nextReservation.customerName} às ${formatReservationTime(nextReservation.reservedAt)}`
                        : `Mesa ${number}, livre`
                  }
                  onClick={() => {
                    setTable(number);
                    setCounter(false);
                    setSentPlace(null);
                  }}
                  className={`flex min-h-14 min-w-0 flex-col items-center justify-center rounded-lg border px-1 font-semibold ${focusRing} ${
                    table === number
                      ? 'border-brand-700 bg-brand-600 text-white'
                      : occupant
                        ? 'border-brand-600 bg-brand-50 text-brand-700 active:bg-brand-100'
                        : 'border-slate-300 bg-white text-slate-900 active:bg-slate-100'
                  }`}
                >
                  <span className="text-lg leading-tight">{number}</span>
                  {occupant && (
                    <span className="max-w-full truncate text-xs font-medium leading-tight">
                      {occupant.checks[0]?.name ?? occupant.customerName}
                      {extraPeople > 0 && ` +${extraPeople}`}
                    </span>
                  )}
                  {nextReservation && (
                    <span className="flex max-w-full items-center gap-0.5 text-xs font-medium leading-tight text-amber-800">
                      <CalendarClock aria-hidden className="size-3 shrink-0" />
                      <span className="truncate">{formatReservationTime(nextReservation.reservedAt)}</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {counter && (
            <div className="mt-3">
              <label htmlFor="nome-balcao" className="block text-sm font-medium text-slate-700">
                Nome do cliente
              </label>
              <input
                id="nome-balcao"
                type="text"
                value={counterName}
                onChange={(event) => setCounterName(event.target.value)}
                maxLength={COUNTER_NAME_MAX_LENGTH}
                autoComplete="off"
                className={`mt-1 min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-900 ${focusRing}`}
              />
            </div>
          )}
          {table !== null && (
            <TableSessionPanel
              table={table}
              session={session}
              reservations={reservationsTodayFor(reservations, table, new Date())}
              activeCheck={activeCheck}
              onCheckChange={setCheckId}
            />
          )}
        </section>

        <section aria-labelledby="itens-titulo" className="px-4 pt-8 lg:px-0">
          <h2 id="itens-titulo" className="text-lg font-bold text-slate-900">
            2. Itens
          </h2>
          {menuLoaded && categories.length === 0 && (
            <p className="mt-2 text-sm text-slate-600">
              Cardápio vazio. Cadastre pratos na tela Controle.
            </p>
          )}
          <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-6">
            {categories.map((category) => {
              const categoryLines = menu
                .filter((item) => sameCategory(item.category, category))
                .flatMap(menuLines);
              const categoryUnits = units.filter((unit) =>
                categoryLines.some((line) => line.key === unit.line.key),
              ).length;
              return (
                <CategoryAccordion
                  key={category}
                  title={category}
                  badge={
                    categoryUnits > 0
                      ? `${categoryUnits} ${categoryUnits === 1 ? 'item' : 'itens'}`
                      : undefined
                  }
                >
                  {categoryLines.map((line) => {
                    const lineUnits = unitsOf(line);
                    const quantity = lineUnits.length;
                    const label = orderItemLabel(line);
                    const lineAddons = addons.filter((addon) => addonAppliesToDish(addon, line.menuItemId));
                    const customizable = lineAddons.length > 0 || line.ingredients.length > 0;
                    return (
                      <li key={line.key} className="p-3">
                        <div className="flex items-center justify-between gap-3">
                        <span className="min-w-0 break-words text-slate-900">
                          {line.name}
                          {line.size && (
                            <span className="block text-sm font-medium text-slate-600">{line.size}</span>
                          )}
                          <span className="block text-sm text-slate-600">
                            {line.priceCents === null ? 'Sem preço' : formatPriceCents(line.priceCents)}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Remover ${label}`}
                            disabled={quantity === 0}
                            onClick={() => removeLastUnit(line)}
                            className={`grid size-11 place-items-center rounded-lg border border-slate-300 text-slate-900 disabled:opacity-40 ${focusRing}`}
                          >
                            <Minus aria-hidden className="size-5" />
                          </button>
                          <span
                            aria-live="polite"
                            className="w-6 text-center text-lg font-semibold tabular-nums"
                          >
                            {quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Adicionar ${label}`}
                            onClick={() => addUnit(line)}
                            className={`grid size-11 place-items-center rounded-lg bg-brand-600 text-white active:bg-brand-700 ${focusRing}`}
                          >
                            <Plus aria-hidden className="size-5" />
                          </button>
                        </span>
                        </div>
                        {customizable && quantity > 0 && (
                          <ul className="mt-2 space-y-2">
                            {lineUnits.map((unit, index) => {
                              const open = customizingId === unit.id;
                              const extras = orderItemExtras(unit);
                              return (
                                <li
                                  key={unit.id}
                                  className="rounded-lg border border-slate-200 bg-white p-2"
                                >
                                  <div className="flex items-center justify-between gap-3">
                                    <span className="min-w-0 break-words text-sm text-slate-900">
                                      {quantity > 1 ? `Unidade ${index + 1}` : 'Personalização'}
                                      <span className="block text-slate-700">
                                        {extras.length > 0 ? extras.join('; ') : 'Sem alterações'}
                                      </span>
                                    </span>
                                    <button
                                      type="button"
                                      aria-label={`Personalizar ${label}${quantity > 1 ? `, unidade ${index + 1}` : ''}`}
                                      aria-expanded={open}
                                      onClick={() => setCustomizingId(open ? null : unit.id)}
                                      className={`grid size-11 shrink-0 place-items-center rounded-lg border border-slate-300 text-slate-900 ${focusRing}`}
                                    >
                                      <SlidersHorizontal aria-hidden className="size-5" />
                                    </button>
                                  </div>
                                  {open && (
                                    <CustomizePanel
                                      unit={unit}
                                      addons={lineAddons}
                                      onChange={updateUnit}
                                      onClose={() => setCustomizingId(null)}
                                    />
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </CategoryAccordion>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="obs-titulo" className="px-4 pt-8 lg:px-0">
          <h2 id="obs-titulo" className="text-lg font-bold text-slate-900">
            3. Observações
          </h2>
          <label htmlFor="obs-pedido" className="mt-3 block text-sm font-medium text-slate-700">
            Recado para a cozinha (opcional)
          </label>
          <textarea
            id="obs-pedido"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={ORDER_NOTES_MAX_LENGTH}
            rows={3}
            placeholder="Ex.: sem cebola, carne bem passada"
            className={`mt-1 w-full resize-none rounded-lg border border-slate-300 bg-white p-3 text-slate-900 placeholder:text-slate-500 ${focusRing}`}
          />
          <p className="mt-1 text-right text-xs text-slate-600" aria-live="polite">
            {notes.length}/{ORDER_NOTES_MAX_LENGTH}
          </p>
        </section>

      </SectionLayout>

      <div className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white p-4">
        <div className="mx-auto flex max-w-md items-center gap-3 lg:max-w-7xl lg:px-4">
          <p className="flex-1 text-sm text-slate-700">
            {counter
              ? `Balcão · ${counterName.trim() || 'informe o nome do cliente'}`
              : table === null
              ? 'Escolha uma mesa ou o balcão'
              : session
                ? `Mesa ${table} · ${activeCheck?.name ?? session.customerName}`
                : `Mesa ${table} · abra a mesa para enviar`}
            <br />
            {totalUnits} {totalUnits === 1 ? 'item' : 'itens'}
            {totalUnits > 0 && (
              <span className="block font-semibold text-slate-900">
                {totalCents === null
                  ? 'Total indisponível: há item sem preço'
                  : `Total: ${formatPriceCents(totalCents)}`}
              </span>
            )}
            {!connected && <span className="block text-amber-800">Offline: será enviado ao reconectar</span>}
          </p>
          <button
            type="button"
            disabled={!canSend || sending}
            onClick={() => void send()}
            className={`flex min-h-12 items-center gap-2 rounded-lg bg-brand-600 px-5 font-semibold text-white active:bg-brand-700 disabled:bg-slate-300 disabled:text-slate-600 ${focusRing}`}
          >
            <Send aria-hidden className="size-5" />
            Enviar pedido
          </button>
        </div>
      </div>
    </div>
  );
}
