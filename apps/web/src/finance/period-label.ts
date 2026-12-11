/** "dezembro de 2026" no fuso do restaurante, a partir do começo do período. */
export const monthLabel = (isoInstant: string, timeZone: string): string =>
  new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone }).format(new Date(isoInstant));
