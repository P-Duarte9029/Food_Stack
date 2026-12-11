import { ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { REALTIME_EVENTS } from '@food-stack/shared';
import type { AuthUser } from '../auth/session.service';
import type { PrismaService } from '../prisma.service';
import type { RealtimeGateway } from '../realtime/realtime.gateway';
import { DEFAULT_RESTAURANT_ID } from '../restaurant/default-restaurant';
import { CashService } from './cash.service';

const manager: AuthUser = {
  id: 'manager-1',
  name: 'Gerente',
  email: 'gerente@teste.com',
  role: 'manager',
  restaurantId: DEFAULT_RESTAURANT_ID,
};

const openedAt = new Date('2026-12-11T12:00:00.000Z');
const openRecord = (extra: Record<string, unknown> = {}) => ({
  id: 'cash-1',
  restaurantId: DEFAULT_RESTAURANT_ID,
  openedAt,
  openingCents: 5000,
  movements: [] as unknown[],
  ...extra,
});
const closedRecord = (extra: Record<string, unknown> = {}) => ({
  id: 'cash-0',
  openedAt: new Date('2026-12-10T12:00:00.000Z'),
  closedAt: new Date('2026-12-10T23:00:00.000Z'),
  openingCents: 5000,
  cashSalesCents: 83500,
  suppliesCents: 2000,
  withdrawalsCents: 12000,
  expectedCents: 78500,
  countedCents: 76300,
  ...extra,
});

interface Setup {
  open?: ReturnType<typeof openRecord> | null;
  closed?: ReturnType<typeof closedRecord>[];
  cashSales?: number | null;
  moves?: { kind: 'withdrawal' | 'supply'; amount: number }[];
  updateCount?: number;
  createError?: unknown;
}

const build = (config: Setup = {}) => {
  const publish = vi.fn();
  const aggregate = vi.fn().mockResolvedValue({ _sum: { amountCents: config.cashSales ?? null } });
  const findFirst = vi.fn().mockResolvedValue(config.open === undefined ? null : config.open);
  const create = config.createError
    ? vi.fn().mockRejectedValue(config.createError)
    : vi.fn().mockResolvedValue({});
  const updateMany = vi.fn().mockResolvedValue({ count: config.updateCount ?? 1 });
  const movementCreate = vi.fn().mockResolvedValue({});
  const groupBy = vi
    .fn()
    .mockResolvedValue((config.moves ?? []).map((row) => ({ kind: row.kind, _sum: { amountCents: row.amount } })));
  const prisma = {
    restaurant: { findUniqueOrThrow: vi.fn().mockResolvedValue({ timezone: 'America/Sao_Paulo' }) },
    cashSession: { findFirst, findMany: vi.fn().mockResolvedValue(config.closed ?? []), create, updateMany },
    cashMovement: { create: movementCreate, groupBy },
    payment: { aggregate },
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma)),
  } as unknown as PrismaService;
  const realtime = { publish } as unknown as RealtimeGateway;
  return {
    service: new CashService(prisma, realtime),
    publish,
    aggregate,
    findFirst,
    create,
    updateMany,
    movementCreate,
    groupBy,
  };
};

describe('CashService.state', () => {
  it('sem caixa aberto nem fechado, devolve tudo vazio', async () => {
    const state = await build().service.state(DEFAULT_RESTAURANT_ID);
    expect(state).toEqual({ timezone: 'America/Sao_Paulo', open: null, history: [] });
  });

  it('caixa aberto: esperado = abertura + vendas em dinheiro + suprimentos - sangrias', async () => {
    const { service, aggregate, findFirst } = build({
      open: openRecord({
        movements: [
          { id: 'm1', createdAt: new Date('2026-12-11T13:00:00.000Z'), kind: 'withdrawal', amountCents: 1200, note: 'Cofre' },
          { id: 'm2', createdAt: new Date('2026-12-11T14:00:00.000Z'), kind: 'supply', amountCents: 2000, note: null },
        ],
      }),
      cashSales: 8350,
    });
    const { open } = await service.state(DEFAULT_RESTAURANT_ID);
    expect(open).toMatchObject({
      id: 'cash-1',
      openedAt: openedAt.toISOString(),
      openingCents: 5000,
      cashSalesCents: 8350,
      suppliesCents: 2000,
      withdrawalsCents: 1200,
      expectedCents: 5000 + 8350 + 2000 - 1200,
    });
    expect(open?.movements.map((move) => [move.kind, move.amountCents, move.note])).toEqual([
      ['withdrawal', 1200, 'Cofre'],
      ['supply', 2000, null],
    ]);
    expect(findFirst.mock.calls[0]?.[0].where).toEqual({ restaurantId: DEFAULT_RESTAURANT_ID, closedAt: null });
    // Só dinheiro, só do restaurante e só depois da abertura.
    expect(aggregate.mock.calls[0]?.[0].where).toEqual({
      restaurantId: DEFAULT_RESTAURANT_ID,
      method: 'cash',
      createdAt: { gte: openedAt },
    });
  });

  it('histórico: mostra a fotografia guardada e a diferença (falta é negativa)', async () => {
    const { history } = await build({ closed: [closedRecord()] }).service.state(DEFAULT_RESTAURANT_ID);
    expect(history).toEqual([
      {
        id: 'cash-0',
        openedAt: '2026-12-10T12:00:00.000Z',
        closedAt: '2026-12-10T23:00:00.000Z',
        openingCents: 5000,
        cashSalesCents: 83500,
        suppliesCents: 2000,
        withdrawalsCents: 12000,
        expectedCents: 78500,
        countedCents: 76300,
        differenceCents: -2200,
      },
    ]);
  });

  it('ignora fechado sem fotografia completa (dado inconsistente)', async () => {
    const { history } = await build({ closed: [closedRecord({ countedCents: null })] }).service.state(
      DEFAULT_RESTAURANT_ID,
    );
    expect(history).toEqual([]);
  });
});

