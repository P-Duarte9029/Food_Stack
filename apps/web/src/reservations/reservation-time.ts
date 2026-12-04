const timeFormatter = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const dayFormatter = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: '2-digit',
  month: '2-digit',
});

/** "19:30", na hora local do navegador. */
export const formatReservationTime = (reservedAt: string): string => timeFormatter.format(new Date(reservedAt));

/** "sexta-feira, 04/12", para o cabeçalho do dia. */
export const formatReservationDay = (dayKey: string): string => {
  const [year = 0, month = 1, date = 1] = dayKey.split('-').map(Number);
  return dayFormatter.format(new Date(year, month - 1, date));
};

/** Data e hora locais ("AAAA-MM-DD", "HH:MM") dos inputs viram o instante ISO da reserva; nulo se inválidos. */
export const reservedAtFromInputs = (date: string, time: string): string | null => {
  if (date === '' || time === '') return null;
  const instant = new Date(`${date}T${time}`);
  return Number.isNaN(instant.getTime()) ? null : instant.toISOString();
};
