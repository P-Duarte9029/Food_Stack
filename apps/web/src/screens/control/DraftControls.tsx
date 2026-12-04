import { RotateCcw, Save } from 'lucide-react';
import { CONTAINER_WIDTH } from '../../components/layout';

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700';

/** Avisos de "salvo" e de falha ao salvar o rascunho de uma tela do Controle. */
export function DraftFeedback({ saved, error }: { saved: boolean; error: string | null }) {
  return (
    <>
      {saved && (
        <p
          role="status"
          className="mx-4 mt-4 rounded-lg lg:mx-0 lg:mb-4 lg:mt-0 bg-emerald-100 px-4 py-3 text-sm font-medium text-emerald-900"
        >
          Alterações salvas.
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="mx-4 mt-4 rounded-lg lg:mx-0 lg:mb-4 lg:mt-0 bg-red-100 px-4 py-3 text-sm font-medium text-red-900"
        >
          {error}
        </p>
      )}
    </>
  );
}

/** Barra fixa de rascunho: enquanto há alteração não salva, só dá para salvar ou descartar. */
export function DraftBar({
  message,
  saving,
  canSave,
  onDiscard,
  onSave,
}: {
  message: string;
  saving: boolean;
  canSave: boolean;
  onDiscard: () => void;
  onSave: () => void;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white p-4">
      <div className={`mx-auto flex ${CONTAINER_WIDTH} flex-wrap items-center gap-3`}>
        <p role="status" className="min-w-0 flex-1 basis-48 text-sm text-slate-700">
          {message}
        </p>
        <button
          type="button"
          onClick={onDiscard}
          disabled={saving}
          className={`flex min-h-12 items-center gap-2 rounded-lg border border-slate-300 px-3 font-semibold text-slate-800 disabled:opacity-40 ${focusRing}`}
        >
          <RotateCcw aria-hidden className="size-5" />
          Descartar
        </button>
        <button
          type="button"
          disabled={!canSave}
          onClick={onSave}
          className={`flex min-h-12 items-center gap-2 rounded-lg bg-brand-600 px-4 font-semibold text-white active:bg-brand-700 disabled:bg-slate-300 disabled:text-slate-600 ${focusRing}`}
        >
          <Save aria-hidden className="size-5" />
          {saving ? 'Salvando...' : 'Salvar alterações'}
        </button>
      </div>
    </div>
  );
}
