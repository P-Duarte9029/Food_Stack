import { useEffect, useId, useState, type FormEvent } from 'react';
import {
  PAYMENT_METHOD_LABEL,
  formatPriceCents,
  paymentFeesViewSchema,
  updatePaymentFeesInputSchema,
  type PaymentFeesView,
  type PaymentMethod,
} from '@food-stack/shared';
import { request } from '../../api/client';
import { ChartCard } from '../../components/ChartCard';
import { useLiveResource } from '../../finance/use-live-resource';
import { bpsToInput, parsePercentToBps } from '../../lib/percent';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

/**
 * Taxa cobrada por forma de pagamento (cartão, vale-refeição etc.), em porcentagem. Vale só para os
 * pagamentos feitos depois de salvar: cada pagamento guarda a taxa da época, então o histórico não muda.
 * `charged` é quanto já foi cobrado de taxa no mês, por forma.
 */
export function PaymentFeesCard({ charged }: { charged: ReadonlyMap<PaymentMethod, number> }) {
  const { state, retry } = useLiveResource('/finance/fees', paymentFeesViewSchema);
  const id = useId();
  const [fields, setFields] = useState<Partial<Record<PaymentMethod, string>>>({});
  const [saved, setSaved] = useState<PaymentFeesView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const current = saved ?? (state.status === 'ready' ? state.data : null);
  useEffect(() => {
    if (current) setFields(Object.fromEntries(current.rates.map((rate) => [rate.method, bpsToInput(rate.rateBps)])));
  }, [current]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!current) return;
    const rates = [];
    for (const { method } of current.rates) {
      const rateBps = parsePercentToBps(fields[method] ?? '');
      if (rateBps === null) {
        setDone(false);
        return setError(`Taxa de ${PAYMENT_METHOD_LABEL[method]} inválida: use de 0 a 30%, como 3,2.`);
      }
      rates.push({ method, rateBps });
    }
    const parsed = updatePaymentFeesInputSchema.safeParse({ rates });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Confira as taxas.');

    setSaving(true);
    setError(null);
    setDone(false);
    try {
      setSaved(await request('PUT', '/finance/fees', paymentFeesViewSchema, parsed.data));
      setDone(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível salvar as taxas.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ChartCard
      source="real"
      title="Taxas por forma de pagamento"
      subtitle="Valem para os próximos pagamentos; os já feitos não mudam"
    >
      {state.status === 'loading' && (
        <p role="status" className="text-sm text-slate-600">
          Carregando...
        </p>
      )}
      {state.status === 'error' && (
        <div role="alert">
          <p className="text-sm text-red-700">{state.message}</p>
          <button
            type="button"
            onClick={retry}
            className={`mt-2 min-h-11 rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 ${focusRing}`}
          >
            Tentar de novo
          </button>
        </div>
      )}
      {current && (
        <form onSubmit={submit} noValidate className="space-y-4">
          <ul className="divide-y divide-slate-100">
            {current.rates.map(({ method }) => {
              const fieldId = `${id}-${method}`;
              const cents = charged.get(method) ?? 0;
              return (
                <li key={method} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <label htmlFor={fieldId} className="text-[13px] font-medium text-slate-700">
                      {PAYMENT_METHOD_LABEL[method]}
                    </label>
                    <p className="text-xs text-slate-600">
                      {cents > 0 ? `${formatPriceCents(cents)} cobrados no mês` : 'Nada cobrado no mês'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <input
                      id={fieldId}
                      inputMode="decimal"
                      autoComplete="off"
                      value={fields[method] ?? ''}
                      onChange={(event) => {
                        setFields((prev) => ({ ...prev, [method]: event.target.value }));
                        setDone(false);
                      }}
                      aria-describedby={error ? `${id}-error` : undefined}
                      className={`min-h-12 w-24 rounded-xl border border-slate-300 bg-white px-3.5 text-right text-[15px] tabular-nums text-slate-900 ${focusRing}`}
                    />
                    <span aria-hidden="true" className="text-sm text-slate-600">
                      %
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
          {error && (
            <p id={`${id}-error`} role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          {done && (
            <p role="status" className="text-sm text-success-strong">
              Taxas salvas. Valem para os próximos pagamentos.
            </p>
          )}
          <button
            type="submit"
            disabled={saving}
            className={`flex min-h-11 items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-white active:bg-brand-hover disabled:bg-slate-300 disabled:text-slate-600 ${focusRing}`}
          >
            {saving ? 'Salvando...' : 'Salvar taxas'}
          </button>
        </form>
      )}
    </ChartCard>
  );
}
