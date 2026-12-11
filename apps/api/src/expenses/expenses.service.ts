import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  REALTIME_EVENTS,
  expenseStatus,
  nextMonthDate,
  type Expense,
  type ExpenseCategory,
  type ExpenseInput,
} from '@food-stack/shared';
import { zonedToday } from '../common/zoned-time';
import { PrismaService } from '../prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

interface ExpenseRecord {
  id: string;
  description: string;
  category: ExpenseCategory;
  amountCents: number;
  dueDate: Date;
  paidAt: Date | null;
  recurring: boolean;
}

const EXPENSE_SELECT = {
  id: true,
  description: true,
  category: true,
  amountCents: true,
  dueDate: true,
  paidAt: true,
  recurring: true,
} as const;

// `dueDate` é uma data de calendário: sai e entra como "AAAA-MM-DD", gravada à meia-noite UTC.
const toDate = (isoDate: string): Date => new Date(`${isoDate}T00:00:00.000Z`);
const toIsoDate = (date: Date): string => date.toISOString().slice(0, 10);

@Injectable()
export class ExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async list(restaurantId: string): Promise<Expense[]> {
    const [records, today] = await Promise.all([
      this.prisma.expense.findMany({
        where: { restaurantId },
        orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
        select: EXPENSE_SELECT,
      }),
      this.today(restaurantId),
    ]);
    return records.map((record) => this.toExpense(record, today));
  }

  async create(restaurantId: string, userId: string, input: ExpenseInput): Promise<Expense> {
    const record = await this.prisma.expense.create({
      data: { ...input, dueDate: toDate(input.dueDate), restaurantId, createdById: userId },
      select: EXPENSE_SELECT,
    });
    await this.publishChange(restaurantId);
    return this.toExpense(record, await this.today(restaurantId));
  }

  async update(restaurantId: string, id: string, input: ExpenseInput): Promise<Expense> {
    const { count } = await this.prisma.expense.updateMany({
      where: { id, restaurantId },
      data: { ...input, dueDate: toDate(input.dueDate) },
    });
    if (count === 0) throw new NotFoundException('Despesa não encontrada');
    await this.publishChange(restaurantId);
    return this.find(restaurantId, id);
  }

  /**
   * Marca como paga agora. Reenviar para uma conta já paga não muda nada. Se a conta é recorrente, a do mês
   * seguinte nasce na mesma transação; `recurrenceSourceId` é único, então nunca nascem duas.
   */
  async pay(restaurantId: string, id: string): Promise<Expense> {
    const current = await this.findRecord(restaurantId, id);
    if (current.paidAt === null) {
      await this.prisma.$transaction(async (tx) => {
        const { count } = await tx.expense.updateMany({
          where: { id, restaurantId, paidAt: null },
          data: { paidAt: new Date() },
        });
        if (count === 0 || !current.recurring) return;
        await tx.expense.createMany({
          data: [
            {
              restaurantId,
              description: current.description,
              category: current.category,
              amountCents: current.amountCents,
              dueDate: toDate(nextMonthDate(toIsoDate(current.dueDate))),
              recurring: true,
              recurrenceSourceId: id,
            },
          ],
          skipDuplicates: true,
        });
      });
      await this.publishChange(restaurantId);
    }
    return this.find(restaurantId, id);
  }

  /** Desfaz o pagamento. Se a conta do mês seguinte já foi gerada, recusa: apague-a antes. */
  async unpay(restaurantId: string, id: string): Promise<Expense> {
    const current = await this.findRecord(restaurantId, id);
    if (current.paidAt !== null) {
      const next = await this.prisma.expense.count({ where: { restaurantId, recurrenceSourceId: id } });
      if (next > 0) {
        throw new ConflictException('A conta do mês seguinte já foi gerada. Apague-a antes de desfazer o pagamento.');
      }
      await this.prisma.expense.updateMany({ where: { id, restaurantId }, data: { paidAt: null } });
      await this.publishChange(restaurantId);
    }
    return this.find(restaurantId, id);
  }

  async remove(restaurantId: string, id: string): Promise<void> {
    const { count } = await this.prisma.expense.deleteMany({ where: { id, restaurantId } });
    if (count === 0) throw new NotFoundException('Despesa não encontrada');
    await this.publishChange(restaurantId);
  }

  private async findRecord(restaurantId: string, id: string): Promise<ExpenseRecord> {
    const record = await this.prisma.expense.findFirst({ where: { id, restaurantId }, select: EXPENSE_SELECT });
    if (!record) throw new NotFoundException('Despesa não encontrada');
    return record;
  }

  private async find(restaurantId: string, id: string): Promise<Expense> {
    const [record, today] = await Promise.all([this.findRecord(restaurantId, id), this.today(restaurantId)]);
    return this.toExpense(record, today);
  }

  private async today(restaurantId: string): Promise<string> {
    const { timezone } = await this.prisma.restaurant.findUniqueOrThrow({
      where: { id: restaurantId },
      select: { timezone: true },
    });
    return zonedToday(new Date(), timezone);
  }

  private toExpense(record: ExpenseRecord, today: string): Expense {
    const dueDate = toIsoDate(record.dueDate);
    return {
      id: record.id,
      description: record.description,
      category: record.category,
      amountCents: record.amountCents,
      dueDate,
      recurring: record.recurring,
      paidAt: record.paidAt?.toISOString() ?? null,
      status: expenseStatus(dueDate, record.paidAt !== null, today),
    };
  }

  private async publishChange(restaurantId: string): Promise<void> {
    this.realtime.publish(restaurantId, REALTIME_EVENTS.expensesChanged, await this.list(restaurantId));
  }
}
