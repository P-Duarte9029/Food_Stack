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
  formatPriceCents,
  paymentsTotalCents,
  type AddGuestCheckInput,
  type CloseTableInput,
  type GuestCheck,
  type OpenTableSessionInput,
  type PaymentInput,
  type TableBill,
  type TableSession,
} from '@food-stack/shared';
import type { AuthUser } from '../auth/session.service';
import { PrismaService } from '../prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { ReservationsService } from '../reservations/reservations.service';
import { tableSessionSelect, toTableSession } from './table-session.mapper';
import { amountDueCents, buildTableBill, type BillGroup } from './table-bill';

interface PaymentRow {
  restaurantId: string;
  tableSessionId: string;
  checkId: string | null;
  method: PaymentInput['method'];
  amountCents: number;
  feeBps: number;
  createdById: string;
}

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
   * fechar. Soma todos os pedidos, em qualquer status; o preço é o gravado no pedido. `dueCents` é
   * o que falta pagar ao fechar (as comandas já fechadas foram pagas).
   */
  async bill(restaurantId: string, sessionId: string, checkId?: string): Promise<TableBill> {
    const { bill, dueCents } = await this.loadBill(restaurantId, sessionId, checkId);
    return { ...bill, dueCents };
  }

  private async loadBill(
    restaurantId: string,
    sessionId: string,
    checkId?: string,
  ): Promise<{ bill: TableBill; dueCents: number; closed: boolean }> {
    const session = await this.prisma.tableSession.findFirst({
      where: { id: sessionId, restaurantId },
      select: {
        id: true,
        table: true,
        customerName: true,
        closedAt: true,
        checks: { orderBy: { openedAt: 'asc' }, select: { id: true, name: true, closedAt: true } },
      },
    });
    if (!session) throw new NotFoundException('Mesa não encontrada');

    const checkGroups: BillGroup[] = session.checks.map((check) => ({ checkId: check.id, name: check.name }));
    const target = checkId ? session.checks.find((check) => check.id === checkId) : undefined;
    if (checkId && !target) throw new NotFoundException('Comanda não encontrada');

    // Sempre lê a mesa toda: o valor a pagar depende das outras comandas, não só da que está no foco.
    const orders = await this.prisma.order.findMany({
      where: { restaurantId, tableSessionId: sessionId },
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
    const hasLegacyOrders = billOrders.some((order) => order.checkId === null);
    const allGroups = hasLegacyOrders
      ? [{ checkId: null, name: session.customerName }, ...checkGroups]
      : checkGroups;
    const whole = buildTableBill(session, allGroups, billOrders);

    const openCheckIds = session.checks.filter((check) => !check.closedAt).map((check) => check.id);
    const dueCents = amountDueCents(whole, openCheckIds, checkId);
    const bill = checkId
      ? buildTableBill(
          session,
          checkGroups.filter((group) => group.checkId === checkId),
          billOrders.filter((order) => order.checkId === checkId),
        )
      : whole;
    return { bill, dueCents, closed: Boolean(checkId ? target?.closedAt : session.closedAt) };
  }

  /**
   * Pagamentos a gravar no fechamento. Sem `payments` (cliente antigo) nada é gravado. Com eles, a soma
   * tem que bater com o valor a pagar calculado aqui; o que o cliente enviar como total é ignorado. Conta
   * já fechada (reenvio depois de uma resposta perdida) passa sem gravar de novo.
   */
  private async paymentsToRecord(
    restaurantId: string,
    sessionId: string,
    checkId: string | undefined,
    payments: readonly PaymentInput[] | undefined,
  ): Promise<PaymentInput[]> {
    if (!payments) return [];
    const { dueCents, closed } = await this.loadBill(restaurantId, sessionId, checkId);
    if (closed) return [];
    const paid = paymentsTotalCents(payments);
    if (paid !== dueCents) {
      throw new BadRequestException(
        `O total pago (${formatPriceCents(paid)}) não confere com o valor da conta (${formatPriceCents(dueCents)})`,
      );
    }
    return [...payments];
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
  async close(user: AuthUser, id: string, input: CloseTableInput = {}): Promise<void> {
    const { restaurantId } = user;
    await this.assertCanClose(user, id, 'Mesa aberta não encontrada');
    const payments = await this.paymentsToRecord(restaurantId, id, undefined, input.payments);
    const rows = await this.paymentRows(user, id, undefined, payments);
    const closed = await this.closeSession(restaurantId, id, rows);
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
  async closeCheck(
    user: AuthUser,
    sessionId: string,
    checkId: string,
    input: CloseTableInput = {},
  ): Promise<void> {
    const { restaurantId } = user;
    await this.assertCanClose(user, sessionId, 'Comanda não encontrada');
    const payments = await this.paymentsToRecord(restaurantId, sessionId, checkId, input.payments);
    const rows = await this.paymentRows(user, sessionId, checkId, payments);
    // A comanda fecha e o pagamento é gravado juntos: se ela já estava fechada, nada é gravado.
    const closedNow = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.guestCheck.updateMany({
        where: {
          id: checkId,
          tableSessionId: sessionId,
          closedAt: null,
          tableSession: { restaurantId, closedAt: null },
        },
        data: { closedAt: new Date() },
      });
      if (count > 0 && rows.length > 0) await tx.payment.createMany({ data: rows });
      return count > 0;
    });
    if (!closedNow) {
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

  /**
   * Linhas de pagamento a gravar. A taxa da forma de pagamento vigente agora fica congelada em cada linha
   * (`feeBps`), para mudar a taxa depois não reescrever o passado; sem taxa configurada vale zero.
   */
  private async paymentRows(
    user: AuthUser,
    sessionId: string,
    checkId: string | undefined,
    payments: readonly PaymentInput[],
  ): Promise<PaymentRow[]> {
    if (payments.length === 0) return [];
    const rates = await this.prisma.paymentFeeRate.findMany({
      where: { restaurantId: user.restaurantId },
      select: { method: true, rateBps: true },
    });
    const rateOf = new Map(rates.map((rate) => [rate.method, rate.rateBps]));
    return payments.map((payment) => ({
      restaurantId: user.restaurantId,
      tableSessionId: sessionId,
      checkId: checkId ?? null,
      method: payment.method,
      amountCents: payment.amountCents,
      feeBps: rateOf.get(payment.method) ?? 0,
      createdById: user.id,
    }));
  }

  /** Fecha a mesa e grava o pagamento na mesma transação; mesa já fechada não grava nada. */
  private async closeSession(
    restaurantId: string,
    id: string,
    payments: readonly PaymentRow[] = [],
  ): Promise<boolean> {
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.tableSession.updateMany({
        where: { id, restaurantId, closedAt: null },
        data: { closedAt: now, openTableKey: null },
      });
      if (count === 0) return false;
      await tx.guestCheck.updateMany({
        where: { tableSessionId: id, closedAt: null, tableSession: { restaurantId } },
        data: { closedAt: now },
      });
      if (payments.length > 0) await tx.payment.createMany({ data: [...payments] });
      return true;
    });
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
