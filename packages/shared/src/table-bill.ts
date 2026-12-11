import { z } from 'zod';
import { orderItemAddonSchema } from './order';

export const billItemSchema = z.object({
  menuItemId: z.string().min(1),
  name: z.string().min(1),
  size: z.string().min(1).nullable(),
  quantity: z.number().int().positive(),
  // Preço da época; nulo em pratos sem preço e em pedidos antigos.
  unitPriceCents: z.number().int().nonnegative().nullable(),
  // Adicionais sem cobrança por unidade do prato na época; 0 em pedidos antigos.
  freeAddonQuantity: z.number().int().nonnegative().default(0),
  // Personalização do item (adicionais do catálogo e ingredientes retirados); vazia em pedidos antigos.
  addons: z
    .array(orderItemAddonSchema.required({ name: true, unitPriceCents: true }))
    .default([]),
  removedIngredients: z.array(z.string().min(1)).default([]),
});
export type BillItem = z.infer<typeof billItemSchema>;

/** Consumo de uma comanda. `totalCents` soma só os itens com preço (parcial se `hasUnpricedItems`). */
export const billCheckSchema = z.object({
  // Nulo no consumo de pedidos anteriores às comandas (agrupado sob o nome de quem abriu a mesa).
  checkId: z.string().min(1).nullable(),
  name: z.string().min(1),
  items: z.array(billItemSchema),
  totalCents: z.number().int().nonnegative(),
  hasUnpricedItems: z.boolean(),
});
export type BillCheck = z.infer<typeof billCheckSchema>;

/** Consumo da mesa, ou de uma só comanda, calculado pelo servidor antes de fechar. */
export const tableBillSchema = z.object({
  sessionId: z.string().min(1),
  table: z.number().int().positive(),
  checks: z.array(billCheckSchema),
  totalCents: z.number().int().nonnegative(),
  hasUnpricedItems: z.boolean(),
  // Pedidos do consumo que ainda não foram entregues.
  undeliveredOrders: z.number().int().nonnegative(),
  // Quanto falta pagar ao fechar, calculado pelo servidor: comandas ainda abertas (as já fechadas foram
  // pagas). Ausente em respostas de servidores antigos; aí vale `totalCents`.
  dueCents: z.number().int().nonnegative().optional(),
});
export type TableBill = z.infer<typeof tableBillSchema>;

/** Valor a pagar ao fechar: o que o servidor calculou ou, em resposta antiga, o total do consumo. */
export const billDueCents = (bill: Pick<TableBill, 'totalCents' | 'dueCents'>): number =>
  bill.dueCents ?? bill.totalCents;
