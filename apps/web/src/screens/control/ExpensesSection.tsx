import { useState } from 'react';
import { Check, Clock, Pencil, Plus, Repeat, Trash2, TriangleAlert, Undo2, type LucideIcon } from 'lucide-react';
import {
  EXPENSE_CATEGORY_LABEL,
  EXPENSE_STATUS_LABEL,
  formatPriceCents,
  type Expense,
  type ExpenseStatus,
} from '@food-stack/shared';
import { Collapsible } from '../../components/Collapsible';
import { MetricCard } from '../../components/MetricCard';
import {
  EXPENSE_FILTERS,
  expenseTotals,
  filterExpenses,
  formatIsoDate,
  type ExpenseFilter,
} from '../../expenses/expense-filter';
import {
  addExpense,
  payExpense,
  removeExpense,
  unpayExpense,
  updateExpense,
  useExpenses,
  useExpensesLoaded,
} from '../../expenses/expenses-store';
import { ExpenseForm } from './ExpenseForm';

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';
const primaryButton = `flex min-h-11 items-center justify-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white active:bg-brand-hover disabled:bg-slate-300 disabled:text-slate-600 ${focusRing}`;
const subtleButton = `flex min-h-11 items-center justify-center gap-2 rounded-full bg-brand-faint px-4 text-sm font-semibold text-brand-strong disabled:opacity-40 ${focusRing}`;
const secondaryButton = `flex min-h-11 items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 disabled:opacity-40 ${focusRing}`;
const iconButton = `flex size-11 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 disabled:opacity-40 ${focusRing}`;

const STATUS_STYLE: Record<ExpenseStatus, { classes: string; icon: LucideIcon }> = {
  open: { classes: 'bg-amber-100 text-amber-900', icon: Clock },
  overdue: { classes: 'bg-red-100 text-red-900', icon: TriangleAlert },
  paid: { classes: 'bg-success-soft text-success-strong', icon: Check },
};

const countLabel = (count: number): string => `${count} ${count === 1 ? 'conta' : 'contas'}`;

