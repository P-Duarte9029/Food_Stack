import { orderItemUnitCents, orderTotalCents, type MenuItem, type Order } from '@food-stack/shared';

/** Intervalo semiaberto: inclui `from`, exclui `to`. */
export interface DateRange {
  from: Date;
  to: Date;
}

export type Granularity = 'day' | 'week' | 'month';

export interface SeriesPoint {
  label: string;
  cents: number;
}

export interface CategorySales {
  category: string;
  cents: number;
}

export interface ProductSales {
  name: string;
  quantity: number;
  cents: number;
}

export interface PeriodSummary {
  revenueCents: number;
  orders: number;
  /** Nulo quando nenhum pedido do período tem preço completo. */
  averageTicketCents: number | null;
  customers: number;
}

const FALLBACK_CATEGORY = 'Outros';
const HOURS_FLOOR = 11;
const HOURS_CEILING = 21;
const DAY_POINTS = 14;
const WEEK_POINTS = 8;
const MONTH_POINTS = 6;

const dayLabel = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'short' });

export const startOfDay = (date: Date): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

export const addDays = (date: Date, days: number): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

export const todayRange = (now: Date): DateRange => ({
  from: startOfDay(now),
  to: addDays(now, 1),
});

export const yesterdayRange = (now: Date): DateRange => ({
  from: addDays(now, -1),
  to: startOfDay(now),
});

export const monthToDateRange = (now: Date): DateRange => ({
  from: new Date(now.getFullYear(), now.getMonth(), 1),
  to: addDays(now, 1),
});

/** Mesmos dias corridos do mês anterior, para o comparativo não penalizar o mês em andamento. */
export const previousMonthSameSpanRange = (now: Date): DateRange => {
  const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth(), 1);
  const to = new Date(now.getFullYear(), now.getMonth() - 1, 1 + now.getDate());
  return { from, to: to.getTime() > monthEnd.getTime() ? monthEnd : to };
};

const inRange = (order: Pick<Order, 'createdAt'>, range: DateRange): boolean => {
  const time = new Date(order.createdAt).getTime();
  return time >= range.from.getTime() && time < range.to.getTime();
};

/**
 * Pedidos entregues no intervalo: é a base do faturamento. O pedido não guarda a hora da entrega,
 * então o instante considerado é o da criação.
 */
export const deliveredIn = (orders: readonly Order[], range: DateRange): Order[] =>
  orders.filter((order) => order.status === 'delivered' && inRange(order, range));

export const allDelivered = (orders: readonly Order[]): Order[] =>
  orders.filter((order) => order.status === 'delivered');

/** Pedido sem preço completo (pratos antigos) não soma ao faturamento. */
export const orderRevenueCents = (order: Pick<Order, 'items'>): number =>
  orderTotalCents(order.items) ?? 0;

const customerKey = (order: Pick<Order, 'customerName' | 'counterName'>): string | null => {
  const name = (order.customerName ?? order.counterName)?.trim().toLocaleLowerCase('pt-BR');
  return name ? name : null;
};

/** Resume pedidos já filtrados como entregues. Clientes = nomes distintos (comanda ou balcão). */
export const summarize = (delivered: readonly Order[]): PeriodSummary => {
  let revenueCents = 0;
  let pricedOrders = 0;
  const customers = new Set<string>();
  for (const order of delivered) {
    const total = orderTotalCents(order.items);
    if (total !== null) {
      revenueCents += total;
      pricedOrders += 1;
    }
    const key = customerKey(order);
    if (key) customers.add(key);
  }
  return {
    revenueCents,
    orders: delivered.length,
    averageTicketCents: pricedOrders > 0 ? Math.round(revenueCents / pricedOrders) : null,
    customers: customers.size,
  };
};

/**
 * Variação percentual com uma casa; nulo quando não há base de comparação. A base entra em módulo: sair de
 * um prejuízo de 50 para um lucro de 100 é uma melhora (+300%), não uma queda.
 */
export const percentChange = (current: number, previous: number): number | null =>
  previous === 0 ? null : Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;

export interface OpenOrdersSummary {
  total: number;
  inKitchen: number;
  ready: number;
}

