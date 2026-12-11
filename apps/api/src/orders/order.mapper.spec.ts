import { describe, expect, it } from 'vitest';
import { orderPayments, toOrder, type OrderRecord } from './order.mapper';

const pix = (checkId: string | null, amountCents: number) => ({ checkId, method: 'pix' as const, amountCents });
const cash = (checkId: string | null, amountCents: number) => ({ checkId, method: 'cash' as const, amountCents });

describe('orderPayments', () => {
  it('usa o pagamento da própria comanda', () => {
    const result = orderPayments('c1', [pix('c1', 1250), cash('c2', 500), cash(null, 900)]);
    expect(result).toEqual({ payments: [{ method: 'pix', amountCents: 1250 }], paymentScope: 'check' });
  });

  it('sem pagamento da comanda, cai no da mesa inteira, com todas as formas', () => {
    const result = orderPayments('c2', [pix('c1', 1250), cash(null, 500), pix(null, 400)]);
    expect(result.paymentScope).toBe('table');
    expect(result.payments).toEqual([
      { method: 'cash', amountCents: 500 },
      { method: 'pix', amountCents: 400 },
    ]);
  });

  it('pedido de antes das comandas (sem comanda) usa o pagamento da mesa', () => {
    expect(orderPayments(null, [pix('c1', 1250), cash(null, 500)]).paymentScope).toBe('table');
  });

  it('sem pagamento registrado (mesa aberta, conta antiga ou balcão), fica vazio', () => {
    expect(orderPayments('c1', [])).toEqual({ payments: [], paymentScope: null });
    expect(orderPayments('c1', [pix('c2', 100)])).toEqual({ payments: [], paymentScope: null });
  });
});

describe('toOrder', () => {
  const record: OrderRecord = {
    id: 'o1',
    table: 4,
    status: 'delivered',
    createdAt: new Date('2026-12-11T12:00:00.000Z'),
    checkId: 'c1',
    tableSession: { customerName: 'Ana', payments: [pix('c1', 800)] },
    items: [],
  };

  it('expõe como a conta foi paga', () => {
    expect(toOrder(record)).toMatchObject({ payments: [{ method: 'pix', amountCents: 800 }], paymentScope: 'check' });
  });

  it('pedido sem sessão (balcão) não tem pagamento', () => {
    expect(toOrder({ ...record, table: null, checkId: null, tableSession: null })).toMatchObject({
      payments: [],
      paymentScope: null,
    });
  });
});
