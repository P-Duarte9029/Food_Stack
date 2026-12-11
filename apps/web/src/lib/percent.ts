import { MAX_FEE_BPS } from '@food-stack/shared';

/** "3,2", "3.2" ou "3" em pontos-base (320); nulo se inválido ou acima do teto de 30%. Duas casas no máximo. */
export const parsePercentToBps = (text: string): number | null => {
  const normalized = text.trim().replace('%', '').trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const bps = Math.round(Number(normalized) * 100);
  return bps <= MAX_FEE_BPS ? bps : null;
};

/** Pontos-base no formato do campo: 320 vira "3,2", 0 vira "0". */
export const bpsToInput = (bps: number): string => String(bps / 100).replace('.', ',');

/**
 * Máscara do campo de taxa: só dígitos e uma vírgula (o ponto vira vírgula), até 2 dígitos inteiros e 2 casas.
 * Se o valor passar do teto de 30%, a digitação é recusada e o texto anterior permanece.
 */
export const maskPercentInput = (text: string, previous = ''): string => {
  const cleaned = text.replace(/\./g, ',').replace(/[^\d,]/g, '');
  if (cleaned === '') return '';
  const [whole = '', ...rest] = cleaned.split(',');
  const intPart = whole.slice(0, 2);
  const masked = rest.length === 0 ? intPart : `${intPart === '' ? '0' : intPart},${rest.join('').slice(0, 2)}`;
  return Number(masked.replace(',', '.')) * 100 > MAX_FEE_BPS ? previous : masked;
};
