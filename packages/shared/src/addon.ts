import { z } from 'zod';
import { priceCentsSchema } from './menu';

export const ADDON_NAME_MAX_LENGTH = 40;
export const MAX_ADDON_MENU_ITEMS = 500;

/** Adicional do catálogo do restaurante (ex.: "Bacon extra"): vale para os pratos liberados, ou para todos se nenhum foi marcado. */
export const createAddonInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Informe o nome do adicional')
    .max(ADDON_NAME_MAX_LENGTH, `Máximo de ${ADDON_NAME_MAX_LENGTH} caracteres`),
  // Valor somado ao preço do item, por unidade do adicional.
  priceCents: priceCentsSchema,
  // Pratos em que o adicional pode entrar; vazio = qualquer prato (adicionais antigos, sem backfill).
  menuItemIds: z
    .array(z.string().min(1))
    .max(MAX_ADDON_MENU_ITEMS)
    .transform((ids) => [...new Set(ids)])
    .default([]),
});
export type CreateAddonInput = z.infer<typeof createAddonInputSchema>;

export const addonSchema = createAddonInputSchema.extend({
  id: z.string().min(1),
});
export type Addon = z.infer<typeof addonSchema>;

/** Regra única de "este adicional pode entrar neste prato?": lista vazia libera todos. */
export const addonAppliesToDish = (addon: { menuItemIds: readonly string[] }, menuItemId: string): boolean =>
  addon.menuItemIds.length === 0 || addon.menuItemIds.includes(menuItemId);
