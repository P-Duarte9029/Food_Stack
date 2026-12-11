import { describe, expect, it } from 'vitest';
import { orderSchema, type Order, type UserSummary } from '@food-stack/shared';
import { cookPerformance, waiterPerformance } from './performance';

const staff = (id: string, name: string, role: UserSummary['role'], active = true): UserSummary => ({
  id,
  name,
  email: `${id}@teste.com`,
  role,
  active,
});

// A sessão da mesa chega do servidor como UUID.
const sid = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

let seq = 0;
const order = (extra: Record<string, unknown> = {}): Order =>
  orderSchema.parse({
    id: `o${(seq += 1)}`,
    table: 1,
    status: 'delivered',
    createdAt: '2026-12-11T15:00:00.000Z',
    items: [{ menuItemId: 'm1', name: 'Prato', quantity: 1, unitPriceCents: 1000 }],
    ...extra,
  });

const ana = staff('w1', 'Ana', 'waiter');
const beto = staff('w2', 'Beto', 'waiter');
const bia = staff('c1', 'Bia', 'cook');
const caio = staff('c2', 'Caio', 'cook');
const team = [ana, beto, bia, caio, staff('m1', 'Gerente', 'manager')];

describe('waiterPerformance: atendimentos', () => {
  it('várias pedidos da mesma mesa contam um atendimento', () => {
    const orders = [
      order({ createdById: 'w1', tableSessionId: sid(1) }),
      order({ createdById: 'w1', tableSessionId: sid(1) }),
      order({ createdById: 'w1', tableSessionId: sid(2) }),
    ];
    expect(waiterPerformance(orders, team, 'attendances')[0]).toMatchObject({ id: 'w1', attendances: 2 });
  });

  it('cada pedido de balcão é um atendimento', () => {
    const orders = [
      order({ createdById: 'w1', table: undefined, counterName: 'João' }),
      order({ createdById: 'w1', table: undefined, counterName: 'Maria' }),
    ];
    expect(waiterPerformance(orders, team, 'attendances')[0]?.attendances).toBe(2);
  });

  it('pedido de mesa antigo, sem sessão, conta uma vez por mesa e dia', () => {
    const orders = [
      order({ createdById: 'w1', table: 4 }),
      order({ createdById: 'w1', table: 4 }),
      order({ createdById: 'w1', table: 5 }),
    ];
    expect(waiterPerformance(orders, team, 'attendances')[0]?.attendances).toBe(2);
  });

  it('pedido sem autor (antigo) não conta para ninguém', () => {
    const rows = waiterPerformance([order({ createdById: null })], team, 'attendances');
    expect(rows.every((row) => row.attendances === 0)).toBe(true);
  });
});

describe('waiterPerformance: valor arrecadado', () => {
  it('soma só pedidos entregues, com o preço gravado', () => {
    const orders = [
      order({ createdById: 'w1', status: 'delivered' }),
      order({ createdById: 'w1', status: 'ready' }),
      order({ createdById: 'w1', status: 'placed' }),
    ];
    expect(waiterPerformance(orders, team, 'revenue')[0]).toMatchObject({ id: 'w1', revenueCents: 1000 });
  });

  it('pedido sem preço completo não soma, mas continua sendo atendimento', () => {
    const noPrice = order({
      createdById: 'w1',
      tableSessionId: sid(1),
      items: [{ menuItemId: 'm1', name: 'Prato', quantity: 1 }],
    });
    expect(waiterPerformance([noPrice], team, 'revenue')[0]).toMatchObject({
      id: 'w1',
      revenueCents: 0,
      attendances: 1,
    });
  });

  it('usa a quantidade e os adicionais do pedido', () => {
    const big = order({
      createdById: 'w1',
      items: [{ menuItemId: 'm1', name: 'Prato', quantity: 3, unitPriceCents: 1000 }],
    });
    expect(waiterPerformance([big], team, 'revenue')[0]?.revenueCents).toBe(3000);
  });
});

