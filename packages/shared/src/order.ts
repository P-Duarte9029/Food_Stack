import { z } from 'zod';
import { paymentMethodSchema } from './payment';
import { dishIngredients, ingredientLabel, sameName, type DishIngredient } from './menu';

export const orderStatusSchema = z.enum(['placed', 'in_preparation', 'ready', 'delivered']);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

export const MAX_ADDON_QUANTITY = 9;

export const orderItemAddonSchema = z.object({
  addonId: z.string().min(1),
  quantity: z.number().int().min(1).max(MAX_ADDON_QUANTITY),
  // Nome e preço da época: preenchidos pelo servidor a partir do catálogo (o que o cliente
  // enviar é ignorado).
  name: z.string().min(1).optional(),
  unitPriceCents: z.number().int().nonnegative().optional(),
});
export type OrderItemAddon = z.infer<typeof orderItemAddonSchema>;

export const orderItemSchema = z.object({
  menuItemId: z.string().min(1),
  name: z.string().min(1),
  // Tamanho escolhido; ausente em pratos sem tamanhos e em pedidos antigos.
  size: z.string().min(1).nullish(),
  quantity: z.number().int().positive(),
  // Preço unitário da época, resolvido pelo servidor a partir do cardápio (o que o cliente
  // enviar é ignorado). Nulo em pratos sem preço e em pedidos antigos.
  unitPriceCents: z.number().int().nonnegative().nullish(),
  // Ingredientes da época, copiados do cardápio pelo servidor (o que o cliente enviar é
  // ignorado). Ausentes em pedidos antigos.
  ingredients: z.array(z.string().min(1)).optional(),
  // Personalização de uma ou mais unidades idênticas: adicionais (opcionais, com quantidade) e
  // ingredientes retirados (do prato). Ausentes em pedidos antigos.
  addons: z.array(orderItemAddonSchema).optional(),
  removedIngredients: z.array(z.string().min(1)).optional(),
  // Quantidade de cada ingrediente da época, na ordem de `ingredients` (gravada pelo servidor).
  ingredientQuantities: z.array(z.number().int().min(1)).optional(),
  // Adicionais sem cobrança por unidade do prato na época (gravada pelo servidor); ausente = 0.
  freeAddonQuantity: z.number().int().min(0).optional(),
});
export type OrderItem = z.infer<typeof orderItemSchema>;

/** Texto do item para telas: "Batata frita (Grande)" ou só o nome. */
export const orderItemLabel = (item: Pick<OrderItem, 'name' | 'size'>): string =>
  item.size ? `${item.name} (${item.size})` : item.name;

interface PricedUnit {
  unitPriceCents?: number | null;
  freeAddonQuantity?: number | null;
  addons?: readonly { quantity: number; unitPriceCents?: number | null }[];
}

/**
 * Valor cobrado pelos adicionais de uma unidade do prato. As primeiras `freeQuantity` unidades de
 * adicional não são cobradas, começando pelas mais caras (a favor do cliente). Nulo se algum
 * adicional não tem preço.
 */
export const addonsChargedCents = (
  addons: PricedUnit['addons'],
  freeQuantity: number | null | undefined,
): number | null => {
  let free = freeQuantity ?? 0;
  let total = 0;
  const byPriceDesc = [...(addons ?? [])].sort((a, b) => (b.unitPriceCents ?? 0) - (a.unitPriceCents ?? 0));
  for (const addon of byPriceDesc) {
    if (addon.unitPriceCents == null) return null;
    total += Math.max(0, addon.quantity - free) * addon.unitPriceCents;
    free = Math.max(0, free - addon.quantity);
  }
  return total;
};

/** Preço de uma unidade do item: prato mais adicionais cobrados; nulo se o prato ou um adicional não tem preço. */
export const orderItemUnitCents = (item: PricedUnit): number | null => {
  if (item.unitPriceCents == null) return null;
  const addons = addonsChargedCents(item.addons, item.freeAddonQuantity);
  return addons === null ? null : item.unitPriceCents + addons;
};

/** Total do pedido em centavos; nulo se algum item não tem preço (total incompleto). */
export const orderTotalCents = (
  items: readonly (PricedUnit & { quantity: number })[],
): number | null => {
  let total = 0;
  for (const item of items) {
    const unit = orderItemUnitCents(item);
    if (unit === null) return null;
    total += item.quantity * unit;
  }
  return total;
};

interface Customization {
  addons?: readonly { name?: string; quantity: number }[];
  removedIngredients?: readonly string[];
}

/** Adicionais do item: ["2x Bacon extra", "Queijo extra"]. */
export const orderItemAdditions = (item: Customization): string[] =>
  (item.addons ?? []).map(
    (addon) => `${addon.quantity > 1 ? `${addon.quantity}x ` : ''}${addon.name ?? 'Adicional'}`,
  );

/** Remoções por ingrediente: repetir o nome tira mais de uma unidade dele. */
const groupRemovals = (names: readonly string[] = []): DishIngredient[] => {
  const groups: DishIngredient[] = [];
  for (const name of names) {
    const group = groups.find((entry) => sameName(entry.name, name));
    if (group) group.quantity += 1;
    else groups.push({ name, quantity: 1 });
  }
  return groups;
};

