import { formatPriceCents } from '@food-stack/shared';

/** Diferença do caixa em palavras: negativa é falta, positiva é sobra, zero é conferido. */
export const cashDifferenceLabel = (differenceCents: number): string => {
  if (differenceCents === 0) return 'Caixa conferido';
  return `${differenceCents < 0 ? 'Falta' : 'Sobra'} ${formatPriceCents(Math.abs(differenceCents))}`;
};
