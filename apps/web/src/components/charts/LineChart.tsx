import { formatPriceCents } from '@food-stack/shared';
import { formatAxisCents, seriesColor } from './chart-colors';

export interface LineSeries {
  name: string;
  /** Valores em centavos, um por rótulo. */
  values: readonly number[];
  /** Índice na paleta (`SERIES_COLORS`). */
  colorIndex: number;
  dashed?: boolean;
  area?: boolean;
}

interface LineChartProps {
  labels: readonly string[];
  series: readonly LineSeries[];
  ariaLabel: string;
}

const WIDTH = 640;
const HEIGHT = 220;
const PAD = { top: 12, right: 24, bottom: 28, left: 52 };
const GRID_LINES = 4;

/** Linhas (e área opcional) em SVG. Texto e tabela para leitor de tela ficam fora da imagem. */
export function LineChart({ labels, series, ariaLabel }: LineChartProps) {
  const max = Math.max(1, ...series.flatMap((entry) => entry.values));
  const innerWidth = WIDTH - PAD.left - PAD.right;
  const innerHeight = HEIGHT - PAD.top - PAD.bottom;
  const x = (index: number): number =>
    PAD.left + (labels.length > 1 ? (index / (labels.length - 1)) * innerWidth : innerWidth / 2);
  const y = (value: number): number => PAD.top + (1 - value / max) * innerHeight;
  const labelStep = Math.ceil(labels.length / 7);

  return (
    <div>
      <div className="overflow-x-auto">
      <svg role="img" aria-label={ariaLabel} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-auto w-full min-w-lg">
        {Array.from({ length: GRID_LINES + 1 }, (_, line) => {
          const value = (max / GRID_LINES) * line;
          return (
            <g key={line}>
              <line
                x1={PAD.left}
                x2={WIDTH - PAD.right}
                y1={y(value)}
                y2={y(value)}
                className="stroke-slate-200"
                strokeWidth={1}
              />
              <text x={PAD.left - 8} y={y(value) + 4} textAnchor="end" className="fill-slate-600 text-[11px]">
                {formatAxisCents(value)}
              </text>
            </g>
          );
        })}
        {labels.map((label, index) =>
          (labels.length - 1 - index) % labelStep === 0 ? (
            <text
              key={label + index}
              x={x(index)}
              y={HEIGHT - 8}
              textAnchor="middle"
              className="fill-slate-600 text-[11px]"
            >
              {label}
            </text>
          ) : null,
        )}
        {series.map((entry) => {
          const color = seriesColor(entry.colorIndex);
          const points = entry.values.map((value, index) => `${x(index)},${y(value)}`);
          const baseline = y(0);
          return (
            <g key={entry.name}>
              {entry.area && points.length > 1 ? (
                <polygon
                  points={`${x(0)},${baseline} ${points.join(' ')} ${x(entry.values.length - 1)},${baseline}`}
                  className={color.areaFill}
                />
              ) : null}
              <polyline
                points={points.join(' ')}
                fill="none"
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
                strokeDasharray={entry.dashed ? '6 5' : undefined}
                className={color.stroke}
              />
            </g>
          );
        })}
      </svg>
      </div>
      <div className="sr-only">
        <table>
          <caption>{ariaLabel}</caption>
          <thead>
            <tr>
              <th scope="col">Período</th>
              {series.map((entry) => (
                <th key={entry.name} scope="col">
                  {entry.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {labels.map((label, index) => (
              <tr key={label + index}>
                <th scope="row">{label}</th>
                {series.map((entry) => (
                  <td key={entry.name}>{formatPriceCents(entry.values[index] ?? 0)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
