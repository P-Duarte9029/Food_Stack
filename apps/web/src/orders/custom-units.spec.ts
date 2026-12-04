import { describe, expect, it } from 'vitest';
import { customUnitCents, isCustomized, newUnit, toOrderItem, type CustomUnit } from './custom-units';

const unit = (overrides: Partial<CustomUnit> = {}): CustomUnit => ({
  id: 'u1',
  line: {
    key: 'm1',
    menuItemId: 'm1',
    name: 'Burger',
    size: null,
    priceCents: 3000,
    ingredients: [
      { name: 'Pão', quantity: 1 },
      { name: 'Carne', quantity: 1 },
      { name: 'Cebola', quantity: 1 },
    ],
    freeAddonQuantity: 0,
  },
  addons: [{ addonId: 'a1', name: 'Bacon extra', unitPriceCents: 500, quantity: 2 }],
  removedIngredients: ['Cebola'],
  ...overrides,
});

describe('customUnitCents', () => {
  it('soma o prato e os adicionais com quantidade', () => {
    expect(customUnitCents(unit())).toBe(4000);
  });

  it('a franquia do prato desconta os adicionais da unidade', () => {
    const withFree = (freeAddonQuantity: number) => unit({ line: { ...unit().line, freeAddonQuantity } });
    expect(customUnitCents(withFree(1))).toBe(3500);
    expect(customUnitCents(withFree(2))).toBe(3000);
    expect(customUnitCents(withFree(5))).toBe(3000);
  });

  it('é nulo quando o prato não tem preço', () => {
    expect(customUnitCents(unit({ line: { ...unit().line, priceCents: null } }))).toBeNull();
  });
});

describe('toOrderItem', () => {
  it('envia só ids e quantidades dos adicionais, sem nome nem preço', () => {
    expect(toOrderItem(unit())).toEqual({
      menuItemId: 'm1',
      name: 'Burger',
      size: null,
      quantity: 1,
      addons: [{ addonId: 'a1', quantity: 2 }],
      removedIngredients: ['Cebola'],
    });
  });
});

describe('isCustomized', () => {
  it('exige ao menos um adicional ou uma remoção', () => {
    expect(isCustomized(unit())).toBe(true);
    expect(isCustomized(unit({ addons: [] }))).toBe(true);
    expect(isCustomized(unit({ removedIngredients: [] }))).toBe(true);
    expect(isCustomized(unit({ addons: [], removedIngredients: [] }))).toBe(false);
  });
});

describe('newUnit', () => {
  it('começa sem personalização e com id próprio', () => {
    const first = newUnit(unit().line);
    const second = newUnit(unit().line);
    expect(isCustomized(first)).toBe(false);
    expect(first.id).not.toBe(second.id);
  });
});

