/** "dezembro de 2026" no fuso do restaurante, a partir do começo do período. */
export const monthLabel = (isoInstant: string, timeZone: string): string =>
  new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone }).format(new Date(isoInstant));

/** "2026-12" como "dez". Usa UTC só para nomear o mês: a chave já vem cortada no fuso do restaurante. */
export const monthShortLabel = (monthKey: string): string =>
  new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' })
    .format(new Date(`${monthKey}-01T00:00:00.000Z`))
    .replace('.', '');

/** "2026-12-11" como "11/12". */
export const dayShortLabel = (isoDate: string): string => isoDate.slice(5).split('-').reverse().join('/');

/** "11/12 · 21:40": dia e hora no relógio do restaurante, não no do navegador. */
export const momentLabel = (isoInstant: string, timeZone: string): string => {
  const parts = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).formatToParts(new Date(isoInstant));
  const part = (type: Intl.DateTimeFormatPartTypes): string => parts.find((item) => item.type === type)?.value ?? '';
  return `${part('day')}/${part('month')} · ${part('hour')}:${part('minute')}`;
};
