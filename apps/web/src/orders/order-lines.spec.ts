import { describe, expect, it } from 'vitest';
import type { MenuItem } from '@food-stack/shared';
import { menuLines } from './order-lines';

const item = (sizes: string[], priceCents: number | null = null, sizePrices: number[] = []): MenuItem => ({
  id: 'm1',
  name: 'Batata frita',
  category: 'Porções',
  sizes,
  priceCents,
  sizePrices,
  ingredients: ['Batata', 'Sal'],
  ingredientQuantities: [2, 1],
  freeAddonQuantity: 0,
});

describe('menuLines', () => {
  it('prato sem tamanhos gera uma única linha sem tamanho', () => {
    expect(menuLines(item([]))).toEqual([
      {
        key: 'm1',
        menuItemId: 'm1',
        name: 'Batata frita',
        size: null,
        priceCents: null,
        ingredients: [
          { name: 'Batata', quantity: 2 },
          { name: 'Sal', quantity: 1 },
        ],
        freeAddonQuantity: 0,
      },
    ]);
  });

  it('prato com tamanhos gera uma linha por tamanho, com chaves distintas', () => {
    const lines = menuLines(item(['Média', 'Grande']));
    expect(lines.map((line) => line.size)).toEqual(['Média', 'Grande']);
    expect(new Set(lines.map((line) => line.key)).size).toBe(2);
  });

  it('cada linha carrega o preço do seu tamanho', () => {
    expect(menuLines(item([], 1250)).map((line) => line.priceCents)).toEqual([1250]);
    expect(menuLines(item(['Média', 'Grande'], null, [2000, 3000])).map((line) => line.priceCents)).toEqual([
      2000, 3000,
    ]);
  });

  it('leva a franquia de adicionais do prato para cada linha', () => {
    const withFree = { ...item(['Média', 'Grande'], null, [2000, 3000]), freeAddonQuantity: 2 };
    expect(menuLines(withFree).map((line) => line.freeAddonQuantity)).toEqual([2, 2]);
  });
});
