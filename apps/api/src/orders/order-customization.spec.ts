import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { customizationKey, resolveAddons, resolveRemovedIngredients } from './order-customization';

const catalog = new Map([
  ['a1', { id: 'a1', name: 'Queijo extra', priceCents: 400, menuItemIds: [] }],
  ['a2', { id: 'a2', name: 'Bacon extra', priceCents: 500, menuItemIds: ['burger'] }],
]);

describe('resolveAddons', () => {
  it('lista vazia libera qualquer prato; lista preenchida só os marcados', () => {
    const request = [{ addonId: 'a2', quantity: 1 }];
    expect(resolveAddons([{ addonId: 'a1', quantity: 1 }], catalog, 'pizza')).toHaveLength(1);
    expect(resolveAddons(request, catalog, 'burger')).toHaveLength(1);
    expect(() => resolveAddons(request, catalog, 'pizza')).toThrow(BadRequestException);
  });

  it('sem adicionais devolve lista vazia', () => {
    expect(resolveAddons(undefined, catalog, 'burger')).toEqual([]);
    expect(resolveAddons([], catalog, 'burger')).toEqual([]);
  });

  it('resolve nome e preço pelo catálogo e ordena por nome', () => {
    expect(
      resolveAddons(
        [
          { addonId: 'a1', quantity: 1 },
          { addonId: 'a2', quantity: 2 },
        ],
        catalog, 'burger',
      ),
    ).toEqual([
      { addonId: 'a2', name: 'Bacon extra', unitPriceCents: 500, quantity: 2 },
      { addonId: 'a1', name: 'Queijo extra', unitPriceCents: 400, quantity: 1 },
    ]);
  });

  it('soma o mesmo adicional repetido e respeita o limite de unidades', () => {
    expect(
      resolveAddons(
        [
          { addonId: 'a1', quantity: 2 },
          { addonId: 'a1', quantity: 3 },
        ],
        catalog, 'burger',
      )[0]?.quantity,
    ).toBe(5);
    expect(() =>
      resolveAddons(
        [
          { addonId: 'a1', quantity: 9 },
          { addonId: 'a1', quantity: 1 },
        ],
        catalog, 'burger',
      ),
    ).toThrow(BadRequestException);
  });

  it('recusa adicional fora do catálogo do restaurante', () => {
    expect(() => resolveAddons([{ addonId: 'outro', quantity: 1 }], catalog, 'burger')).toThrow(BadRequestException);
  });
});

describe('resolveRemovedIngredients', () => {
  const dish = [
    { name: 'Pão', quantity: 1 },
    { name: 'Queijo', quantity: 3 },
    { name: 'Cebola', quantity: 1 },
  ];

  it('devolve na grafia e na ordem do prato', () => {
    expect(resolveRemovedIngredients(['cebola', 'pao'], dish)).toEqual(['Pão', 'Cebola']);
  });

  it('repetir o nome tira mais de uma unidade, até a quantidade do prato', () => {
    expect(resolveRemovedIngredients(['queijo', 'Queijo'], dish)).toEqual(['Queijo', 'Queijo']);
    expect(resolveRemovedIngredients(['Queijo', 'Queijo', 'QUEIJO'], dish)).toEqual([
      'Queijo',
      'Queijo',
      'Queijo',
    ]);
  });

  it('recusa tirar mais do que o prato leva', () => {
    expect(() => resolveRemovedIngredients(['Cebola', 'Cebola'], dish)).toThrow(BadRequestException);
    expect(() => resolveRemovedIngredients(Array(4).fill('Queijo'), dish)).toThrow(BadRequestException);
  });

  it('sem remoções devolve lista vazia', () => {
    expect(resolveRemovedIngredients(undefined, dish)).toEqual([]);
  });

  it('recusa ingrediente que o prato não tem', () => {
    expect(() => resolveRemovedIngredients(['Tomate'], dish)).toThrow(BadRequestException);
  });
});

describe('customizationKey', () => {
  it('é igual para a mesma personalização e diferente para outra', () => {
    const cheese = [{ addonId: 'a1', name: 'Queijo extra', unitPriceCents: 400, quantity: 1 }];
    expect(customizationKey(cheese, ['Cebola'])).toBe(customizationKey([...cheese], ['Cebola']));
    expect(customizationKey(cheese, [])).not.toBe(customizationKey([], []));
    expect(customizationKey([], ['Cebola'])).not.toBe(customizationKey([], []));
    expect(customizationKey([{ ...cheese[0]!, quantity: 2 }], [])).not.toBe(customizationKey(cheese, []));
  });
});
