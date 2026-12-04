import { describe, expect, it } from 'vitest';
import { addonAppliesToDish, addonSchema, createAddonInputSchema } from './addon';

describe('createAddonInputSchema', () => {
  it('remove espaços do nome e exige preço maior que zero', () => {
    expect(createAddonInputSchema.parse({ name: '  Bacon extra ', priceCents: 500 })).toEqual({
      name: 'Bacon extra',
      priceCents: 500,
      menuItemIds: [],
    });
    expect(createAddonInputSchema.safeParse({ name: 'Bacon', priceCents: 0 }).success).toBe(false);
    expect(createAddonInputSchema.safeParse({ name: 'Bacon' }).success).toBe(false);
  });

  it('exige nome e limita o tamanho', () => {
    expect(createAddonInputSchema.safeParse({ name: '  ', priceCents: 100 }).success).toBe(false);
    expect(createAddonInputSchema.safeParse({ name: 'a'.repeat(41), priceCents: 100 }).success).toBe(false);
  });
});

describe('addonAppliesToDish', () => {
  it('lista vazia libera qualquer prato', () => {
    expect(addonAppliesToDish({ menuItemIds: [] }, 'm1')).toBe(true);
  });

  it('lista preenchida libera só os marcados', () => {
    const addon = { menuItemIds: ['m1', 'm2'] };
    expect(addonAppliesToDish(addon, 'm2')).toBe(true);
    expect(addonAppliesToDish(addon, 'm3')).toBe(false);
  });
});

describe('schemas de adicional', () => {
  it('a leitura tolera adicionais antigos, sem a lista de pratos', () => {
    const parsed = addonSchema.parse({ id: 'a1', name: 'Bacon', priceCents: 500 });
    expect(parsed.menuItemIds).toEqual([]);
  });

  it('a escrita remove pratos repetidos', () => {
    const parsed = createAddonInputSchema.parse({ name: 'Bacon', priceCents: 500, menuItemIds: ['m1', 'm1', 'm2'] });
    expect(parsed.menuItemIds).toEqual(['m1', 'm2']);
  });
});
