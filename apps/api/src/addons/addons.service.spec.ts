import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { REALTIME_EVENTS } from '@food-stack/shared';
import type { PrismaService } from '../prisma.service';
import type { RealtimeGateway } from '../realtime/realtime.gateway';
import { AddonsService } from './addons.service';

const RESTAURANT_ID = 'restaurant-1';
const input = { name: 'Bacon extra', priceCents: 500, menuItemIds: [] };

function setup(overrides: Record<string, unknown> = {}) {
  const addon = {
    findMany: vi.fn().mockResolvedValue([{ id: 'a1', name: 'Queijo extra' }]),
    create: vi.fn().mockResolvedValue({ id: 'a2', ...input }),
    updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    findFirstOrThrow: vi.fn().mockResolvedValue({ id: 'a1', ...input }),
    deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
    ...overrides,
  };
  const menuItem = { count: vi.fn().mockResolvedValue(2) };
  const publish = vi.fn();
  const service = new AddonsService(
    { addon, menuItem } as unknown as PrismaService,
    { publish } as unknown as RealtimeGateway,
  );
  return { service, addon, menuItem, publish };
}

describe('AddonsService', () => {
  it('cria no restaurante e publica a lista', async () => {
    const { service, addon, publish } = setup();
    await service.create(RESTAURANT_ID, input);
    expect(addon.create.mock.calls[0]?.[0].data).toEqual({ ...input, restaurantId: RESTAURANT_ID });
    expect(publish).toHaveBeenCalledWith(RESTAURANT_ID, REALTIME_EVENTS.addonsChanged, expect.anything());
  });

  it('recusa nome repetido ignorando caixa e acento, mas deixa regravar o próprio', async () => {
    const { service } = setup();
    await expect(service.create(RESTAURANT_ID, { ...input, name: 'QUEIJO EXTRA' })).rejects.toBeInstanceOf(
      ConflictException,
    );
    await expect(
      service.update(RESTAURANT_ID, 'a1', { ...input, name: 'queijo extra', priceCents: 450 }),
    ).resolves.toBeDefined();
  });

  it('só aceita pratos do próprio restaurante na lista de pratos liberados', async () => {
    const { service, addon, menuItem } = setup();
    await service.create(RESTAURANT_ID, { ...input, menuItemIds: ['m1', 'm2'] });
    expect(menuItem.count.mock.calls[0]?.[0].where).toEqual({
      restaurantId: RESTAURANT_ID,
      id: { in: ['m1', 'm2'] },
    });
    expect(addon.create.mock.calls[0]?.[0].data.menuItemIds).toEqual(['m1', 'm2']);

    menuItem.count.mockResolvedValue(1);
    await expect(service.update(RESTAURANT_ID, 'a1', { ...input, menuItemIds: ['m1', 'x'] })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('lista vazia não consulta o cardápio', async () => {
    const { service, menuItem } = setup();
    await service.create(RESTAURANT_ID, input);
    expect(menuItem.count).not.toHaveBeenCalled();
  });

  it('atualiza e remove só dentro do restaurante; inexistente vira 404', async () => {
    const { service, addon } = setup();
    await service.update(RESTAURANT_ID, 'a1', input);
    expect(addon.updateMany.mock.calls[0]?.[0].where).toEqual({ id: 'a1', restaurantId: RESTAURANT_ID });
    await service.remove(RESTAURANT_ID, 'a1');
    expect(addon.deleteMany.mock.calls[0]?.[0].where).toEqual({ id: 'a1', restaurantId: RESTAURANT_ID });

    const missing = setup({ updateMany: vi.fn().mockResolvedValue({ count: 0 }), deleteMany: vi.fn().mockResolvedValue({ count: 0 }) });
    await expect(missing.service.update(RESTAURANT_ID, 'x', input)).rejects.toBeInstanceOf(NotFoundException);
    await expect(missing.service.remove(RESTAURANT_ID, 'x')).rejects.toBeInstanceOf(NotFoundException);
    expect(missing.publish).not.toHaveBeenCalled();
  });
});
