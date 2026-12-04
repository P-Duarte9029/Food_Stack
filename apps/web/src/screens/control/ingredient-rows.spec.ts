import { describe, expect, it } from 'vitest';
import { withFreeRow, type IngredientRow } from './ingredient-rows';

let next = 100;
const newRow = (): IngredientRow => ({ key: next++, name: '', quantity: 1 });
const row = (key: number, name: string): IngredientRow => ({ key, name, quantity: 1 });

describe('withFreeRow', () => {
  it('sem linhas, cria um campo livre', () => {
    expect(withFreeRow([], newRow)).toHaveLength(1);
  });

  it('abre um campo novo quando o último é preenchido', () => {
    const rows = withFreeRow([row(1, 'Queijo')], newRow);
    expect(rows.map((r) => r.name)).toEqual(['Queijo', '']);
  });

  it('mantém o último campo vazio sem duplicar', () => {
    const rows = [row(1, 'Queijo'), row(2, '')];
    expect(withFreeRow(rows, newRow)).toEqual(rows);
  });

  it('fecha as sobras vazias, mantendo uma só', () => {
    const rows = withFreeRow([row(1, 'Queijo'), row(2, ''), row(3, ''), row(4, '  ')], newRow);
    expect(rows.map((r) => r.key)).toEqual([1, 2]);
  });
});
