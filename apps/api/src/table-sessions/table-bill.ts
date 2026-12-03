import type { BillCheck, BillItem, OrderStatus, TableBill } from '@food-stack/shared';

export interface BillOrder {
  checkId: string | null;
  status: OrderStatus;
  items: ReadonlyArray<BillItem>;
}

export interface BillGroup {
  checkId: string | null;
  name: string;
}

const lineKey = (item: BillItem): string =>
  `${item.menuItemId}|${item.size ?? ''}|${item.unitPriceCents ?? 'sem-preco'}`;

const byNameThenSize = (a: BillItem, b: BillItem): number =>
  a.name.localeCompare(b.name, 'pt-BR') || (a.size ?? '').localeCompare(b.size ?? '', 'pt-BR');

function billCheck(group: BillGroup, orders: readonly BillOrder[]): BillCheck {
  const lines = new Map<string, BillItem>();
  for (const order of orders) {
    for (const item of order.items) {
      const key = lineKey(item);
      const line = lines.get(key);
      if (line) line.quantity += item.quantity;
      else lines.set(key, { ...item });
    }
  }
  const items = [...lines.values()].sort(byNameThenSize);
  return {
    checkId: group.checkId,
    name: group.name,
    items,
    totalCents: items.reduce((sum, item) => sum + item.quantity * (item.unitPriceCents ?? 0), 0),
    hasUnpricedItems: items.some((item) => item.unitPriceCents === null),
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
