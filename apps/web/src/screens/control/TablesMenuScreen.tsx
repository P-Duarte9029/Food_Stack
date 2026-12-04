import { useEffect, useState } from 'react';
import { Check, Pencil, Plus, RotateCcw, Save, Trash2, Undo2 } from 'lucide-react';
import {
  MAX_TABLES,
  dishIngredients,
  distinctCategories,
  formatPriceCents,
  ingredientLabel,
  sameCategory,
  tablesCountSchema,
  type CreateMenuItemInput,
  type MenuItem,
} from '@food-stack/shared';
import { CategoryAccordion } from '../../components/CategoryAccordion';
import { DishForm } from './DishForm';
import { CONTAINER_WIDTH } from '../../components/layout';
import { setUnsavedChanges } from '../../navigation/unsaved-changes';
import { generateUuid } from '../../lib/uuid';
import {
  addMenuItem,
  removeMenuItem,
  setTablesCount,
  updateMenuItem,
  useMenu,
  useTablesCount,
} from '../../restaurant/restaurant-store';

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700';
const fieldClasses = `min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-900 ${focusRing}`;

type MenuRow = MenuItem & { state: 'saved' | 'edited' | 'added' | 'removed' };

const NO_PRICE_BADGE = (
  <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
    Sem preço
  </span>
);

/** Preço do prato na lista; "Sem preço" nos pratos anteriores ao preço. */
function PriceSummary({ row }: { row: MenuRow }) {
  if (row.sizes.length === 0) {
    return row.priceCents === null ? (
      <span className="block text-sm text-slate-600">{NO_PRICE_BADGE}</span>
    ) : (
      <span className="block text-sm text-slate-600">{formatPriceCents(row.priceCents)}</span>
    );
  }
  return (
    <span className="block text-sm text-slate-600">
      {row.sizes.map((size, index) => {
        const cents = row.sizePrices[index];
        return (
          <span key={size} className="mr-3 inline-block">
            {size}: {cents === undefined ? 'Sem preço' : formatPriceCents(cents)}
          </span>
        );
      })}
    </span>
  );
}

interface PendingItem extends CreateMenuItemInput {
  tempId: string;
}

