import { formatPriceCents } from '@food-stack/shared';
import { percentOf, seriesColor } from './chart-colors';

export interface DonutSlice {
  label: string;
  cents: number;
}

interface DonutChartProps {
  slices: readonly DonutSlice[];
  totalLabel: string;
  ariaLabel: string;
  /** `stack` põe a legenda abaixo da rosca: para cartões estreitos. */
  layout?: 'row' | 'stack';
}

const RADIUS = 15.9155;
const CIRCUMFERENCE = 100;
const STROKE = 5;

/** Rosca em SVG com legenda ao lado: nome, valor e percentual (a cor nunca é o único sinal). */
export function DonutChart({ slices, totalLabel, ariaLabel, layout = 'row' }: DonutChartProps) {
  const total = slices.reduce((sum, slice) => sum + slice.cents, 0);
  let offset = 0;

  return (
    <div className={`flex flex-col items-center gap-5 ${layout === 'row' ? 'sm:flex-row' : ''}`}>
      <div className="relative size-40 shrink-0">
        <svg role="img" aria-label={ariaLabel} viewBox="0 0 42 42" className="size-full -rotate-90">
          <circle cx="21" cy="21" r={RADIUS} fill="none" strokeWidth={STROKE} className="stroke-slate-100" />
          {slices.map((slice, index) => {
            const length = total > 0 ? (slice.cents / total) * CIRCUMFERENCE : 0;
            const circle = (
              <circle
                key={slice.label}
                cx="21"
                cy="21"
                r={RADIUS}
                fill="none"
                strokeWidth={STROKE}
                strokeDasharray={`${length} ${CIRCUMFERENCE - length}`}
                strokeDashoffset={-offset}
                className={seriesColor(index).stroke}
              />
            );
            offset += length;
            return circle;
          })}
        </svg>
        <div className="absolute inset-0 grid place-content-center text-center">
          <span className="text-sm font-bold tabular-nums">{formatPriceCents(total)}</span>
          <span className="text-xs text-slate-600">{totalLabel}</span>
        </div>
      </div>
      <ul className="w-full min-w-0 space-y-2 text-sm">
        {slices.map((slice, index) => (
          <li key={slice.label} className="flex items-center gap-2">
            <span aria-hidden className={`size-3 shrink-0 rounded-full ${seriesColor(index).swatch}`} />
            <span className="min-w-0 flex-1 truncate text-slate-800">{slice.label}</span>
            <span className="tabular-nums text-slate-900">{formatPriceCents(slice.cents)}</span>
            <span className="w-14 text-right tabular-nums text-slate-600">
              {percentOf(slice.cents, total).toLocaleString('pt-BR')}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
