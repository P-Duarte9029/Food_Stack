import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import {
  REALTIME_EVENTS,
  dishIngredients,
  menuItemPriceCents,
  nextOrderStatus,
  sameSize,
  type CreateOrderInput,
  type Order,
  type Role,
} from '@food-stack/shared';
import { isUniqueViolation } from '../common/prisma-errors';
import { PrismaService } from '../prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { customizationKey, resolveAddons, resolveRemovedIngredients, type ResolvedAddon } from './order-customization';
import { toOrder } from './order.mapper';

/** Tamanho gravado no pedido: exigido (e validado) só quando o prato tem tamanhos cadastrados. */
const resolveSize = (menuItem: { sizes: string[] }, requested: string | null): string | null => {
  if (menuItem.sizes.length === 0) {
    if (requested !== null) throw new BadRequestException('Este prato não tem tamanhos');
    return null;
  }
  if (requested === null) throw new BadRequestException('Informe o tamanho do prato');
  const match = menuItem.sizes.find((size) => sameSize(size, requested));
  if (!match) throw new BadRequestException('Tamanho inexistente para este prato');
  return match;
};

const orderInclude = {
  items: {
    select: {
      menuItemId: true,
      name: true,
      size: true,
      quantity: true,
      unitPriceCents: true,
      ingredients: true,
      ingredientQuantities: true,
      removedIngredients: true,
      freeAddonQuantity: true,
      addons: {
        select: { addonId: true, name: true, unitPriceCents: true, quantity: true },
        orderBy: { name: 'asc' },
      },
    },
    orderBy: [{ name: 'asc' }, { size: 'asc' }],
  },
  tableSession: {
    select: {
      customerName: true,
      payments: { select: { checkId: true, method: true, amountCents: true }, orderBy: { createdAt: 'asc' } },
    },
  },
  check: { select: { name: true } },
  createdBy: { select: { name: true } },
  advancedBy: { select: { name: true } },
} satisfies Prisma.OrderInclude;

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async list(restaurantId: string): Promise<Order[]> {
    const records = await this.prisma.order.findMany({
      where: { restaurantId },
      orderBy: { createdAt: 'asc' },
      include: orderInclude,
    });
    return records.map(toOrder);
  }

  async create(restaurantId: string, userId: string, input: CreateOrderInput): Promise<Order> {
    if (input.id) {
      const existing = await this.findForRetry(restaurantId, input.id);
      if (existing) return existing;
    }

    // Pedido de balcão não tem mesa, mesa aberta nem comanda.
    let target: { tableSessionId: string | null; checkId: string | null } = {
      tableSessionId: null,
      checkId: null,
    };
    if (input.table !== undefined) {
      const restaurant = await this.prisma.restaurant.findUniqueOrThrow({
        where: { id: restaurantId },
        select: { tablesCount: true },
      });
      if (input.table > restaurant.tablesCount) {
        throw new BadRequestException('Mesa inexistente');
      }
      target = await this.resolveTarget(restaurantId, input, input.table);
    }

    const menuItemIds = [...new Set(input.items.map((item) => item.menuItemId))];
    const menuItems = await this.prisma.menuItem.findMany({
      where: { restaurantId, id: { in: menuItemIds } },
      select: {
        id: true,
        name: true,
        sizes: true,
        priceCents: true,
        sizePrices: true,
        ingredients: true,
        ingredientQuantities: true,
        freeAddonQuantity: true,
      },
    });
    if (menuItems.length !== menuItemIds.length) {
      throw new BadRequestException('Item inexistente no cardápio');
    }
    const menuItemById = new Map(menuItems.map((menuItem) => [menuItem.id, menuItem]));

    const catalog = new Map(
      (
        await this.prisma.addon.findMany({
          where: { restaurantId },
          select: { id: true, name: true, priceCents: true, menuItemIds: true },
        })
      ).map((addon) => [addon.id, addon]),
    );

    // Uma linha por prato, tamanho e personalização; repetidas somam as quantidades.
    const lines = new Map<
      string,
      {
        menuItemId: string;
        name: string;
        size: string | null;
        quantity: number;
        unitPriceCents: number | null;
        ingredients: string[];
        ingredientQuantities: number[];
        removedIngredients: string[];
        freeAddonQuantity: number;
        addons: ResolvedAddon[];
      }
    >();
    for (const item of input.items) {
      const menuItem = menuItemById.get(item.menuItemId);
      if (!menuItem) throw new BadRequestException('Item inexistente no cardápio');
      const size = resolveSize(menuItem, item.size ?? null);
      const addons = resolveAddons(item.addons, catalog, menuItem.id);
      const removedIngredients = resolveRemovedIngredients(
        item.removedIngredients,
        dishIngredients(menuItem),
      );
      const key = `${menuItem.id}|${size ?? ''}|${customizationKey(addons, removedIngredients)}`;
      const line = lines.get(key);
      if (line) line.quantity += item.quantity;
      else {
        lines.set(key, {
          menuItemId: menuItem.id,
          name: menuItem.name,
          size,
          quantity: item.quantity,
          // O preço vem sempre do cardápio, nunca do cliente.
          unitPriceCents: menuItemPriceCents(menuItem, size),
          // Ingredientes da época, como o nome e o preço: vêm sempre do cardápio.
          ingredients: menuItem.ingredients,
          ingredientQuantities: dishIngredients(menuItem).map((ingredient) => ingredient.quantity),
          removedIngredients,
          // Franquia da época, como o preço: vem sempre do cardápio, nunca do cliente.
          freeAddonQuantity: menuItem.freeAddonQuantity,
          addons,
        });
      }
    }

    let order: Order;
    try {
      order = toOrder(
        await this.prisma.order.create({
          data: {
            id: input.id,
            restaurantId,
            table: input.table ?? null,
            counterName: input.counterName ?? null,
            tableSessionId: target.tableSessionId,
            checkId: target.checkId,
            createdById: userId,
            notes: input.notes || null,
            items: {
              create: [...lines.values()].map(({ addons, ...line }) => ({
                ...line,
                addons: { create: addons },
              })),
            },
          },
          include: orderInclude,
        }),
      );
    } catch (error) {
      // Dois reenvios simultâneos do mesmo pedido: o segundo apenas devolve o já criado.
      const existing =
        input.id && isUniqueViolation(error) ? await this.findForRetry(restaurantId, input.id) : null;
      if (existing) return existing;
      throw error;
    }
    this.realtime.publish(restaurantId, REALTIME_EVENTS.orderCreated, order);
    return order;
  }

  /** Mesa aberta e comanda do pedido; mesas abertas antes das comandas ficam sem comanda. */
  private async resolveTarget(
    restaurantId: string,
    input: CreateOrderInput,
    table: number,
  ): Promise<{ tableSessionId: string; checkId: string | null }> {
    const session = await this.prisma.tableSession.findFirst({
      where: {
        restaurantId,
        closedAt: null,
        table,
        ...(input.tableSessionId ? { id: input.tableSessionId } : {}),
      },
      select: { id: true, checks: { where: { closedAt: null }, select: { id: true } } },
    });
    if (!session) throw new BadRequestException('Abra a mesa antes de enviar o pedido');

    if (input.checkId) {
      if (!session.checks.some((check) => check.id === input.checkId)) {
        throw new BadRequestException('A comanda não está aberta');
      }
      return { tableSessionId: session.id, checkId: input.checkId };
    }
    if (session.checks.length > 1) throw new BadRequestException('Informe a comanda do pedido');
    return { tableSessionId: session.id, checkId: session.checks[0]?.id ?? null };
  }

  private async findForRetry(restaurantId: string, id: string): Promise<Order | null> {
    const existing = await this.prisma.order.findUnique({ where: { id }, include: orderInclude });
    if (!existing) return null;
    if (existing.restaurantId !== restaurantId) throw new ConflictException('Identificador de pedido já utilizado');
    return toOrder(existing);
  }

  /** Avança o status um passo e registra quem avançou (o nome aparece no histórico). */
  async advance(restaurantId: string, user: { id: string }, id: string): Promise<Order> {
    const current = await this.prisma.order.findFirst({
      where: { id, restaurantId },
      select: { status: true },
    });
    if (!current) throw new NotFoundException('Pedido não encontrado');

    const next = nextOrderStatus(current.status);
    if (!next) {
      throw new ConflictException(
        current.status === 'delivered' ? 'O pedido já foi entregue' : 'O pedido já está pronto',
      );
    }

    const { count } = await this.prisma.order.updateMany({
      where: { id, restaurantId, status: current.status },
      data: { status: next, advancedById: user.id },
    });
    if (count === 0) throw new ConflictException('O status do pedido mudou, atualize a tela');

    const record = await this.prisma.order.findUniqueOrThrow({
      where: { id },
      include: orderInclude,
    });
    const order = toOrder(record);
    this.realtime.publish(restaurantId, REALTIME_EVENTS.orderUpdated, order);
    return order;
  }

  /** Marca como entregue um pedido pronto. Só quem criou o pedido (ou o gerente) pode. */
  async deliver(
    restaurantId: string,
    user: { id: string; role: Role },
    id: string,
  ): Promise<Order> {
    const current = await this.prisma.order.findFirst({
      where: { id, restaurantId },
      select: { status: true, createdById: true },
    });
    if (!current) throw new NotFoundException('Pedido não encontrado');
    if (user.role !== 'manager' && current.createdById !== user.id) {
      throw new ForbiddenException('Só quem criou o pedido pode marcá-lo como entregue');
    }

    if (current.status === 'delivered') return this.findOrder(id); // reenvio: já entregue
    if (current.status !== 'ready') throw new ConflictException('O pedido ainda não está pronto');

    const { count } = await this.prisma.order.updateMany({
      where: { id, restaurantId, status: 'ready' },
      data: { status: 'delivered' },
    });
    if (count === 0) throw new ConflictException('O status do pedido mudou, atualize a tela');

    const order = await this.findOrder(id);
    this.realtime.publish(restaurantId, REALTIME_EVENTS.orderUpdated, order);
    return order;
  }

  private async findOrder(id: string): Promise<Order> {
    return toOrder(
      await this.prisma.order.findUniqueOrThrow({ where: { id }, include: orderInclude }),
    );
  }
}
