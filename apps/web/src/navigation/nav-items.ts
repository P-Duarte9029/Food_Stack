import {
  Building2,
  BookOpen,
  CalendarClock,
  ChefHat,
  CirclePlus,
  ClipboardList,
  ConciergeBell,
  History,
  LayoutDashboard,
  LayoutGrid,
  Receipt,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { NO_MODULES, type RestaurantModule, type RestaurantModules, type Role } from '@food-stack/shared';
import { canAccess, screenFromHash, type Screen } from '../auth/permissions';
import { controlSectionFromHash, controlSectionModule, type ControlSection } from './control-sections';

export type NavGroup = 'Atendimento' | 'Cozinha' | 'Gestão' | 'Plataforma';

export interface NavItem {
  id: string;
  href: string;
  label: string;
  icon: LucideIcon;
  screen: Screen;
  group: NavGroup;
  /** Módulo opcional que precisa estar ligado no restaurante para o item aparecer. */
  module?: RestaurantModule;
  isActive: (hash: string) => boolean;
}

const controlItem = (section: ControlSection, label: string, icon: LucideIcon): NavItem => ({
  id: section,
  href: `#/controle/${section}`,
  label,
  icon,
  screen: 'controle',
  group: 'Gestão',
  module: controlSectionModule(section),
  isActive: (hash) => screenFromHash(hash) === 'controle' && controlSectionFromHash(hash) === section,
});

const ATTENDANT_SUB_ROUTES = ['#/atendente/enviados', '#/atendente/reservas'];

/** Fonte única do menu lateral: cada item é uma tela ou seção, na ordem em que aparece. */
export const NAV_ITEMS: readonly NavItem[] = [
  {
    id: 'novo-pedido',
    href: '#/atendente',
    label: 'Novo pedido',
    icon: ConciergeBell,
    screen: 'atendente',
    group: 'Atendimento',
    isActive: (hash) =>
      screenFromHash(hash) === 'atendente' && !ATTENDANT_SUB_ROUTES.some((route) => hash.startsWith(route)),
  },
  {
    id: 'enviados',
    href: '#/atendente/enviados',
    label: 'Pedidos enviados',
    icon: ClipboardList,
    screen: 'atendente',
    group: 'Atendimento',
    isActive: (hash) => hash.startsWith('#/atendente/enviados'),
  },
  {
    id: 'reservas',
    href: '#/atendente/reservas',
    label: 'Reservas',
    icon: CalendarClock,
    screen: 'atendente',
    group: 'Atendimento',
    isActive: (hash) => hash.startsWith('#/atendente/reservas'),
  },
  {
    id: 'cozinha',
    href: '#/cozinha',
    label: 'Cozinha',
    icon: ChefHat,
    screen: 'cozinha',
    group: 'Cozinha',
    isActive: (hash) => screenFromHash(hash) === 'cozinha',
  },
  controlItem('painel', 'Painel', LayoutDashboard),
  controlItem('financeiro', 'Financeiro', Wallet),
  controlItem('despesas', 'Despesas', Receipt),
  controlItem('cardapio', 'Cardápio', BookOpen),
  controlItem('adicionais', 'Adicionais', CirclePlus),
  controlItem('mesas', 'Mesas', LayoutGrid),
  controlItem('equipe', 'Equipe', Users),
  controlItem('historico', 'Histórico', History),
  {
    id: 'plataforma',
    href: '#/plataforma',
    label: 'Restaurantes',
    icon: Building2,
    screen: 'plataforma',
    group: 'Plataforma',
    isActive: (hash) => screenFromHash(hash) === 'plataforma',
  },
];

export interface NavSection {
  group: NavGroup;
  items: readonly NavItem[];
}

/** Itens que o papel acessa e cujo módulo está ligado, agrupados na ordem do menu. */
export const navSectionsFor = (role: Role, modules: RestaurantModules = NO_MODULES): NavSection[] => {
  const sections: NavSection[] = [];
  const visible = NAV_ITEMS.filter(
    (entry) => canAccess(role, entry.screen) && (entry.module === undefined || modules[entry.module]),
  );
  for (const item of visible) {
    const last = sections[sections.length - 1];
    if (last?.group === item.group) sections[sections.length - 1] = { group: item.group, items: [...last.items, item] };
    else sections.push({ group: item.group, items: [item] });
  }
  return sections;
};
