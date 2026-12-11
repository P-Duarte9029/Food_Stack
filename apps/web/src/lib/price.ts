/** Texto digitado pelo gerente ("12,50", "12.5", "12") em centavos; nulo se inválido. */
export const parsePriceToCents = (text: string): number | null => {
  const normalized = text.trim().replace(/^R\$\s*/, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(Number(normalized) * 100);
};

/** Centavos no formato do campo de preço: 1250 vira "12,50". */
export const centsToInput = (cents: number): string => (cents / 100).toFixed(2).replace('.', ',');

/**
 * Máscara do campo de valor em reais: só dígitos e uma vírgula (o ponto vira vírgula), até 6 dígitos inteiros
 * e 2 casas. Não completa os centavos: "12," continua sendo digitado.
 */
export const maskMoneyInput = (text: string): string => {
  const cleaned = text.replace(/\./g, ',').replace(/[^\d,]/g, '');
  if (cleaned === '') return '';
  const [whole = '', ...rest] = cleaned.split(',');
  const intPart = whole.slice(0, 6);
  if (rest.length === 0) return intPart;
  return `${intPart === '' ? '0' : intPart},${rest.join('').slice(0, 2)}`;
};
