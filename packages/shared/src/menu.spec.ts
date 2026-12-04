import { describe, expect, it } from 'vitest';
import {
  canonicalCategory,
  createMenuItemInputSchema,
  distinctCategories,
  dishIngredients,
  ingredientLabel,
  MAX_FREE_ADDON_QUANTITY,
  MAX_INGREDIENT_QUANTITY,
  menuItemPriceCents,
  menuItemSchema,
  sameCategory,
  tablesCountSchema,
} from './menu';

describe('createMenuItemInputSchema', () => {
  it('remove espaços nas pontas', () => {
    expect(
      createMenuItemInputSchema.parse({ name: '  Pudim ', category: ' Sobremesas ', priceCents: 900, ingredients: ['Leite'] }),
    ).toEqual({
      name: 'Pudim',
      category: 'Sobremesas',
      sizes: [],
      priceCents: 900,
      sizePrices: [],
      ingredients: ['Leite'],
      ingredientQuantities: [],
      freeAddonQuantity: 0,
    });
  });

  it('aceita tamanhos e remove espaços nas pontas', () => {
    expect(
      createMenuItemInputSchema.parse({
        name: 'Batata',
        category: 'Porções',
        sizes: [' Média ', 'Grande'],
        sizePrices: [2000, 3000],
        ingredients: ['Batata'],
      }).sizes,
    ).toEqual(['Média', 'Grande']);
  });

  it('rejeita tamanhos repetidos (ignorando caixa), vazios ou em excesso', () => {
    const base = { name: 'Batata', category: 'Porções' };
    expect(createMenuItemInputSchema.safeParse({ ...base, sizes: ['Média', 'media'] }).success).toBe(false);
    expect(createMenuItemInputSchema.safeParse({ ...base, sizes: [' '] }).success).toBe(false);
    expect(
      createMenuItemInputSchema.safeParse({ ...base, sizes: ['1', '2', '3', '4', '5', '6', '7'] }).success,
    ).toBe(false);
  });

  it('rejeita nome ou categoria vazios', () => {
    expect(createMenuItemInputSchema.safeParse({ name: '  ', category: 'Pratos' }).success).toBe(false);
    expect(createMenuItemInputSchema.safeParse({ name: 'Pudim', category: '' }).success).toBe(false);
  });
});

describe('tablesCountSchema', () => {
  it('aceita de 1 a 99 e rejeita fora do intervalo ou fracionado', () => {
    expect(tablesCountSchema.safeParse(1).success).toBe(true);
    expect(tablesCountSchema.safeParse(99).success).toBe(true);
    expect(tablesCountSchema.safeParse(0).success).toBe(false);
    expect(tablesCountSchema.safeParse(100).success).toBe(false);
    expect(tablesCountSchema.safeParse(2.5).success).toBe(false);
  });
});

describe('categorias', () => {
  it('compara ignorando caixa e espaços nas pontas', () => {
    expect(sameCategory('Doce', ' doce ')).toBe(true);
    expect(sameCategory('Doce', 'Salgado')).toBe(false);
  });

  it('ignora acentos', () => {
    expect(sameCategory('Porções', 'porcoes')).toBe(true);
    expect(sameCategory('Sobremesa', 'SOBREMESÁ')).toBe(true);
    expect(canonicalCategory(['Porções'], 'Porcoes')).toBe('Porções');
  });

  it('reaproveita a grafia de uma categoria existente', () => {
    expect(canonicalCategory(['Pratos', 'Doce'], 'doce')).toBe('Doce');
    expect(canonicalCategory(['Pratos'], 'Bebidas')).toBe('Bebidas');
  });

  it('agrupa duplicatas antigas mantendo a primeira grafia', () => {
    expect(distinctCategories(['Doce', 'Pratos', 'doce', 'DOCE'])).toEqual(['Doce', 'Pratos']);
  });
});

describe('preço do prato', () => {
  const base = { name: 'Batata', category: 'Porções', ingredients: ['Batata'] };

  it('prato sem tamanhos exige o preço', () => {
    expect(createMenuItemInputSchema.safeParse(base).success).toBe(false);
    expect(createMenuItemInputSchema.safeParse({ ...base, priceCents: 1250 }).success).toBe(true);
  });

  it('prato com tamanhos exige um preço por tamanho, na mesma quantidade', () => {
    const sizes = ['Média', 'Grande'];
    expect(createMenuItemInputSchema.safeParse({ ...base, sizes }).success).toBe(false);
    expect(createMenuItemInputSchema.safeParse({ ...base, sizes, sizePrices: [2000] }).success).toBe(false);
    expect(createMenuItemInputSchema.safeParse({ ...base, sizes, sizePrices: [2000, 3000] }).success).toBe(true);
  });

  it('recusa preço zero, negativo, fracionado ou acima do teto', () => {
    for (const priceCents of [0, -1, 12.5, 10_000_000]) {
      expect(createMenuItemInputSchema.safeParse({ ...base, priceCents }).success).toBe(false);
    }
  });

  it('prato sem tamanhos não aceita preços por tamanho', () => {
    expect(createMenuItemInputSchema.safeParse({ ...base, priceCents: 1000, sizePrices: [1000] }).success).toBe(false);
  });

  it('prato antigo, sem preço, é lido com preço nulo', () => {
    const item = menuItemSchema.parse({ id: 'm1', ...base, sizes: ['Média'] });
    expect(item.priceCents).toBeNull();
    expect(item.sizePrices).toEqual([]);
  });

  it('menuItemPriceCents resolve o preço do tamanho, ignorando caixa e acento', () => {
    const sized = { sizes: ['Média', 'Grande'], priceCents: null, sizePrices: [2000, 3000] };
    expect(menuItemPriceCents(sized, 'grande')).toBe(3000);
    expect(menuItemPriceCents(sized, 'media')).toBe(2000);
    expect(menuItemPriceCents(sized, 'Gigante')).toBeNull();
    expect(menuItemPriceCents(sized, null)).toBeNull();
    expect(menuItemPriceCents({ sizes: [], priceCents: 1250, sizePrices: [] }, null)).toBe(1250);
    expect(menuItemPriceCents({ sizes: ['Média'], priceCents: null, sizePrices: [] }, 'Média')).toBeNull();
  });
});

