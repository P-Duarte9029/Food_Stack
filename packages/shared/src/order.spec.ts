import { describe, expect, it } from 'vitest';
import {
  createOrderInputSchema,
  nextOrderStatus,
  ORDER_NOTES_MAX_LENGTH,
  orderItemAdditions,
  orderPlaceLabel,
  orderSchema,
  orderItemDescription,
  orderItemExtras,
  orderItemIsCustomized,
  orderItemKeptIngredients,
  orderItemRemovals,
  orderItemLabel,
  orderItemUnitCents,
  orderTotalCents,
  addonsChargedCents,
} from './order';

describe('nextOrderStatus', () => {
  it('avança placed -> in_preparation -> ready', () => {
    expect(nextOrderStatus('placed')).toBe('in_preparation');
    expect(nextOrderStatus('in_preparation')).toBe('ready');
  });

  it('não avança além de ready', () => {
    expect(nextOrderStatus('ready')).toBeNull();
  });
});

describe('createOrderInputSchema', () => {
  const item = { menuItemId: 'x', name: 'X', quantity: 1 };

  it('exige ao menos um item', () => {
    expect(createOrderInputSchema.safeParse({ table: 1, items: [] }).success).toBe(false);
  });

  it('rejeita quantidade inválida', () => {
    expect(
      createOrderInputSchema.safeParse({ table: 1, items: [{ ...item, quantity: 0 }] }).success,
    ).toBe(false);
  });

  it('aceita pedido válido', () => {
    expect(createOrderInputSchema.safeParse({ table: 3, items: [item] }).success).toBe(true);
  });

  it('aceita observação e remove espaços nas pontas', () => {
    const parsed = createOrderInputSchema.parse({ table: 3, items: [item], notes: '  sem cebola ' });
    expect(parsed.notes).toBe('sem cebola');
  });

  it('rejeita observação acima do limite', () => {
    const notes = 'a'.repeat(ORDER_NOTES_MAX_LENGTH + 1);
    expect(createOrderInputSchema.safeParse({ table: 3, items: [item], notes }).success).toBe(false);
  });
});

describe('status entregue', () => {
  it('a cozinha não avança além de pronto, e entregue é final', () => {
    expect(nextOrderStatus('ready')).toBeNull();
    expect(nextOrderStatus('delivered')).toBeNull();
  });
});

describe('orderItemLabel', () => {
  it('acrescenta o tamanho quando existe', () => {
    expect(orderItemLabel({ name: 'Batata frita', size: 'Grande' })).toBe('Batata frita (Grande)');
  });

  it('usa só o nome sem tamanho (pratos e pedidos antigos)', () => {
    expect(orderItemLabel({ name: 'Pudim' })).toBe('Pudim');
    expect(orderItemLabel({ name: 'Pudim', size: null })).toBe('Pudim');
  });
});

describe('orderTotalCents', () => {
  it('soma quantidade vezes preço unitário', () => {
    expect(
      orderTotalCents([
        { quantity: 2, unitPriceCents: 1500 },
        { quantity: 1, unitPriceCents: 250 },
      ]),
    ).toBe(3250);
  });

  it('é nulo se algum item não tem preço (pedido antigo ou prato sem preço)', () => {
    expect(orderTotalCents([{ quantity: 1, unitPriceCents: 1500 }, { quantity: 1 }])).toBeNull();
    expect(orderTotalCents([{ quantity: 1, unitPriceCents: null }])).toBeNull();
  });
});

