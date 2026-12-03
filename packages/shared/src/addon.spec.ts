import { describe, expect, it } from 'vitest';
import { createAddonInputSchema } from './addon';

describe('createAddonInputSchema', () => {
  it('remove espaços do nome e exige preço maior que zero', () => {
    expect(createAddonInputSchema.parse({ name: '  Bacon extra ', priceCents: 500 })).toEqual({
      name: 'Bacon extra',
      priceCents: 500,
    });
    expect(createAddonInputSchema.safeParse({ name: 'Bacon', priceCents: 0 }).success).toBe(false);
    expect(createAddonInputSchema.safeParse({ name: 'Bacon' }).success).toBe(false);
  });

  it('exige nome e limita o tamanho', () => {
    expect(createAddonInputSchema.safeParse({ name: '  ', priceCents: 100 }).success).toBe(false);
    expect(createAddonInputSchema.safeParse({ name: 'a'.repeat(41), priceCents: 100 }).success).toBe(false);
  });
});
