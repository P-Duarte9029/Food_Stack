import { formatPriceCents } from '@food-stack/shared';
import { seriesColor } from './chart-colors';

export interface BarGroup {
  label: string;
  /** Um valor por série, em centavos. */
  values: readonly number[];
}

interface BarChartProps {
  groups: readonly BarGroup[];
  /** Nomes das séries, na ordem dos valores; com mais de uma, as barras ficam lado a lado. */
  seriesNames: readonly string[];
  ariaLabel: string;
  /** Índice da paleta de cada série; padrão: a ordem da paleta. */
  colorIndexes?: readonly number[];
}

const CHART_HEIGHT = 'h-44';

/** Barras verticais em HTML/Tailwind. A leitura de tela recebe a mesma informação numa tabela. */
export function BarChart({ groups, seriesNames, ariaLabel, colorIndexes }: BarChartProps) {
  const max = Math.max(1, ...groups.flatMap((group) => group.values));

  return (
    <div>
      <div role="img" aria-label={ariaLabel} className="overflow-x-auto pb-1">
        <div className="flex w-full min-w-max items-end justify-between gap-3 pt-2">
          {groups.map((group) => (
            <div key={group.label} className="flex flex-col items-center gap-1.5">
              <div className={`flex ${CHART_HEIGHT} items-end gap-1`}>
                {group.values.map((value, index) => (
                  <div
                    key={seriesNames[index] ?? index}
                    title={`${group.label} · ${seriesNames[index] ?? ''} ${formatPriceCents(value)}`.trim()}
                    style={{ height: `${(value / max) * 100}%` }}
                    className={`w-6 rounded-lg transition-[height] duration-500 motion-reduce:transition-none sm:w-7 ${
                      seriesColor(colorIndexes?.[index] ?? index).swatch
                    } ${value > 0 ? 'min-h-1' : ''}`}
                  />
                ))}
              </div>
              <span className="text-xs font-medium text-slate-600">{group.label}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="sr-only">
        <table>
          <caption>{ariaLabel}</caption>
          <thead>
            <tr>
              <th scope="col">Período</th>
              {seriesNames.map((name) => (
                <th key={name} scope="col">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <tr key={group.label}>
                <th scope="row">{group.label}</th>
                {group.values.map((value, index) => (
                  <td key={seriesNames[index] ?? index}>{formatPriceCents(value)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
