import { useSyncExternalStore } from 'react';
import { SectionLayout } from '../components/SectionLayout';
import { SubNav } from '../components/SubNav';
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
    <SectionLayout
      nav={
        <SubNav
          sidebarOnDesktop
          collapsibleOnMobile
          label="Seções do controle"
          tabs={[
            { href: '#/controle/cardapio', label: 'Cardápio', active: section === 'cardapio' },
            { href: '#/controle/adicionais', label: 'Adicionais', active: section === 'adicionais' },
            { href: '#/controle/mesas', label: 'Mesas', active: section === 'mesas' },
            { href: '#/controle/equipe', label: 'Equipe', active: section === 'equipe' },
            { href: '#/controle/historico', label: 'Histórico', active: section === 'historico' },
          ]}
        />
      }
    >
      {section === 'cardapio' && <MenuScreen />}
      {section === 'adicionais' && <AddonsSection />}
      {section === 'mesas' && <TablesScreen />}
      {section === 'equipe' && (
        <div className="p-4 lg:p-0">
          <TeamSection />
        </div>
      )}
      {section === 'historico' && <HistoryScreen />}
    </SectionLayout>
  );
}
