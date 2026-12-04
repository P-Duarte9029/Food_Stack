import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import {
  canonicalCategory,
  createMenuItemInputSchema,
  dishIngredients,
  MAX_FREE_ADDON_QUANTITY,
  MAX_INGREDIENT_QUANTITY,
  sameCategory,
  type CreateMenuItemInput,
  type MenuItem,
} from '@food-stack/shared';
import { Collapsible } from '../../components/Collapsible';
import { Switch } from '../../components/Switch';
import { centsToInput, parsePriceToCents } from '../../lib/price';

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700';
const fieldClasses = `min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-900 ${focusRing}`;

interface IngredientRow {
  key: number;
  name: string;
  quantity: number;
}

const parseList = (text: string): string[] =>
  text
    .split(',')
    .map((size) => size.trim())
    .filter((size) => size !== '');

export function DishForm({
  idPrefix,
  categories,
  initial,
  submitLabel,
  submitIcon,
  clearOnSubmit = false,
  onSubmit,
  onCancel,
}: {
  idPrefix: string;
  categories: readonly string[];
  initial?: Pick<
    MenuItem,
    | 'name'
    | 'category'
    | 'sizes'
    | 'priceCents'
    | 'sizePrices'
    | 'ingredients'
    | 'ingredientQuantities'
    | 'freeAddonQuantity'
  >;
  submitLabel: string;
  submitIcon: ReactNode;
  clearOnSubmit?: boolean;
  onSubmit: (input: CreateMenuItemInput) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [category, setCategory] = useState(initial?.category ?? '');
  const [sizesText, setSizesText] = useState(initial?.sizes.join(', ') ?? '');
  // Uma linha por ingrediente, com nome e quantidade. `key` é só a identidade da linha na tela.
  const nextRowKey = useRef(0);
  const newIngredientRow = (name = '', quantity = 1): IngredientRow => ({
    key: nextRowKey.current++,
    name,
    quantity,
  });
  const [ingredientRows, setIngredientRows] = useState<readonly IngredientRow[]>(() => {
    const rows = dishIngredients(initial ?? {}).map(({ name, quantity }) => newIngredientRow(name, quantity));
    return rows.length > 0 ? rows : [newIngredientRow()];
  });
  const updateIngredientRow = (key: number, change: Partial<Omit<IngredientRow, 'key'>>) =>
    setIngredientRows((rows) => rows.map((row) => (row.key === key ? { ...row, ...change } : row)));
  const [priceText, setPriceText] = useState(
    initial?.priceCents != null ? centsToInput(initial.priceCents) : '',
  );
  // Preço digitado por tamanho, guardado pelo nome para sobreviver a edições na lista de tamanhos.
  const [sizePriceTexts, setSizePriceTexts] = useState<Readonly<Record<string, string>>>(
    Object.fromEntries(
      (initial?.sizes ?? []).flatMap((size, index) => {
        const cents = initial?.sizePrices[index];
        return cents === undefined ? [] : [[size, centsToInput(cents)]];
      }),
    ),
  );
  const [freeAddonText, setFreeAddonText] = useState(String(initial?.freeAddonQuantity ?? 0));
  // Tamanhos e adicionais sem cobrança são opcionais: os campos só aparecem com o switch ligado, e
  // desligado vale como se o prato não tivesse a opção (sem tamanhos; 0 adicionais sem cobrança).
  const [sizesEnabled, setSizesEnabled] = useState((initial?.sizes.length ?? 0) > 0);
  const [freeAddonEnabled, setFreeAddonEnabled] = useState((initial?.freeAddonQuantity ?? 0) > 0);
  const [error, setError] = useState<string | null>(null);
  const sizes = sizesEnabled ? parseList(sizesText) : [];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const priceCents = sizes.length === 0 ? parsePriceToCents(priceText) : null;
    const sizePrices = sizes.map((size) => parsePriceToCents(sizePriceTexts[size] ?? ''));
    if (sizes.length === 0 && priceCents === null) {
      setError(priceText.trim() === '' ? 'Informe o preço do prato.' : 'Preço inválido. Use números, ex.: 12,50.');
      return;
    }
    const validSizePrices = sizePrices.filter((cents): cents is number => cents !== null);
    if (validSizePrices.length !== sizePrices.length) {
      setError('Informe o preço de cada tamanho, com números, ex.: 12,50.');
      return;
    }
    // Linhas sem nome são ignoradas: o atendente pode deixar uma linha em branco.
    const filledRows = ingredientRows.filter((row) => row.name.trim() !== '');
    const parsed = createMenuItemInputSchema.safeParse({
      name,
      category,
      sizes,
      priceCents,
      sizePrices: validSizePrices,
      ingredients: filledRows.map((row) => row.name),
      ingredientQuantities: filledRows.map((row) => row.quantity),
      freeAddonQuantity: !freeAddonEnabled || freeAddonText.trim() === '' ? 0 : Number(freeAddonText),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Dados inválidos');
      return;
    }
    onSubmit({ ...parsed.data, category: canonicalCategory(categories, parsed.data.category) });
    setError(null);
    if (clearOnSubmit) {
      setName('');
      setSizesText('');
      setIngredientRows([newIngredientRow()]);
      setPriceText('');
      setSizePriceTexts({});
      setFreeAddonText('0');
      setSizesEnabled(false);
      setFreeAddonEnabled(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <div>
        <label htmlFor={`${idPrefix}-nome`} className="text-sm font-medium text-slate-700">
          Nome do prato
        </label>
        <input
          id={`${idPrefix}-nome`}
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={fieldClasses}
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-categoria`} className="text-sm font-medium text-slate-700">
          Categoria
        </label>
        <input
          id={`${idPrefix}-categoria`}
          type="text"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          className={fieldClasses}
        />
        {categories.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Categorias existentes">
            {categories.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={sameCategory(category, option)}
                onClick={() => setCategory(option)}
                className={`min-h-11 max-w-full break-words rounded-full border px-3 text-sm font-medium ${focusRing} ${
                  sameCategory(category, option)
                    ? 'border-brand-700 bg-brand-50 text-brand-700'
                    : 'border-slate-300 bg-white text-slate-800'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        )}
      </div>
      <div>
        <Switch
          id={`${idPrefix}-tamanhos-switch`}
          label="Este prato tem tamanhos"
          checked={sizesEnabled}
          onChange={setSizesEnabled}
          controls={`${idPrefix}-tamanhos-campos`}
        />
        <Collapsible id={`${idPrefix}-tamanhos-campos`} open={sizesEnabled}>
          <label htmlFor={`${idPrefix}-tamanhos`} className="text-sm font-medium text-slate-700">
            Tamanhos
          </label>
          <input
            id={`${idPrefix}-tamanhos`}
            type="text"
            value={sizesText}
            onChange={(event) => setSizesText(event.target.value)}
            aria-describedby={`${idPrefix}-tamanhos-ajuda`}
            className={fieldClasses}
          />
          <p id={`${idPrefix}-tamanhos-ajuda`} className="mt-1 text-sm text-slate-600">
            Separe por vírgula, ex.: Pequena, Média, Grande. Cada tamanho tem o seu preço.
          </p>
        </Collapsible>
      </div>
      <div>
        <Switch
          id={`${idPrefix}-adicionais-gratis-switch`}
          label="Este prato inclui adicionais sem cobrança"
          checked={freeAddonEnabled}
          onChange={(enabled) => {
            setFreeAddonEnabled(enabled);
            if (enabled && (freeAddonText.trim() === '' || Number(freeAddonText) === 0)) setFreeAddonText('1');
          }}
          controls={`${idPrefix}-adicionais-gratis-campos`}
        />
        <Collapsible id={`${idPrefix}-adicionais-gratis-campos`} open={freeAddonEnabled}>
          <label htmlFor={`${idPrefix}-adicionais-gratis`} className="text-sm font-medium text-slate-700">
            Adicionais sem cobrança (por unidade)
          </label>
          <input
            id={`${idPrefix}-adicionais-gratis`}
            type="number"
            inputMode="numeric"
            min={0}
            max={MAX_FREE_ADDON_QUANTITY}
            step={1}
            value={freeAddonText}
            onChange={(event) => setFreeAddonText(event.target.value)}
            aria-describedby={`${idPrefix}-adicionais-gratis-ajuda`}
            className={fieldClasses}
          />
          <p id={`${idPrefix}-adicionais-gratis-ajuda`} className="mt-1 text-sm text-slate-600">
            Quantos adicionais, de qualquer tipo, saem sem cobrança em cada unidade do prato. Os mais caros
            são os primeiros descontados.
          </p>
        </Collapsible>
      </div>
      <fieldset>
        <legend className="text-sm font-medium text-slate-700">Ingredientes</legend>
        <p id={`${idPrefix}-ingredientes-ajuda`} className="mt-1 text-sm text-slate-600">
          Informe o nome e a quantidade de cada ingrediente, ex.: Queijo, 2.
        </p>
        <ul className="mt-2 space-y-2" aria-describedby={`${idPrefix}-ingredientes-ajuda`}>
          {ingredientRows.map((row, index) => (
            <li key={row.key} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                aria-label={`Nome do ingrediente ${index + 1}`}
                value={row.name}
                onChange={(event) => updateIngredientRow(row.key, { name: event.target.value })}
                className={`${fieldClasses} min-w-0 flex-1 basis-40`}
              />
              <span className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  aria-label={`Diminuir a quantidade de ${row.name.trim() || `ingrediente ${index + 1}`}`}
                  disabled={row.quantity <= 1}
                  onClick={() => updateIngredientRow(row.key, { quantity: row.quantity - 1 })}
                  className={`grid size-11 place-items-center rounded-lg border border-slate-300 bg-white text-slate-900 disabled:opacity-40 ${focusRing}`}
                >
                  <Minus aria-hidden className="size-5" />
                </button>
                <span aria-live="polite" className="w-8 text-center text-lg font-semibold tabular-nums">
                  {row.quantity}
                </span>
                <button
                  type="button"
                  aria-label={`Aumentar a quantidade de ${row.name.trim() || `ingrediente ${index + 1}`}`}
                  disabled={row.quantity >= MAX_INGREDIENT_QUANTITY}
                  onClick={() => updateIngredientRow(row.key, { quantity: row.quantity + 1 })}
                  className={`grid size-11 place-items-center rounded-lg bg-brand-600 text-white active:bg-brand-700 disabled:opacity-40 ${focusRing}`}
                >
                  <Plus aria-hidden className="size-5" />
                </button>
                <button
                  type="button"
                  aria-label={`Remover ${row.name.trim() || `ingrediente ${index + 1}`}`}
                  onClick={() =>
                    setIngredientRows((rows) =>
                      rows.length > 1 ? rows.filter((entry) => entry.key !== row.key) : [newIngredientRow()],
                    )
                  }
                  className={`grid size-11 place-items-center rounded-lg border border-slate-300 bg-white text-red-700 ${focusRing}`}
                >
                  <Trash2 aria-hidden className="size-5" />
                </button>
              </span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => setIngredientRows((rows) => [...rows, newIngredientRow()])}
          className={`mt-2 flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 ${focusRing}`}
        >
          <Plus aria-hidden className="size-4" />
          Adicionar ingrediente
        </button>
      </fieldset>
      {sizes.length === 0 ? (
        <div>
          <label htmlFor={`${idPrefix}-preco`} className="text-sm font-medium text-slate-700">
            Preço (R$)
          </label>
          <input
            id={`${idPrefix}-preco`}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="Ex.: 12,50"
            value={priceText}
            onChange={(event) => setPriceText(event.target.value)}
            className={fieldClasses}
          />
        </div>
      ) : (
        sizes.map((size, index) => (
          <div key={size}>
            <label htmlFor={`${idPrefix}-preco-${index}`} className="text-sm font-medium text-slate-700">
              Preço de {size} (R$)
            </label>
            <input
              id={`${idPrefix}-preco-${index}`}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="Ex.: 12,50"
              value={sizePriceTexts[size] ?? ''}
              onChange={(event) =>
                setSizePriceTexts((current) => ({ ...current, [size]: event.target.value }))
              }
              className={fieldClasses}
            />
          </div>
        ))
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          className={`flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 font-semibold text-white active:bg-brand-700 ${focusRing} ${onCancel ? '' : 'w-full sm:w-auto'}`}
        >
          {submitIcon}
          {submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className={`min-h-11 rounded-lg border border-slate-300 px-4 font-semibold text-slate-800 ${focusRing}`}
          >
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
