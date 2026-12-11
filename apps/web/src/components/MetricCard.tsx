import { Minus, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { DataSourceBadge, type DataSource } from './ChartCard';

interface ChangeProps {
  /** Variação percentual; nulo quando não há base de comparação. */
  percent: number | null;
  /** O que foi comparado: "vs. ontem". */
  versus: string;
  /** Em despesas, subir é ruim: inverte o que é bom e o que é ruim. */
  upIsGood?: boolean;
}

const percentFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1, signDisplay: 'exceptZero' });

/** Variação com ícone e sinal no texto: a cor só reforça. */
export function Change({ percent, versus, upIsGood = true }: ChangeProps) {
  if (percent === null) {
    return <span className="text-xs font-medium text-slate-600">Sem dados para comparar</span>;
  }
  const flat = percent === 0;
  const good = flat ? null : percent > 0 === upIsGood;
  const Icon: LucideIcon = flat ? Minus : percent > 0 ? TrendingUp : TrendingDown;
  const tone = good === null ? 'text-slate-600' : good ? 'text-success' : 'text-danger';
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${tone}`}>
      <Icon aria-hidden className="size-4" />
      {percentFormatter.format(percent)}% {versus}
    </span>
  );
}

interface MetricCardProps {
  label: string;
  value: string;
  /** Linha de variação (`Change`) ou texto de apoio com o mesmo peso visual. */
  highlight?: ReactNode;
  detail?: string;
  /** Origem do número, quando a tela mistura dados reais e de exemplo. */
  source?: DataSource;
}

export function MetricCard({ label, value, highlight, detail, source }: MetricCardProps) {
  return (
    <div className="card-surface flex min-w-0 flex-col gap-2 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-slate-600">{label}</p>
        {source && <DataSourceBadge source={source} />}
      </div>
      <p className="truncate text-2xl font-bold tabular-nums text-slate-900">{value}</p>
      {highlight ? <div className="min-h-4">{highlight}</div> : null}
      {detail ? <p className="text-xs text-slate-600">{detail}</p> : null}
    </div>
  );
}
