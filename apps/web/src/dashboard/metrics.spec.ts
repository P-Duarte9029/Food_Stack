import { describe, expect, it } from 'vitest';
import type { Order, OrderStatus } from '@food-stack/shared';
import {
  deliveredIn,
  monthToDateRange,
  openOrdersSummary,
  percentChange,
  previousMonthSameSpanRange,
  revenueSeries,
  salesByCategory,
  salesByHour,
  summarize,
  todayRange,
  topProducts,
  yesterdayRange,
} from './metrics';

// 11/12/2026 (sexta), 15h, no fuso local, como o app lê as datas.
const NOW = new Date(2026, 11, 11, 15, 0);

interface Line {
  id?: string;
  name?: string;
  quantity?: number;
  price?: number | null;
}

const order = (
  at: Date,
  lines: Line[],
  extra: { status?: OrderStatus; customerName?: string | null; counterName?: string | null } = {},
): Order => ({
  id: `${at.getTime()}-${lines.map((line) => line.name).join()}`,
  table: 1,
  counterName: extra.counterName ?? null,
  status: extra.status ?? 'delivered',
  customerName: extra.customerName ?? null,
  createdById: null,
  createdByName: null,
  advancedById: null,
  advancedByName: null,
  payments: [],
  paymentScope: null,
  createdAt: at.toISOString(),
  items: lines.map((line) => ({
    menuItemId: line.id ?? 'lasanha',
    name: line.name ?? 'Lasanha',
    quantity: line.quantity ?? 1,
    unitPriceCents: line.price === undefined ? 4000 : line.price,
  })),
});

describe('intervalos', () => {
  it('hoje, ontem e mês até agora usam dias locais e excluem o limite final', () => {
    expect(todayRange(NOW)).toEqual({ from: new Date(2026, 11, 11), to: new Date(2026, 11, 12) });
    expect(yesterdayRange(NOW)).toEqual({ from: new Date(2026, 11, 10), to: new Date(2026, 11, 11) });
    expect(monthToDateRange(NOW)).toEqual({ from: new Date(2026, 11, 1), to: new Date(2026, 11, 12) });
  });

  it('o mês anterior cobre os mesmos dias corridos', () => {
    expect(previousMonthSameSpanRange(NOW)).toEqual({
      from: new Date(2026, 10, 1),
      to: new Date(2026, 10, 12),
    });
  });

  it('o mês anterior mais curto não invade o mês atual', () => {
    const now = new Date(2026, 2, 31, 10, 0);
    expect(previousMonthSameSpanRange(now)).toEqual({
      from: new Date(2026, 1, 1),
      to: new Date(2026, 2, 1),
    });
  });
});

describe('deliveredIn', () => {
  it('só conta pedidos entregues dentro do intervalo', () => {
    const orders = [
      order(new Date(2026, 11, 11, 12), [{}]),
      order(new Date(2026, 11, 11, 13), [{}], { status: 'ready' }),
      order(new Date(2026, 11, 10, 23, 59), [{}]),
      order(new Date(2026, 11, 12, 0, 0), [{}]),
    ];
    expect(deliveredIn(orders, todayRange(NOW))).toHaveLength(1);
  });
});

describe('summarize', () => {
  it('soma faturamento, tira o ticket médio e conta clientes distintos sem caixa', () => {
    const orders = [
      order(new Date(2026, 11, 11, 12), [{ quantity: 2 }], { customerName: 'Ana' }),
      order(new Date(2026, 11, 11, 13), [{ price: 2000 }], { customerName: ' ana ' }),
      order(new Date(2026, 11, 11, 14), [{ price: 1000 }], { counterName: 'Bia' }),
    ];
    expect(summarize(orders)).toEqual({
      revenueCents: 8000 + 2000 + 1000,
      orders: 3,
      averageTicketCents: Math.round(11000 / 3),
      customers: 2,
    });
  });

  it('pedido sem preço conta como pedido, mas não entra no faturamento nem no ticket', () => {
    const orders = [order(NOW, [{ price: 3000 }]), order(NOW, [{ price: null }])];
    expect(summarize(orders)).toMatchObject({ revenueCents: 3000, orders: 2, averageTicketCents: 3000 });
  });

  it('sem pedidos, o ticket médio é nulo', () => {
    expect(summarize([])).toEqual({ revenueCents: 0, orders: 0, averageTicketCents: null, customers: 0 });
  });
});

