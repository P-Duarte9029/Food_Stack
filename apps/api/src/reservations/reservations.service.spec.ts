import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { REALTIME_EVENTS } from '@food-stack/shared';
import type { AuthUser } from '../auth/session.service';
import type { PrismaService } from '../prisma.service';
import type { RealtimeGateway } from '../realtime/realtime.gateway';
import { ReservationsService } from './reservations.service';

const RESTAURANT_ID = 'restaurant-1';
const user: AuthUser = {
  id: 'waiter-1',
  role: 'waiter',
  restaurantId: RESTAURANT_ID,
  name: 'Carla',
  email: 'carla@teste.com',
};
const NOW = new Date('2026-12-04T15:00:00.000Z');
const input = {
  table: 4,
  customerName: 'Maria',
  partySize: 4,
  reservedAt: '2026-12-04T22:30:00.000Z',
  phone: null,
  notes: null,
};
const record = {
  id: 'r1',
  table: 4,
  customerName: 'Maria',
  partySize: 4,
  reservedAt: new Date(input.reservedAt),
  phone: null,
  notes: null,
  status: 'active' as const,
  tableSessionId: null,
  createdBy: { name: 'Carla' },
};

function setup(overrides: Record<string, unknown> = {}) {
  const reservation = {
    findMany: vi.fn().mockResolvedValue([record]),
    findFirst: vi.fn().mockResolvedValue(null),
    create: vi.fn().mockResolvedValue(record),
    updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    ...overrides,
  };
  const restaurant = { findUniqueOrThrow: vi.fn().mockResolvedValue({ tablesCount: 10 }) };
  const publish = vi.fn();
  const service = new ReservationsService(
    { reservation, restaurant } as unknown as PrismaService,
    { publish } as unknown as RealtimeGateway,
  );
  return { service, reservation, publish };
}

describe('ReservationsService', () => {
  afterEach(() => vi.useRealTimers());

  it('cria a reserva com o autor da sessão e publica as reservas ativas', async () => {
    vi.useFakeTimers({ now: NOW });
    const { service, reservation, publish } = setup();
    const created = await service.create(user, input);
    const data = reservation.create.mock.calls[0]?.[0].data;
    expect(data).toMatchObject({ restaurantId: RESTAURANT_ID, table: 4, createdById: 'waiter-1', partySize: 4 });
    expect(data.reservedAt).toEqual(new Date(input.reservedAt));
    expect(created).toMatchObject({ id: 'r1', status: 'active', createdByName: 'Carla' });
    expect(publish).toHaveBeenCalledWith(RESTAURANT_ID, REALTIME_EVENTS.reservationsChanged, [created]);
  });

  it('recusa horário no passado (com tolerância) e mesa inexistente', async () => {
    vi.useFakeTimers({ now: NOW });
    const { service } = setup();
    await expect(
      service.create(user, { ...input, reservedAt: '2026-12-04T14:00:00.000Z' }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.create(user, { ...input, reservedAt: '2026-12-04T14:57:00.000Z' }),
    ).resolves.toBeDefined();
    await expect(service.create(user, { ...input, table: 11 })).rejects.toThrow(BadRequestException);
  });

  it('reenvio com o mesmo id devolve a reserva já criada, sem criar outra', async () => {
    const { service, reservation } = setup({ findFirst: vi.fn().mockResolvedValue(record) });
    const again = await service.create(user, { ...input, id: '6f1d2c3e-1111-4222-8333-444455556666' });
    expect(again.id).toBe('r1');
    expect(reservation.create).not.toHaveBeenCalled();
  });

  it('cancela só reserva ativa do restaurante e publica', async () => {
    const { service, reservation, publish } = setup();
    await service.cancel(RESTAURANT_ID, 'r1');
    expect(reservation.updateMany.mock.calls[0]?.[0]).toEqual({
      where: { id: 'r1', restaurantId: RESTAURANT_ID, status: 'active' },
      data: { status: 'cancelled' },
    });
    expect(publish).toHaveBeenCalled();
  });

  it('cancelar de novo não é erro; atendida dá conflito; inexistente dá 404', async () => {
    const none = { updateMany: vi.fn().mockResolvedValue({ count: 0 }) };
    await expect(
      setup({ ...none, findFirst: vi.fn().mockResolvedValue({ status: 'cancelled' }) }).service.cancel(RESTAURANT_ID, 'r1'),
    ).resolves.toBeUndefined();
    await expect(
      setup({ ...none, findFirst: vi.fn().mockResolvedValue({ status: 'seated' }) }).service.cancel(RESTAURANT_ID, 'r1'),
    ).rejects.toThrow(ConflictException);
    await expect(setup(none).service.cancel(RESTAURANT_ID, 'r1')).rejects.toThrow(NotFoundException);
  });

  it('marca como atendida só reserva ativa da mesma mesa e restaurante; senão ignora', async () => {
    const { service, reservation, publish } = setup();
    await service.markSeated(RESTAURANT_ID, 'r1', { id: 's1', table: 4 });
    expect(reservation.updateMany.mock.calls[0]?.[0]).toEqual({
      where: { id: 'r1', restaurantId: RESTAURANT_ID, table: 4, status: 'active' },
      data: { status: 'seated', tableSessionId: 's1' },
    });
    expect(publish).toHaveBeenCalledTimes(1);

    const ignored = setup({ updateMany: vi.fn().mockResolvedValue({ count: 0 }) });
    await ignored.service.markSeated(RESTAURANT_ID, 'r1', { id: 's1', table: 5 });
    expect(ignored.publish).not.toHaveBeenCalled();
  });
});
