import { useSyncExternalStore } from 'react';
import { controlSectionFromHash } from '../navigation/control-sections';
import { AddonsSection } from './control/AddonsSection';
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

  return (
    <>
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