describe('adicionais e remoções no item', () => {
  const bacon = { addonId: 'a1', name: 'Bacon extra', unitPriceCents: 500, quantity: 2 };

  it('o preço da unidade soma o prato e os adicionais com quantidade', () => {
    expect(orderItemUnitCents({ unitPriceCents: 3000 })).toBe(3000);
    expect(orderItemUnitCents({ unitPriceCents: 3000, addons: [bacon] })).toBe(4000);
  });

  it('é nulo se o prato ou um adicional não tem preço', () => {
    expect(orderItemUnitCents({ unitPriceCents: null, addons: [bacon] })).toBeNull();
    expect(orderItemUnitCents({ unitPriceCents: 3000, addons: [{ quantity: 1 }] })).toBeNull();
  });

  it('a franquia do prato desconta as primeiras unidades de adicional, das mais caras para as mais baratas', () => {
    const cheese = { quantity: 1, unitPriceCents: 400 };
    // bacon: 2 x 500; queijo: 1 x 400
    expect(addonsChargedCents([bacon, cheese], 0)).toBe(1400);
    expect(addonsChargedCents([bacon, cheese], undefined)).toBe(1400);
    expect(addonsChargedCents([bacon, cheese], 1)).toBe(900);
    expect(addonsChargedCents([bacon, cheese], 2)).toBe(400);
    expect(addonsChargedCents([bacon, cheese], 3)).toBe(0);
    expect(addonsChargedCents([bacon, cheese], 20)).toBe(0);
    expect(orderItemUnitCents({ unitPriceCents: 3000, freeAddonQuantity: 2, addons: [bacon, cheese] })).toBe(3400);
  });

  it('pedido antigo, sem franquia, cobra todos os adicionais', () => {
    expect(orderItemUnitCents({ unitPriceCents: 3000, addons: [bacon] })).toBe(4000);
  });

  it('adicional sem preço continua tornando o valor nulo, mesmo com franquia', () => {
    expect(orderItemUnitCents({ unitPriceCents: 3000, freeAddonQuantity: 5, addons: [{ quantity: 1 }] })).toBeNull();
  });

  it('o total do pedido considera os adicionais de cada unidade', () => {
    expect(
      orderTotalCents([
        { quantity: 3, unitPriceCents: 3000, addons: [bacon] },
        { quantity: 1, unitPriceCents: 3000 },
      ]),
    ).toBe(3 * 4000 + 3000);
  });

  it('descreve a personalização para as telas', () => {
    const item = { name: 'Burger', size: null, addons: [bacon], removedIngredients: ['Cebola'] };
    expect(orderItemExtras(item)).toEqual(['+ 2x Bacon extra', 'Sem Cebola']);
    expect(orderItemDescription(item)).toBe('Burger (+ 2x Bacon extra; Sem Cebola)');
    expect(orderItemExtras({ addons: [{ ...bacon, quantity: 1 }] })).toEqual(['+ Bacon extra']);
  });

  it('item sem personalização, ou de pedido antigo, descreve só o nome', () => {
    expect(orderItemExtras({})).toEqual([]);
    expect(orderItemDescription({ name: 'Pudim', size: 'Grande' })).toBe('Pudim (Grande)');
  });

  it('o cliente envia só id e quantidade; limite de unidades por adicional', () => {
    const parsed = createOrderInputSchema.safeParse({
      table: 1,
      items: [{ menuItemId: 'm1', name: 'Burger', quantity: 1, addons: [{ addonId: 'a1', quantity: 2 }] }],
    });
    expect(parsed.success).toBe(true);
    const tooMany = createOrderInputSchema.safeParse({
      table: 1,
      items: [{ menuItemId: 'm1', name: 'Burger', quantity: 1, addons: [{ addonId: 'a1', quantity: 10 }] }],
    });
    expect(tooMany.success).toBe(false);
  });
});

describe('personalização separada em adições e remoções', () => {
  const item = {
    addons: [
      { name: 'Bacon extra', quantity: 2 },
      { name: 'Queijo extra', quantity: 1 },
    ],
    removedIngredients: ['Cebola'],
  };

  it('separa o que foi adicionado do que foi tirado', () => {
    expect(orderItemAdditions(item)).toEqual(['2x Bacon extra', 'Queijo extra']);
    expect(orderItemRemovals(item)).toEqual(['Cebola']);
  });

  it('o texto único continua igual', () => {
    expect(orderItemExtras(item)).toEqual(['+ 2x Bacon extra', '+ Queijo extra', 'Sem Cebola']);
  });

  it('os ingredientes que ficam não incluem os retirados (ignorando caixa e acento)', () => {
    expect(
      orderItemKeptIngredients({ ingredients: ['Pão', 'Carne', 'Cebola'], removedIngredients: ['cebola'] }),
    ).toEqual(['Pão', 'Carne']);
    expect(orderItemKeptIngredients({ ingredients: ['Pão'] })).toEqual(['Pão']);
    expect(orderItemKeptIngredients({})).toEqual([]);
  });

  it('reconhece item personalizado', () => {
    expect(orderItemIsCustomized(item)).toBe(true);
    expect(orderItemIsCustomized({ removedIngredients: ['Cebola'] })).toBe(true);
    expect(orderItemIsCustomized({ addons: [], removedIngredients: [] })).toBe(false);
    expect(orderItemIsCustomized({})).toBe(false);
  });
});

