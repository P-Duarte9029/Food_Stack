/** Cores das séries dos gráficos. As classes são literais para o Tailwind enxergá-las. */
export interface SeriesColor {
  swatch: string;
  stroke: string;
  areaFill: string;
}

const PRIMARY: SeriesColor = { swatch: 'bg-brand', stroke: 'stroke-brand', areaFill: 'fill-brand/10' };

export const SERIES_COLORS: readonly SeriesColor[] = [
  PRIMARY,
  { swatch: 'bg-success', stroke: 'stroke-success', areaFill: 'fill-success/10' },
  { swatch: 'bg-amber-500', stroke: 'stroke-amber-500', areaFill: 'fill-amber-500/10' },
  { swatch: 'bg-sky-600', stroke: 'stroke-sky-600', areaFill: 'fill-sky-600/10' },
  { swatch: 'bg-slate-500', stroke: 'stroke-slate-500', areaFill: 'fill-slate-500/10' },
];

export const seriesColor = (index: number): SeriesColor =>
  SERIES_COLORS[index % SERIES_COLORS.length] ?? PRIMARY;

const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });

/** Eixo dos gráficos: 250000 centavos viram "2,5 mil". */
export const formatAxisCents = (cents: number): string => compact.format(cents / 100);

export const percentOf = (value: number, total: number): number =>
  total > 0 ? Math.round((value / total) * 1000) / 10 : 0;
