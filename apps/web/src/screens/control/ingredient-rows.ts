export interface IngredientRow {
  key: number;
  name: string;
  quantity: number;
}

const isBlank = (row: IngredientRow | undefined): boolean => row?.name.trim() === '';

/** Garante exatamente um campo livre no fim: preencher o último abre outro e sobras vazias são fechadas. */
export const withFreeRow = (
  rows: readonly IngredientRow[],
  newRow: () => IngredientRow,
): readonly IngredientRow[] => {
  const kept = [...rows];
  while (kept.length > 1 && isBlank(kept[kept.length - 1]) && isBlank(kept[kept.length - 2])) {
    kept.pop();
  }
  return isBlank(kept[kept.length - 1]) ? kept : [...kept, newRow()];
};
