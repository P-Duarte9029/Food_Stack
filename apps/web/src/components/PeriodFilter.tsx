import type { PeriodFilterState } from '../orders/use-period-filter';

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';
const fieldClasses = `min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-900 ${focusRing}`;
const quickButtonClasses = `min-h-11 rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 ${focusRing}`;

/** Filtro por período (De/Até) e faixa de horário (Das/Até às), com atalhos "Hoje" e "Limpar filtros". */
export function PeriodFilter({
  idPrefix,
  label,
  filter,
}: {
  /** Prefixo dos ids dos campos, para a tela poder ter mais de um filtro sem colisão. */
  idPrefix: string;
  /** Nome do formulário para leitor de tela. */
  label: string;
  filter: PeriodFilterState;
}) {
  return (
    <>
      <form
        aria-label={label}
        onSubmit={(event) => event.preventDefault()}
        className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,12rem)_minmax(0,12rem)_minmax(0,12rem)_minmax(0,12rem)] sm:items-end"
      >
        <div>
          <label htmlFor={`${idPrefix}-de`} className="text-sm font-medium text-slate-700">
            De
          </label>
          <input
            id={`${idPrefix}-de`}
            type="date"
            value={filter.from}
            max={filter.to || undefined}
            onChange={(event) => filter.setFrom(event.target.value)}
            className={fieldClasses}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-ate`} className="text-sm font-medium text-slate-700">
            Até
          </label>
          <input
            id={`${idPrefix}-ate`}
            type="date"
            value={filter.to}
            min={filter.from || undefined}
            onChange={(event) => filter.setTo(event.target.value)}
            className={fieldClasses}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-hora-de`} className="text-sm font-medium text-slate-700">
            Das
          </label>
          <input
            id={`${idPrefix}-hora-de`}
            type="time"
            value={filter.timeFrom}
            onChange={(event) => filter.setTimeFrom(event.target.value)}
            className={fieldClasses}
          />
        </div>
        <div>
          <label htmlFor={`${idPrefix}-hora-ate`} className="text-sm font-medium text-slate-700">
            Até às
          </label>
          <input
            id={`${idPrefix}-hora-ate`}
            type="time"
            value={filter.timeTo}
            onChange={(event) => filter.setTimeTo(event.target.value)}
            className={fieldClasses}
          />
        </div>
        <div className="flex gap-2 sm:col-span-4">
          <button type="button" onClick={filter.showToday} className={quickButtonClasses}>
            Hoje
          </button>
          <button type="button" onClick={filter.clear} className={quickButtonClasses}>
            Limpar filtros
          </button>
        </div>
      </form>

      {filter.inverted && (
        <p role="alert" className="mt-3 text-sm font-medium text-red-700">
          A data inicial não pode ser depois da final. Ajuste o período.
        </p>
      )}
    </>
  );
}
