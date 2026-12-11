import { useEffect, useId, useState } from 'react';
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
import { bpsToInput, maskPercentInput, parsePercentToBps } from '../../lib/percent';
import { setUnsavedChanges } from '../../navigation/unsaved-changes';
import { DraftBar } from './DraftControls';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

/**
 * Taxa cobrada por forma de pagamento (cartão, vale-refeição etc.), em porcentagem. Vale só para os
 * pagamentos feitos depois de salvar: cada pagamento guarda a taxa da época, então o histórico não muda.
 * As edições ficam num rascunho local (só os campos tocados): enquanto houver alteração, a barra pede para
 * salvar ou descartar e a troca de tela fica bloqueada. `charged` é quanto já foi cobrado no mês, por forma.
 */
export function PaymentFeesCard({ charged }: { charged: ReadonlyMap<PaymentMethod, number> }) {
  const { state, retry } = useLiveResource('/finance/fees', paymentFeesViewSchema);
  const id = useId();
  const [draft, setDraft] = useState<Partial<Record<PaymentMethod, string>>>({});
  const [saved, setSaved] = useState<PaymentFeesView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  // Uma recarga do servidor já traz o que foi salvo; o rascunho (só os campos editados) não é afetado.
  useEffect(() => setSaved(null), [state]);
  const current = saved ?? (state.status === 'ready' ? state.data : null);

  const rows = (current?.rates ?? []).map(({ method, rateBps }) => {
    const text = draft[method] ?? bpsToInput(rateBps);
    const bps = parsePercentToBps(text);
    return { method, text, bps, edited: draft[method] !== undefined && bps !== rateBps };
  });
  const changed = rows.some((row) => row.edited);
  const invalid = rows.some((row) => row.bps === null);
  const canSave = changed && !invalid && !saving;

  useEffect(() => {
    setUnsavedChanges(changed);
    return () => setUnsavedChanges(false);
  }, [changed]);

  const discard = () => {
    setDraft({});
    setError(null);
    setDone(false);
  };

  const save = async () => {
    if (!canSave) return;
    const parsed = updatePaymentFeesInputSchema.safeParse({
      rates: rows.flatMap((row) => (row.bps === null ? [] : [{ method: row.method, rateBps: row.bps }])),
    });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Confira as taxas.');

    setSaving(true);
    setError(null);
    try {
      setSaved(await request('PUT', '/finance/fees', paymentFeesViewSchema, parsed.data));
      setDraft({});
      setDone(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível salvar as taxas.');
    } finally {
      setSaving(false);
    }
  };

  const edit = (method: PaymentMethod, text: string, previous: string) => {
    setDraft((prev) => ({ ...prev, [method]: maskPercentInput(text, previous) }));
    setDone(false);
    setError(null);
  };

  // Ao sair do campo, "3," vira "3" e "03" vira "3"; campo vazio continua vazio e fica marcado como inválido.
  const tidy = (method: PaymentMethod, text: string) => {
    const bps = parsePercentToBps(text);
    if (bps !== null) setDraft((prev) => ({ ...prev, [method]: bpsToInput(bps) }));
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
        <>
          <ul className="divide-y divide-slate-100">
            {rows.map((row) => {
              const fieldId = `${id}-${row.method}`;
              const cents = charged.get(row.method) ?? 0;
              const bad = row.bps === null;
              return (
                <li key={row.method} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <label htmlFor={fieldId} className="text-[13px] font-medium text-slate-700">
                      {PAYMENT_METHOD_LABEL[row.method]}
                    </label>
                    <p className="text-xs text-slate-600">
                      {cents > 0 ? `${formatPriceCents(cents)} cobrados no mês` : 'Nada cobrado no mês'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {row.edited && (
                      <span
                        className={`text-xs font-semibold ${bad ? 'text-red-700' : 'text-brand-strong'}`}
                      >
                        {bad ? 'Inválida' : 'Alterada'}
                      </span>
                    )}
                    <input
                      id={fieldId}
                      inputMode="decimal"
                      autoComplete="off"
                      maxLength={5}
                      placeholder="0"
                      value={row.text}
                      onChange={(event) => edit(row.method, event.target.value, row.text)}
                      onBlur={() => tidy(row.method, row.text)}
                      aria-invalid={bad || undefined}
                      className={`min-h-12 w-24 rounded-xl border bg-white px-3.5 text-right text-[15px] tabular-nums text-slate-900 ${focusRing} ${
                        bad ? 'border-red-600' : row.edited ? 'border-brand' : 'border-slate-300'
                      }`}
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
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          {done && (
            <p role="status" className="text-sm text-success-strong">
              Taxas salvas. Valem para os próximos pagamentos.
            </p>
          )}
          {changed && (
            <DraftBar
              message={
                invalid
                  ? 'Há uma taxa inválida. Informe de 0 a 30% ou descarte para continuar.'
                  : 'Taxas alteradas e não salvas. Salve ou descarte para trocar de tela.'
              }
              saving={saving}
              canSave={canSave}
              onDiscard={discard}
              onSave={save}
            />
          )}
        </>
      )}
    </ChartCard>
  );
}
