import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_RESTAURANT_ID } from '../restaurant/default-restaurant';
import type { PrismaService } from '../prisma.service';
import { FinanceService } from './finance.service';

const setup = (groups: { method: string; amount: number | null }[], previous: number | null, timezone = 'America/Sao_Paulo') => {
  const groupBy = vi.fn().mockResolvedValue(groups.map((g) => ({ method: g.method, _sum: { amountCents: g.amount } })));
  const aggregate = vi.fn().mockResolvedValue({ _sum: { amountCents: previous } });
  const prisma = {
    restaurant: { findUniqueOrThrow: vi.fn().mockResolvedValue({ timezone }) },
    payment: { groupBy, aggregate },
  } as unknown as PrismaService;
  return { service: new FinanceService(prisma), groupBy, aggregate };
};

// 11/12/2026, 15:00 em São Paulo.
const now = new Date('2026-12-11T18:00:00.000Z');

describe('FinanceService.summary', () => {
  it('soma a receita do mês e a divide por forma, na ordem de exibição', async () => {
    const { service } = setup(
      [
        { method: 'cash', amount: 1000 },
        { method: 'pix', amount: 2500 },
      ],
      3000,
    );
    const summary = await service.summary(DEFAULT_RESTAURANT_ID, now);
    expect(summary.grossRevenue).toEqual({ current: 3500, previous: 3000 });
    expect(summary.byMethod).toEqual([
      { method: 'pix', cents: 2500 },
      { method: 'cash', cents: 1000 },
    ]);
  });

  it('sem pagamentos, tudo zerado e sem formas', async () => {
    const { service } = setup([], null);
    const summary = await service.summary(DEFAULT_RESTAURANT_ID, now);
    expect(summary.grossRevenue).toEqual({ current: 0, previous: 0 });
    expect(summary.byMethod).toEqual([]);
  });

  it('só olha o restaurante do usuário e corta o mês no fuso do restaurante', async () => {
    const { service, groupBy, aggregate } = setup([], null);
    const summary = await service.summary(DEFAULT_RESTAURANT_ID, now);
    expect(groupBy.mock.calls[0]?.[0].where).toEqual({
      restaurantId: DEFAULT_RESTAURANT_ID,
      createdAt: { gte: new Date('2026-12-01T03:00:00.000Z'), lt: now },
    });
    expect(aggregate.mock.calls[0]?.[0].where).toEqual({
      restaurantId: DEFAULT_RESTAURANT_ID,
      createdAt: { gte: new Date('2026-11-01T03:00:00.000Z'), lt: new Date('2026-11-11T18:00:00.000Z') },
    });
    expect(summary.timezone).toBe('America/Sao_Paulo');
  });

  it('usa o fuso guardado no restaurante', async () => {
    const { service, groupBy } = setup([], null, 'UTC');
    await service.summary(DEFAULT_RESTAURANT_ID, now);
    expect(groupBy.mock.calls[0]?.[0].where.createdAt.gte).toEqual(new Date('2026-12-01T00:00:00.000Z'));
  });
});
