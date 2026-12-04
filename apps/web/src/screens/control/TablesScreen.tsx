import { useEffect, useState } from 'react';
import { MAX_TABLES, tablesCountSchema } from '@food-stack/shared';
import { setUnsavedChanges } from '../../navigation/unsaved-changes';
import { setTablesCount, useTablesCount } from '../../restaurant/restaurant-store';
import { DraftBar, DraftFeedback } from './DraftControls';

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700';
const fieldClasses = `min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-900 ${focusRing}`;

/** Quantidade de mesas do restaurante: rascunho local, salvo só em "Salvar alterações". */
export function TablesScreen() {
  const tablesCount = useTablesCount();
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const value = draft ?? String(tablesCount ?? '');
  const parsed = tablesCountSchema.safeParse(Number(value));
  const error =
    draft !== null && !parsed.success ? `Informe um número inteiro de 1 a ${MAX_TABLES}.` : null;
  const changed = draft !== null && parsed.success && parsed.data !== tablesCount;
  const dirty = changed || error !== null;
  const canSave = changed && !saving;

  useEffect(() => {
    setUnsavedChanges(dirty);
    return () => setUnsavedChanges(false);
  }, [dirty]);

  const discard = () => {
    setSaved(false);
    setSaveError(null);
    setDraft(null);
  };

  const save = async () => {
    if (!canSave || !parsed.success) return;
    setSaving(true);
    setSaveError(null);
    try {
      await setTablesCount(parsed.data);
      setDraft(null);
      setSaved(true);
    } catch (failure) {
      setSaveError(failure instanceof Error ? failure.message : 'Não foi possível salvar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={dirty ? 'pb-28' : undefined}>
      <DraftFeedback saved={saved} error={saveError} />
      <div className="p-4 lg:p-0">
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
              onChange={(event) => {
                setSaved(false);
                setSaveError(null);
                setDraft(event.target.value);
              }}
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
      </div>

      {dirty && (
        <DraftBar
          message={
            changed
              ? 'Alteração não salva. Salve ou descarte para trocar de tela.'
              : 'Corrija o número de mesas ou descarte para continuar.'
          }
          saving={saving}
          canSave={canSave}
          onDiscard={discard}
          onSave={() => void save()}
        />
      )}
    </div>
  );
}