describe('ingredientes do prato', () => {
  const base = { name: 'Pudim', category: 'Sobremesas', priceCents: 900 };

  it('exige ao menos um ingrediente ao salvar', () => {
    expect(createMenuItemInputSchema.safeParse(base).success).toBe(false);
    expect(createMenuItemInputSchema.safeParse({ ...base, ingredients: [] }).success).toBe(false);
    expect(createMenuItemInputSchema.safeParse({ ...base, ingredients: ['Leite'] }).success).toBe(true);
  });

  it('remove espaços nas pontas e recusa vazios', () => {
    expect(createMenuItemInputSchema.parse({ ...base, ingredients: [' Leite ', 'Ovo'] }).ingredients).toEqual([
      'Leite',
      'Ovo',
    ]);
    expect(createMenuItemInputSchema.safeParse({ ...base, ingredients: [' '] }).success).toBe(false);
  });

  it('recusa repetidos (ignorando caixa e acento) e excesso', () => {
    expect(createMenuItemInputSchema.safeParse({ ...base, ingredients: ['Açúcar', 'acucar'] }).success).toBe(false);
    const many = Array.from({ length: 31 }, (_, index) => `Ingrediente ${index}`);
    expect(createMenuItemInputSchema.safeParse({ ...base, ingredients: many }).success).toBe(false);
  });

  it('prato antigo, sem ingredientes, é lido com lista vazia', () => {
    expect(menuItemSchema.parse({ id: 'm1', name: 'Pudim', category: 'Sobremesas' }).ingredients).toEqual([]);
  });
});

describe('quantidade de ingredientes', () => {
  const base = { name: 'X-Bacon', category: 'Lanches', priceCents: 3000, ingredients: ['Queijo', 'Tomate'] };

  it('aceita quantidade por ingrediente e, sem ela, vale 1 de cada', () => {
    expect(createMenuItemInputSchema.parse({ ...base, ingredientQuantities: [2, 1] }).ingredientQuantities).toEqual([2, 1]);
    expect(createMenuItemInputSchema.parse(base).ingredientQuantities).toEqual([]);
    expect(dishIngredients({ ingredients: ['Queijo', 'Tomate'] })).toEqual([
      { name: 'Queijo', quantity: 1 },
      { name: 'Tomate', quantity: 1 },
    ]);
  });

  it('exige uma quantidade por ingrediente, entre 1 e o limite', () => {
    expect(createMenuItemInputSchema.safeParse({ ...base, ingredientQuantities: [2] }).success).toBe(false);
    expect(createMenuItemInputSchema.safeParse({ ...base, ingredientQuantities: [0, 1] }).success).toBe(false);
    expect(
      createMenuItemInputSchema.safeParse({ ...base, ingredientQuantities: [MAX_INGREDIENT_QUANTITY + 1, 1] }).success,
    ).toBe(false);
  });

  it('prato antigo é lido sem quantidades e rotula só quando há mais de um', () => {
    const item = menuItemSchema.parse({ id: 'm1', name: 'X', category: 'Lanches', ingredients: ['Queijo'] });
    expect(item.ingredientQuantities).toEqual([]);
    expect(ingredientLabel({ name: 'Queijo', quantity: 2 })).toBe('2x Queijo');
    expect(ingredientLabel({ name: 'Queijo', quantity: 1 })).toBe('Queijo');
  });
});

describe('adicionais sem cobrança do prato', () => {
  const base = { name: 'X-Bacon', category: 'Lanches', priceCents: 3000, ingredients: ['Queijo'] };

  it('sem a franquia, vale 0 (todos os adicionais cobrados)', () => {
    expect(createMenuItemInputSchema.parse(base).freeAddonQuantity).toBe(0);
  });

  it('aceita de 0 até o limite e recusa negativo, fracionado ou acima', () => {
    expect(createMenuItemInputSchema.parse({ ...base, freeAddonQuantity: 2 }).freeAddonQuantity).toBe(2);
    expect(
      createMenuItemInputSchema.safeParse({ ...base, freeAddonQuantity: MAX_FREE_ADDON_QUANTITY }).success,
    ).toBe(true);
    for (const freeAddonQuantity of [-1, 1.5, MAX_FREE_ADDON_QUANTITY + 1]) {
      expect(createMenuItemInputSchema.safeParse({ ...base, freeAddonQuantity }).success).toBe(false);
    }
  });

  it('prato antigo, sem a franquia, é lido com 0', () => {
    expect(menuItemSchema.parse({ id: 'm1', name: 'Pudim', category: 'Sobremesas' }).freeAddonQuantity).toBe(0);
  });
});
