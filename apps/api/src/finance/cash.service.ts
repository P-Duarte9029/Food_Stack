import { ConflictException, Injectable } from '@nestjs/common';
import {
  CASH_HISTORY_LIMIT,
  REALTIME_EVENTS,
  cashDifferenceCents,
  expectedCashCents,
  type CashMovementInput,
  type CashState,
  type CloseCashInput,
  type OpenCashInput,
} from '@food-stack/shared';
import type { AuthUser } from '../auth/session.service';
import { PrismaService } from '../prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

const isUniqueViolation = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';

/**
 * Caixa do restaurante: um turno aberto por vez (o `openKey` único garante). O dinheiro esperado na gaveta é a
 * abertura, mais os pagamentos em dinheiro recebidos desde a abertura e os suprimentos, menos as sangrias. No
 * fechamento o servidor guarda uma fotografia dos totais, então o histórico não muda depois.
 */
@Injectable()
export class CashService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async state(restaurantId: string): Promise<CashState> {
    const [{ timezone }, open, closed] = await Promise.all([
      this.prisma.restaurant.findUniqueOrThrow({ where: { id: restaurantId }, select: { timezone: true } }),
      this.prisma.cashSession.findFirst({
        where: { restaurantId, closedAt: null },
        include: { movements: { orderBy: { createdAt: 'asc' } } },
      }),
      this.prisma.cashSession.findMany({
        where: { restaurantId, closedAt: { not: null } },
        orderBy: { closedAt: 'desc' },
        take: CASH_HISTORY_LIMIT,
      }),
    ]);

    return {
      timezone,
      open: open ? await this.toOpen(restaurantId, open) : null,
      history: closed.flatMap((session) =>
        session.closedAt === null ||
        session.cashSalesCents === null ||
        session.suppliesCents === null ||
        session.withdrawalsCents === null ||
        session.expectedCents === null ||
        session.countedCents === null
          ? []
          : [
              {
                id: session.id,
                openedAt: session.openedAt.toISOString(),
                closedAt: session.closedAt.toISOString(),
                openingCents: session.openingCents,
                cashSalesCents: session.cashSalesCents,
                suppliesCents: session.suppliesCents,
                withdrawalsCents: session.withdrawalsCents,
                expectedCents: session.expectedCents,
                countedCents: session.countedCents,
                differenceCents: cashDifferenceCents(session.countedCents, session.expectedCents),
              },
            ],
      ),
    };
  }

  async open(user: AuthUser, input: OpenCashInput): Promise<CashState> {
    try {
      await this.prisma.cashSession.create({
        data: {
          restaurantId: user.restaurantId,
          openedById: user.id,
          openingCents: input.openingCents,
          openKey: user.restaurantId,
        },
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Já existe um caixa aberto');
      throw error;
    }
    return this.publish(user.restaurantId);
  }

  async addMovement(user: AuthUser, input: CashMovementInput): Promise<CashState> {
    const session = await this.prisma.cashSession.findFirst({
      where: { restaurantId: user.restaurantId, closedAt: null },
      select: { id: true },
    });
    if (!session) throw new ConflictException('Não há caixa aberto');
    await this.prisma.cashMovement.create({
      data: {
        cashSessionId: session.id,
        kind: input.kind,
        amountCents: input.amountCents,
        note: input.note ? input.note : null,
        createdById: user.id,
      },
    });
    return this.publish(user.restaurantId);
  }

  async close(user: AuthUser, input: CloseCashInput): Promise<CashState> {
    const { restaurantId } = user;
    await this.prisma.$transaction(async (tx) => {
      const session = await tx.cashSession.findFirst({
        where: { restaurantId, closedAt: null },
        select: { id: true, openedAt: true, openingCents: true },
      });
      if (!session) throw new ConflictException('Não há caixa aberto');

      // Os pagamentos em dinheiro entram até este instante; o que chegar depois é do próximo turno.
      const closedAt = new Date();
      const [sales, moves] = await Promise.all([
        tx.payment.aggregate({
          where: { restaurantId, method: 'cash', createdAt: { gte: session.openedAt, lt: closedAt } },
          _sum: { amountCents: true },
        }),
        tx.cashMovement.groupBy({
          by: ['kind'],
          where: { cashSessionId: session.id },
          _sum: { amountCents: true },
        }),
      ]);
      const totals = {
        openingCents: session.openingCents,
        cashSalesCents: sales._sum.amountCents ?? 0,
        suppliesCents: moves.find((row) => row.kind === 'supply')?._sum.amountCents ?? 0,
        withdrawalsCents: moves.find((row) => row.kind === 'withdrawal')?._sum.amountCents ?? 0,
      };
      const { count } = await tx.cashSession.updateMany({
        where: { id: session.id, closedAt: null },
        data: {
          closedAt,
          closedById: user.id,
          openKey: null,
          cashSalesCents: totals.cashSalesCents,
          suppliesCents: totals.suppliesCents,
          withdrawalsCents: totals.withdrawalsCents,
          expectedCents: expectedCashCents(totals),
          countedCents: input.countedCents,
        },
      });
      if (count === 0) throw new ConflictException('Não há caixa aberto');
    });
    return this.publish(restaurantId);
  }

  private async publish(restaurantId: string): Promise<CashState> {
    const state = await this.state(restaurantId);
    this.realtime.publish(restaurantId, REALTIME_EVENTS.cashChanged, state);
    return state;
  }

  private async toOpen(
    restaurantId: string,
    session: {
      id: string;
      openedAt: Date;
      openingCents: number;
      movements: { id: string; createdAt: Date; kind: 'withdrawal' | 'supply'; amountCents: number; note: string | null }[];
    },
  ): Promise<NonNullable<CashState['open']>> {
    const sales = await this.prisma.payment.aggregate({
      where: { restaurantId, method: 'cash', createdAt: { gte: session.openedAt } },
      _sum: { amountCents: true },
    });
    const sumOf = (kind: 'withdrawal' | 'supply') =>
      session.movements.filter((move) => move.kind === kind).reduce((total, move) => total + move.amountCents, 0);
    const totals = {
      openingCents: session.openingCents,
      cashSalesCents: sales._sum.amountCents ?? 0,
      suppliesCents: sumOf('supply'),
      withdrawalsCents: sumOf('withdrawal'),
    };
    return {
      id: session.id,
      openedAt: session.openedAt.toISOString(),
      ...totals,
      expectedCents: expectedCashCents(totals),
      movements: session.movements.map((move) => ({
        id: move.id,
        at: move.createdAt.toISOString(),
        kind: move.kind,
        amountCents: move.amountCents,
        note: move.note,
      })),
    };
  }
}
