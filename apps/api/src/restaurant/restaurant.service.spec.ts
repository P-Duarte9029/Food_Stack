import { describe, expect, it, vi } from 'vitest';
import { REALTIME_EVENTS } from '@food-stack/shared';
import type { PrismaService } from '../prisma.service';
import type { RealtimeGateway } from '../realtime/realtime.gateway';
import { RestaurantService, toSettingsView } from './restaurant.service';

function setup(prisma: Record<string, unknown>) {
  const publish = vi.fn();
  const service = new RestaurantService(
    prisma as unknown as PrismaService,
    { publish } as unknown as RealtimeGateway,
  );
  return { service, publish };
}

describe('toSettingsView', () => {
  it('traduz a flag do banco para o objeto de módulos', () => {
    expect(toSettingsView({ tablesCount: 8, financeEnabled: true, performanceEnabled: false })).toEqual({
      tablesCount: 8,
      modules: { finance: true, performance: false },
    });
  });
});

describe('RestaurantService', () => {
  it('as configurações trazem os módulos ligados do restaurante do usuário', async () => {
    const findUniqueOrThrow = vi.fn().mockResolvedValue({ tablesCount: 12, financeEnabled: false, performanceEnabled: true });
    const { service } = setup({ restaurant: { findUniqueOrThrow } });

    expect(await service.getSettings('r1')).toEqual({
      tablesCount: 12,
      modules: { finance: false, performance: true },
    });
    expect(findUniqueOrThrow.mock.calls[0]?.[0].where).toEqual({ id: 'r1' });
  });

  it('o gerente altera só as mesas: a flag do módulo nunca vai no update e o aviso leva os módulos', async () => {
    const update = vi.fn().mockResolvedValue({ tablesCount: 20, financeEnabled: true, performanceEnabled: false });
    const { service, publish } = setup({ restaurant: { update } });

    const result = await service.updateSettings('r1', { tablesCount: 20 });

    expect(update.mock.calls[0]?.[0].data).toEqual({ tablesCount: 20 });
    expect(result).toEqual({ tablesCount: 20, modules: { finance: true, performance: false } });
    expect(publish).toHaveBeenCalledWith('r1', REALTIME_EVENTS.settingsChanged, result);
  });
});
