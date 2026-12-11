import { useId, type ReactNode } from 'react';

interface ChartCardProps {
  title: string;
  subtitle?: string;
  /** Canto direito do cabeçalho: seletor, destaque ou aviso. */
  aside?: ReactNode;
  /** Origem dos números do bloco, quando a tela mistura dados reais e de exemplo. */
  source?: DataSource;
  className?: string;
  children: ReactNode;
}

export function ChartCard({ title, subtitle, aside, source, className = '', children }: ChartCardProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={`card-surface flex min-w-0 flex-col gap-4 p-5 ${className}`}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={titleId} className="text-base font-semibold text-slate-900">
            {title}
          </h3>
          {subtitle ? <p className="text-xs text-slate-600">{subtitle}</p> : null}
        </div>
        {(aside || source) && (
          <div className="flex flex-wrap items-center gap-2">
            {source && <DataSourceBadge source={source} />}
            {aside}
          </div>
        )}
      </header>
      {children}
    </section>
  );
}

/** Legenda de séries para gráficos de linha e barras agrupadas. */
export function Legend({ items }: { items: readonly { name: string; swatch: string; dashed?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
      {items.map((item) => (
        <li key={item.name} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={`h-1 w-4 rounded-full ${item.swatch} ${item.dashed ? 'opacity-60' : ''}`}
          />
          {item.name}
          {item.dashed ? ' (tracejado)' : ''}
        </li>
      ))}
    </ul>
  );
}

export type DataSource = 'real' | 'sample';

/** Diz de onde vêm os números: do sistema ("Dados reais") ou de exemplo (sem dado real ainda). */
export function DataSourceBadge({ source }: { source: DataSource }) {
  return source === 'real' ? (
    <span className="inline-flex items-center rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success-strong">
      Dados reais
    </span>
  ) : (
    <SampleDataBadge />
  );
}

/** Aviso fixo de que o bloco usa números de exemplo (sem dado real no sistema ainda). */
export function SampleDataBadge() {
  return (
    <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">
      Dados de exemplo
    </span>
  );
}
