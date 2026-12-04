import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  REALTIME_EVENTS,
  canCloseTableSession,
  type AddGuestCheckInput,
  type GuestCheck,
  type OpenTableSessionInput,
  type TableBill,
  type TableSession,
} from '@food-stack/shared';
import type { AuthUser } from '../auth/session.service';
import { PrismaService } from '../prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { ReservationsService } from '../reservations/reservations.service';
import { tableSessionSelect, toTableSession } from './table-session.mapper';
import { buildTableBill, type BillGroup } from './table-bill';

const isUniqueViolation = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';

@Injectable()
export class TableSessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
    private readonly reservations: ReservationsService,
  ) {}

  async listOpen(restaurantId: string): Promise<TableSession[]> {
    const records = await this.prisma.tableSession.findMany({
      where: { restaurantId, closedAt: null },
      orderBy: { openedAt: 'asc' },
      select: tableSessionSelect,
    });
    return records.map(toTableSession);
  }

  /**
   * Consumo da mesa (todas as comandas) ou de uma comanda, para o atendente conferir antes de
   * fechar. Soma todos os pedidos, em qualquer status; o preço é o gravado no pedido.
   */
  async bill(restaurantId: string, sessionId: string, checkId?: string): Promise<TableBill> {
    const session = await this.prisma.tableSession.findFirst({
      where: { id: sessionId, restaurantId },
      select: {
        id: true,
        table: true,
        customerName: true,
        checks: { orderBy: { openedAt: 'asc' }, select: { id: true, name: true } },
      },
    });
    if (!session) throw new NotFoundException('Mesa não encontrada');

    let groups: BillGroup[] = session.checks.map((check) => ({ checkId: check.id, name: check.name }));
    if (checkId) {
      groups = groups.filter((group) => group.checkId === checkId);
      if (groups.length === 0) throw new NotFoundException('Comanda não encontrada');
    }

    const orders = await this.prisma.order.findMany({
      where: { restaurantId, tableSessionId: sessionId, ...(checkId ? { checkId } : {}) },
      select: {
        checkId: true,
        status: true,
        items: {
          select: {
            menuItemId: true,
            name: true,
            size: true,
            quantity: true,
            unitPriceCents: true,
            removedIngredients: true,
            freeAddonQuantity: true,
            addons: {
              select: { addonId: true, name: true, unitPriceCents: true, quantity: true },
              orderBy: { name: 'asc' },
            },
          },
        },
      },
    });
    const billOrders = orders.map((order) => ({
      checkId: order.checkId,
      status: order.status,
      items: order.items.map((item) => ({
        ...item,
        size: item.size ?? null,
        unitPriceCents: item.unitPriceCents ?? null,
      })),
    }));

    // Pedidos de antes das comandas não têm comanda: entram sob o nome de quem abriu a mesa.
    if (!checkId && billOrders.some((order) => order.checkId === null)) {
      groups = [{ checkId: null, name: session.customerName }, ...groups];
    }
    return buildTableBill(session, groups, billOrders);
  }

  async open(user: AuthUser, input: OpenTableSessionInput): Promise<TableSession> {
    const { restaurantId } = user;
    if (input.id) {
      const existing = await this.findForRetry(restaurantId, input.id);
      if (existing) {
        await this.seatReservation(restaurantId, input, existing);
        return existing;
      }
    }

    const restaurant = await this.prisma.restaurant.findUniqueOrThrow({
      where: { id: restaurantId },
      select: { tablesCount: true },
    });
    if (input.table > restaurant.tablesCount) throw new BadRequestException('Mesa inexistente');

    let session: TableSession;
    try {
      session = toTableSession(
        await this.prisma.tableSession.create({
          data: {
            id: input.id,
            restaurantId,
            table: input.table,
            customerName: input.customerName,
            openTableKey: `${restaurantId}:${input.table}`,
            openedById: user.id,
            checks: { create: { id: input.checkId, name: input.customerName } },
          },
          select: tableSessionSelect,
        }),
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // Reenvio simultâneo do mesmo id devolve a sessão já criada; senão a mesa já está ocupada.
      const existing = input.id ? await this.findForRetry(restaurantId, input.id) : null;
      if (existing) {
        await this.seatReservation(restaurantId, input, existing);
        return existing;
      }
      throw new ConflictException('A mesa já está aberta');
    }
    await this.publishChange(restaurantId);
    await this.seatReservation(restaurantId, input, session);
    return session;
  }

  /** Abrir a mesa a partir de uma reserva a marca como atendida; se não valer mais, a abertura segue igual. */
  private async seatReservation(
    restaurantId: string,
    input: OpenTableSessionInput,
    session: TableSession,
  ): Promise<void> {
    if (input.reservationId) await this.reservations.markSeated(restaurantId, input.reservationId, session);
  }

  /** Fecha a mesa e todas as comandas abertas dela; só quem abriu a mesa ou o gerente. */
  async close(user: AuthUser, id: string): Promise<void> {
    const { restaurantId } = user;
    await this.assertCanClose(user, id, 'Mesa aberta não encontrada');
    const closed = await this.closeSession(restaurantId, id);
    if (closed) await this.publishChange(restaurantId); // já fechada: fechar de novo não é erro
  }

  async addCheck(
    restaurantId: string,
    sessionId: string,
    input: AddGuestCheckInput,
  ): Promise<GuestCheck> {
    if (input.id) {
      const existing = await this.findCheckForRetry(restaurantId, input.id);
      if (existing) return existing;
    }

    const session = await this.prisma.tableSession.findFirst({
      where: { id: sessionId, restaurantId, closedAt: null },
      select: { customerName: true, checks: { where: { closedAt: null }, select: { id: true } } },
    });
    if (!session) throw new NotFoundException('Mesa aberta não encontrada');

    const created = { id: input.id, tableSessionId: sessionId, name: input.name };
    let check: GuestCheck;
    try {
      if (session.checks.length === 0) {
        // Mesa aberta antes das comandas: quem abriu a mesa vira a primeira comanda.
        const [, added] = await this.prisma.$transaction([
          this.prisma.guestCheck.create({
            data: { tableSessionId: sessionId, name: session.customerName },
          }),
          this.prisma.guestCheck.create({ data: created, select: { id: true, name: true } }),
        ]);
        check = added;
      } else {
        check = await this.prisma.guestCheck.create({
          data: created,
          select: { id: true, name: true },
        });
      }
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const existing = input.id ? await this.findCheckForRetry(restaurantId, input.id) : null;
      if (existing) return existing;
      throw error;
    }
    await this.publishChange(restaurantId);
    return check;
  }

  /**
   * Fecha a comanda; ao fechar a última comanda aberta, a mesa também é fechada.
   * Mesma regra de autor do fechamento da mesa.
   */
  async closeCheck(user: AuthUser, sessionId: string, checkId: string): Promise<void> {
    const { restaurantId } = user;
    await this.assertCanClose(user, sessionId, 'Comanda não encontrada');
    const { count } = await this.prisma.guestCheck.updateMany({
      where: {
        id: checkId,
        tableSessionId: sessionId,
        closedAt: null,
        tableSession: { restaurantId, closedAt: null },
      },
      data: { closedAt: new Date() },
    });
    if (count === 0) {
      const exists = await this.prisma.guestCheck.findFirst({
        where: { id: checkId, tableSessionId: sessionId, tableSession: { restaurantId } },
        select: { id: true },
      });
      if (!exists) throw new NotFoundException('Comanda não encontrada');
      return; // já estava fechada
    }

    const open = await this.prisma.guestCheck.count({
      where: { tableSessionId: sessionId, closedAt: null },
    });
    if (open === 0) await this.closeSession(restaurantId, sessionId);
    await this.publishChange(restaurantId);
  }

  private async assertCanClose(user: AuthUser, id: string, notFound: string): Promise<void> {
    const session = await this.prisma.tableSession.findFirst({
      where: { id, restaurantId: user.restaurantId },
      select: { openedById: true },
    });
    if (!session) throw new NotFoundException(notFound);
    if (!canCloseTableSession(session, user)) {
      throw new ForbiddenException('Só quem abriu a mesa ou o gerente pode fechá-la');
    }
  }

  private async closeSession(restaurantId: string, id: string): Promise<boolean> {
    const now = new Date();
    const [{ count }] = await this.prisma.$transaction([
      this.prisma.tableSession.updateMany({
        where: { id, restaurantId, closedAt: null },
        data: { closedAt: now, openTableKey: null },
      }),
      this.prisma.guestCheck.updateMany({
        where: { tableSessionId: id, closedAt: null, tableSession: { restaurantId } },
        data: { closedAt: now },
      }),
    ]);
    return count > 0;
  }

  private async findForRetry(restaurantId: string, id: string): Promise<TableSession | null> {
    const existing = await this.prisma.tableSession.findUnique({
      where: { id },
      select: { ...tableSessionSelect, restaurantId: true },
    });
    if (!existing) return null;
    if (existing.restaurantId !== restaurantId) {
      throw new ConflictException('Identificador de mesa já utilizado');
    }
    return toTableSession(existing);
  }

  private async findCheckForRetry(restaurantId: string, id: string): Promise<GuestCheck | null> {
    const existing = await this.prisma.guestCheck.findUnique({
      where: { id },
      select: { id: true, name: true, tableSession: { select: { restaurantId: true } } },
    });
    if (!existing) return null;
    if (existing.tableSession.restaurantId !== restaurantId) {
      throw new ConflictException('Identificador de comanda já utilizado');
    }
    return { id: existing.id, name: existing.name };
  }

  private async publishChange(restaurantId: string): Promise<void> {
    this.realtime.publish(
      restaurantId,
      REALTIME_EVENTS.tableSessionsChanged,
      await this.listOpen(restaurantId),
    );
  }
}
