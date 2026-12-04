import { useState, type FormEvent, type ReactNode } from 'react';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  ADDON_NAME_MAX_LENGTH,
  createAddonInputSchema,
  distinctCategories,
  formatPriceCents,
  sameCategory,
  type Addon,
  type CreateAddonInput,
} from '@food-stack/shared';
import { CategoryAccordion } from '../../components/CategoryAccordion';
import { centsToInput, parsePriceToCents } from '../../lib/price';
import { useMenu } from '../../restaurant/restaurant-store';
import { addAddon, removeAddon, updateAddon, useAddons } from '../../restaurant/addons-store';

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700';
const fieldClasses = `min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-900 ${focusRing}`;
const secondaryButton = `min-h-11 rounded-lg border border-slate-300 bg-white px-4 font-semibold text-slate-900 disabled:opacity-40 ${focusRing}`;
const primaryButton = `flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 font-semibold text-white active:bg-brand-700 disabled:bg-slate-300 disabled:text-slate-600 ${focusRing}`;

const countLabel = (count: number): string => `${count} ${count === 1 ? 'prato' : 'pratos'}`;

/** Resumo na lista: sem prato marcado o adicional vale para todos. */
const scopeLabel = (addon: Addon): string =>
  addon.menuItemIds.length === 0 ? 'Todos os pratos' : countLabel(addon.menuItemIds.length);

const messageOf = (failure: unknown, fallback: string): string =>
  failure instanceof Error ? failure.message : fallback;

