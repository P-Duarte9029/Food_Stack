import { useEffect, useSyncExternalStore } from 'react';
import { isTeamTabEnabled, teamTabFromHash, type TeamTab } from '../../navigation/control-sections';
import { useModules, useSettingsLoaded } from '../../restaurant/restaurant-store';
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
  const modules = useModules();
  const settingsLoaded = useSettingsLoaded();
  const tabs = TABS.filter((item) => isTeamTabEnabled(item.id, modules));
  const enabled = isTeamTabEnabled(tab, modules);

  // Aba de módulo desligado volta à lista de membros; antes de as configurações chegarem, não se decide nada.
  useEffect(() => {
    if (settingsLoaded && !enabled) location.replace('#/controle/equipe');
  }, [settingsLoaded, enabled]);

  if (!enabled) return null;

  return (
    <div className="p-4 lg:p-0">
      {tabs.length > 1 && (
        <nav aria-label="Abas da equipe" className="mb-4 flex flex-wrap gap-2">
          {tabs.map((item) => (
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
      )}
      {tab === 'performance' ? <PerformanceScreen /> : <TeamSection />}
    </div>
  );
}
