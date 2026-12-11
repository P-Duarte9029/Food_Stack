import { addonAppliesToDish, expectedCashCents, MAX_FEE_BPS, orderTotalCents } from '@food-stack/shared';
import { describe, expect, it } from 'vitest';
import { buildDemoDataset, DEMO_OPEN_TABLES, DEMO_RESTAURANT_ID } from './demo-data';

const NOW = Date.UTC(2026, 11, 11, 18, 0, 0); // 15:00 em São Paulo
const data = buildDemoDataset({ now: NOW, passwordHash: 'hash' });

const ms = (value: Date | string | undefined): number => {
  if (value === undefined) throw new Error('data ausente');
  return value instanceof Date ? value.getTime() : Date.parse(value);
};

const monthOf = (value: Date | string | null | undefined): string => {
  if (value == null) throw new Error('data ausente');
  return new Date(ms(value)).toISOString().slice(0, 7);
};

const orderTotal = (orderId: string): number => {
  const items = data.orderItems
    .filter((item) => item.orderId === orderId)
    .map((item) => ({
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      freeAddonQuantity: item.freeAddonQuantity,
      addons: data.orderItemAddons
        .filter((entry) => entry.orderItemId === item.id)
        .map((entry) => ({ quantity: entry.quantity, unitPriceCents: entry.unitPriceCents })),
    }));
  const total = orderTotalCents(items);
  if (total === null) throw new Error('pedido sem preço completo');
  return total;
};

