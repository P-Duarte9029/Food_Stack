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
