import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_RESTAURANT_ID } from '../restaurant/default-restaurant';
import type { PrismaService } from '../prisma.service';
import { FinanceService } from './finance.service';

interface Spend {
  paid?: number | null;
  paidBefore?: number | null;
  byCategory?: { category: string; amount: number }[];
  payable?: { total: number | null; count: number };
  overdue?: { total: number | null; count: number };
  // Linhas das séries, na ordem em que o serviço consulta: pagamentos por mês, despesas por mês,
  // pagamentos por dia, despesas por dia.
  series?: { bucket: string; cents: number }[][];
  // Taxas: por forma no período e total do período anterior (consultadas depois das séries).
  fees?: { byMethod?: { method: string; cents: number }[]; previous?: number };
}

const setup = (
  groups: { method: string; amount: number | null }[],
  previous: number | null,
  timezone = 'America/Sao_Paulo',
  spend: Spend = {},
) => {
  const groupBy = vi.fn().mockResolvedValue(groups.map((g) => ({ method: g.method, _sum: { amountCents: g.amount } })));
  const aggregate = vi.fn().mockResolvedValue({ _sum: { amountCents: previous } });
  const sum = (total: number | null | undefined, count = 0) => ({ _sum: { amountCents: total ?? null }, _count: count });
  const expenseAggregate = vi
    .fn()
    // Ordem das chamadas no serviço: pagas no período, pagas no anterior, em aberto, vencidas.
    .mockResolvedValueOnce(sum(spend.paid))
    .mockResolvedValueOnce(sum(spend.paidBefore))
    .mockResolvedValueOnce(sum(spend.payable?.total, spend.payable?.count))
    .mockResolvedValueOnce(sum(spend.overdue?.total, spend.overdue?.count));
  const expenseGroupBy = vi
    .fn()
    .mockResolvedValue((spend.byCategory ?? []).map((row) => ({ category: row.category, _sum: { amountCents: row.amount } })));
  const queryRaw = vi.fn();
  for (let call = 0; call < 4; call += 1) {
    queryRaw.mockResolvedValueOnce(
      (spend.series?.[call] ?? []).map((row) => ({ bucket: row.bucket, cents: BigInt(row.cents) })),
    );
  }
  queryRaw.mockResolvedValueOnce(
    (spend.fees?.byMethod ?? []).map((row) => ({ method: row.method, cents: BigInt(row.cents) })),
  );
  queryRaw.mockResolvedValueOnce([{ cents: BigInt(spend.fees?.previous ?? 0) }]);
  const prisma = {
    restaurant: { findUniqueOrThrow: vi.fn().mockResolvedValue({ timezone }) },
    payment: { groupBy, aggregate },
    expense: { aggregate: expenseAggregate, groupBy: expenseGroupBy },
    $queryRaw: queryRaw,
  } as unknown as PrismaService;
  return { service: new FinanceService(prisma), groupBy, aggregate, expenseAggregate, expenseGroupBy, queryRaw };
};

// 11/12/2026, 15:00 em São Paulo.
const now = new Date('2026-12-11T18:00:00.000Z');

