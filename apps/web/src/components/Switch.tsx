const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700';

/** Liga/desliga uma opção; quem usa mostra ou esconde os campos dela conforme `checked`. */
export function Switch({
  id,
  label,
  checked,
  onChange,
  controls,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Id do bloco que o switch mostra/esconde. */
  controls?: string;
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <span id={`${id}-rotulo`} className="min-w-0 break-words text-sm font-medium text-slate-700">
        {label}
      </span>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-rotulo`}
        aria-controls={controls}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${focusRing} ${
          checked ? 'bg-brand-600' : 'bg-slate-500'
        }`}
      >
        <span
          aria-hidden
          className={`absolute left-1 top-1 size-5 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}
