import { useId, useState, type FormEvent } from 'react';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABEL,
  EXPENSE_DESCRIPTION_MAX_LENGTH,
  expenseInputSchema,
  type Expense,
  type ExpenseCategory,
  type ExpenseInput,
} from '@food-stack/shared';
import { Switch } from '../../components/Switch';
import { centsToInput, parsePriceToCents } from '../../lib/price';

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';
// Campo do design system: 48 px de altura, raio 12 e rótulo de 13 px acima.
const labelClasses = 'text-[13px] font-medium text-slate-700';
const fieldClasses = `min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-[15px] text-slate-900 ${focusRing}`;
const primaryButton = `flex min-h-11 items-center justify-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white active:bg-brand-hover disabled:bg-slate-300 disabled:text-slate-600 ${focusRing}`;
const secondaryButton = `flex min-h-11 items-center justify-center rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-900 disabled:opacity-40 ${focusRing}`;

/** Hoje no relógio do aparelho, só para sugerir o vencimento; quem decide o status é o servidor. */
const todayInput = (): string => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

/** Formulário de despesa: o mesmo para incluir e para editar. */
export function ExpenseForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: Expense;
  submitLabel: string;
  onSubmit: (input: ExpenseInput) => Promise<void>;
  onCancel: () => void;
}) {
  const id = useId();
  const [description, setDescription] = useState(initial?.description ?? '');
  const [category, setCategory] = useState<ExpenseCategory | null>(initial?.category ?? null);
  const [amount, setAmount] = useState(initial ? centsToInput(initial.amountCents) : '');
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? todayInput());
  const [recurring, setRecurring] = useState(initial?.recurring ?? false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const amountCents = parsePriceToCents(amount);
    if (category === null) return setError('Escolha a categoria.');
    if (amountCents === null) return setError('Informe um valor válido, como 120,50.');
    const parsed = expenseInputSchema.safeParse({ description, category, amountCents, dueDate, recurring });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Confira os campos.');

    setSaving(true);
    setError(null);
    try {
      await onSubmit(parsed.data);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível salvar a despesa.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-descricao`} className={labelClasses}>
          Descrição
        </label>
        <input
          id={`${id}-descricao`}
          value={description}
          maxLength={EXPENSE_DESCRIPTION_MAX_LENGTH}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Ex.: Aluguel, conta de luz, fornecedor de carnes"
          className={fieldClasses}
        />
      </div>

      <div role="radiogroup" aria-label="Categoria" className="flex flex-wrap gap-2">
        {EXPENSE_CATEGORIES.map((option) => {
          const active = category === option;
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setCategory(option)}
              className={`min-h-11 rounded-full border px-3.5 text-[13px] font-medium ${focusRing} ${
                active
                  ? 'border-brand bg-brand-faint text-brand-strong'
                  : 'border-transparent bg-slate-100 text-slate-700'
              }`}
            >
              {EXPENSE_CATEGORY_LABEL[option]}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-valor`} className={labelClasses}>
            Valor (R$)
          </label>
          <input
            id={`${id}-valor`}
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="0,00"
            className={`${fieldClasses} tabular-nums`}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-vencimento`} className={labelClasses}>
            Vencimento
          </label>
          <input
            id={`${id}-vencimento`}
            type="date"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
            className={fieldClasses}
          />
        </div>
      </div>

      <Switch id={`${id}-recorrente`} label="Repete todo mês (gera a próxima conta ao pagar)" checked={recurring} onChange={setRecurring} />

      {error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={saving} className={primaryButton}>
          {saving ? 'Salvando...' : submitLabel}
        </button>
        <button type="button" disabled={saving} onClick={onCancel} className={secondaryButton}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
