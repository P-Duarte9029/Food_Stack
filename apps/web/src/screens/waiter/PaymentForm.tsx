import { Plus, Trash2 } from 'lucide-react';
import {
  MAX_PAYMENTS_PER_CLOSE,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABEL,
  formatPriceCents,
} from '@food-stack/shared';
import { generateUuid } from '../../lib/uuid';
import {
  addLine,
  checkPayments,
  removeLine,
  setLineAmount,
  setLineMethod,
  type PaymentLine,
} from '../../payments/payment-lines';

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

/** Forma(s) de pagamento da conta; a soma precisa bater com o valor a pagar para fechar. */
export function PaymentForm({
  dueCents,
  lines,
  onChange,
  disabled,
}: {
  dueCents: number;
  lines: readonly PaymentLine[];
  onChange: (lines: PaymentLine[]) => void;
  disabled: boolean;
}) {
  const check = checkPayments(dueCents, lines);
  const split = lines.length > 1;

  return (
    <fieldset disabled={disabled} className="mt-3 min-w-0 rounded-lg border border-slate-200 bg-white p-3">
      <legend className="px-1 text-sm font-bold text-slate-900">
        Pagamento · {formatPriceCents(dueCents)}
      </legend>
      <ul className="space-y-3">
        {lines.map((line, index) => (
          <li key={line.id} className="motion-safe:animate-[row-in_150ms_ease-out]">
            <div
              role="radiogroup"
              aria-label={split ? `Forma de pagamento ${index + 1}` : 'Forma de pagamento'}
              className="flex flex-wrap gap-2"
            >
              {PAYMENT_METHODS.map((method) => {
                const active = line.method === method;
                return (
                  <button
                    key={method}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onChange(setLineMethod(lines, line.id, method))}
                    className={`min-h-11 rounded-full border px-3 text-sm font-semibold ${focusRing} ${
                      active
                        ? 'border-brand bg-brand-faint text-brand'
                        : 'border-slate-300 bg-white text-slate-800'
                    }`}
                  >
                    {PAYMENT_METHOD_LABEL[method]}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <label className="flex min-w-0 flex-1 items-center gap-2 text-sm text-slate-700">
                <span className="shrink-0">Valor (R$)</span>
                <input
                  inputMode="decimal"
                  value={line.amount}
                  onChange={(event) => onChange(setLineAmount(lines, line.id, event.target.value))}
                  className={`min-h-11 w-full min-w-0 rounded-lg border border-slate-300 px-3 tabular-nums ${focusRing}`}
                />
              </label>
              {split && (
                <button
                  type="button"
                  aria-label={`Remover forma de pagamento ${index + 1}`}
                  onClick={() => onChange(removeLine(lines, line.id))}
                  className={`flex size-11 shrink-0 items-center justify-center rounded-full border border-slate-300 text-slate-700 ${focusRing}`}
                >
                  <Trash2 aria-hidden className="size-5" />
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {lines.length < MAX_PAYMENTS_PER_CLOSE && (
        <button
          type="button"
          onClick={() => onChange(addLine(lines, dueCents, generateUuid()))}
          className={`mt-3 flex min-h-11 items-center gap-2 rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 ${focusRing}`}
        >
          <Plus aria-hidden className="size-5" />
          Dividir em mais de uma forma
        </button>
      )}
      {check.problem && (
        <p role="status" className="mt-3 text-sm font-medium text-amber-900">
          {check.problem}
        </p>
      )}
    </fieldset>
  );
}
