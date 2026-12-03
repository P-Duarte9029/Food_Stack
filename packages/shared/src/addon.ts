import { z } from 'zod';
import { priceCentsSchema } from './menu';

export const ADDON_NAME_MAX_LENGTH = 40;

/** Adicional do catálogo do restaurante (ex.: "Bacon extra"): vale para qualquer prato. */
export const createAddonInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Informe o nome do adicional')
    .max(ADDON_NAME_MAX_LENGTH, `Máximo de ${ADDON_NAME_MAX_LENGTH} caracteres`),
  // Valor somado ao preço do item, por unidade do adicional.
  priceCents: priceCentsSchema,
});
export type CreateAddonInput = z.infer<typeof createAddonInputSchema>;

export const addonSchema = createAddonInputSchema.extend({
  id: z.string().min(1),
});
export type Addon = z.infer<typeof addonSchema>;