describe('CashService.open', () => {
  it('abre o caixa do restaurante do usuário, com ele de autor e a chave de unicidade', async () => {
    const { service, create, publish } = build();
    await service.open(manager, { openingCents: 5000 });
    expect(create).toHaveBeenCalledWith({
      data: {
        restaurantId: DEFAULT_RESTAURANT_ID,
        openedById: 'manager-1',
        openingCents: 5000,
        openKey: DEFAULT_RESTAURANT_ID,
      },
    });
    expect(publish).toHaveBeenCalledWith(DEFAULT_RESTAURANT_ID, REALTIME_EVENTS.cashChanged, expect.anything());
  });

  it('já existindo caixa aberto, responde 409 e não avisa ninguém', async () => {
    const { service, publish } = build({ createError: { code: 'P2002' } });
    await expect(service.open(manager, { openingCents: 0 })).rejects.toBeInstanceOf(ConflictException);
    expect(publish).not.toHaveBeenCalled();
  });

  it('outro erro do banco não vira 409', async () => {
    const { service } = build({ createError: new Error('conexão caiu') });
    await expect(service.open(manager, { openingCents: 0 })).rejects.toThrow('conexão caiu');
  });
});

describe('CashService.addMovement', () => {
  it('sem caixa aberto, responde 409', async () => {
    const { service, movementCreate } = build();
    await expect(service.addMovement(manager, { kind: 'withdrawal', amountCents: 100 })).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(movementCreate).not.toHaveBeenCalled();
  });

  it('grava no caixa aberto, com autor, e motivo vazio vira nulo', async () => {
    const { service, movementCreate } = build({ open: openRecord() });
    await service.addMovement(manager, { kind: 'supply', amountCents: 2000, note: '' });
    expect(movementCreate).toHaveBeenCalledWith({
      data: { cashSessionId: 'cash-1', kind: 'supply', amountCents: 2000, note: null, createdById: 'manager-1' },
    });
  });

  it('guarda o motivo informado', async () => {
    const { service, movementCreate } = build({ open: openRecord() });
    await service.addMovement(manager, { kind: 'withdrawal', amountCents: 500, note: 'Levar ao cofre' });
    expect(movementCreate.mock.calls[0]?.[0].data.note).toBe('Levar ao cofre');
  });
});

describe('CashService.close', () => {
  it('sem caixa aberto, responde 409', async () => {
    const { service, updateMany } = build();
    await expect(service.close(manager, { countedCents: 0 })).rejects.toBeInstanceOf(ConflictException);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('guarda a fotografia dos totais, o esperado e o contado, e libera a chave do caixa aberto', async () => {
    const { service, updateMany, aggregate, publish } = build({
      open: openRecord(),
      cashSales: 8350,
      moves: [
        { kind: 'withdrawal', amount: 1200 },
        { kind: 'supply', amount: 2000 },
      ],
    });
    await service.close(manager, { countedCents: 12000 });
    const call = updateMany.mock.calls[0]?.[0];
    expect(call.where).toEqual({ id: 'cash-1', closedAt: null });
    expect(call.data).toMatchObject({
      closedById: 'manager-1',
      openKey: null,
      cashSalesCents: 8350,
      suppliesCents: 2000,
      withdrawalsCents: 1200,
      expectedCents: 5000 + 8350 + 2000 - 1200,
      countedCents: 12000,
    });
    expect(call.data.closedAt).toBeInstanceOf(Date);
    // Pagamentos em dinheiro desde a abertura até o instante do fechamento, do restaurante.
    const where = aggregate.mock.calls[0]?.[0].where;
    expect(where).toMatchObject({ restaurantId: DEFAULT_RESTAURANT_ID, method: 'cash' });
    expect(where.createdAt.gte).toEqual(openedAt);
    expect(where.createdAt.lt).toEqual(call.data.closedAt);
    expect(publish).toHaveBeenCalledTimes(1);
  });

  it('sem vendas nem movimentos, o esperado é só a abertura', async () => {
    const { service, updateMany } = build({ open: openRecord() });
    await service.close(manager, { countedCents: 5000 });
    expect(updateMany.mock.calls[0]?.[0].data).toMatchObject({
      cashSalesCents: 0,
      suppliesCents: 0,
      withdrawalsCents: 0,
      expectedCents: 5000,
    });
  });

  it('em corrida com outro fechamento, quem perde recebe 409 e não avisa', async () => {
    const { service, publish } = build({ open: openRecord(), updateCount: 0 });
    await expect(service.close(manager, { countedCents: 0 })).rejects.toBeInstanceOf(ConflictException);
    expect(publish).not.toHaveBeenCalled();
  });
});
