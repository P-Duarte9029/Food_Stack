import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { Minus, Plus } from 'lucide-react';
import {
  MAX_ADDON_QUANTITY,
  formatPriceCents,
  orderItemLabel,
  type Addon,
} from '@food-stack/shared';
import { customUnitCents, type CustomUnit } from '../../orders/custom-units';

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700';

type Mode = 'add' | 'remove';

const MODE_LABEL: Record<Mode, string> = {
  add: 'Adicionar ingredientes',
  remove: 'Tirar ingredientes',
};

/** Edita uma unidade do prato: adicionais (opcionais) e ingredientes retirados. Vale na hora. */
export function CustomizePanel({
  unit,
  addons,
  onChange,
  onClose,
}: {
  unit: CustomUnit;
  addons: readonly Addon[];
  onChange: (unit: CustomUnit) => void;
  onClose: () => void;
}) {
  const { line } = unit;
  const baseId = useId();
  const tabRefs = useRef<Partial<Record<Mode, HTMLButtonElement | null>>>({});
  const modes: Mode[] = [
    ...(addons.length > 0 ? (['add'] as const) : []),
    ...(line.ingredients.length > 0 ? (['remove'] as const) : []),
  ];
  const [chosenMode, setChosenMode] = useState<Mode>(modes[0] ?? 'add');
  // Se a lista de opções mudar enquanto o painel está aberto, cai na primeira disponível.
  const mode = modes.includes(chosenMode) ? chosenMode : (modes[0] ?? 'add');

  const removed = unit.removedIngredients;
  const quantityOf = (id: string) => unit.addons.find((entry) => entry.addonId === id)?.quantity ?? 0;
  const unitCents = customUnitCents(unit);
  const counts: Record<Mode, number> = { add: unit.addons.length, remove: removed.length };

  const changeAddon = (id: string, delta: number) =>
    onChange({
      ...unit,
      addons: addons.flatMap((addon) => {
        const quantity =
          addon.id === id
            ? Math.min(MAX_ADDON_QUANTITY, Math.max(0, quantityOf(id) + delta))
            : quantityOf(addon.id);
        return quantity > 0
          ? [{ addonId: addon.id, name: addon.name, unitPriceCents: addon.priceCents, quantity }]
          : [];
      }),
    });
  // Cada unidade tirada repete o nome (2x Queijo = ["Queijo", "Queijo"]), na ordem do prato.
  const removedCount = (name: string) => removed.filter((entry) => entry === name).length;
  const changeRemoved = (name: string, delta: number) =>
    onChange({
      ...unit,
      removedIngredients: line.ingredients.flatMap((ingredient) =>
        Array<string>(
          ingredient.name === name
            ? Math.min(ingredient.quantity, Math.max(0, removedCount(name) + delta))
            : removedCount(ingredient.name),
        ).fill(ingredient.name),
      ),
    });

  const tabId = (target: Mode) => `${baseId}-aba-${target}`;
  const panelId = `${baseId}-painel`;

  const selectMode = (target: Mode) => {
    setChosenMode(target);
    tabRefs.current[target]?.focus();
  };
  const onTabKeyDown = (event: KeyboardEvent) => {
    const index = modes.indexOf(mode);
    const target =
      event.key === 'ArrowRight'
        ? modes[(index + 1) % modes.length]
        : event.key === 'ArrowLeft'
          ? modes[(index - 1 + modes.length) % modes.length]
          : event.key === 'Home'
            ? modes[0]
            : event.key === 'End'
              ? modes[modes.length - 1]
              : undefined;
    if (!target) return;
    event.preventDefault();
    selectMode(target);
  };

  return (
    <div
      role="group"
      aria-label={`Personalizar ${orderItemLabel(line)}`}
      className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3"
    >
      {modes.length === 0 && (
        <p className="text-sm text-slate-700">Este prato não tem adicionais nem ingredientes para tirar.</p>
      )}

      {modes.length > 1 && (
        <div
          role="tablist"
          aria-label="Tipo de personalização"
          onKeyDown={onTabKeyDown}
          className="grid grid-cols-2 gap-2"
        >
          {modes.map((target) => {
            const selected = target === mode;
            return (
              <button
                key={target}
                ref={(element) => {
                  tabRefs.current[target] = element;
                }}
                id={tabId(target)}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={panelId}
                tabIndex={selected ? 0 : -1}
                onClick={() => setChosenMode(target)}
                className={`min-h-11 rounded-lg border-2 px-2 text-sm ${focusRing} ${
                  selected
                    ? 'border-brand-700 bg-brand-50 font-bold text-brand-700'
                    : 'border-slate-300 bg-white font-medium text-slate-800'
                }`}
              >
                {MODE_LABEL[target]}
                {counts[target] > 0 && <span className="tabular-nums"> ({counts[target]})</span>}
              </button>
            );
          })}
        </div>
      )}

      {modes.length > 0 && (
        <div
          id={panelId}
          role={modes.length > 1 ? 'tabpanel' : undefined}
          aria-labelledby={modes.length > 1 ? tabId(mode) : undefined}
          className={modes.length > 1 ? 'mt-3' : undefined}
        >
          {modes.length === 1 && (
            <h4 className="text-sm font-bold text-slate-900">{MODE_LABEL[mode]}</h4>
          )}

          {mode === 'add' && unit.line.freeAddonQuantity > 0 && (
            <p className="mt-1 text-sm font-medium text-slate-800">
              Este prato inclui {unit.line.freeAddonQuantity}{' '}
              {unit.line.freeAddonQuantity === 1 ? 'adicional sem cobrança' : 'adicionais sem cobrança'} por
              unidade (os mais caros saem primeiro).
            </p>
          )}

          {mode === 'add' && (
            <ul className="mt-1 divide-y divide-slate-200">
              {addons.map((addon) => {
                const quantity = quantityOf(addon.id);
                return (
                  <li key={addon.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0 break-words text-sm text-slate-900">
                      {addon.name}
                      <span className="block text-slate-600">{formatPriceCents(addon.priceCents)}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Tirar ${addon.name}`}
                        disabled={quantity === 0}
                        onClick={() => changeAddon(addon.id, -1)}
                        className={`grid size-11 place-items-center rounded-lg border border-slate-300 bg-white text-slate-900 disabled:opacity-40 ${focusRing}`}
                      >
                        <Minus aria-hidden className="size-5" />
                      </button>
                      <span aria-live="polite" className="w-6 text-center text-lg font-semibold tabular-nums">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Incluir ${addon.name}`}
                        disabled={quantity >= MAX_ADDON_QUANTITY}
                        onClick={() => changeAddon(addon.id, 1)}
                        className={`grid size-11 place-items-center rounded-lg bg-brand-600 text-white active:bg-brand-700 disabled:opacity-40 ${focusRing}`}
                      >
                        <Plus aria-hidden className="size-5" />
                      </button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          {mode === 'remove' && (
            <ul className="mt-1 divide-y divide-slate-200">
              {line.ingredients.map(({ name: ingredient, quantity: total }) => {
                // Quantas unidades do ingrediente ficam: o prato leva `total`, o atendente tira de 0 a `total`.
                const quantity = total - removedCount(ingredient);
                return (
                  <li key={ingredient} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0 break-words text-sm">
                      <span className={quantity === 0 ? 'text-slate-600 line-through' : 'text-slate-900'}>
                        {ingredient}
                      </span>
                      {quantity === 0 && (
                        <span className="block text-xs font-semibold text-slate-700">Retirado</span>
                      )}
                      {quantity > 0 && quantity < total && (
                        <span className="block text-xs font-semibold text-slate-700">
                          Tirando {total - quantity} de {total}
                        </span>
                      )}
                      {quantity === total && total > 1 && (
                        <span className="block text-xs text-slate-600">O prato leva {total}</span>
                      )}
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Tirar ${ingredient}`}
                        disabled={quantity === 0}
                        onClick={() => changeRemoved(ingredient, 1)}
                        className={`grid size-11 place-items-center rounded-lg border border-slate-300 bg-white text-slate-900 disabled:opacity-40 ${focusRing}`}
                      >
                        <Minus aria-hidden className="size-5" />
                      </button>
                      <span aria-live="polite" className="w-6 text-center text-lg font-semibold tabular-nums">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Manter ${ingredient}`}
                        disabled={quantity >= total}
                        onClick={() => changeRemoved(ingredient, -1)}
                        className={`grid size-11 place-items-center rounded-lg bg-brand-600 text-white active:bg-brand-700 disabled:opacity-40 ${focusRing}`}
                      >
                        <Plus aria-hidden className="size-5" />
                      </button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      <p className="mt-3 flex items-baseline justify-between gap-2 border-t border-slate-200 pt-2 text-sm font-semibold text-slate-900">
        <span>Esta unidade</span>
        <span className="tabular-nums">
          {unitCents === null ? 'Sem preço' : formatPriceCents(unitCents)}
        </span>
      </p>
      <button
        type="button"
        onClick={onClose}
        className={`mt-3 min-h-11 rounded-lg border border-slate-300 bg-white px-4 font-semibold text-slate-900 ${focusRing}`}
      >
        Fechar
      </button>
    </div>
  );
}