describe('percentChange', () => {
  it('calcula a variação com uma casa decimal', () => {
    expect(percentChange(112, 100)).toBe(12);
    expect(percentChange(50, 80)).toBe(-37.5);
    expect(percentChange(100, -50)).toBe(300);
    expect(percentChange(-100, -50)).toBe(-100);
  });

  it('sem base de comparação devolve nulo', () => {
    expect(percentChange(10, 0)).toBeNull();
  });
});

describe('openOrdersSummary', () => {
  it('separa cozinha e prontos e ignora os entregues', () => {
    const orders = [
      order(NOW, [{}], { status: 'placed' }),
      order(NOW, [{}], { status: 'in_preparation' }),
      order(NOW, [{}], { status: 'ready' }),
      order(NOW, [{}], { status: 'delivered' }),
    ];
    expect(openOrdersSummary(orders)).toEqual({ total: 3, inKitchen: 2, ready: 1 });
  });
});

describe('salesByHour', () => {
  it('cobre 11h às 21h mesmo sem vendas', () => {
    const buckets = salesByHour([]);
    expect(buckets[0]).toEqual({ hour: 11, cents: 0 });
    expect(buckets.at(-1)).toEqual({ hour: 21, cents: 0 });
  });

  it('soma por hora e estende a janela para vendas fora dela', () => {
    const buckets = salesByHour([
      order(new Date(2026, 11, 11, 19, 10), [{ price: 1000 }]),
      order(new Date(2026, 11, 11, 19, 50), [{ price: 500 }]),
      order(new Date(2026, 11, 11, 22, 5), [{ price: 700 }]),
    ]);
    expect(buckets.find((bucket) => bucket.hour === 19)?.cents).toBe(1500);
    expect(buckets.at(-1)).toEqual({ hour: 22, cents: 700 });
  });
});

describe('revenueSeries', () => {
  const orders = [
    order(new Date(2026, 11, 11, 12), [{ price: 1000 }]),
    order(new Date(2026, 11, 10, 12), [{ price: 500 }]),
    order(new Date(2026, 10, 20, 12), [{ price: 300 }]),
  ];

  it('por dia: 14 pontos terminando hoje', () => {
    const series = revenueSeries(orders, 'day', NOW);
    expect(series).toHaveLength(14);
    expect(series.at(-1)).toEqual({ label: '11/12', cents: 1000 });
    expect(series.at(-2)?.cents).toBe(500);
  });

  it('por semana: 8 pontos, a semana começa na segunda', () => {
    const series = revenueSeries(orders, 'week', NOW);
    expect(series).toHaveLength(8);
    expect(series.at(-1)).toEqual({ label: '07/12', cents: 1500 });
  });

  it('por mês: 6 pontos terminando no mês atual', () => {
    const series = revenueSeries(orders, 'month', NOW);
    expect(series).toHaveLength(6);
    expect(series.at(-1)?.cents).toBe(1500);
    expect(series.at(-2)?.cents).toBe(300);
  });
});

describe('salesByCategory', () => {
  it('agrupa pela categoria do cardápio e manda prato removido para Outros', () => {
    const menu = [
      { id: 'lasanha', category: 'Massas' },
      { id: 'suco', category: 'Bebidas' },
    ];
    const orders = [
      order(NOW, [
        { id: 'lasanha', quantity: 2, price: 4000 },
        { id: 'suco', name: 'Suco', price: 900 },
        { id: 'sumiu', name: 'Antigo', price: 500 },
      ]),
    ];
    expect(salesByCategory(orders, menu)).toEqual([
      { category: 'Massas', cents: 8000 },
      { category: 'Bebidas', cents: 900 },
      { category: 'Outros', cents: 500 },
    ]);
  });
});

describe('topProducts', () => {
  it('ordena por quantidade e respeita o limite', () => {
    const orders = [
      order(NOW, [{ name: 'Lasanha', quantity: 3 }, { name: 'Suco', quantity: 5, price: 900 }]),
      order(NOW, [{ name: 'Lasanha', quantity: 3 }, { name: 'Pudim', quantity: 1, price: 800 }]),
    ];
    expect(topProducts(orders, 2)).toEqual([
      { name: 'Lasanha', quantity: 6, cents: 24000 },
      { name: 'Suco', quantity: 5, cents: 4500 },
    ]);
  });
});