/** Formulário de adicional: o mesmo para incluir e para editar. */
function AddonForm({
  idPrefix,
  initial,
  submitLabel,
  submitIcon,
  onSubmit,
  onCancel,
}: {
  idPrefix: string;
  initial?: Addon;
  submitLabel: string;
  submitIcon: ReactNode;
  onSubmit: (input: CreateAddonInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const menu = useMenu();
  const categories = distinctCategories(menu.map((item) => item.category));
  const [name, setName] = useState(initial?.name ?? '');
  const [menuItemIds, setMenuItemIds] = useState<readonly string[]>(initial?.menuItemIds ?? []);
  const [limited, setLimited] = useState((initial?.menuItemIds.length ?? 0) > 0);
  const [priceText, setPriceText] = useState(initial ? centsToInput(initial.priceCents) : '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const priceCents = parsePriceToCents(priceText);
    if (priceCents === null) {
      setError(priceText.trim() === '' ? 'Informe o preço do adicional.' : 'Preço inválido. Use números, ex.: 5,00.');
      return;
    }
    if (limited && menuItemIds.length === 0) {
      setError('Marque ao menos um prato ou escolha "Todos os pratos".');
      return;
    }
    const parsed = createAddonInputSchema.safeParse({
      name,
      priceCents,
      menuItemIds: limited ? menuItemIds : [],
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Dados inválidos');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(parsed.data);
      if (!initial) {
        setName('');
        setPriceText('');
        setMenuItemIds([]);
        setLimited(false);
      }
    } catch (failure) {
      setError(messageOf(failure, 'Não foi possível salvar o adicional.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-3">
      <div>
        <label htmlFor={`${idPrefix}-nome`} className="text-sm font-medium text-slate-700">
          Nome do adicional
        </label>
        <input
          id={`${idPrefix}-nome`}
          type="text"
          autoComplete="off"
          maxLength={ADDON_NAME_MAX_LENGTH}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={fieldClasses}
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-preco`} className="text-sm font-medium text-slate-700">
          Preço (R$)
        </label>
        <input
          id={`${idPrefix}-preco`}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="Ex.: 5,00"
          value={priceText}
          onChange={(event) => setPriceText(event.target.value)}
          className={fieldClasses}
        />
      </div>
      <fieldset>
        <legend className="text-sm font-medium text-slate-700">Em quais pratos vale</legend>
        <div className="mt-1 space-y-1">
          {([
            { value: false, label: 'Todos os pratos' },
            { value: true, label: 'Escolher pratos' },
          ] as const).map((option) => {
            const radioId = `${idPrefix}-escopo-${option.value ? 'escolher' : 'todos'}`;
            return (
              <label key={radioId} htmlFor={radioId} className="flex min-h-11 items-center gap-3 text-slate-900">
                <input
                  id={radioId}
                  type="radio"
                  name={`${idPrefix}-escopo`}
                  checked={limited === option.value}
                  onChange={() => setLimited(option.value)}
                  className={`size-5 accent-brand-600 ${focusRing}`}
                />
                {option.label}
              </label>
            );
          })}
        </div>
        {limited && (
          <>
            <p className="text-sm text-slate-600">
              {menuItemIds.length === 0
                ? 'Marque os pratos em que o adicional pode entrar.'
                : `${countLabel(menuItemIds.length)} ${menuItemIds.length === 1 ? 'marcado' : 'marcados'}.`}
            </p>
            {categories.map((category) => {
              const dishes = menu.filter((item) => sameCategory(item.category, category));
              const selected = dishes.filter((dish) => menuItemIds.includes(dish.id)).length;
              return (
                <CategoryAccordion
                  key={category}
                  title={category}
                  defaultOpen
                  badge={selected > 0 ? `${selected} de ${dishes.length}` : undefined}
                >
                  {dishes.map((dish) => {
                    const checkboxId = `${idPrefix}-prato-${dish.id}`;
                    return (
                      <li key={dish.id}>
                        <label htmlFor={checkboxId} className="flex min-h-11 items-center gap-3 px-3 py-2 text-slate-900">
                          <input
                            id={checkboxId}
                            type="checkbox"
                            checked={menuItemIds.includes(dish.id)}
                            onChange={(event) =>
                              setMenuItemIds((current) =>
                                event.target.checked ? [...current, dish.id] : current.filter((id) => id !== dish.id),
                              )
                            }
                            className={`size-5 accent-brand-600 ${focusRing}`}
                          />
                          <span className="min-w-0 break-words">{dish.name}</span>
                        </label>
                      </li>
                    );
                  })}
                </CategoryAccordion>
              );
            })}
          </>
        )}
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={saving} className={primaryButton}>
          {submitIcon}
          {saving ? 'Salvando...' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={saving} className={secondaryButton}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}

/** Catálogo de adicionais do restaurante: salva na hora, sem rascunho. */
export function AddonsSection() {
  const addons = useAddons();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const remove = async (id: string) => {
    setError(null);
    try {
      await removeAddon(id);
    } catch (failure) {
      setError(messageOf(failure, 'Não foi possível remover o adicional.'));
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="space-y-4 p-4 lg:p-0">
      <section aria-labelledby="novo-adicional-titulo" className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 id="novo-adicional-titulo" className="text-lg font-bold">
          Novo adicional
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Escolha em quais pratos ele vale. O atendente escolhe, se quiser, ao montar o pedido.
        </p>
        <div className="mt-3">
          <AddonForm
            idPrefix="adicional"
            submitLabel="Incluir adicional"
            submitIcon={<Plus aria-hidden className="size-5" />}
            onSubmit={(input) => addAddon(input)}
          />
        </div>
      </section>

      <section aria-labelledby="adicionais-titulo" className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 id="adicionais-titulo" className="text-lg font-bold">
          Adicionais
        </h2>
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-700">
            {error}
          </p>
        )}
        {addons.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">Nenhum adicional cadastrado.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-200">
            {addons.map((addon) =>
              editingId === addon.id ? (
                <li key={addon.id} className="py-3">
                  <AddonForm
                    idPrefix={`editar-${addon.id}`}
                    initial={addon}
                    submitLabel="Salvar"
                    submitIcon={<Check aria-hidden className="size-5" />}
                    onSubmit={async (input) => {
                      await updateAddon(addon.id, input);
                      setEditingId(null);
                    }}
                    onCancel={() => setEditingId(null)}
                  />
                </li>
              ) : (
                <li key={addon.id} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0 break-words text-slate-900">
                    {addon.name}
                    <span className="block text-sm text-slate-600">
                      {formatPriceCents(addon.priceCents)} · {scopeLabel(addon)}
                    </span>
                  </span>
                  {removingId === addon.id ? (
                    <span className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void remove(addon.id)}
                        className={`min-h-11 rounded-lg bg-red-700 px-3 font-semibold text-white ${focusRing}`}
                      >
                        Remover {addon.name}
                      </button>
                      <button type="button" onClick={() => setRemovingId(null)} className={secondaryButton}>
                        Manter
                      </button>
                    </span>
                  ) : (
                    <span className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Editar ${addon.name}`}
                        onClick={() => setEditingId(addon.id)}
                        className={`grid size-11 place-items-center rounded-lg border border-slate-300 text-slate-800 ${focusRing}`}
                      >
                        <Pencil aria-hidden className="size-5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remover ${addon.name}`}
                        onClick={() => setRemovingId(addon.id)}
                        className={`grid size-11 place-items-center rounded-lg border border-slate-300 text-red-700 ${focusRing}`}
                      >
                        <Trash2 aria-hidden className="size-5" />
                      </button>
                    </span>
                  )}
                </li>
              ),
            )}
          </ul>
        )}
        <p className="mt-3 text-sm text-slate-600">
          Pedidos já feitos guardam o nome e o preço da época; mudar ou remover um adicional não os altera.
        </p>
      </section>
    </div>
  );
}