describe('waiterPerformance: ranking', () => {
  const orders = [
    // Ana atende menos mesas, mas vende mais.
    order({ createdById: 'w1', tableSessionId: sid(1), items: [{ menuItemId: 'm1', name: 'P', quantity: 5, unitPriceCents: 1000 }] }),
    order({ createdById: 'w2', tableSessionId: sid(2) }),
    order({ createdById: 'w2', tableSessionId: sid(3), items: [{ menuItemId: 'm1', name: 'P', quantity: 1, unitPriceCents: 50 }] }),
  ];

  it('ordena pela métrica escolhida', () => {
    expect(waiterPerformance(orders, team, 'attendances').map((row) => row.id)).toEqual(['w2', 'w1']);
    expect(waiterPerformance(orders, team, 'revenue').map((row) => row.id)).toEqual(['w1', 'w2']);
  });

  it('só atendentes entram (nem cozinheiro nem gerente)', () => {
    expect(waiterPerformance([], team, 'attendances').map((row) => row.id).sort()).toEqual(['w1', 'w2']);
  });

  it('atendente ativo sem movimento aparece com zero, e o inativo só se teve movimento', () => {
    const inactive = staff('w9', 'Zé', 'waiter', false);
    const noWork = waiterPerformance([], [ana, inactive], 'attendances');
    expect(noWork.map((row) => row.id)).toEqual(['w1']);
    const worked = waiterPerformance([order({ createdById: 'w9', tableSessionId: sid(9) })], [ana, inactive], 'attendances');
    expect(worked.map((row) => [row.id, row.attendances])).toEqual([['w9', 1], ['w1', 0]]);
  });

  it('empate cai na outra métrica e depois no nome', () => {
    const tie = waiterPerformance(
      [
        order({ createdById: 'w1', tableSessionId: sid(1) }),
        order({ createdById: 'w2', tableSessionId: sid(2) }),
        order({ createdById: 'w2', tableSessionId: sid(2) }),
      ],
      team,
      'attendances',
    );
    // Um atendimento cada; Beto vendeu mais (dois pedidos entregues).
    expect(tie.map((row) => row.id)).toEqual(['w2', 'w1']);
    expect(waiterPerformance([], [beto, ana], 'attendances').map((row) => row.name)).toEqual(['Ana', 'Beto']);
  });
});

describe('cookPerformance', () => {
  it('conta pedidos e pratos que a pessoa levou até pronto ou entregue', () => {
    const orders = [
      order({ advancedById: 'c1', status: 'ready', items: [{ menuItemId: 'm', name: 'P', quantity: 3 }] }),
      order({ advancedById: 'c1', status: 'delivered', items: [{ menuItemId: 'm', name: 'P', quantity: 2 }] }),
      order({ advancedById: 'c2', status: 'ready' }),
    ];
    expect(cookPerformance(orders, team).map((row) => [row.id, row.orders, row.dishes])).toEqual([
      ['c1', 2, 5],
      ['c2', 1, 1],
    ]);
  });

  it('pedido ainda em preparo não conta', () => {
    const rows = cookPerformance([order({ advancedById: 'c1', status: 'in_preparation' })], team);
    expect(rows.every((row) => row.orders === 0)).toBe(true);
  });

  it('pedido sem quem avançou (antigo) não conta para ninguém', () => {
    const rows = cookPerformance([order({ advancedById: null, status: 'ready' })], team);
    expect(rows.every((row) => row.dishes === 0)).toBe(true);
  });

  it('só cozinheiros entram, e o inativo só com movimento', () => {
    const inactive = staff('c9', 'Duda', 'cook', false);
    expect(cookPerformance([], [ana, bia, inactive]).map((row) => row.id)).toEqual(['c1']);
    const worked = cookPerformance([order({ advancedById: 'c9', status: 'ready' })], [bia, inactive]);
    expect(worked.map((row) => row.id)).toEqual(['c9', 'c1']);
  });

  it('empate em pratos cai em pedidos e depois no nome', () => {
    const orders = [
      order({ advancedById: 'c2', status: 'ready', items: [{ menuItemId: 'm', name: 'P', quantity: 2 }] }),
      order({ advancedById: 'c1', status: 'ready', items: [{ menuItemId: 'm', name: 'P', quantity: 1 }] }),
      order({ advancedById: 'c1', status: 'ready', items: [{ menuItemId: 'm', name: 'P', quantity: 1 }] }),
    ];
    expect(cookPerformance(orders, team).map((row) => row.id)).toEqual(['c1', 'c2']);
  });
});
