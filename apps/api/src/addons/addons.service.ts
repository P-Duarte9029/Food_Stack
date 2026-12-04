import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { REALTIME_EVENTS, sameName, type Addon, type CreateAddonInput } from '@food-stack/shared';
import { PrismaService } from '../prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

export const ADDON_SELECT = { id: true, name: true, priceCents: true, menuItemIds: true } as const;

@Injectable()
export class AddonsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  list(restaurantId: string): Promise<Addon[]> {
    return this.prisma.addon.findMany({
      where: { restaurantId },
      orderBy: { createdAt: 'asc' },
      select: ADDON_SELECT,
    });
  }

  async create(restaurantId: string, input: CreateAddonInput): Promise<Addon> {
    await this.assertNameFree(restaurantId, input.name);
    await this.assertMenuItemsExist(restaurantId, input.menuItemIds);
    const addon = await this.prisma.addon.create({
      data: { ...input, restaurantId },
      select: ADDON_SELECT,
    });
    await this.publishChange(restaurantId);
    return addon;
  }

  /** Pedidos já feitos guardam o nome e o preço da época. */
  async update(restaurantId: string, id: string, input: CreateAddonInput): Promise<Addon> {
    await this.assertNameFree(restaurantId, input.name, id);
    await this.assertMenuItemsExist(restaurantId, input.menuItemIds);
    const { count } = await this.prisma.addon.updateMany({
      where: { id, restaurantId },
      data: input,
    });
    if (count === 0) throw new NotFoundException('Adicional não encontrado');
    const addon = await this.prisma.addon.findFirstOrThrow({
      where: { id, restaurantId },
      select: ADDON_SELECT,
    });
    await this.publishChange(restaurantId);
    return addon;
  }

  async remove(restaurantId: string, id: string): Promise<void> {
    const { count } = await this.prisma.addon.deleteMany({ where: { id, restaurantId } });
    if (count === 0) throw new NotFoundException('Adicional não encontrado');
    await this.publishChange(restaurantId);
  }

  private async assertMenuItemsExist(restaurantId: string, menuItemIds: readonly string[]): Promise<void> {
    if (menuItemIds.length === 0) return;
    const found = await this.prisma.menuItem.count({
      where: { restaurantId, id: { in: [...menuItemIds] } },
    });
    if (found !== menuItemIds.length) throw new BadRequestException('Prato inexistente no cardápio');
  }

  private async assertNameFree(restaurantId: string, name: string, ignoreId?: string): Promise<void> {
    const existing = await this.prisma.addon.findMany({
      where: { restaurantId },
      select: { id: true, name: true },
    });
    if (existing.some((addon) => addon.id !== ignoreId && sameName(addon.name, name))) {
      throw new ConflictException('Já existe um adicional com esse nome');
    }
  }

  private async publishChange(restaurantId: string): Promise<void> {
    this.realtime.publish(restaurantId, REALTIME_EVENTS.addonsChanged, await this.list(restaurantId));
  }
}
