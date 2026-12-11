import { useSyncExternalStore } from 'react';
import { teamTabFromHash, type TeamTab } from '../../navigation/control-sections';
import { TeamSection } from '../TeamSection';
import { PerformanceScreen } from './PerformanceScreen';

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

const TABS: readonly { id: TeamTab; href: string; label: string }[] = [
  { id: 'membros', href: '#/controle/equipe', label: 'Equipe' },
  { id: 'performance', href: '#/controle/equipe/performance', label: 'Performance' },
];

const subscribe = (listener: () => void): (() => void) => {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
};

/** Seção Equipe do Controle: a lista de membros e, em outra aba, a performance de atendentes e cozinheiros. */
export function TeamScreen() {
  const tab = teamTabFromHash(useSyncExternalStore(subscribe, () => location.hash));

  return (
    <div className="p-4 lg:p-0">
      <nav aria-label="Abas da equipe" className="mb-4 flex flex-wrap gap-2">
        {TABS.map((item) => (
          <a
            key={item.id}
            href={item.href}
            aria-current={tab === item.id ? 'page' : undefined}
            className={`flex min-h-11 items-center rounded-full px-5 text-sm font-semibold ${focusRing} ${
              tab === item.id
                ? 'bg-brand-soft text-brand-strong'
                : 'border border-slate-300 bg-white text-slate-900'
            }`}
          >
            {item.label}
          </a>
        ))}
      </nav>
      {tab === 'performance' ? <PerformanceScreen /> : <TeamSection />}
    </div>
  );
}
