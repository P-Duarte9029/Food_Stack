import { useState, type FormEvent, type ReactNode } from 'react';
import {
  canonicalCategory,
  createMenuItemInputSchema,
  sameCategory,
  type CreateMenuItemInput,
  type MenuItem,
} from '@food-stack/shared';
import { centsToInput, parsePriceToCents } from '../../lib/price';

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700';
const fieldClasses = `min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-900 ${focusRing}`;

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
  initial?: Pick<MenuItem, 'name' | 'category' | 'sizes' | 'priceCents' | 'sizePrices' | 'ingredients'>;
  submitLabel: string;
  submitIcon: ReactNode;
  clearOnSubmit?: boolean;
  onSubmit: (input: CreateMenuItemInput) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [category, setCategory] = useState(initial?.category ?? '');
  const [sizesText, setSizesText] = useState(initial?.sizes.join(', ') ?? '');
  const [ingredientsText, setIngredientsText] = useState(initial?.ingredients.join(', ') ?? '');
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
  const [error, setError] = useState<string | null>(null);
  const sizes = parseList(sizesText);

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
    const parsed = createMenuItemInputSchema.safeParse({
      name,
      category,
      sizes,
      priceCents,
      sizePrices: validSizePrices,
      ingredients: parseList(ingredientsText),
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
      setIngredientsText('');
      setPriceText('');
      setSizePriceTexts({});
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
        <label htmlFor={`${idPrefix}-tamanhos`} className="text-sm font-medium text-slate-700">
          Tamanhos (opcional)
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
          Separe por vírgula, ex.: Pequena, Média, Grande. Deixe vazio se o prato não tem tamanhos.
        </p>
      </div>
      <div>
        <label htmlFor={`${idPrefix}-ingredientes`} className="text-sm font-medium text-slate-700">
          Ingredientes
        </label>
        <input
          id={`${idPrefix}-ingredientes`}
          type="text"
          value={ingredientsText}
          onChange={(event) => setIngredientsText(event.target.value)}
          aria-describedby={`${idPrefix}-ingredientes-ajuda`}
          className={fieldClasses}
        />
        <p id={`${idPrefix}-ingredientes-ajuda`} className="mt-1 text-sm text-slate-600">
          Separe por vírgula, ex.: Batata, Sal, Óleo.
        </p>
      </div>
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