describe('ingredientes com quantidade', () => {
  const item = {
    ingredients: ['Pão', 'Queijo', 'Cebola'],
    ingredientQuantities: [1, 3, 1],
  };

  it('sem remoção, mostra a quantidade de cada ingrediente', () => {
    expect(orderItemKeptIngredients(item)).toEqual(['Pão', '3x Queijo', 'Cebola']);
  });

  it('tira só parte da quantidade', () => {
    expect(orderItemKeptIngredients({ ...item, removedIngredients: ['Queijo'] })).toEqual([
      'Pão',
      '2x Queijo',
      'Cebola',
    ]);
    expect(orderItemRemovals({ removedIngredients: ['Queijo'] })).toEqual(['Queijo']);
  });

  it('tira tudo e agrupa as remoções repetidas', () => {
    const removedIngredients = ['Queijo', 'queijo', 'Queijo', 'Cebola'];
    expect(orderItemRemovals({ removedIngredients })).toEqual(['3x Queijo', 'Cebola']);
    expect(orderItemKeptIngredients({ ...item, removedIngredients })).toEqual(['Pão']);
    expect(orderItemExtras({ removedIngredients })).toEqual(['Sem 3x Queijo', 'Sem Cebola']);
  });

  it('pedido antigo, sem quantidades, vale 1 de cada', () => {
    expect(orderItemKeptIngredients({ ingredients: ['Pão', 'Cebola'], removedIngredients: ['Cebola'] })).toEqual([
      'Pão',
    ]);
  });
});

describe('pedido de balcão', () => {
  const items = [{ menuItemId: 'm1', name: 'Pudim', quantity: 1 }];

  it('aceita pedido de mesa e pedido de balcão', () => {
    expect(createOrderInputSchema.safeParse({ table: 3, items }).success).toBe(true);
    expect(createOrderInputSchema.safeParse({ counterName: ' João ', items }).success).toBe(true);
    expect(createOrderInputSchema.parse({ counterName: ' João ', items }).counterName).toBe('João');
  });

  it('exige a mesa ou o nome, nunca os dois nem nenhum', () => {
    expect(createOrderInputSchema.safeParse({ items }).success).toBe(false);
    expect(createOrderInputSchema.safeParse({ table: 3, counterName: 'João', items }).success).toBe(false);
  });

  it('pedido de balcão não tem mesa aberta nem comanda', () => {
    const uuid = '6f1d2c3e-1111-4222-8333-444455556666';
    expect(createOrderInputSchema.safeParse({ counterName: 'João', tableSessionId: uuid, items }).success).toBe(false);
    expect(createOrderInputSchema.safeParse({ counterName: 'João', checkId: uuid, items }).success).toBe(false);
  });

  it('recusa nome vazio ou acima do limite', () => {
    expect(createOrderInputSchema.safeParse({ counterName: '   ', items }).success).toBe(false);
    expect(createOrderInputSchema.safeParse({ counterName: 'x'.repeat(41), items }).success).toBe(false);
  });

  it('lê pedidos antigos (com mesa) e de balcão (sem mesa)', () => {
    const base = { id: 'o1', status: 'placed', createdAt: '2026-12-03T12:00:00.000Z', items };
    expect(orderSchema.parse({ ...base, table: 2 }).counterName).toBeNull();
    const counter = orderSchema.parse({ ...base, table: null, counterName: 'João' });
    expect(counter.table).toBeNull();
    expect(counter.counterName).toBe('João');
  });

  it('descreve o lugar do pedido', () => {
    expect(orderPlaceLabel({ table: 3 })).toBe('Mesa 3');
    expect(orderPlaceLabel({ table: null })).toBe('Balcão');
  });
});