function TablesSection({
  value,
  error,
  onChange,
}: {
  value: string;
  error: string | null;
  onChange: (value: string) => void;
}) {
  return (
    <section aria-labelledby="mesas-titulo" className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 id="mesas-titulo" className="text-lg font-bold">
        Mesas
      </h2>
      <div className="mt-3">
        <label htmlFor="mesas-qtd" className="text-sm font-medium text-slate-700">
          Quantidade de mesas
        </label>
        <input
          id="mesas-qtd"
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_TABLES}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={error !== null}
          aria-describedby={error ? 'mesas-erro' : undefined}
          className={fieldClasses}
        />
        {error && (
          <p id="mesas-erro" role="alert" className="mt-1 text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}

function MenuSection({
  rows,
  onAdd,
  onEdit,
  onToggleRemoval,
  onDiscardAdded,
}: {
  rows: readonly MenuRow[];
  onAdd: (input: CreateMenuItemInput) => void;
  onEdit: (id: string, input: CreateMenuItemInput) => void;
  onToggleRemoval: (id: string) => void;
  onDiscardAdded: (tempId: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const categories = distinctCategories(rows.map((row) => row.category));

  return (
    <div className="space-y-4">
      <section aria-labelledby="novo-prato-titulo" className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 id="novo-prato-titulo" className="text-lg font-bold">
          Novo prato
        </h2>
        <div className="mt-3">
          <DishForm
            idPrefix="prato"
            categories={categories}
            submitLabel="Incluir prato"
            submitIcon={<Plus aria-hidden className="size-5" />}
            clearOnSubmit
            onSubmit={onAdd}
          />
        </div>
      </section>

      <section aria-labelledby="cardapio-titulo" className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 id="cardapio-titulo" className="text-lg font-bold">
          Cardápio
        </h2>
        {rows.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">Nenhum prato cadastrado.</p>
        ) : (
          categories.map((group) => {
            const groupRows = rows.filter((row) => sameCategory(row.category, group));
            const pending = groupRows.filter((row) => row.state !== 'saved').length;
            return (
            <CategoryAccordion
              key={group}
              title={group}
              badge={pending > 0 ? `${pending} ${pending === 1 ? 'alteração' : 'alterações'}` : undefined}
            >
                {groupRows.map((row) =>
                  editingId === row.id ? (
                    <li key={row.id} className="p-3">
                      <DishForm
                        idPrefix={`editar-${row.id}`}
                        categories={categories}
                        initial={row}
                        submitLabel="Aplicar"
                        submitIcon={<Check aria-hidden className="size-5" />}
                        onSubmit={(input) => {
                          onEdit(row.id, input);
                          setEditingId(null);
                        }}
                        onCancel={() => setEditingId(null)}
                      />
                    </li>
                  ) : (
                    <li key={row.id} className="flex items-center justify-between gap-3 p-3">
                      <span className="min-w-0 break-words text-slate-900">
                        <span className={row.state === 'removed' ? 'text-slate-500 line-through' : ''}>
                          {row.name}
                        </span>
                        {row.state === 'added' && (
                          <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-900">
                            Novo
                          </span>
                        )}
                        {row.state === 'edited' && (
                          <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                            Editado
                          </span>
                        )}
                        {row.state === 'removed' && (
                          <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-900">
                            Será removido
                          </span>
                        )}
                        <PriceSummary row={row} />
                        {row.freeAddonQuantity > 0 && (
                          <span className="block text-sm text-slate-600">
                            {row.freeAddonQuantity} {row.freeAddonQuantity === 1 ? 'adicional' : 'adicionais'} sem cobrança
                          </span>
                        )}
                        <span className="block text-sm text-slate-600">
                          {row.ingredients.length === 0 ? (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                              Sem ingredientes
                            </span>
                          ) : (
                            `Ingredientes: ${dishIngredients(row).map(ingredientLabel).join(', ')}`
                          )}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        {(row.state === 'saved' || row.state === 'edited') && (
                          <button
                            type="button"
                            aria-label={`Editar ${row.name}`}
                            onClick={() => setEditingId(row.id)}
                            className={`grid size-11 shrink-0 place-items-center rounded-lg border border-slate-300 text-slate-800 ${focusRing}`}
                          >
                            <Pencil aria-hidden className="size-5" />
                          </button>
                        )}
                      <button
                        type="button"
                        aria-label={
                          row.state === 'removed'
                            ? `Manter ${row.name} no cardápio`
                            : row.state === 'added'
                              ? `Descartar ${row.name}`
                              : `Remover ${row.name} do cardápio`
                        }
                        onClick={() =>
                          row.state === 'added' ? onDiscardAdded(row.id) : onToggleRemoval(row.id)
                        }
                        className={`grid size-11 shrink-0 place-items-center rounded-lg border border-slate-300 ${focusRing} ${
                          row.state === 'removed' ? 'text-slate-800' : 'text-red-700'
                        }`}
                      >
                        {row.state === 'removed' ? (
                          <Undo2 aria-hidden className="size-5" />
                        ) : (
                          <Trash2 aria-hidden className="size-5" />
                        )}
                      </button>
                      </span>
                    </li>
                  ),
                )}
            </CategoryAccordion>
            );
          })
        )}
      </section>
    </div>
  );
}

export function TablesMenuScreen() {
  const menu = useMenu();
  const tablesCount = useTablesCount();

  const [tablesDraft, setTablesDraft] = useState<string | null>(null);
  const [added, setAdded] = useState<readonly PendingItem[]>([]);
  const [removed, setRemoved] = useState<readonly string[]>([]);
  const [edited, setEdited] = useState<Readonly<Record<string, CreateMenuItemInput>>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const tablesValue = tablesDraft ?? String(tablesCount ?? '');
  const parsedTables = tablesCountSchema.safeParse(Number(tablesValue));
  const tablesError =
    tablesDraft !== null && !parsedTables.success
      ? `Informe um número inteiro de 1 a ${MAX_TABLES}.`
      : null;
  const tablesChanged =
    tablesDraft !== null && parsedTables.success && parsedTables.data !== tablesCount;
  const removedIds = removed.filter((id) => menu.some((item) => item.id === id));

  const editedEntries = Object.entries(edited).filter(
    ([id]) => menu.some((item) => item.id === id) && !removedIds.includes(id),
  );

  const changes = (tablesChanged ? 1 : 0) + added.length + removedIds.length + editedEntries.length;
  const dirty = changes > 0 || tablesError !== null;
  const canSave = changes > 0 && tablesError === null && !saving;

  const rows: MenuRow[] = [
    ...menu.map(
      (item): MenuRow => {
        if (removedIds.includes(item.id)) return { ...item, state: 'removed' };
        const draft = edited[item.id];
        return draft
          ? { ...item, ...draft, priceCents: draft.priceCents ?? null, state: 'edited' }
          : { ...item, state: 'saved' };
      },
    ),
    ...added.map(
      (item): MenuRow => ({
        id: item.tempId,
        name: item.name,
        category: item.category,
        sizes: item.sizes,
        priceCents: item.priceCents ?? null,
        sizePrices: item.sizePrices,
        ingredients: item.ingredients,
        ingredientQuantities: item.ingredientQuantities,
        freeAddonQuantity: item.freeAddonQuantity,
        state: 'added',
      }),
    ),
  ];

  useEffect(() => {
    setUnsavedChanges(dirty);
    return () => setUnsavedChanges(false);
  }, [dirty]);

  const touch = () => {
    setSaved(false);
    setSaveError(null);
  };

  const discardAll = () => {
    touch();
    setTablesDraft(null);
    setAdded([]);
    setRemoved([]);
    setEdited({});
  };

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    setSaveError(null);
    try {
      if (tablesChanged && parsedTables.success) {
        await setTablesCount(parsedTables.data);
        setTablesDraft(null);
      }
      for (const item of added) {
        await addMenuItem({
          name: item.name,
          category: item.category,
          sizes: item.sizes,
          priceCents: item.priceCents,
          sizePrices: item.sizePrices,
          ingredients: item.ingredients,
          ingredientQuantities: item.ingredientQuantities,
          freeAddonQuantity: item.freeAddonQuantity,
        });
        setAdded((current) => current.filter((entry) => entry.tempId !== item.tempId));
      }
      for (const [id, input] of editedEntries) {
        await updateMenuItem(id, input);
        setEdited((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== id)));
      }
      for (const id of removedIds) {
        await removeMenuItem(id);
        setRemoved((current) => current.filter((entry) => entry !== id));
      }
      setRemoved([]);
      setSaved(true);
    } catch (failure) {
      setSaveError(
        failure instanceof Error
          ? `${failure.message} As alterações restantes continuam pendentes.`
          : 'Não foi possível salvar.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={dirty ? 'pb-28' : undefined}>
      {saved && (
        <p
          role="status"
          className="mx-4 mt-4 rounded-lg lg:mx-0 lg:mb-4 lg:mt-0 bg-emerald-100 px-4 py-3 text-sm font-medium text-emerald-900"
        >
          Alterações salvas.
        </p>
      )}
      {saveError && (
        <p
          role="alert"
          className="mx-4 mt-4 rounded-lg lg:mx-0 lg:mb-4 lg:mt-0 bg-red-100 px-4 py-3 text-sm font-medium text-red-900"
        >
          {saveError}
        </p>
      )}
      <div className="space-y-4 p-4 lg:p-0">
        <TablesSection
          value={tablesValue}
          error={tablesError}
          onChange={(value) => {
            touch();
            setTablesDraft(value);
          }}
        />
        <div className="min-w-0">
          <MenuSection
            rows={rows}
            onAdd={(input) => {
              touch();
              setAdded((current) => [...current, { ...input, tempId: generateUuid() }]);
            }}
            onEdit={(id, input) => {
              touch();
              const original = menu.find((item) => item.id === id);
              const unchanged =
                original !== undefined &&
                original.name === input.name &&
                original.category === input.category &&
                original.sizes.join('|') === input.sizes.join('|') &&
                original.priceCents === (input.priceCents ?? null) &&
                original.sizePrices.join('|') === input.sizePrices.join('|') &&
                original.freeAddonQuantity === input.freeAddonQuantity &&
                original.ingredients.join('|') === input.ingredients.join('|') &&
                dishIngredients(original).map((ingredient) => ingredient.quantity).join('|') ===
                  dishIngredients(input).map((ingredient) => ingredient.quantity).join('|');
              setEdited((current) => {
                const rest = Object.fromEntries(Object.entries(current).filter(([key]) => key !== id));
                return unchanged ? rest : { ...rest, [id]: input };
              });
            }}
            onToggleRemoval={(id) => {
              touch();
              setRemoved((current) =>
                current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id],
              );
            }}
            onDiscardAdded={(tempId) => {
              touch();
              setAdded((current) => current.filter((entry) => entry.tempId !== tempId));
            }}
          />
        </div>
      </div>

      {dirty && (
        <div className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white p-4">
          <div className={`mx-auto flex ${CONTAINER_WIDTH} flex-wrap items-center gap-3`}>
            <p role="status" className="min-w-0 flex-1 basis-48 text-sm text-slate-700">
              {changes === 0
                ? 'Corrija o número de mesas ou descarte para continuar.'
                : `${changes} ${changes === 1 ? 'alteração não salva' : 'alterações não salvas'}. Salve ou descarte para trocar de tela.`}
            </p>
            <button
              type="button"
              onClick={discardAll}
              disabled={saving}
              className={`flex min-h-12 items-center gap-2 rounded-lg border border-slate-300 px-3 font-semibold text-slate-800 disabled:opacity-40 ${focusRing}`}
            >
              <RotateCcw aria-hidden className="size-5" />
              Descartar
            </button>
            <button
              type="button"
              disabled={!canSave}
              onClick={() => void save()}
              className={`flex min-h-12 items-center gap-2 rounded-lg bg-brand-600 px-4 font-semibold text-white active:bg-brand-700 disabled:bg-slate-300 disabled:text-slate-600 ${focusRing}`}
            >
              <Save aria-hidden className="size-5" />
              {saving ? 'Salvando...' : 'Salvar alterações'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