describe('FinanceService.summary', () => {
  it('soma a receita do mês e a divide por forma, na ordem de exibição', async () => {
    const { service } = setup(
      [
        { method: 'cash', amount: 1000 },
        { method: 'pix', amount: 2500 },
      ],
      3000,
    );
    const summary = await service.summary(DEFAULT_RESTAURANT_ID, now);
    expect(summary.grossRevenue).toEqual({ current: 3500, previous: 3000 });
    expect(summary.byMethod).toEqual([
      { method: 'pix', cents: 2500 },
      { method: 'cash', cents: 1000 },
    ]);
  });

  it('sem pagamentos, tudo zerado e sem formas', async () => {
    const { service } = setup([], null);
    const summary = await service.summary(DEFAULT_RESTAURANT_ID, now);
    expect(summary.grossRevenue).toEqual({ current: 0, previous: 0 });
    expect(summary.byMethod).toEqual([]);
  });

  it('só olha o restaurante do usuário e corta o mês no fuso do restaurante', async () => {
    const { service, groupBy, aggregate } = setup([], null);
    const summary = await service.summary(DEFAULT_RESTAURANT_ID, now);
    expect(groupBy.mock.calls[0]?.[0].where).toEqual({
      restaurantId: DEFAULT_RESTAURANT_ID,
      createdAt: { gte: new Date('2026-12-01T03:00:00.000Z'), lt: now },
    });
    expect(aggregate.mock.calls[0]?.[0].where).toEqual({
      restaurantId: DEFAULT_RESTAURANT_ID,
      createdAt: { gte: new Date('2026-11-01T03:00:00.000Z'), lt: new Date('2026-11-11T18:00:00.000Z') },
    });
    expect(summary.timezone).toBe('America/Sao_Paulo');
  });

  it('usa o fuso guardado no restaurante', async () => {
    const { service, groupBy } = setup([], null, 'UTC');
    await service.summary(DEFAULT_RESTAURANT_ID, now);
    expect(groupBy.mock.calls[0]?.[0].where.createdAt.gte).toEqual(new Date('2026-12-01T00:00:00.000Z'));
  });

  it('despesas: soma o que foi pago no período, compara com o anterior e calcula o lucro', async () => {
    const { service } = setup([{ method: 'pix', amount: 10000 }], 8000, 'America/Sao_Paulo', {
      paid: 4000,
      paidBefore: 9000,
    });
    const summary = await service.summary(DEFAULT_RESTAURANT_ID, now);
    expect(summary.expenses).toEqual({ current: 4000, previous: 9000 });
    expect(summary.profit).toEqual({ current: 6000, previous: -1000 });
  });

  it('o lucro pode ser negativo quando a despesa passa da receita', async () => {
    const { service } = setup([{ method: 'pix', amount: 1000 }], 0, 'America/Sao_Paulo', { paid: 5000 });
    expect((await service.summary(DEFAULT_RESTAURANT_ID, now)).profit.current).toBe(-4000);
  });

  it('despesas por categoria na ordem de exibição, sem as zeradas', async () => {
    const { service } = setup([], null, 'America/Sao_Paulo', {
      byCategory: [
        { category: 'marketing', amount: 700 },
        { category: 'supplies', amount: 2500 },
        { category: 'other', amount: 0 },
      ],
    });
    expect((await service.summary(DEFAULT_RESTAURANT_ID, now)).expensesByCategory).toEqual([
      { category: 'supplies', cents: 2500 },
      { category: 'marketing', cents: 700 },
    ]);
  });

  it('contas a pagar: total em aberto (de qualquer mês) e quanto disso já venceu', async () => {
    const { service, expenseAggregate } = setup([], null, 'America/Sao_Paulo', {
      payable: { total: 371000, count: 3 },
      overdue: { total: 350000, count: 1 },
    });
    const summary = await service.summary(DEFAULT_RESTAURANT_ID, now);
    expect(summary.payable).toEqual({ totalCents: 371000, count: 3, overdueCents: 350000, overdueCount: 1 });
    // Em aberto = sem pagamento; vencida = vencimento antes de hoje no fuso do restaurante.
    expect(expenseAggregate.mock.calls[2]?.[0].where).toEqual({ restaurantId: DEFAULT_RESTAURANT_ID, paidAt: null });
    expect(expenseAggregate.mock.calls[3]?.[0].where).toEqual({
      restaurantId: DEFAULT_RESTAURANT_ID,
      paidAt: null,
      dueDate: { lt: new Date('2026-12-11T00:00:00.000Z') },
    });
  });

  it('despesas são do período por data de pagamento e só do restaurante do usuário', async () => {
    const { service, expenseAggregate, expenseGroupBy } = setup([], null);
    await service.summary(DEFAULT_RESTAURANT_ID, now);
    expect(expenseAggregate.mock.calls[0]?.[0].where).toEqual({
      restaurantId: DEFAULT_RESTAURANT_ID,
      paidAt: { gte: new Date('2026-12-01T03:00:00.000Z'), lt: now },
    });
    expect(expenseAggregate.mock.calls[1]?.[0].where.paidAt).toEqual({
      gte: new Date('2026-11-01T03:00:00.000Z'),
      lt: new Date('2026-11-11T18:00:00.000Z'),
    });
    expect(expenseGroupBy.mock.calls[0]?.[0].where.restaurantId).toBe(DEFAULT_RESTAURANT_ID);
  });

  it('sem nada lançado, tudo zerado', async () => {
    const summary = await setup([], null).service.summary(DEFAULT_RESTAURANT_ID, now);
    expect(summary.expenses).toEqual({ current: 0, previous: 0 });
    expect(summary.payable).toEqual({ totalCents: 0, count: 0, overdueCents: 0, overdueCount: 0 });
    expect(summary.expensesByCategory).toEqual([]);
  });

  it('séries: 6 meses e 14 dias, do mais antigo ao mais novo, com zero onde não houve movimento', async () => {
    const { service } = setup([], null, 'America/Sao_Paulo', {
      series: [
        [{ bucket: '2026-12', cents: 3750 }, { bucket: '2026-10', cents: 1000 }],
        [{ bucket: '2026-12', cents: 42000 }],
        [{ bucket: '2026-12-11', cents: 1250 }, { bucket: '2026-12-01', cents: 2500 }],
        [{ bucket: '2026-12-10', cents: 700 }],
      ],
    });
    const { monthly, daily } = await service.summary(DEFAULT_RESTAURANT_ID, now);
    expect(monthly.map((point) => point.month)).toEqual([
      '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12',
    ]);
    expect(monthly[3]).toEqual({ month: '2026-10', revenueCents: 1000, expensesCents: 0 });
    expect(monthly[4]).toEqual({ month: '2026-11', revenueCents: 0, expensesCents: 0 });
    expect(monthly[5]).toEqual({ month: '2026-12', revenueCents: 3750, expensesCents: 42000 });
    expect(daily).toHaveLength(14);
    expect(daily[0]?.date).toBe('2026-11-28');
    expect(daily.at(-1)).toEqual({ date: '2026-12-11', inflowCents: 1250, outflowCents: 0 });
    expect(daily.find((point) => point.date === '2026-12-10')).toEqual({
      date: '2026-12-10',
      inflowCents: 0,
      outflowCents: 700,
    });
  });

  it('séries: janelas começam à meia-noite do fuso do restaurante e consultam só o restaurante dele', async () => {
    const { service, queryRaw } = setup([], null);
    await service.summary(DEFAULT_RESTAURANT_ID, now);
    expect(queryRaw).toHaveBeenCalledTimes(6);
    // Valores interpolados no template: fuso, formato, restaurante, início, fim.
    const monthCall = queryRaw.mock.calls[0] ?? [];
    expect(monthCall.slice(1)).toEqual([
      'America/Sao_Paulo',
      'YYYY-MM',
      DEFAULT_RESTAURANT_ID,
      new Date('2026-07-01T03:00:00.000Z'),
      now,
    ]);
    const dayCall = queryRaw.mock.calls[2] ?? [];
    expect(dayCall.slice(1)).toEqual([
      'America/Sao_Paulo',
      'YYYY-MM-DD',
      DEFAULT_RESTAURANT_ID,
      new Date('2026-11-28T03:00:00.000Z'),
      now,
    ]);
  });
});


