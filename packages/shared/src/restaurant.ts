import { z } from 'zod';
import { tablesCountSchema } from './menu';

/** Entrada do gerente: só o que ele pode alterar. Os módulos quem liga é o super admin. */
export const restaurantSettingsSchema = z.object({
  tablesCount: tablesCountSchema,
});
export type RestaurantSettings = z.infer<typeof restaurantSettingsSchema>;

/** Módulos opcionais do restaurante. Ausente (restaurante antigo, cache antigo) vale desligado. */
export const restaurantModulesSchema = z.object({
  finance: z.boolean().default(false),
  performance: z.boolean().default(false),
});
export type RestaurantModules = z.infer<typeof restaurantModulesSchema>;
export type RestaurantModule = keyof RestaurantModules;

export const NO_MODULES: RestaurantModules = { finance: false, performance: false };

/** Configurações como o cliente as lê (e como o servidor as publica no tempo real). */
export const restaurantSettingsViewSchema = restaurantSettingsSchema.extend({
  modules: restaurantModulesSchema.default(NO_MODULES),
});
export type RestaurantSettingsView = z.infer<typeof restaurantSettingsViewSchema>;