/** Ingredientes que o cliente pediu para tirar do item, com a quantidade: ["2x Queijo", "Cebola"]. */
export const orderItemRemovals = (item: Customization): string[] =>
  groupRemovals(item.removedIngredients).map(ingredientLabel);

/** Ingredientes do prato que seguem no item, com a quantidade que sobra depois das remoções. */
export const orderItemKeptIngredients = (item: {
  ingredients?: readonly string[];
  ingredientQuantities?: readonly number[];
  removedIngredients?: readonly string[];
}): string[] => {
  const removals = groupRemovals(item.removedIngredients);
  return dishIngredients(item).flatMap(({ name, quantity }) => {
    const removed = removals.find((entry) => sameName(entry.name, name))?.quantity ?? 0;
    const kept = quantity - removed;
    return kept > 0 ? [ingredientLabel({ name, quantity: kept })] : [];
  });
};

/** Personalização do item para as telas: ["+ 2x Bacon extra", "Sem cebola"]. */
export const orderItemExtras = (item: Customization): string[] => [
  ...orderItemAdditions(item).map((addition) => `+ ${addition}`),
  ...orderItemRemovals(item).map((ingredient) => `Sem ${ingredient}`),
];

/** O item tem ao menos um adicional ou uma remoção. */
export const orderItemIsCustomized = (item: Customization): boolean =>
  (item.addons?.length ?? 0) > 0 || (item.removedIngredients?.length ?? 0) > 0;

/** Item em uma linha de texto: "Batata frita (Grande) (+ Bacon extra; Sem sal)". */
export const orderItemDescription = (
  item: Pick<OrderItem, 'name' | 'size'> & Parameters<typeof orderItemExtras>[0],
): string => {
  const extras = orderItemExtras(item);
  return extras.length > 0 ? `${orderItemLabel(item)} (${extras.join('; ')})` : orderItemLabel(item);
};

export const ORDER_NOTES_MAX_LENGTH = 200;

export const COUNTER_NAME_MAX_LENGTH = 40;

const orderInputShape = z.object({
  // Gerado no cliente: torna o reenvio de pedidos da fila offline idempotente.
  id: z.string().uuid().optional(),
  // Pedido de mesa. Pedido de balcão não tem mesa: traz `counterName` no lugar.
  table: z.number().int().positive().optional(),
  // Nome do cliente do pedido de balcão (retirada, sem mesa).
  counterName: z.string().trim().min(1).max(COUNTER_NAME_MAX_LENGTH).optional(),
  // Sem ele, o servidor usa a mesa aberta; clientes antigos continuam funcionando.
  tableSessionId: z.string().uuid().optional(),
  // Comanda do pedido. Sem ela, vale a única comanda aberta da mesa.
  checkId: z.string().uuid().optional(),
  items: z.array(orderItemSchema).min(1),
  // Observação para a cozinha; ausente ou vazia = sem observação.
  notes: z.string().trim().max(ORDER_NOTES_MAX_LENGTH).nullish(),
});

// Ou é pedido de mesa (com mesa aberta e comanda) ou de balcão (só o nome do cliente).
export const createOrderInputSchema = orderInputShape.refine(
  (input) =>
    input.counterName === undefined
      ? input.table !== undefined
      : input.table === undefined && input.tableSessionId === undefined && input.checkId === undefined,
  { message: 'Informe a mesa ou, para retirada no balcão, só o nome do cliente' },
);
export type CreateOrderInput = z.infer<typeof createOrderInputSchema>;

export const orderSchema = orderInputShape.extend({
  id: z.string().min(1),
  // Nulo nos pedidos de balcão.
  table: z.number().int().positive().nullable().default(null),
  counterName: z.string().nullable().default(null),
  status: orderStatusSchema,
  // Nome da comanda (ou de quem abriu a mesa). Pedidos antigos não têm cliente.
  customerName: z.string().nullable().default(null),
  // Atendente que criou o pedido; nulo nos pedidos anteriores a este registro.
  createdById: z.string().nullable().default(null),
  createdByName: z.string().nullable().default(null),
  // Quem fez o último avanço de status na cozinha; nulo antes do primeiro avanço e nos pedidos antigos.
  advancedById: z.string().nullable().default(null),
  advancedByName: z.string().nullable().default(null),
  // Como a conta foi paga, para o histórico. Vazio em pedido de balcão, em mesa ainda aberta e nas contas
  // fechadas antes do registro de pagamento. `paymentScope` diz se o pagamento foi da comanda ou da mesa.
  payments: z.array(z.object({ method: paymentMethodSchema, amountCents: z.number().int().positive() })).default([]),
  paymentScope: z.enum(['check', 'table']).nullable().default(null),
  createdAt: z.string().datetime(),
});
export type Order = z.infer<typeof orderSchema>;

// Avanço feito pela cozinha: termina em "pronto". A entrega é uma ação própria do atendente.
const nextStatusByStatus: Record<OrderStatus, OrderStatus | null> = {
  placed: 'in_preparation',
  in_preparation: 'ready',
  ready: null,
  delivered: null,
};

export const nextOrderStatus = (status: OrderStatus): OrderStatus | null =>
  nextStatusByStatus[status];

/** Onde o pedido é atendido: "Mesa 3" ou "Balcão". */
export const orderPlaceLabel = (order: { table?: number | null }): string =>
  order.table ? `Mesa ${order.table}` : 'Balcão';