describe('FinanceService.transactions', () => {
  const at = (iso: string) => new Date(iso);
  const payment = (id: string, iso: string, extra: Record<string, unknown> = {}) => ({
    id,
    createdAt: at(iso),
    method: 'pix',
    amountCents: 2360,
    checkId: null,
    tableSession: { table: 4, customerName: 'Ana' },
    ...extra,
  });
  const expense = (id: string, iso: string, extra: Record<string, unknown> = {}) => ({
    id,
    paidAt: at(iso),
    description: 'Hortifruti Sol',
    category: 'supplies',
    amountCents: 284000,
    ...extra,
  });

  const build = (payments: unknown[], expenses: unknown[], checks: { id: string; name: string }[] = []) => {
    const paymentFindMany = vi.fn().mockResolvedValue(payments);
    const expenseFindMany = vi.fn().mockResolvedValue(expenses);
    const checkFindMany = vi.fn().mockResolvedValue(checks);
    const prisma = {
      restaurant: { findUniqueOrThrow: vi.fn().mockResolvedValue({ timezone: 'America/Sao_Paulo' }) },
      payment: { findMany: paymentFindMany },
      expense: { findMany: expenseFindMany },
      guestCheck: { findMany: checkFindMany },
    } as unknown as PrismaService;
    return { service: new FinanceService(prisma), paymentFindMany, expenseFindMany, checkFindMany };
  };

  it('junta entradas e saídas da mais recente para a mais antiga', async () => {
    const { service } = build(
      [payment('p1', '2026-12-11T21:40:00.000Z'), payment('p2', '2026-12-10T12:00:00.000Z')],
      [expense('e1', '2026-12-11T18:10:00.000Z')],
    );
    const { items, timezone } = await service.transactions(DEFAULT_RESTAURANT_ID);
    expect(timezone).toBe('America/Sao_Paulo');
    expect(items.map((item) => [item.id, item.kind])).toEqual([
      ['p1', 'in'],
      ['e1', 'out'],
      ['p2', 'in'],
    ]);
    expect(items[0]?.at).toBe('2026-12-11T21:40:00.000Z');
  });

  it('entrada mostra mesa e cliente, com a forma e sem categoria', async () => {
    const { items } = await build([payment('p1', '2026-12-11T21:40:00.000Z')], []).service.transactions(
      DEFAULT_RESTAURANT_ID,
    );
    expect(items[0]).toMatchObject({
      description: 'Mesa 4 · Ana',
      method: 'pix',
      category: null,
      amountCents: 2360,
    });
  });

  it('pagamento de comanda mostra o nome da comanda no lugar do cliente da mesa', async () => {
    const { service, checkFindMany } = build(
      [payment('p1', '2026-12-11T21:40:00.000Z', { checkId: 'c1' })],
      [],
      [{ id: 'c1', name: 'Beto' }],
    );
    const { items } = await service.transactions(DEFAULT_RESTAURANT_ID);
    expect(items[0]?.description).toBe('Mesa 4 · Beto');
    expect(checkFindMany.mock.calls[0]?.[0].where).toEqual({
      id: { in: ['c1'] },
      tableSession: { restaurantId: DEFAULT_RESTAURANT_ID },
    });
  });

  it('sem pagamento de comanda, não consulta comandas', async () => {
    const { service, checkFindMany } = build([payment('p1', '2026-12-11T21:40:00.000Z')], []);
    await service.transactions(DEFAULT_RESTAURANT_ID);
    expect(checkFindMany).not.toHaveBeenCalled();
  });

  it('saída mostra a descrição e a categoria, sem forma', async () => {
    const { items } = await build([], [expense('e1', '2026-12-11T18:10:00.000Z')]).service.transactions(
      DEFAULT_RESTAURANT_ID,
    );
    expect(items[0]).toMatchObject({
      kind: 'out',
      description: 'Hortifruti Sol',
      category: 'supplies',
      method: null,
      amountCents: 284000,
    });
  });

  it('só do restaurante do usuário e só despesas já pagas', async () => {
    const { service, paymentFindMany, expenseFindMany } = build([], []);
    await service.transactions(DEFAULT_RESTAURANT_ID);
    expect(paymentFindMany.mock.calls[0]?.[0].where).toEqual({ restaurantId: DEFAULT_RESTAURANT_ID });
    expect(expenseFindMany.mock.calls[0]?.[0].where).toEqual({
      restaurantId: DEFAULT_RESTAURANT_ID,
      paidAt: { not: null },
    });
  });

  it('corta a união no limite', async () => {
    const many = Array.from({ length: 30 }, (_, index) =>
      payment(`p${index}`, `2026-12-10T${String(index % 24).padStart(2, '0')}:00:00.000Z`),
    );
    const { items } = await build(many, [expense('e1', '2026-12-11T18:10:00.000Z')]).service.transactions(
      DEFAULT_RESTAURANT_ID,
    );
    expect(items).toHaveLength(30);
    expect(items[0]?.id).toBe('e1');
  });
});

