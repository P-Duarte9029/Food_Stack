import { z } from 'zod';

export const orderStatusSchema = z.enum(['placed', 'in_preparation', 'ready', 'delivered']);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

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
});
export type OrderItem = z.infer<typeof orderItemSchema>;

/** Texto do item para telas: "Batata frita (Grande)" ou só o nome. */
export const orderItemLabel = (item: Pick<OrderItem, 'name' | 'size'>): string =>
  item.size ? `${item.name} (${item.size})` : item.name;

/** Total do pedido em centavos; nulo se algum item não tem preço (total incompleto). */
export const orderTotalCents = (
  items: readonly Pick<OrderItem, 'quantity' | 'unitPriceCents'>[],
): number | null => {
  let total = 0;
  for (const { quantity, unitPriceCents } of items) {
    if (unitPriceCents == null) return null;
    total += quantity * unitPriceCents;
  }
  return total;
};

export const ORDER_NOTES_MAX_LENGTH = 200;

export const createOrderInputSchema = z.object({
  // Gerado no cliente: torna o reenvio de pedidos da fila offline idempotente.
  id: z.string().uuid().optional(),
  table: z.number().int().positive(),
  // Sem ele, o servidor usa a mesa aberta; clientes antigos continuam funcionando.
  tableSessionId: z.string().uuid().optional(),
  // Comanda do pedido. Sem ela, vale a única comanda aberta da mesa.
  checkId: z.string().uuid().optional(),
  items: z.array(orderItemSchema).min(1),
  // Observação para a cozinha; ausente ou vazia = sem observação.
  notes: z.string().trim().max(ORDER_NOTES_MAX_LENGTH).nullish(),
});
export type CreateOrderInput = z.infer<typeof createOrderInputSchema>;

export const orderSchema = createOrderInputSchema.extend({
  id: z.string().min(1),
  status: orderStatusSchema,
  // Nome da comanda (ou de quem abriu a mesa). Pedidos antigos não têm cliente.
  customerName: z.string().nullable().default(null),
  // Atendente que criou o pedido; nulo nos pedidos anteriores a este registro.
  createdById: z.string().nullable().default(null),
  createdByName: z.string().nullable().default(null),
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
