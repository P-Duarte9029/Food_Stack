import { useEffect, useSyncExternalStore } from 'react';
import { controlSectionFromHash, isControlSectionEnabled } from '../navigation/control-sections';
import { useModules, useSettingsLoaded } from '../restaurant/restaurant-store';
import { AddonsSection } from './control/AddonsSection';
import { DashboardScreen } from './control/DashboardScreen';
import { ExpensesSection } from './control/ExpensesSection';
import { FinanceScreen } from './control/FinanceScreen';
import { HistoryScreen } from './control/HistoryScreen';
import { MenuScreen } from './control/MenuScreen';
import { TablesScreen } from './control/TablesScreen';
import { TeamSection } from './TeamSection';

const subscribe = (listener: () => void): (() => void) => {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
};

export function ControlScreen() {
  const section = controlSectionFromHash(useSyncExternalStore(subscribe, () => location.hash));
  const modules = useModules();
  const settingsLoaded = useSettingsLoaded();
  const enabled = isControlSectionEnabled(section, modules);

  // Seção de módulo desligado volta ao painel; antes de as configurações chegarem, não se decide nada.
  useEffect(() => {
    if (settingsLoaded && !enabled) location.replace('#/controle/painel');
  }, [settingsLoaded, enabled]);

  if (!enabled) return null;

  return (
    <>
      {section === 'painel' && <DashboardScreen />}
      {section === 'financeiro' && <FinanceScreen />}
      {section === 'despesas' && <ExpensesSection />}
      {section === 'cardapio' && <MenuScreen />}
      {section === 'adicionais' && <AddonsSection />}
      {section === 'mesas' && <TablesScreen />}
      {section === 'equipe' && (
        <div className="p-4 lg:p-0">
          <TeamSection />
        </div>
      )}
      {section === 'historico' && <HistoryScreen />}
    </>
  );
}