describe('FinanceService: taxas e receita líquida', () => {
  it('receita líquida = bruta menos taxas, e o lucro sai da líquida', async () => {
    const { service } = setup(
      [
        { method: 'credit', amount: 10_000 },
        { method: 'pix', amount: 5_000 },
      ],
      8_000,
      'America/Sao_Paulo',
      { paid: 2_000, paidBefore: 500, fees: { byMethod: [{ method: 'credit', cents: 320 }], previous: 100 } },
    );
    const summary = await service.summary(DEFAULT_RESTAURANT_ID, now);
    expect(summary.fees).toEqual({ current: 320, previous: 100 });
    expect(summary.netRevenue).toEqual({ current: 14_680, previous: 7_900 });
    expect(summary.profit).toEqual({ current: 12_680, previous: 7_400 });
    expect(summary.feesByMethod).toEqual([{ method: 'credit', cents: 320 }]);
  });

  it('sem taxa configurada, líquida igual à bruta e sem linhas por forma', async () => {
    const { service } = setup([{ method: 'pix', amount: 5_000 }], 0);
    const summary = await service.summary(DEFAULT_RESTAURANT_ID, now);
    expect(summary.fees).toEqual({ current: 0, previous: 0 });
    expect(summary.netRevenue.current).toBe(5_000);
    expect(summary.feesByMethod).toEqual([]);
  });

  it('taxas por forma seguem a ordem de exibição', async () => {
    const { service } = setup([], 0, 'America/Sao_Paulo', {
      fees: {
        byMethod: [
          { method: 'meal_voucher', cents: 50 },
          { method: 'debit', cents: 30 },
        ],
      },
    });
    const { feesByMethod } = await service.summary(DEFAULT_RESTAURANT_ID, now);
    expect(feesByMethod.map((row) => row.method)).toEqual(['debit', 'meal_voucher']);
  });
});

