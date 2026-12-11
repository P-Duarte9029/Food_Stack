import { describe, expect, it } from 'vitest';
import { amountDueCents, buildTableBill, type BillOrder } from './table-bill';

const session = { id: 's1', table: 4 };
const item = (
  name: string,
  quantity: number,
  unitPriceCents: number | null,
  size: string | null = null,
  extras: Partial<Pick<BillOrder['items'][number], 'addons' | 'removedIngredients' | 'freeAddonQuantity'>> = {},
) => ({
  menuItemId: name.toLowerCase(),
  name,
  size,
  quantity,
  unitPriceCents,
  freeAddonQuantity: 0,
  addons: [],
  removedIngredients: [],
  ...extras,
});
const order = (checkId: string | null, items: BillOrder['items'], status: BillOrder['status'] = 'delivered'): BillOrder => ({
  checkId,
  status,
  items,
});

describe('buildTableBill', () => {
  const groups = [
    { checkId: 'c1', name: 'Ana' },
    { checkId: 'c2', name: 'Beto' },
  ];

  it('soma quantidades do mesmo prato, tamanho e preço, e totaliza por comanda e na mesa', () => {
    const bill = buildTableBill(
      session,
      groups,
      [
        order('c1', [item('Batata', 1, 2500, 'Grande')]),
        order('c1', [item('Batata', 2, 2500, 'Grande'), item('Suco', 1, 800)]),
        order('c2', [item('Suco', 2, 800)]),
      ],
    );

    expect(bill.checks[0]).toMatchObject({
      checkId: 'c1',
      name: 'Ana',
      totalCents: 3 * 2500 + 800,
      hasUnpricedItems: false,
    });
    expect(bill.checks[0]?.items).toEqual([
      item('Batata', 3, 2500, 'Grande'),
      item('Suco', 1, 800),
    ]);
    expect(bill.checks[1]?.totalCents).toBe(1600);
    expect(bill.totalCents).toBe(3 * 2500 + 800 + 1600);
    expect(bill.hasUnpricedItems).toBe(false);
  });

  it('preços diferentes do mesmo prato (cardápio reajustado) ficam em linhas separadas', () => {
    const bill = buildTableBill(session, [groups[0]!], [
      order('c1', [item('Suco', 1, 800)]),
      order('c1', [item('Suco', 1, 900)]),
    ]);
    expect(bill.checks[0]?.items).toHaveLength(2);
    expect(bill.totalCents).toBe(1700);
  });

  it('item sem preço não entra no total, que fica parcial e sinalizado', () => {
    const bill = buildTableBill(session, [groups[0]!], [
      order('c1', [item('Pudim', 2, null), item('Suco', 1, 800)]),
    ]);
    expect(bill.checks[0]).toMatchObject({ totalCents: 800, hasUnpricedItems: true });
    expect(bill.hasUnpricedItems).toBe(true);
  });

  it('conta os pedidos ainda não entregues', () => {
    const bill = buildTableBill(session, groups, [
      order('c1', [item('Suco', 1, 800)], 'delivered'),
      order('c1', [item('Suco', 1, 800)], 'ready'),
      order('c2', [item('Suco', 1, 800)], 'placed'),
    ]);
    expect(bill.undeliveredOrders).toBe(2);
  });

  it('comanda sem pedidos aparece vazia, com total zero', () => {
    const bill = buildTableBill(session, groups, [order('c1', [item('Suco', 1, 800)])]);
    expect(bill.checks[1]).toMatchObject({ checkId: 'c2', items: [], totalCents: 0 });
  });

  it('pedidos antigos, sem comanda, ficam num grupo próprio', () => {
    const bill = buildTableBill(session, [{ checkId: null, name: 'Ana' }], [
      order(null, [item('Suco', 2, 800)]),
    ]);
    expect(bill.checks).toEqual([
      expect.objectContaining({ checkId: null, name: 'Ana', totalCents: 1600 }),
    ]);
  });

  it('adicionais entram no preço da unidade e personalizações diferentes ficam em linhas separadas', () => {
    const bacon = [{ addonId: 'a1', name: 'Bacon extra', unitPriceCents: 500, quantity: 2 }];
    const bill = buildTableBill(session, [groups[0]!], [
      order('c1', [item('Burger', 1, 3000, null, { addons: bacon })]),
      order('c1', [item('Burger', 2, 3000, null, { addons: bacon }), item('Burger', 1, 3000)]),
      order('c1', [item('Burger', 1, 3000, null, { removedIngredients: ['Cebola'] })]),
    ]);
    const items = bill.checks[0]!.items;
    expect(items).toHaveLength(3);
    expect(items.find((entry) => entry.addons.length > 0)?.quantity).toBe(3);
    // 3 x (3000 + 2x500) + 3000 + 3000
    expect(bill.totalCents).toBe(3 * 4000 + 3000 + 3000);
  });

  it('adicional não muda o preço de um prato sem preço, que segue sinalizado', () => {
    const bill = buildTableBill(session, [groups[0]!], [
      order('c1', [
        item('Pudim', 1, null, null, {
          addons: [{ addonId: 'a1', name: 'Calda', unitPriceCents: 300, quantity: 1 }],
        }),
      ]),
    ]);
    expect(bill.hasUnpricedItems).toBe(true);
    expect(bill.totalCents).toBe(0);
  });
});

describe('amountDueCents', () => {
  // Ana (check-1) 1000, Beto (check-2) 2000, pedido antigo sem comanda 500.
  const bill = {
    checks: [
      { checkId: 'check-1', totalCents: 1000 },
      { checkId: 'check-2', totalCents: 2000 },
      { checkId: null, totalCents: 500 },
    ],
  } as Parameters<typeof amountDueCents>[0];

  it('fechar uma comanda com outras abertas cobra só ela', () => {
    expect(amountDueCents(bill, ['check-1', 'check-2'], 'check-1')).toBe(1000);
  });

  it('fechar a última comanda aberta cobra ela e os pedidos de antes das comandas', () => {
    expect(amountDueCents(bill, ['check-2'], 'check-2')).toBe(2500);
  });

  it('fechar a mesa cobra as comandas ainda abertas e os pedidos sem comanda, não as já pagas', () => {
    expect(amountDueCents(bill, ['check-2'])).toBe(2500);
    expect(amountDueCents(bill, ['check-1', 'check-2'])).toBe(3500);
  });

  it('mesa sem nenhuma comanda aberta cobra só o que não tem comanda', () => {
    expect(amountDueCents(bill, [])).toBe(500);
  });
});
