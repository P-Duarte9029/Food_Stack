import { orderTotalCents, type Order, type UserSummary } from '@food-stack/shared';
import { orderDayKey } from '../orders/history-period';

type Person = Pick<UserSummary, 'id' | 'name' | 'active'>;

export interface WaiterRow extends Person {
  /** Mesas e balcões atendidos: uma mesa conta uma vez, por mais pedidos que a pessoa lance nela. */
  attendances: number;
  /** Soma dos pedidos entregues que a pessoa lançou (pedido sem preço completo não soma). */
  revenueCents: number;
}

export interface CookRow extends Person {
  /** Pedidos que a pessoa levou até "pronto". */
  orders: number;
  /** Pratos desses pedidos (soma das quantidades). */
  dishes: number;
}

export type WaiterMetric = 'attendances' | 'revenue';

const byName = (a: Person, b: Person): number => a.name.localeCompare(b.name, 'pt-BR');

/**
 * O que identifica um atendimento: a sessão da mesa; cada pedido de balcão é um atendimento. Pedido de mesa
 * antigo, sem sessão, conta uma vez por mesa e dia.
 */
const attendanceKey = (order: Order): string => {
  if (order.table === null) return `balcao:${order.id}`;
  if (order.tableSessionId) return `mesa:${order.tableSessionId}`;
  return `mesa-antiga:${order.table}:${orderDayKey(order)}`;
};

/**
 * Ranking de atendentes sobre os pedidos já filtrados por período e horário. Aparecem os atendentes ativos (mesmo
 * sem movimento, com zero) e os inativos que tiveram movimento. Ordena pela métrica escolhida e desempata pela outra.
 */
export const waiterPerformance = (
  orders: readonly Order[],
  staff: readonly UserSummary[],
  metric: WaiterMetric,
): WaiterRow[] => {
  const totals = new Map<string, { keys: Set<string>; revenueCents: number }>();
  for (const order of orders) {
    if (order.createdById === null) continue;
    const entry = totals.get(order.createdById) ?? { keys: new Set<string>(), revenueCents: 0 };
    entry.keys.add(attendanceKey(order));
    if (order.status === 'delivered') entry.revenueCents += orderTotalCents(order.items) ?? 0;
    totals.set(order.createdById, entry);
  }

  const rows = staff
    .filter((member) => member.role === 'waiter')
    .map((member): WaiterRow => {
      const entry = totals.get(member.id);
      return {
        id: member.id,
        name: member.name,
        active: member.active,
        attendances: entry?.keys.size ?? 0,
        revenueCents: entry?.revenueCents ?? 0,
      };
    })
    .filter((row) => row.active || row.attendances > 0);

  const [main, other] = metric === 'attendances' ? (['attendances', 'revenueCents'] as const) : (['revenueCents', 'attendances'] as const);
  return rows.sort((a, b) => b[main] - a[main] || b[other] - a[other] || byName(a, b));
};

/**
 * Ranking de cozinheiros: pedidos e pratos que cada um levou até "pronto". O sistema guarda só quem deu o último
 * avanço do pedido, então o pedido conta para quem o terminou. Ordena por pratos, depois por pedidos.
 */
export const cookPerformance = (orders: readonly Order[], staff: readonly UserSummary[]): CookRow[] => {
  const totals = new Map<string, { orders: number; dishes: number }>();
  for (const order of orders) {
    if (order.advancedById === null || (order.status !== 'ready' && order.status !== 'delivered')) continue;
    const entry = totals.get(order.advancedById) ?? { orders: 0, dishes: 0 };
    entry.orders += 1;
    entry.dishes += order.items.reduce((sum, item) => sum + item.quantity, 0);
    totals.set(order.advancedById, entry);
  }

  return staff
    .filter((member) => member.role === 'cook')
    .map((member): CookRow => ({
      id: member.id,
      name: member.name,
      active: member.active,
      orders: totals.get(member.id)?.orders ?? 0,
      dishes: totals.get(member.id)?.dishes ?? 0,
    }))
    .filter((row) => row.active || row.orders > 0)
    .sort((a, b) => b.dishes - a.dishes || b.orders - a.orders || byName(a, b));
};
