import {
  orderItemUnitCents,
  type BillCheck,
  type BillItem,
  type OrderStatus,
  type TableBill,
} from '@food-stack/shared';

export interface BillOrder {
  checkId: string | null;
  status: OrderStatus;
  items: ReadonlyArray<BillItem>;
}

export interface BillGroup {
  checkId: string | null;
  name: string;
}

// Mesmo prato, tamanho, preço e personalização viram uma linha só.
const lineKey = (item: BillItem): string =>
  [
    item.menuItemId,
    item.size ?? '',
    item.unitPriceCents ?? 'sem-preco',
    item.freeAddonQuantity,
    item.addons.map((addon) => `${addon.addonId}:${addon.quantity}:${addon.unitPriceCents}`).join(','),
    item.removedIngredients.join(','),
  ].join('|');

const byNameThenSize = (a: BillItem, b: BillItem): number =>
  a.name.localeCompare(b.name, 'pt-BR') || (a.size ?? '').localeCompare(b.size ?? '', 'pt-BR');

function billCheck(group: BillGroup, orders: readonly BillOrder[]): BillCheck {
  const lines = new Map<string, BillItem>();
  for (const order of orders) {
    for (const item of order.items) {
      const key = lineKey(item);
      const line = lines.get(key);
      if (line) line.quantity += item.quantity;
      else lines.set(key, { ...item, addons: [...item.addons], removedIngredients: [...item.removedIngredients] });
    }
  }
  const items = [...lines.values()].sort(byNameThenSize);
  return {
    checkId: group.checkId,
    name: group.name,
    items,
    totalCents: items.reduce((sum, item) => sum + item.quantity * (orderItemUnitCents(item) ?? 0), 0),
    hasUnpricedItems: items.some((item) => orderItemUnitCents(item) === null),
  };
}

/** Agrupa o consumo por comanda: um item por prato, tamanho e preço, com quantidades somadas. */
export function buildTableBill(
  session: { id: string; table: number },
  groups: readonly BillGroup[],
  orders: readonly BillOrder[],
): TableBill {
  const checks = groups.map((group) =>
    billCheck(
      group,
      orders.filter((order) => order.checkId === group.checkId),
    ),
  );
  return {
    sessionId: session.id,
    table: session.table,
    checks,
    totalCents: checks.reduce((sum, check) => sum + check.totalCents, 0),
    hasUnpricedItems: checks.some((check) => check.hasUnpricedItems),
    undeliveredOrders: orders.filter((order) => order.status !== 'delivered').length,
  };
}

/**
 * Quanto falta pagar ao fechar. `bill` traz todas as comandas da mesa (não só a que está sendo fechada).
 * - Fechar uma comanda: só ela; as outras seguem abertas e serão pagas quando fecharem.
 * - Fechar a última comanda aberta, ou a mesa inteira: as comandas ainda abertas mais os pedidos de antes
 *   das comandas (sem comanda), que só fecham com a mesa. As comandas já fechadas foram pagas.
 */
export function amountDueCents(
  bill: Pick<TableBill, 'checks'>,
  openCheckIds: readonly string[],
  checkId?: string,
): number {
  const isLastOpenCheck = checkId !== undefined && openCheckIds.length === 1 && openCheckIds[0] === checkId;
  const counted: ReadonlyArray<string | null> =
    checkId === undefined ? [...openCheckIds, null] : isLastOpenCheck ? [checkId, null] : [checkId];
  return bill.checks
    .filter((check) => counted.includes(check.checkId))
    .reduce((sum, check) => sum + check.totalCents, 0);
}
