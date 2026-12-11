import { Injectable } from '@nestjs/common';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS, type FinanceSummary } from '@food-stack/shared';
import { monthToDateRanges, zonedStartOfDay, zonedStartOfMonth, zonedToday } from '../common/zoned-time';
import { PrismaService } from '../prisma.service';
import { bucketTotals, dayKeys, monthKeys } from './series';

interface BucketRow {
  bucket: string;
  // O SUM do Postgres chega como bigint.
  cents: bigint;
}

const asRows = (rows: readonly BucketRow[]) => rows.map((row) => ({ bucket: row.bucket, cents: Number(row.cents) }));

@Injectable()
export class FinanceService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Receita bruta do mês até agora (soma dos pagamentos registrados ao fechar mesas e comandas), com o
   * mesmo recorte de dias do mês anterior para comparar, e a divisão por forma de pagamento. Os meses
   * são cortados no fuso do restaurante, não no de quem consulta.
   */
  async summary(restaurantId: string, now: Date = new Date()): Promise<FinanceSummary> {
    const { timezone } = await this.prisma.restaurant.findUniqueOrThrow({
      where: { id: restaurantId },
      select: { timezone: true },
    });
    const { current, previous } = monthToDateRanges(now, timezone);
    const inRange = (range: { from: Date; to: Date }) => ({
      restaurantId,
      createdAt: { gte: range.from, lt: range.to },
    });

    const paidIn = (range: { from: Date; to: Date }) => ({
      restaurantId,
      paidAt: { gte: range.from, lt: range.to },
    });
    const today = new Date(`${zonedToday(now, timezone)}T00:00:00.000Z`);
    const unpaid = { restaurantId, paidAt: null };

    const [byMethod, previousTotal, expensesNow, expensesBefore, byCategory, payable, overdue] = await Promise.all([
      this.prisma.payment.groupBy({
        by: ['method'],
        where: inRange(current),
        _sum: { amountCents: true },
      }),
      this.prisma.payment.aggregate({ where: inRange(previous), _sum: { amountCents: true } }),
      this.prisma.expense.aggregate({ where: paidIn(current), _sum: { amountCents: true } }),
      this.prisma.expense.aggregate({ where: paidIn(previous), _sum: { amountCents: true } }),
      this.prisma.expense.groupBy({ by: ['category'], where: paidIn(current), _sum: { amountCents: true } }),
      this.prisma.expense.aggregate({ where: unpaid, _sum: { amountCents: true }, _count: true }),
      this.prisma.expense.aggregate({
        where: { ...unpaid, dueDate: { lt: today } },
        _sum: { amountCents: true },
        _count: true,
      }),
    ]);

    const cents = new Map(byMethod.map((row) => [row.method, row._sum.amountCents ?? 0]));
    const revenue = {
      current: [...cents.values()].reduce((sum, value) => sum + value, 0),
      previous: previousTotal._sum.amountCents ?? 0,
    };
    const expenses = {
      current: expensesNow._sum.amountCents ?? 0,
      previous: expensesBefore._sum.amountCents ?? 0,
    };
    const spent = new Map(byCategory.map((row) => [row.category, row._sum.amountCents ?? 0]));
    const { monthly, daily } = await this.series(restaurantId, timezone, now);
    return {
      timezone,
      period: { from: current.from.toISOString(), to: current.to.toISOString() },
      previousPeriod: { from: previous.from.toISOString(), to: previous.to.toISOString() },
      grossRevenue: revenue,
      expenses,
      profit: {
        current: revenue.current - expenses.current,
        previous: revenue.previous - expenses.previous,
      },
      expensesByCategory: EXPENSE_CATEGORIES.flatMap((category) => {
        const value = spent.get(category) ?? 0;
        return value > 0 ? [{ category, cents: value }] : [];
      }),
      monthly,
      daily,
      payable: {
        totalCents: payable._sum.amountCents ?? 0,
        count: payable._count,
        overdueCents: overdue._sum.amountCents ?? 0,
        overdueCount: overdue._count,
      },
      byMethod: PAYMENT_METHODS.flatMap((method) => {
        const value = cents.get(method) ?? 0;
        return value > 0 ? [{ method, cents: value }] : [];
      }),
    };
  }

  /**
   * Séries dos gráficos: receita e despesas por mês (6) e entradas e saídas por dia (14), com os dias e
   * meses cortados no fuso do restaurante. Sem movimento vale zero, para o gráfico não pular lacunas.
   */
  private async series(
    restaurantId: string,
    timezone: string,
    now: Date,
  ): Promise<Pick<FinanceSummary, 'monthly' | 'daily'>> {
    const today = zonedToday(now, timezone);
    const months = monthKeys(today, 6);
    const days = dayKeys(today, 14);
    const [firstYear, firstMonth] = (months[0] ?? today).split('-').map(Number) as [number, number];
    const [dayYear, dayMonth, dayDay] = (days[0] ?? today).split('-').map(Number) as [number, number, number];
    const monthFrom = zonedStartOfMonth(firstYear, firstMonth - 1, timezone);
    const dayFrom = zonedStartOfDay(dayYear, dayMonth - 1, dayDay, timezone);

    const [paymentsByMonth, expensesByMonth, paymentsByDay, expensesByDay] = await Promise.all([
      this.paymentsByBucket(restaurantId, timezone, 'YYYY-MM', monthFrom, now),
      this.expensesByBucket(restaurantId, timezone, 'YYYY-MM', monthFrom, now),
      this.paymentsByBucket(restaurantId, timezone, 'YYYY-MM-DD', dayFrom, now),
      this.expensesByBucket(restaurantId, timezone, 'YYYY-MM-DD', dayFrom, now),
    ]);
    const revenue = bucketTotals(months, paymentsByMonth);
    const spent = bucketTotals(months, expensesByMonth);
    const inflow = bucketTotals(days, paymentsByDay);
    const outflow = bucketTotals(days, expensesByDay);
    return {
      monthly: months.map((month, index) => ({
        month,
        revenueCents: revenue[index] ?? 0,
        expensesCents: spent[index] ?? 0,
      })),
      daily: days.map((date, index) => ({
        date,
        inflowCents: inflow[index] ?? 0,
        outflowCents: outflow[index] ?? 0,
      })),
    };
  }

  // O instante é gravado em UTC (timestamp sem fuso): converte para o relógio do restaurante antes de agrupar.
  private async paymentsByBucket(
    restaurantId: string,
    timezone: string,
    format: string,
    from: Date,
    to: Date,
  ) {
    const rows = await this.prisma.$queryRaw<BucketRow[]>`
      SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${timezone}, ${format}) AS bucket,
             SUM("amountCents")::bigint AS cents
      FROM "payments"
      WHERE "restaurantId" = ${restaurantId} AND "createdAt" >= ${from} AND "createdAt" < ${to}
      GROUP BY 1`;
    return asRows(rows);
  }

  private async expensesByBucket(
    restaurantId: string,
    timezone: string,
    format: string,
    from: Date,
    to: Date,
  ) {
    const rows = await this.prisma.$queryRaw<BucketRow[]>`
      SELECT to_char(("paidAt" AT TIME ZONE 'UTC') AT TIME ZONE ${timezone}, ${format}) AS bucket,
             SUM("amountCents")::bigint AS cents
      FROM "expenses"
      WHERE "restaurantId" = ${restaurantId} AND "paidAt" >= ${from} AND "paidAt" < ${to}
      GROUP BY 1`;
    return asRows(rows);
  }
}
