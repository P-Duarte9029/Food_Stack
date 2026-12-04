import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { REALTIME_EVENTS } from '@food-stack/shared';
import type { PrismaService } from '../prisma.service';
import type { RealtimeGateway } from '../realtime/realtime.gateway';
import { MenuService } from './menu.service';

const RESTAURANT_ID = 'restaurant-1';
const input = {
  name: 'Batata frita',
  category: 'porções',
  sizes: ['Média', 'Grande'],
  priceCents: null,
  sizePrices: [2000, 3000],
  ingredients: ['Batata', 'Sal'],
  ingredientQuantities: [2, 1],
  freeAddonQuantity: 0,
};

function setup(updated: number) {
  const create = vi.fn().mockResolvedValue({ id: 'm1', ...input });
  const updateMany = vi.fn().mockResolvedValue({ count: updated });
  const findMany = vi.fn().mockResolvedValue([{ category: 'Porções' }]);
  const findFirstOrThrow = vi.fn().mockResolvedValue({ id: 'm1', ...input, category: 'Porções' });
  const publish = vi.fn();
  const service = new MenuService(
    { menuItem: { create, updateMany, findMany, findFirstOrThrow } } as unknown as PrismaService,
    { publish } as unknown as RealtimeGateway,
  );
  return { service, create, updateMany, publish };
}

describe('MenuService.update', () => {
  it('atualiza só dentro do restaurante, reaproveita a grafia da categoria e publica', async () => {
    const { service, updateMany, publish } = setup(1);

    await service.update(RESTAURANT_ID, 'm1', input);

    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'm1', restaurantId: RESTAURANT_ID },
      data: { ...input, category: 'Porções' },
    });
    expect(publish).toHaveBeenCalledWith(RESTAURANT_ID, REALTIME_EVENTS.menuChanged, expect.anything());
  });

  it('recusa prato inexistente ou de outro restaurante', async () => {
    const { service, publish } = setup(0);

    await expect(service.update(RESTAURANT_ID, 'm1', input)).rejects.toBeInstanceOf(NotFoundException);
    expect(publish).not.toHaveBeenCalled();
  });
});

describe('MenuService preços', () => {
  it('prato com tamanhos grava só os preços por tamanho', async () => {
    const { service, create } = setup(1);
    await service.create(RESTAURANT_ID, { ...input, priceCents: 999 });
    expect(create.mock.calls[0]?.[0].data).toMatchObject({ priceCents: null, sizePrices: [2000, 3000] });
  });

  it('prato sem tamanhos grava só o preço único', async () => {
    const { service, create } = setup(1);
    await service.create(RESTAURANT_ID, {
      name: 'Pudim',
      category: 'Sobremesas',
      freeAddonQuantity: 0,
      sizes: [],
      priceCents: 1250,
      sizePrices: [],
      ingredients: ['Leite'],
      ingredientQuantities: [],
    });
    expect(create.mock.calls[0]?.[0].data).toMatchObject({ priceCents: 1250, sizePrices: [] });
  });

  it('completa a quantidade dos ingredientes com 1 quando o cliente não envia', async () => {
    const { service, create } = setup(1);
    await service.create(RESTAURANT_ID, { ...input, ingredientQuantities: [] });
    expect(create.mock.calls[0]?.[0].data).toMatchObject({
      ingredients: ['Batata', 'Sal'],
      ingredientQuantities: [1, 1],
    });
  });

  it('grava os ingredientes no cadastro e na edição', async () => {
    const { service, create, updateMany } = setup(1);
    await service.create(RESTAURANT_ID, input);
    await service.update(RESTAURANT_ID, 'm1', input);
    expect(create.mock.calls[0]?.[0].data.ingredients).toEqual(['Batata', 'Sal']);
    expect(updateMany.mock.calls[0]?.[0].data.ingredients).toEqual(['Batata', 'Sal']);
  });
});

describe('MenuService.remove', () => {
  function setupRemove(addonsChanged: number) {
    const deleteMany = vi.fn().mockResolvedValue({ count: 1 });
    const executeRaw = vi.fn().mockResolvedValue(addonsChanged);
    const addonFindMany = vi.fn().mockResolvedValue([{ id: 'a1', name: 'Bacon', priceCents: 500, menuItemIds: [] }]);
    const publish = vi.fn();
    const service = new MenuService(
      {
        menuItem: { deleteMany, findMany: vi.fn().mockResolvedValue([]) },
        addon: { findMany: addonFindMany },
        $executeRaw: executeRaw,
      } as unknown as PrismaService,
      { publish } as unknown as RealtimeGateway,
    );
    return { service, publish };
  }

  it('tira o prato das listas de adicionais e republica os adicionais', async () => {
    const { service, publish } = setupRemove(1);
    await service.remove(RESTAURANT_ID, 'm1');
    expect(publish).toHaveBeenCalledWith(RESTAURANT_ID, REALTIME_EVENTS.addonsChanged, expect.anything());
    expect(publish).toHaveBeenCalledWith(RESTAURANT_ID, REALTIME_EVENTS.menuChanged, expect.anything());
  });

  it('sem adicional afetado, não republica os adicionais', async () => {
    const { service, publish } = setupRemove(0);
    await service.remove(RESTAURANT_ID, 'm1');
    expect(publish).not.toHaveBeenCalledWith(RESTAURANT_ID, REALTIME_EVENTS.addonsChanged, expect.anything());
  });
});

describe('MenuService.freeAddonQuantity', () => {
  it('grava a franquia de adicionais do prato ao criar e ao atualizar', async () => {
    const { service, create, updateMany } = setup(1);
    await service.create(RESTAURANT_ID, { ...input, freeAddonQuantity: 2 });
    expect(create.mock.calls[0]?.[0].data.freeAddonQuantity).toBe(2);
    await service.update(RESTAURANT_ID, 'm1', { ...input, freeAddonQuantity: 3 });
    expect(updateMany.mock.calls[0]?.[0].data.freeAddonQuantity).toBe(3);
  });
});
