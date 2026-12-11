import type { RestaurantModule, RestaurantModules } from '@food-stack/shared';

export type ControlSection =
  | 'painel'
  | 'financeiro'
  | 'despesas'
  | 'cardapio'
  | 'adicionais'
  | 'mesas'
  | 'equipe'
  | 'historico';

export const controlSectionFromHash = (hash: string): ControlSection => {
  if (hash.startsWith('#/controle/financeiro')) return 'financeiro';
  if (hash.startsWith('#/controle/despesas')) return 'despesas';
  if (hash.startsWith('#/controle/cardapio')) return 'cardapio';
  if (hash.startsWith('#/controle/adicionais')) return 'adicionais';
  if (hash.startsWith('#/controle/mesas')) return 'mesas';
  if (hash.startsWith('#/controle/equipe')) return 'equipe';
  if (hash.startsWith('#/controle/historico')) return 'historico';
  return 'painel';
};

export type TeamTab = 'membros' | 'performance';

/** A seção Equipe tem duas abas: a lista de membros (padrão) e a performance. */
export const teamTabFromHash = (hash: string): TeamTab =>
  hash.startsWith('#/controle/equipe/performance') ? 'performance' : 'membros';

/** A aba de performance só existe com o módulo Performance ligado; a lista de membros é sempre visível. */
export const isTeamTabEnabled = (tab: TeamTab, modules: RestaurantModules): boolean =>
  tab === 'membros' || modules.performance;

/** Seção que só existe com um módulo opcional ligado no restaurante. */
const SECTION_MODULE: Partial<Record<ControlSection, RestaurantModule>> = {
  financeiro: 'finance',
  despesas: 'finance',
};

export const controlSectionModule = (section: ControlSection): RestaurantModule | undefined =>
  SECTION_MODULE[section];

export const isControlSectionEnabled = (section: ControlSection, modules: RestaurantModules): boolean => {
  const module = SECTION_MODULE[section];
  return module === undefined || modules[module];
};
