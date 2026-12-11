import { ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { REALTIME_EVENTS } from '@food-stack/shared';
import type { PrismaService } from '../prisma.service';
import type { RealtimeGateway } from '../realtime/realtime.gateway';
import { DEFAULT_RESTAURANT_ID } from '../restaurant/default-restaurant';
import { ExpensesService } from './expenses.service';

const rent = {
  id: 'e1',
  description: 'Aluguel',
  category: 'rent_utilities' as const,
  amountCents: 350000,
  dueDate: new Date('2026-12-31T00:00:00.000Z'),
  paidAt: null as Date | null,
  recurring: true,
};

function setup(overrides: Record<string, unknown> = {}, record: typeof rent | null = rent) {
  const publish = vi.fn();
  const expense = {
    findMany: vi.fn().mockResolvedValue(record ? [record] : []),
    findFirst: vi.fn().mockResolvedValue(record),
    create: vi.fn().mockResolvedValue(record),
    updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
    createMany: vi.fn().mockResolvedValue({ count: 1 }),
    count: vi.fn().mockResolvedValue(0),
    ...overrides,
  };
  const client: Record<string, unknown> = {
    expense,
    restaurant: { findUniqueOrThrow: vi.fn().mockResolvedValue({ timezone: 'America/Sao_Paulo' }) },
    $transaction: (work: (tx: unknown) => Promise<unknown>) => work(client),
  };
  const service = new ExpensesService(client as unknown as PrismaService, { publish } as unknown as RealtimeGateway);
  return { service, expense, publish };
}

const input = {
  description: 'Luz',
  category: 'rent_utilities' as const,
  amountCents: 12000,
  dueDate: '2026-12-20',
  recurring: false,
};

describe('ExpensesService.list', () => {
  it('só lê o restaurante do usuário e devolve data de calendário e status', async () => {
    const { service, expense } = setup();
    const [first] = await service.list(DEFAULT_RESTAURANT_ID);
    expect(expense.findMany.mock.calls[0]?.[0].where).toEqual({ restaurantId: DEFAULT_RESTAURANT_ID });
    expect(first).toMatchObject({ id: 'e1', dueDate: '2026-12-31', paidAt: null, status: expect.stringMatching(/open|overdue/) });
  });

  it('conta paga tem status paga', async () => {
    const paid = { ...rent, paidAt: new Date('2026-12-02T10:00:00.000Z') };
    const [first] = await setup({}, paid).service.list(DEFAULT_RESTAURANT_ID);
    expect(first).toMatchObject({ status: 'paid', paidAt: '2026-12-02T10:00:00.000Z' });
  });
});

describe('ExpensesService.create', () => {
  it('grava com o restaurante e o autor vindos da sessão e publica a lista', async () => {
    const { service, expense, publish } = setup();
    await service.create(DEFAULT_RESTAURANT_ID, 'manager-1', input);
    expect(expense.create.mock.calls[0]?.[0].data).toMatchObject({
      restaurantId: DEFAULT_RESTAURANT_ID,
      createdById: 'manager-1',
      dueDate: new Date('2026-12-20T00:00:00.000Z'),
    });
    expect(publish).toHaveBeenCalledWith(DEFAULT_RESTAURANT_ID, REALTIME_EVENTS.expensesChanged, expect.any(Array));
  });
});

describe('ExpensesService.update', () => {
  it('só altera despesa do próprio restaurante', async () => {
    const { service, expense } = setup();
    await service.update(DEFAULT_RESTAURANT_ID, 'e1', input);
    expect(expense.updateMany.mock.calls[0]?.[0].where).toEqual({ id: 'e1', restaurantId: DEFAULT_RESTAURANT_ID });
  });

  it('despesa inexistente ou de outro restaurante dá 404 e não publica', async () => {
    const { service, publish } = setup({ updateMany: vi.fn().mockResolvedValue({ count: 0 }) });
    await expect(service.update(DEFAULT_RESTAURANT_ID, 'x', input)).rejects.toBeInstanceOf(NotFoundException);
    expect(publish).not.toHaveBeenCalled();
  });
});

describe('ExpensesService.pay', () => {
  it('marca como paga só se ainda estava em aberto', async () => {
    const { service, expense } = setup();
    await service.pay(DEFAULT_RESTAURANT_ID, 'e1');
    expect(expense.updateMany.mock.calls[0]?.[0].where).toEqual({
      id: 'e1',
      restaurantId: DEFAULT_RESTAURANT_ID,
      paidAt: null,
    });
  });

  it('conta recorrente gera a do mês seguinte, com o dia ajustado e ligada à origem', async () => {
    const { service, expense } = setup();
    await service.pay(DEFAULT_RESTAURANT_ID, 'e1');
    expect(expense.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          restaurantId: DEFAULT_RESTAURANT_ID,
          description: 'Aluguel',
          amountCents: 350000,
          recurring: true,
          recurrenceSourceId: 'e1',
          dueDate: new Date('2027-01-31T00:00:00.000Z'),
        }),
      ],
      skipDuplicates: true,
    });
  });

  it('conta avulsa não gera a seguinte', async () => {
    const { service, expense } = setup({}, { ...rent, recurring: false });
    await service.pay(DEFAULT_RESTAURANT_ID, 'e1');
    expect(expense.createMany).not.toHaveBeenCalled();
  });

  it('já paga: não muda nada, não gera outra e não publica', async () => {
    const { service, expense, publish } = setup({}, { ...rent, paidAt: new Date() });
    await service.pay(DEFAULT_RESTAURANT_ID, 'e1');
    expect(expense.updateMany).not.toHaveBeenCalled();
    expect(expense.createMany).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  });

  it('em corrida com outro pagamento, quem perde não gera a seguinte', async () => {
    const { service, expense } = setup({ updateMany: vi.fn().mockResolvedValue({ count: 0 }) });
    await service.pay(DEFAULT_RESTAURANT_ID, 'e1');
    expect(expense.createMany).not.toHaveBeenCalled();
  });

  it('despesa de outro restaurante dá 404', async () => {
    await expect(setup({}, null).service.pay(DEFAULT_RESTAURANT_ID, 'e1')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('ExpensesService.unpay', () => {
  const paid = { ...rent, paidAt: new Date('2026-12-02T10:00:00.000Z') };

  it('desfaz o pagamento quando a seguinte ainda não existe', async () => {
    const { service, expense, publish } = setup({}, paid);
    await service.unpay(DEFAULT_RESTAURANT_ID, 'e1');
    expect(expense.updateMany).toHaveBeenCalledWith({
      where: { id: 'e1', restaurantId: DEFAULT_RESTAURANT_ID },
      data: { paidAt: null },
    });
    expect(publish).toHaveBeenCalled();
  });

  it('recusa quando a conta do mês seguinte já foi gerada', async () => {
    const { service, expense } = setup({ count: vi.fn().mockResolvedValue(1) }, paid);
    await expect(service.unpay(DEFAULT_RESTAURANT_ID, 'e1')).rejects.toBeInstanceOf(ConflictException);
    expect(expense.updateMany).not.toHaveBeenCalled();
  });

  it('conta que já está em aberto não muda', async () => {
    const { service, expense } = setup();
    await service.unpay(DEFAULT_RESTAURANT_ID, 'e1');
    expect(expense.updateMany).not.toHaveBeenCalled();
  });
});

describe('ExpensesService.remove', () => {
  it('apaga só do próprio restaurante e publica', async () => {
    const { service, expense, publish } = setup();
    await service.remove(DEFAULT_RESTAURANT_ID, 'e1');
    expect(expense.deleteMany).toHaveBeenCalledWith({ where: { id: 'e1', restaurantId: DEFAULT_RESTAURANT_ID } });
    expect(publish).toHaveBeenCalled();
  });

  it('inexistente dá 404', async () => {
    const { service } = setup({ deleteMany: vi.fn().mockResolvedValue({ count: 0 }) });
    await expect(service.remove(DEFAULT_RESTAURANT_ID, 'x')).rejects.toBeInstanceOf(NotFoundException);
  });
});
