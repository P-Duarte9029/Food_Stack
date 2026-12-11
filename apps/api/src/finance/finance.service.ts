import { Injectable } from '@nestjs/common';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS, type FinanceSummary } from '@food-stack/shared';
import { monthToDateRanges, zonedToday } from '../common/zoned-time';
import { PrismaService } from '../prisma.service';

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
}
