import { describe, expect, it } from 'vitest';
import {
  MAX_FEE_BPS,
  MAX_PAYMENTS_PER_CLOSE,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABEL,
  closeTableInputSchema,
  paymentDifferenceCents,
  paymentFeeCents,
  paymentFeeRateSchema,
  paymentInputSchema,
  paymentsTotalCents,
  updatePaymentFeesInputSchema,
} from './payment';
import { billDueCents } from './table-bill';

describe('formas de pagamento', () => {
  it('são as cinco combinadas, cada uma com rótulo', () => {
    expect(PAYMENT_METHODS).toEqual(['pix', 'credit', 'debit', 'cash', 'meal_voucher']);
    for (const method of PAYMENT_METHODS) expect(PAYMENT_METHOD_LABEL[method]).toBeTruthy();
  });

  it('recusa forma desconhecida', () => {
    expect(paymentInputSchema.safeParse({ method: 'cheque', amountCents: 100 }).success).toBe(false);
  });
});

describe('paymentInputSchema', () => {
  it('aceita centavos inteiros positivos', () => {
    expect(paymentInputSchema.safeParse({ method: 'pix', amountCents: 2500 }).success).toBe(true);
  });

  it.each([0, -1, 10.5, 100_000_000])('recusa o valor %s', (amountCents) => {
    expect(paymentInputSchema.safeParse({ method: 'pix', amountCents }).success).toBe(false);
  });
});

describe('closeTableInputSchema', () => {
  it('o corpo vazio é válido: cliente antigo fecha sem pagamento', () => {
    expect(closeTableInputSchema.parse({})).toEqual({});
  });

  it('aceita pagamento dividido até o limite e recusa passar dele', () => {
    const line = { method: 'cash', amountCents: 100 } as const;
    expect(closeTableInputSchema.safeParse({ payments: Array(MAX_PAYMENTS_PER_CLOSE).fill(line) }).success).toBe(true);
    expect(closeTableInputSchema.safeParse({ payments: Array(MAX_PAYMENTS_PER_CLOSE + 1).fill(line) }).success).toBe(false);
  });

  it('sem corpo nenhum (o Express 5 deixa undefined) também vale como fechar sem pagamento', () => {
    expect(closeTableInputSchema.default({}).parse(undefined)).toEqual({});
  });

  it('descarta campos desconhecidos, como um valor total enviado pelo cliente', () => {
    expect(closeTableInputSchema.parse({ totalCents: 1, payments: [] })).toEqual({ payments: [] });
  });
});

describe('soma e diferença', () => {
  const payments = [
    { method: 'pix', amountCents: 3000 },
    { method: 'cash', amountCents: 1250 },
  ] as const;

  it('soma as linhas', () => {
    expect(paymentsTotalCents(payments)).toBe(4250);
    expect(paymentsTotalCents([])).toBe(0);
  });

  it('a diferença é positiva quando falta, negativa quando sobra e zero quando bate', () => {
    expect(paymentDifferenceCents(5000, payments)).toBe(750);
    expect(paymentDifferenceCents(4000, payments)).toBe(-250);
    expect(paymentDifferenceCents(4250, payments)).toBe(0);
  });
});

describe('billDueCents', () => {
  it('usa o valor a pagar do servidor e, sem ele, o total do consumo', () => {
    expect(billDueCents({ totalCents: 5000, dueCents: 2000 })).toBe(2000);
    expect(billDueCents({ totalCents: 5000 })).toBe(5000);
  });
});

describe('taxas de pagamento', () => {
  it('calcula a taxa por pagamento, arredondando o meio centavo para cima', () => {
    expect(paymentFeeCents(10_000, 320)).toBe(320);
    expect(paymentFeeCents(2360, 320)).toBe(76); // 75,52
    expect(paymentFeeCents(1250, 100)).toBe(13); // 12,5
    expect(paymentFeeCents(1250, 0)).toBe(0);
  });

  it('aceita de 0 a 30% em pontos-base inteiros', () => {
    expect(paymentFeeRateSchema.safeParse({ method: 'credit', rateBps: 320 }).success).toBe(true);
    expect(paymentFeeRateSchema.safeParse({ method: 'pix', rateBps: 0 }).success).toBe(true);
    expect(paymentFeeRateSchema.safeParse({ method: 'credit', rateBps: MAX_FEE_BPS }).success).toBe(true);
    for (const rateBps of [-1, 3001, 3.5]) {
      expect(paymentFeeRateSchema.safeParse({ method: 'credit', rateBps }).success).toBe(false);
    }
  });

  it('recusa forma de pagamento repetida e forma desconhecida', () => {
    const rate = { method: 'pix', rateBps: 0 } as const;
    expect(updatePaymentFeesInputSchema.safeParse({ rates: [rate, rate] }).success).toBe(false);
    expect(updatePaymentFeesInputSchema.safeParse({ rates: [{ method: 'cheque', rateBps: 0 }] }).success).toBe(false);
    expect(updatePaymentFeesInputSchema.safeParse({ rates: [rate, { method: 'cash', rateBps: 0 }] }).success).toBe(true);
  });
});
