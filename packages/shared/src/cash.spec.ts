import { describe, expect, it } from 'vitest';
import {
  MAX_CASH_CENTS,
  cashDifferenceCents,
  cashMovementInputSchema,
  cashStateSchema,
  closeCashInputSchema,
  expectedCashCents,
  openCashInputSchema,
} from './cash';

describe('expectedCashCents', () => {
  it('soma abertura, vendas em dinheiro e suprimentos e tira as sangrias', () => {
    expect(
      expectedCashCents({ openingCents: 50_000, cashSalesCents: 835_000, suppliesCents: 20_000, withdrawalsCents: 120_000 }),
    ).toBe(785_000);
  });

  it('sem movimento, é só a abertura', () => {
    expect(expectedCashCents({ openingCents: 5000, cashSalesCents: 0, suppliesCents: 0, withdrawalsCents: 0 })).toBe(5000);
  });
});

describe('cashDifferenceCents', () => {
  it('negativo é falta, positivo é sobra, zero é caixa conferido', () => {
    expect(cashDifferenceCents(7000, 7500)).toBe(-500);
    expect(cashDifferenceCents(7600, 7500)).toBe(100);
    expect(cashDifferenceCents(7500, 7500)).toBe(0);
  });
});

describe('entradas do caixa', () => {
  it('abertura e contagem aceitam zero e recusam negativo, fracionado e acima do teto', () => {
    for (const schema of [openCashInputSchema, closeCashInputSchema]) {
      const key = schema === openCashInputSchema ? 'openingCents' : 'countedCents';
      expect(schema.safeParse({ [key]: 0 }).success).toBe(true);
      expect(schema.safeParse({ [key]: MAX_CASH_CENTS }).success).toBe(true);
      for (const value of [-1, 1.5, MAX_CASH_CENTS + 1]) expect(schema.safeParse({ [key]: value }).success).toBe(false);
    }
  });

  it('movimento exige valor maior que zero, tipo válido e motivo curto', () => {
    const ok = { kind: 'withdrawal', amountCents: 1000 };
    expect(cashMovementInputSchema.safeParse(ok).success).toBe(true);
    expect(cashMovementInputSchema.safeParse({ ...ok, note: 'Levar ao cofre' }).success).toBe(true);
    expect(cashMovementInputSchema.safeParse({ ...ok, amountCents: 0 }).success).toBe(false);
    expect(cashMovementInputSchema.safeParse({ ...ok, kind: 'transfer' }).success).toBe(false);
    expect(cashMovementInputSchema.safeParse({ ...ok, note: 'x'.repeat(81) }).success).toBe(false);
  });

  it('apara o motivo', () => {
    const parsed = cashMovementInputSchema.parse({ kind: 'supply', amountCents: 500, note: '  troco  ' });
    expect(parsed.note).toBe('troco');
  });
});

describe('cashStateSchema', () => {
  it('aceita caixa fechado e histórico vazio', () => {
    expect(cashStateSchema.safeParse({ timezone: 'America/Sao_Paulo', open: null, history: [] }).success).toBe(true);
  });
});
