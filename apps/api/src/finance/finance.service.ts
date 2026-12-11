import { Injectable } from '@nestjs/common';
import { PAYMENT_METHODS, type FinanceSummary } from '@food-stack/shared';
import { monthToDateRanges } from '../common/zoned-time';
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

    const [byMethod, previousTotal] = await Promise.all([
      this.prisma.payment.groupBy({
        by: ['method'],
        where: inRange(current),
        _sum: { amountCents: true },
      }),
      this.prisma.payment.aggregate({ where: inRange(previous), _sum: { amountCents: true } }),
    ]);

    const cents = new Map(byMethod.map((row) => [row.method, row._sum.amountCents ?? 0]));
    return {
      timezone,
      period: { from: current.from.toISOString(), to: current.to.toISOString() },
      previousPeriod: { from: previous.from.toISOString(), to: previous.to.toISOString() },
      grossRevenue: {
        current: [...cents.values()].reduce((sum, value) => sum + value, 0),
        previous: previousTotal._sum.amountCents ?? 0,
      },
      byMethod: PAYMENT_METHODS.flatMap((method) => {
        const value = cents.get(method) ?? 0;
        return value > 0 ? [{ method, cents: value }] : [];
      }),
    };
  }
}