function StatusChip({ status }: { status: ExpenseStatus }) {
  const { classes, icon: Icon } = STATUS_STYLE[status];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${classes}`}>
      <Icon aria-hidden className="size-3.5" />
      {EXPENSE_STATUS_LABEL[status]}
    </span>
  );
}

function ExpenseRow({
  expense,
  editing,
  onEdit,
  onCloseEdit,
}: {
  expense: Expense;
  editing: boolean;
  onEdit: () => void;
  onCloseEdit: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : fallback);
    } finally {
      setBusy(false);
      setConfirmingDelete(false);
    }
  };

  if (editing) {
    return (
      <ExpenseForm
        initial={expense}
        submitLabel="Salvar alterações"
        onSubmit={async (input) => {
          await updateExpense(expense.id, input);
          onCloseEdit();
        }}
        onCancel={onCloseEdit}
      />
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="break-words font-semibold text-slate-900">{expense.description}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-slate-600">
            <span>{EXPENSE_CATEGORY_LABEL[expense.category]}</span>
            <span aria-hidden>·</span>
            <span>
              {expense.status === 'paid' && expense.paidAt
                ? `Paga em ${new Date(expense.paidAt).toLocaleDateString('pt-BR')}`
                : `Vence em ${formatIsoDate(expense.dueDate)}`}
            </span>
            {expense.recurring && (
              <span className="inline-flex items-center gap-1">
                <Repeat aria-hidden className="size-3.5" />
                Mensal
              </span>
            )}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <p className="font-bold tabular-nums text-slate-900">{formatPriceCents(expense.amountCents)}</p>
          <StatusChip status={expense.status} />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {expense.status === 'paid' ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => unpayExpense(expense.id), 'Não foi possível desfazer o pagamento.')}
            className={secondaryButton}
          >
            <Undo2 aria-hidden className="size-4" />
            Desfazer pagamento
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => payExpense(expense.id), 'Não foi possível marcar como paga.')}
            className={subtleButton}
          >
            <Check aria-hidden className="size-4" />
            Marcar como paga
          </button>
        )}
        <button
          type="button"
          aria-label={`Editar ${expense.description}`}
          disabled={busy}
          onClick={onEdit}
          className={iconButton}
        >
          <Pencil aria-hidden className="size-5" />
        </button>
        {confirmingDelete ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => void run(() => removeExpense(expense.id), 'Não foi possível apagar a despesa.')}
              className={`flex min-h-11 items-center gap-2 rounded-full bg-red-700 px-4 text-sm font-semibold text-white disabled:opacity-40 ${focusRing}`}
            >
              Apagar de vez
            </button>
            <button type="button" disabled={busy} onClick={() => setConfirmingDelete(false)} className={secondaryButton}>
              Cancelar
            </button>
          </>
        ) : (
          <button
            type="button"
            aria-label={`Apagar ${expense.description}`}
            disabled={busy}
            onClick={() => setConfirmingDelete(true)}
            className={iconButton}
          >
            <Trash2 aria-hidden className="size-5" />
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

/** Despesas e contas a pagar do restaurante (módulo Financeiro, só gerente). */
export function ExpensesSection() {
  const expenses = useExpenses();
  const loaded = useExpensesLoaded();
  const [filter, setFilter] = useState<ExpenseFilter>('open');
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const totals = expenseTotals(expenses);
  const visible = filterExpenses(expenses, filter);

  return (
    <div className="space-y-5 p-4 lg:p-0">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold sm:text-3xl">Despesas e contas</h2>
          <p className="text-sm text-slate-600">Lance o que o restaurante paga e acompanhe os vencimentos.</p>
        </div>
        <button
          type="button"
          aria-expanded={creating}
          aria-controls="nova-despesa"
          onClick={() => setCreating((open) => !open)}
          className={primaryButton}
        >
          <Plus aria-hidden className="size-5" />
          Nova despesa
        </button>
      </header>

      <Collapsible id="nova-despesa" open={creating}>
        <section aria-label="Nova despesa" className="card-surface p-5">
          <ExpenseForm
            submitLabel="Adicionar despesa"
            onSubmit={async (input) => {
              await addExpense(input);
              setCreating(false);
            }}
            onCancel={() => setCreating(false)}
          />
        </section>
      </Collapsible>

      <section aria-label="Resumo das contas" className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <MetricCard
          label="A pagar"
          value={formatPriceCents(totals.openCents)}
          detail={countLabel(totals.openCount)}
        />
        <MetricCard
          label="Vencidas"
          value={formatPriceCents(totals.overdueCents)}
          detail={totals.overdueCount === 0 ? 'Nenhuma conta atrasada' : countLabel(totals.overdueCount)}
        />
      </section>

      <section aria-label="Lista de despesas" className="card-surface p-5">
        <div role="radiogroup" aria-label="Filtrar despesas" className="flex flex-wrap gap-2">
          {EXPENSE_FILTERS.map((option) => {
            const active = filter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setFilter(option.value)}
                className={`min-h-11 rounded-full border px-3.5 text-[13px] font-medium ${focusRing} ${
                  active
                    ? 'border-brand bg-brand-faint text-brand-strong'
                    : 'border-transparent bg-slate-100 text-slate-700'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        {!loaded && (
          <p role="status" className="mt-4 text-sm text-slate-600">
            Carregando...
          </p>
        )}
        {loaded && visible.length === 0 && (
          <p className="mt-4 text-sm text-slate-600">
            {expenses.length === 0
              ? 'Nenhuma despesa lançada ainda. Use "Nova despesa" para começar.'
              : 'Nenhuma despesa nesta visão.'}
          </p>
        )}
        <ul className="mt-2 divide-y divide-slate-200">
          {visible.map((expense) => (
            <li key={expense.id} className="py-4">
              <ExpenseRow
                expense={expense}
                editing={editingId === expense.id}
                onEdit={() => setEditingId(expense.id)}
                onCloseEdit={() => setEditingId(null)}
              />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
