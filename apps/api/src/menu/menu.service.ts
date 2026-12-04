import { Injectable, NotFoundException } from '@nestjs/common';
import {
  REALTIME_EVENTS,
  canonicalCategory,
  dishIngredients,
  type CreateMenuItemInput,
  type MenuItem,
} from '@food-stack/shared';
import { ADDON_SELECT } from '../addons/addons.service';
import { PrismaService } from '../prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

const MENU_ITEM_SELECT = {
  id: true,
  name: true,
  category: true,
  sizes: true,
  priceCents: true,
  sizePrices: true,
  ingredients: true,
  ingredientQuantities: true,
  freeAddonQuantity: true,
} as const;

/** Quantidade de cada ingrediente, sempre completa (ausente = 1). */
const ingredientData = (input: CreateMenuItemInput) => ({
  ingredients: input.ingredients,
  ingredientQuantities: dishIngredients(input).map((ingredient) => ingredient.quantity),
});

/** Só um dos preços vale: com tamanhos, o de cada tamanho; sem tamanhos, o único. */
const priceData = (input: CreateMenuItemInput) =>
  input.sizes.length > 0
    ? { priceCents: null, sizePrices: input.sizePrices }
    : { priceCents: input.priceCents ?? null, sizePrices: [] };

@Injectable()
export class MenuService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  list(restaurantId: string): Promise<MenuItem[]> {
    return this.prisma.menuItem.findMany({
      where: { restaurantId },
      orderBy: { createdAt: 'asc' },
      select: MENU_ITEM_SELECT,
    });
  }

  async create(restaurantId: string, input: CreateMenuItemInput): Promise<MenuItem> {
    const category = await this.canonicalCategoryFor(restaurantId, input.category);
    const item = await this.prisma.menuItem.create({
      data: {
        name: input.name,
        sizes: input.sizes,
        ...ingredientData(input),
        ...priceData(input),
        freeAddonQuantity: input.freeAddonQuantity,
        category,
        restaurantId,
      },
      select: MENU_ITEM_SELECT,
    });
    await this.publishChange(restaurantId);
    return item;
  }

  /** Substitui nome, categoria, tamanhos, preços e ingredientes. Pedidos já feitos guardam o nome da época. */
  async update(restaurantId: string, id: string, input: CreateMenuItemInput): Promise<MenuItem> {
    const category = await this.canonicalCategoryFor(restaurantId, input.category);
    const { count } = await this.prisma.menuItem.updateMany({
      where: { id, restaurantId },
      data: {
        name: input.name,
        sizes: input.sizes,
        ...ingredientData(input),
        ...priceData(input),
        freeAddonQuantity: input.freeAddonQuantity,
        category,
      },
    });
    if (count === 0) throw new NotFoundException('Prato não encontrado');
    const item = await this.prisma.menuItem.findFirstOrThrow({
      where: { id, restaurantId },
      select: MENU_ITEM_SELECT,
    });
    await this.publishChange(restaurantId);
    return item;
  }

  async remove(restaurantId: string, id: string): Promise<void> {
    const { count } = await this.prisma.menuItem.deleteMany({
      where: { id, restaurantId },
    });
    if (count === 0) throw new NotFoundException('Prato não encontrado');
    await this.releaseAddonsFrom(restaurantId, id);
    await this.publishChange(restaurantId);
  }

  /** Tira o prato removido das listas de adicionais; lista que esvazia volta a valer para todos os pratos. */
  private async releaseAddonsFrom(restaurantId: string, menuItemId: string): Promise<void> {
    const changed = await this.prisma.$executeRaw`
      UPDATE "addons"
      SET "menuItemIds" = array_remove("menuItemIds", ${menuItemId})
      WHERE "restaurantId" = ${restaurantId} AND ${menuItemId} = ANY("menuItemIds")`;
    if (changed === 0) return;
    this.realtime.publish(
      restaurantId,
      REALTIME_EVENTS.addonsChanged,
      await this.prisma.addon.findMany({
        where: { restaurantId },
        orderBy: { createdAt: 'asc' },
        select: ADDON_SELECT,
      }),
    );
  }

  private async canonicalCategoryFor(restaurantId: string, input: string): Promise<string> {
    const existing = await this.prisma.menuItem.findMany({
      where: { restaurantId },
      distinct: ['category'],
      orderBy: { createdAt: 'asc' },
      select: { category: true },
    });
    return canonicalCategory(
      existing.map((row) => row.category),
      input,
    );
  }

  private async publishChange(restaurantId: string): Promise<void> {
    this.realtime.publish(restaurantId, REALTIME_EVENTS.menuChanged, await this.list(restaurantId));
  }
}
