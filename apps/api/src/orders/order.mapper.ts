import type { Order, OrderStatus, PaymentMethod } from '@food-stack/shared';

interface PaymentRecord {
  checkId: string | null;
  method: PaymentMethod;
  amountCents: number;
}

/**
 * Pagamento do pedido: o da comanda dele; se a comanda não foi paga à parte (ou o pedido é de antes das
 * comandas), o da mesa inteira. Vazio enquanto não houver pagamento registrado.
 */
export function orderPayments(
  checkId: string | null | undefined,
  payments: readonly PaymentRecord[],
): Pick<Order, 'payments' | 'paymentScope'> {
  const ofCheck = checkId ? payments.filter((payment) => payment.checkId === checkId) : [];
  const lines = ofCheck.length > 0 ? ofCheck : payments.filter((payment) => payment.checkId === null);
  return {
    payments: lines.map(({ method, amountCents }) => ({ method, amountCents })),
    paymentScope: lines.length === 0 ? null : ofCheck.length > 0 ? 'check' : 'table',
  };
}

export interface OrderRecord {
  id: string;
  table: number | null;
  counterName?: string | null;
  status: OrderStatus;
  createdAt: Date;
  createdById?: string | null;
  advancedById?: string | null;
  tableSessionId?: string | null;
  notes?: string | null;
  createdBy?: { name: string } | null;
  advancedBy?: { name: string } | null;
  checkId?: string | null;
  tableSession?: { customerName: string; payments?: readonly PaymentRecord[] } | null;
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
  advancedById: record.advancedById ?? null,
  advancedByName: record.advancedBy?.name ?? null,
  ...(record.tableSessionId ? { tableSessionId: record.tableSessionId } : {}),
  ...orderPayments(record.checkId, record.tableSession?.payments ?? []),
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