describe('buildDemoDataset', () => {
  it('é determinístico para o mesmo instante (mesma estrutura de dados)', () => {
    const again = buildDemoDataset({ now: NOW, passwordHash: 'hash' });
    expect(again.orders.length).toBe(data.orders.length);
    expect(again.monthlyRevenueCents).toEqual(data.monthlyRevenueCents);
  });

  it('tudo pertence ao restaurante modelo', () => {
    const rows = [
      ...data.users,
      ...data.menuItems,
      ...data.addons,
      ...data.feeRates,
      ...data.tableSessions,
      ...data.orders,
      ...data.payments,
      ...data.reservations,
      ...data.cashSessions,
      ...data.expenses,
    ];
    expect(rows.every((row) => row.restaurantId === DEMO_RESTAURANT_ID)).toBe(true);
  });

  it('tem gerente, garçons (um inativo) e cozinheiros, com e-mails únicos', () => {
    expect(data.logins.filter((login) => login.role === 'manager')).toHaveLength(1);
    expect(data.logins.filter((login) => login.role === 'waiter' && !login.active)).toHaveLength(1);
    expect(data.logins.filter((login) => login.role === 'cook')).toHaveLength(2);
    expect(new Set(data.logins.map((login) => login.email)).size).toBe(data.logins.length);
  });

  it('o Financeiro e a Performance estão ligados', () => {
    expect(data.restaurant.financeEnabled).toBe(true);
    expect(data.restaurant.performanceEnabled).toBe(true);
  });

  it('nada acontece no futuro', () => {
    expect(data.orders.every((order) => ms(order.createdAt) <= NOW)).toBe(true);
    expect(data.payments.every((payment) => ms(payment.createdAt) <= NOW)).toBe(true);
    expect(data.expenses.every((expense) => expense.paidAt == null || ms(expense.paidAt) <= NOW)).toBe(true);
    expect(data.tableSessions.every((session) => session.closedAt == null || ms(session.closedAt) <= NOW)).toBe(true);
  });

  it('cada mesa fechada foi paga exatamente pelo que consumiu', () => {
    const closed = data.tableSessions.filter((session) => session.closedAt != null);
    expect(closed.length).toBeGreaterThan(500);
    for (const session of closed) {
      const consumed = data.orders
        .filter((order) => order.tableSessionId === session.id)
        .reduce((sum, order) => sum + orderTotal(String(order.id)), 0);
      const paid = data.payments
        .filter((payment) => payment.tableSessionId === session.id)
        .reduce((sum, payment) => sum + payment.amountCents, 0);
      expect(paid).toBe(consumed);
    }
  });

  it('a taxa gravada em cada pagamento é a da forma, e dinheiro não tem taxa', () => {
    for (const payment of data.payments) {
      expect(payment.feeBps == null || (payment.feeBps > 0 && payment.feeBps <= MAX_FEE_BPS)).toBe(true);
      if (payment.method === 'cash') expect(payment.feeBps ?? null).toBeNull();
    }
    const methods = new Set(data.payments.map((payment) => payment.method));
    expect(methods).toEqual(new Set(['pix', 'credit', 'debit', 'cash', 'meal_voucher']));
  });

  it('as mesas abertas são as combinadas, uma sessão por mesa', () => {
    const open = data.tableSessions.filter((session) => session.closedAt == null);
    expect(open.map((session) => session.table).sort((a, b) => a - b)).toEqual([...DEMO_OPEN_TABLES]);
    expect(new Set(open.map((session) => session.openTableKey)).size).toBe(open.length);
    expect(open.every((session) => session.openTableKey === `${DEMO_RESTAURANT_ID}:${session.table}`)).toBe(true);
  });

  it('a cozinha tem pedidos em todos os estágios e há pedidos de balcão', () => {
    const statuses = new Set(data.orders.filter((order) => order.status !== 'delivered').map((order) => order.status));
    expect(statuses).toEqual(new Set(['placed', 'in_preparation', 'ready']));
    expect(data.orders.some((order) => order.table === null && order.counterName != null)).toBe(true);
    expect(data.orders.every((order) => (order.status === 'placed') === (order.advancedById == null))).toBe(true);
  });

  it('adicionais só entram em pratos em que valem, e há personalização e observação', () => {
    for (const entry of data.orderItemAddons) {
      const item = data.orderItems.find((candidate) => candidate.id === entry.orderItemId);
      const addon = data.addons.find((candidate) => candidate.id === entry.addonId);
      expect(addon).toBeDefined();
      const menuItemIds = Array.isArray(addon?.menuItemIds) ? addon.menuItemIds : [];
      expect(addonAppliesToDish({ menuItemIds }, item?.menuItemId ?? '')).toBe(true);
    }
    expect(data.orderItems.some((item) => Array.isArray(item.removedIngredients) && item.removedIngredients.length > 0)).toBe(true);
    expect(data.orders.some((order) => order.notes != null)).toBe(true);
  });

  it('o caixa tem um turno aberto e turnos fechados com a fotografia coerente', () => {
    const open = data.cashSessions.filter((session) => session.closedAt == null);
    expect(open).toHaveLength(1);
    expect(open[0]?.openKey).toBe(DEMO_RESTAURANT_ID);
    const closed = data.cashSessions.filter((session) => session.closedAt != null);
    expect(closed.length).toBeGreaterThanOrEqual(5);
    for (const session of closed) {
      expect(session.openKey).toBeNull();
      expect(session.expectedCents).toBe(
        expectedCashCents({
          openingCents: session.openingCents,
          cashSalesCents: session.cashSalesCents ?? 0,
          suppliesCents: session.suppliesCents ?? 0,
          withdrawalsCents: session.withdrawalsCents ?? 0,
        }),
      );
    }
    expect(closed.some((session) => session.countedCents !== session.expectedCents)).toBe(true);
  });

  it('há despesas pagas em seis meses, a vencer, vencidas e recorrentes', () => {
    const paid = data.expenses.filter((expense) => expense.paidAt != null);
    const unpaid = data.expenses.filter((expense) => expense.paidAt == null);
    const today = Date.UTC(2026, 11, 11);
    expect(new Set(paid.map((expense) => monthOf(expense.paidAt))).size).toBe(6);
    expect(unpaid.some((expense) => ms(expense.dueDate) < today)).toBe(true);
    expect(unpaid.some((expense) => ms(expense.dueDate) > today)).toBe(true);
    expect(unpaid.some((expense) => expense.recurring === true)).toBe(true);
  });

  it('o mês corrente fecha no azul, para a apresentação', () => {
    const revenue = data.monthlyRevenueCents['2026-12'] ?? 0;
    const spent = data.expenses
      .filter((expense) => expense.paidAt != null && monthOf(expense.paidAt) === '2026-12')
      .reduce((sum, expense) => sum + expense.amountCents, 0);
    expect(revenue).toBeGreaterThan(spent);
  });

  it('as reservas cobrem ativa, atrasada, futura, atendida e cancelada', () => {
    const statuses = new Set(data.reservations.map((reservation) => reservation.status ?? 'active'));
    expect(statuses).toEqual(new Set(['active', 'seated', 'cancelled']));
    const active = data.reservations.filter((reservation) => (reservation.status ?? 'active') === 'active');
    expect(active.some((reservation) => ms(reservation.reservedAt) < NOW)).toBe(true);
    expect(active.some((reservation) => ms(reservation.reservedAt) > NOW)).toBe(true);
  });
});
