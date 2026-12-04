import { BadRequestException } from '@nestjs/common';
import {
  MAX_ADDON_QUANTITY,
  addonAppliesToDish,
  sameName,
  type DishIngredient,
  type OrderItemAddon,
} from '@food-stack/shared';

export interface CatalogAddon {
  id: string;
  name: string;
  priceCents: number;
  menuItemIds: readonly string[];
}

export interface ResolvedAddon {
  addonId: string;
  name: string;
  unitPriceCents: number;
  quantity: number;
}

/** Adicionais do pedido resolvidos pelo catálogo: nome e preço vêm sempre do servidor. */
export function resolveAddons(
  requested: readonly Pick<OrderItemAddon, 'addonId' | 'quantity'>[] | undefined,
  catalog: ReadonlyMap<string, CatalogAddon>,
  menuItemId: string,
): ResolvedAddon[] {
  const byId = new Map<string, ResolvedAddon>();
  for (const { addonId, quantity } of requested ?? []) {
    const addon = catalog.get(addonId);
    if (!addon) throw new BadRequestException('Adicional inexistente');
    if (!addonAppliesToDish(addon, menuItemId)) {
      throw new BadRequestException(`O adicional ${addon.name} não vale para este prato`);
    }
    const current = byId.get(addonId);
    const total = (current?.quantity ?? 0) + quantity;
    if (total > MAX_ADDON_QUANTITY) {
      throw new BadRequestException(`Máximo de ${MAX_ADDON_QUANTITY} unidades por adicional`);
    }
    byId.set(addonId, {
      addonId,
      name: addon.name,
      unitPriceCents: addon.priceCents,
      quantity: total,
    });
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

/**
 * Ingredientes retirados, na grafia do prato e na ordem dele. Repetir o nome tira mais de uma
 * unidade (2x Queijo = ["Queijo", "Queijo"]), até a quantidade que o prato leva.
 */
export function resolveRemovedIngredients(
  requested: readonly string[] | undefined,
  dishIngredients: readonly DishIngredient[],
): string[] {
  const wanted = requested ?? [];
  for (const name of wanted) {
    if (!dishIngredients.some((ingredient) => sameName(ingredient.name, name))) {
      throw new BadRequestException('Ingrediente inexistente neste prato');
    }
  }
  return dishIngredients.flatMap(({ name, quantity }) => {
    const count = wanted.filter((entry) => sameName(entry, name)).length;
    if (count > quantity) {
      throw new BadRequestException(`O prato leva só ${quantity} de ${name}`);
    }
    return Array<string>(count).fill(name);
  });
}

/** Itens iguais (mesma personalização) viram uma linha só, com as quantidades somadas. */
export const customizationKey = (
  addons: readonly ResolvedAddon[],
  removedIngredients: readonly string[],
): string =>
  `${addons.map((addon) => `${addon.addonId}:${addon.quantity}`).join(',')}|${removedIngredients.join(',')}`;