export const openOrdersSummary = (orders: readonly Order[]): OpenOrdersSummary => {
  let inKitchen = 0;
  let ready = 0;
  for (const order of orders) {
    if (order.status === 'placed' || order.status === 'in_preparation') inKitchen += 1;
    else if (order.status === 'ready') ready += 1;
  }
  return { total: inKitchen + ready, inKitchen, ready };
};

export interface HourBucket {
  hour: number;
  cents: number;
}

/** Faturamento por hora cheia; a janela cobre 11h às 21h e se estende se houver venda fora dela. */
export const salesByHour = (delivered: readonly Order[]): HourBucket[] => {
  const byHour = new Map<number, number>();
  for (const order of delivered) {
    const hour = new Date(order.createdAt).getHours();
    byHour.set(hour, (byHour.get(hour) ?? 0) + orderRevenueCents(order));
  }
  const hours = [...byHour.keys()];
  const first = Math.min(HOURS_FLOOR, ...hours);
  const last = Math.max(HOURS_CEILING, ...hours);
  return Array.from({ length: last - first + 1 }, (_, index) => ({
    hour: first + index,
    cents: byHour.get(first + index) ?? 0,
  }));
};

const weekStart = (date: Date): Date => addDays(date, -((date.getDay() + 6) % 7));

const bucketRanges = (granularity: Granularity, now: Date): { label: string; range: DateRange }[] => {
  const today = startOfDay(now);
  if (granularity === 'day') {
    return Array.from({ length: DAY_POINTS }, (_, index) => {
      const from = addDays(today, index - (DAY_POINTS - 1));
      return { label: dayLabel.format(from), range: { from, to: addDays(from, 1) } };
    });
  }
  if (granularity === 'week') {
    const current = weekStart(today);
    return Array.from({ length: WEEK_POINTS }, (_, index) => {
      const from = addDays(current, (index - (WEEK_POINTS - 1)) * 7);
      return { label: dayLabel.format(from), range: { from, to: addDays(from, 7) } };
    });
  }
  return Array.from({ length: MONTH_POINTS }, (_, index) => {
    const from = new Date(today.getFullYear(), today.getMonth() - (MONTH_POINTS - 1 - index), 1);
    const to = new Date(from.getFullYear(), from.getMonth() + 1, 1);
    return { label: monthLabel.format(from).replace('.', ''), range: { from, to } };
  });
};

/** Faturamento por dia (14), semana (8, de segunda a domingo) ou mês (6), terminando no período atual. */
export const revenueSeries = (
  delivered: readonly Order[],
  granularity: Granularity,
  now: Date,
): SeriesPoint[] =>
  bucketRanges(granularity, now).map(({ label, range }) => ({
    label,
    cents: delivered.filter((order) => inRange(order, range)).reduce((sum, order) => sum + orderRevenueCents(order), 0),
  }));

/** Faturamento por categoria do cardápio atual; prato removido do cardápio cai em "Outros". */
export const salesByCategory = (
  delivered: readonly Order[],
  menu: readonly Pick<MenuItem, 'id' | 'category'>[],
): CategorySales[] => {
  const categoryOf = new Map(menu.map((item) => [item.id, item.category]));
  const totals = new Map<string, number>();
  for (const order of delivered) {
    for (const item of order.items) {
      const category = categoryOf.get(item.menuItemId) ?? FALLBACK_CATEGORY;
      const cents = item.quantity * (orderItemUnitCents(item) ?? 0);
      totals.set(category, (totals.get(category) ?? 0) + cents);
    }
  }
  return [...totals]
    .map(([category, cents]) => ({ category, cents }))
    .filter((entry) => entry.cents > 0)
    .sort((a, b) => b.cents - a.cents || a.category.localeCompare(b.category, 'pt-BR'));
};

/** Pratos mais vendidos por quantidade (tamanhos do mesmo prato somam juntos). */
export const topProducts = (delivered: readonly Order[], limit: number): ProductSales[] => {
  const totals = new Map<string, ProductSales>();
  for (const order of delivered) {
    for (const item of order.items) {
      const current = totals.get(item.name) ?? { name: item.name, quantity: 0, cents: 0 };
      current.quantity += item.quantity;
      current.cents += item.quantity * (orderItemUnitCents(item) ?? 0);
      totals.set(item.name, current);
    }
  }
  return [...totals.values()]
    .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name, 'pt-BR'))
    .slice(0, limit);
};
