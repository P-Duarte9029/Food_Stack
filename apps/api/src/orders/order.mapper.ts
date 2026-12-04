import type { Order, OrderStatus } from '@food-stack/shared';

export interface OrderRecord {
  id: string;
  table: number | null;
  counterName?: string | null;
  status: OrderStatus;
  createdAt: Date;
  createdById?: string | null;
  notes?: string | null;
  createdBy?: { name: string } | null;
  advancedBy?: { name: string } | null;
  tableSession?: { customerName: string } | null;
  check?: { name: string } | null;
  items: ReadonlyArray<{
    menuItemId: string;
    name: string;
    size?: string | null;
    quantity: number;
    unitPriceCents?: number | null;
    ingredients?: string[];
    ingredientQuantities?: number[];
    freeAddonQuantity?: number;
    removedIngredients?: string[];
    addons?: ReadonlyArray<{
      addonId: string;
      name: string;
      unitPriceCents: number;
      quantity: number;
    }>;
  }>;
}

export const toOrder = (record: OrderRecord): Order => ({
  id: record.id,
  table: record.table,
  counterName: record.counterName ?? null,
  status: record.status,
  createdAt: record.createdAt.toISOString(),
  customerName:
    record.check?.name ?? record.tableSession?.customerName ?? record.counterName ?? null,
  createdById: record.createdById ?? null,
  createdByName: record.createdBy?.name ?? null,
  advancedByName: record.advancedBy?.name ?? null,
  notes: record.notes ?? null,
  items: record.items.map(
    ({
      menuItemId,
      name,
      size,
      quantity,
      unitPriceCents,
      ingredients,
      ingredientQuantities,
      removedIngredients,
      freeAddonQuantity,
      addons,
    }) => ({
    menuItemId,
    name,
    size: size ?? null,
    quantity,
    unitPriceCents: unitPriceCents ?? null,
    ingredients: ingredients ?? [],
    ingredientQuantities: ingredientQuantities ?? [],
    removedIngredients: removedIngredients ?? [],
    freeAddonQuantity: freeAddonQuantity ?? 0,
    addons: (addons ?? []).map(({ addonId, name, unitPriceCents, quantity }) => ({
      addonId,
      name,
      unitPriceCents,
      quantity,
    })),
  }),
  ),
});
