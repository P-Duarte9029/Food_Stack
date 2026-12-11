import type { RestaurantModules } from '@food-stack/shared';

/** Colunas do restaurante que dizem quais módulos opcionais estão ligados. */
export const modulesSelect = { financeEnabled: true, performanceEnabled: true } as const;

/** Única tradução das colunas de módulo para o objeto que a API e o cliente usam. */
export const toModules = (record: { financeEnabled: boolean; performanceEnabled: boolean }): RestaurantModules => ({
  finance: record.financeEnabled,
  performance: record.performanceEnabled,
});
