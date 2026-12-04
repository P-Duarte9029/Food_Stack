import { orderItemUnitCents, type CreateOrderInput } from '@food-stack/shared';
import { generateUuid } from '../lib/uuid';
import type { MenuLine } from './order-lines';

/**
 * Uma unidade personalizada do pedido: um prato (e tamanho) com adicionais e ingredientes
 * retirados. Cada unidade é montada à parte; o servidor junta as idênticas numa linha só.
 */
export interface CustomUnit {
  id: string;
  line: MenuLine;
  addons: ReadonlyArray<{ addonId: string; name: string; unitPriceCents: number; quantity: number }>;
  removedIngredients: readonly string[];
}

/** Unidade nova do prato, sem adicionais nem remoções. */
export const newUnit = (line: MenuLine): CustomUnit => ({
  id: generateUuid(),
  line,
  addons: [],
  removedIngredients: [],
});

/** Preço da unidade (prato mais adicionais); nulo se o prato não tem preço. */
export const customUnitCents = (unit: Pick<CustomUnit, 'line' | 'addons'>): number | null =>
  orderItemUnitCents({
    unitPriceCents: unit.line.priceCents,
    freeAddonQuantity: unit.line.freeAddonQuantity,
    addons: unit.addons,
  });

/** Item enviado ao servidor: só ids e quantidades; nome e preço dos adicionais vêm do catálogo. */
export const toOrderItem = (unit: CustomUnit): CreateOrderInput['items'][number] => ({
  menuItemId: unit.line.menuItemId,
  name: unit.line.name,
  size: unit.line.size,
  quantity: 1,
  addons: unit.addons.map(({ addonId, quantity }) => ({ addonId, quantity })),
  removedIngredients: [...unit.removedIngredients],
});

/** Só vale como personalizada a unidade que tem ao menos um adicional ou uma remoção. */
export const isCustomized = (unit: Pick<CustomUnit, 'addons' | 'removedIngredients'>): boolean =>
  unit.addons.length > 0 || unit.removedIngredients.length > 0;