describe('FinanceService: configuração das taxas', () => {
  const build = (rows: { method: string; rateBps: number }[]) => {
    const findMany = vi.fn().mockResolvedValue(rows);
    const upsert = vi.fn((args: unknown) => args);
    const $transaction = vi.fn().mockResolvedValue([]);
    const prisma = { paymentFeeRate: { findMany, upsert }, $transaction } as unknown as PrismaService;
    return { service: new FinanceService(prisma), findMany, upsert, $transaction };
  };

  it('devolve as cinco formas, com zero nas não configuradas', async () => {
    const { service, findMany } = build([{ method: 'credit', rateBps: 320 }]);
    const { rates } = await service.getFees(DEFAULT_RESTAURANT_ID);
    expect(rates).toEqual([
      { method: 'pix', rateBps: 0 },
      { method: 'credit', rateBps: 320 },
      { method: 'debit', rateBps: 0 },
      { method: 'cash', rateBps: 0 },
      { method: 'meal_voucher', rateBps: 0 },
    ]);
    expect(findMany.mock.calls[0]?.[0].where).toEqual({ restaurantId: DEFAULT_RESTAURANT_ID });
  });

  it('grava cada taxa só para o restaurante do usuário, numa transação', async () => {
    const { service, upsert, $transaction } = build([]);
    await service.updateFees(DEFAULT_RESTAURANT_ID, {
      rates: [
        { method: 'credit', rateBps: 320 },
        { method: 'pix', rateBps: 0 },
      ],
    });
    expect($transaction).toHaveBeenCalledTimes(1);
    expect(upsert).toHaveBeenCalledTimes(2);
    expect(upsert.mock.calls[0]?.[0]).toEqual({
      where: { restaurantId_method: { restaurantId: DEFAULT_RESTAURANT_ID, method: 'credit' } },
      create: { restaurantId: DEFAULT_RESTAURANT_ID, method: 'credit', rateBps: 320 },
      update: { rateBps: 320 },
    });
  });
});
