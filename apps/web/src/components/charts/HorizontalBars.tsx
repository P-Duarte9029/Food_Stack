import { formatPriceCents } from '@food-stack/shared';
import { percentOf, seriesColor } from './chart-colors';

export interface HorizontalBar {
  label: string;
  /** Texto à direita do rótulo quando o valor não é dinheiro (ex.: "11 un."). */
  valueText?: string;
  value: number;
}

interface HorizontalBarsProps {
  bars: readonly HorizontalBar[];
  /** Quando os valores são centavos, mostra moeda e percentual do total. */
  money?: boolean;
  colorIndex?: number;
}

/** Ranking em barras horizontais: o texto carrega o valor, a barra só reforça a proporção. */
export function HorizontalBars({ bars, money = false, colorIndex = 0 }: HorizontalBarsProps) {
  const max = Math.max(1, ...bars.map((bar) => bar.value));
  const total = bars.reduce((sum, bar) => sum + bar.value, 0);

  return (
    <ul className="space-y-3">
      {bars.map((bar) => (
        <li key={bar.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-medium text-slate-800">{bar.label}</span>
            <span className="shrink-0 tabular-nums text-slate-900">
              {bar.valueText ?? (money ? formatPriceCents(bar.value) : bar.value)}
              {money ? (
                <span className="ml-2 text-slate-600">{percentOf(bar.value, total).toLocaleString('pt-BR')}%</span>
              ) : null}
            </span>
          </div>
          <div aria-hidden className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              style={{ width: `${(bar.value / max) * 100}%` }}
              className={`h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none ${seriesColor(colorIndex).swatch}`}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
