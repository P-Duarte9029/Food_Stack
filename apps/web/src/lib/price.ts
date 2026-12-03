/** Texto digitado pelo gerente ("12,50", "12.5", "12") em centavos; nulo se inválido. */
export const parsePriceToCents = (text: string): number | null => {
  const normalized = text.trim().replace(/^R\$\s*/, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(Number(normalized) * 100);
};

/** Centavos no formato do campo de preço: 1250 vira "12,50". */
export const centsToInput = (cents: number): string => (cents / 100).toFixed(2).replace('.', ',');
