import { Injectable } from '@nestjs/common';
import {
  EXPENSE_CATEGORIES,
  FINANCE_TRANSACTIONS_LIMIT,
  PAYMENT_METHODS,
  type FinanceSummary,
  type FinanceTransactions,
  type PaymentFeesView,
  type UpdatePaymentFeesInput,
} from '@food-stack/shared';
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

    // Tudo o que não depende de outra consulta vai numa rodada só: com o banco distante, cada rodada em
    // sequência custa uma ida e volta de rede.
    const [byMethod, previousTotal, expensesNow, expensesBefore, byCategory, payable, overdue, { monthly, daily }, fees] =
      await Promise.all([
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
        this.series(restaurantId, timezone, now),
        this.fees(restaurantId, current, previous),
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
    const netRevenue = {
      current: revenue.current - fees.total.current,
      previous: revenue.previous - fees.total.previous,
    };
    return {
      timezone,
      period: { from: current.from.toISOString(), to: current.to.toISOString() },
      previousPeriod: { from: previous.from.toISOString(), to: previous.to.toISOString() },
      grossRevenue: revenue,
      fees: fees.total,
      netRevenue,
      feesByMethod: PAYMENT_METHODS.flatMap((method) => {
        const value = fees.byMethod.get(method) ?? 0;
        return value > 0 ? [{ method, cents: value }] : [];
      }),
      expenses,
      profit: {
        current: netRevenue.current - expenses.current,
        previous: netRevenue.previous - expenses.previous,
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

  /** Taxas vigentes por forma de pagamento; as não configuradas valem zero. */
  async getFees(restaurantId: string): Promise<PaymentFeesView> {
    const rows = await this.prisma.paymentFeeRate.findMany({
      where: { restaurantId },
      select: { method: true, rateBps: true },
    });
    const rates = new Map(rows.map((row) => [row.method, row.rateBps]));
    return { rates: PAYMENT_METHODS.map((method) => ({ method, rateBps: rates.get(method) ?? 0 })) };
  }

  /**
   * Troca as taxas. Vale só para os pagamentos feitos daqui em diante: cada pagamento guarda a taxa que
   * estava vigente quando foi gravado, então o histórico não muda.
   */
  async updateFees(restaurantId: string, input: UpdatePaymentFeesInput): Promise<PaymentFeesView> {
    await this.prisma.$transaction(
      input.rates.map(({ method, rateBps }) =>
        this.prisma.paymentFeeRate.upsert({
          where: { restaurantId_method: { restaurantId, method } },
          create: { restaurantId, method, rateBps },
          update: { rateBps },
        }),
      ),
    );
    return this.getFees(restaurantId);
  }

  // Taxa por pagamento, arredondada por pagamento (a mesma conta de `paymentFeeCents`, no shared). Pagamentos
  // antigos, sem taxa gravada, contam zero.
  private async fees(
    restaurantId: string,
    current: { from: Date; to: Date },
    previous: { from: Date; to: Date },
  ) {
    const [byMethodRows, previousRows] = await Promise.all([
      this.prisma.$queryRaw<{ method: (typeof PAYMENT_METHODS)[number]; cents: bigint }[]>`
        SELECT "method"::text AS method,
               COALESCE(SUM(ROUND("amountCents" * COALESCE("feeBps", 0) / 10000.0)), 0)::bigint AS cents
        FROM "payments"
        WHERE "restaurantId" = ${restaurantId} AND "createdAt" >= ${current.from} AND "createdAt" < ${current.to}
        GROUP BY 1`,
      this.prisma.$queryRaw<{ cents: bigint }[]>`
        SELECT COALESCE(SUM(ROUND("amountCents" * COALESCE("feeBps", 0) / 10000.0)), 0)::bigint AS cents
        FROM "payments"
        WHERE "restaurantId" = ${restaurantId} AND "createdAt" >= ${previous.from} AND "createdAt" < ${previous.to}`,
    ]);
    const byMethod = new Map(byMethodRows.map((row) => [row.method, Number(row.cents)]));
    return {
      byMethod,
      total: {
        current: [...byMethod.values()].reduce((sum, value) => sum + value, 0),
        previous: Number(previousRows[0]?.cents ?? 0),
      },
    };
  }

  /**
   * As últimas movimentações de dinheiro: pagamentos recebidos (entradas) e despesas pagas (saídas), da mais
   * recente para a mais antiga. Cada fonte traz até o limite, e a união é cortada no limite.
   */
  async transactions(restaurantId: string): Promise<FinanceTransactions> {
    const [{ timezone }, payments, expenses] = await Promise.all([
      this.prisma.restaurant.findUniqueOrThrow({ where: { id: restaurantId }, select: { timezone: true } }),
      this.prisma.payment.findMany({
        where: { restaurantId },
        orderBy: { createdAt: 'desc' },
        take: FINANCE_TRANSACTIONS_LIMIT,
        select: {
          id: true,
          createdAt: true,
          method: true,
          amountCents: true,
          checkId: true,
          tableSession: { select: { table: true, customerName: true } },
        },
      }),
      this.prisma.expense.findMany({
        where: { restaurantId, paidAt: { not: null } },
        orderBy: { paidAt: 'desc' },
        take: FINANCE_TRANSACTIONS_LIMIT,
        select: { id: true, paidAt: true, description: true, category: true, amountCents: true },
      }),
    ]);

    // A comanda não tem relação no banco (só o id): busca os nomes das que foram pagas à parte.
    const checkIds = [...new Set(payments.flatMap((payment) => (payment.checkId ? [payment.checkId] : [])))];
    const checks =
      checkIds.length === 0
        ? []
        : await this.prisma.guestCheck.findMany({
            where: { id: { in: checkIds }, tableSession: { restaurantId } },
            select: { id: true, name: true },
          });
    const checkName = new Map(checks.map((check) => [check.id, check.name]));

    const incoming = payments.map((payment) => ({
      id: payment.id,
      at: payment.createdAt,
      kind: 'in' as const,
      description: `Mesa ${payment.tableSession.table} · ${
        (payment.checkId ? checkName.get(payment.checkId) : undefined) ?? payment.tableSession.customerName
      }`,
      category: null,
      method: payment.method,
      amountCents: payment.amountCents,
    }));
    const outgoing = expenses.flatMap((expense) =>
      expense.paidAt === null
        ? []
        : [
            {
              id: expense.id,
              at: expense.paidAt,
              kind: 'out' as const,
              description: expense.description,
              category: expense.category,
              method: null,
              amountCents: expense.amountCents,
            },
          ],
    );

    const items = [...incoming, ...outgoing]
      .sort((a, b) => b.at.getTime() - a.at.getTime())
      .slice(0, FINANCE_TRANSACTIONS_LIMIT)
      .map((item) => ({ ...item, at: item.at.toISOString() }));
    return { timezone, items };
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
