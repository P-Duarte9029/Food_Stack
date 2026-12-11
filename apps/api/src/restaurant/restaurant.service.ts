import { Injectable } from '@nestjs/common';
import {
  REALTIME_EVENTS,
  type RestaurantSettings,
  type RestaurantSettingsView,
} from '@food-stack/shared';
import { PrismaService } from '../prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

const settingsSelect = { tablesCount: true, financeEnabled: true, performanceEnabled: true } as const;

/** Configurações como o cliente as lê: número de mesas e módulos ligados. */
export const toSettingsView = (record: {
  tablesCount: number;
  financeEnabled: boolean;
  performanceEnabled: boolean;
}): RestaurantSettingsView => ({
  tablesCount: record.tablesCount,
  modules: { finance: record.financeEnabled, performance: record.performanceEnabled },
});

@Injectable()
export class RestaurantService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async getSettings(restaurantId: string): Promise<RestaurantSettingsView> {
    const restaurant = await this.prisma.restaurant.findUniqueOrThrow({
      where: { id: restaurantId },
      select: settingsSelect,
    });
    return toSettingsView(restaurant);
  }

  async updateSettings(
    restaurantId: string,
    settings: RestaurantSettings,
  ): Promise<RestaurantSettingsView> {
    const restaurant = await this.prisma.restaurant.update({
      where: { id: restaurantId },
      data: { tablesCount: settings.tablesCount },
      select: settingsSelect,
    });
    const result = toSettingsView(restaurant);
    this.realtime.publish(restaurantId, REALTIME_EVENTS.settingsChanged, result);
    return result;
  }
}
