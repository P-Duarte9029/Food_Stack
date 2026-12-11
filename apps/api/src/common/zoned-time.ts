export interface TimeRange {
  /** Inclusivo. */
  from: Date;
  /** Exclusivo. */
  to: Date;
}

const partsOf = (instant: Date, timeZone: string) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);
  const value = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value);
  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
    hour: value('hour'),
    minute: value('minute'),
    second: value('second'),
  };
};

/** Quanto o relógio do fuso está à frente do UTC naquele instante (negativo a oeste de Greenwich). */
const offsetMs = (instant: Date, timeZone: string): number => {
  const p = partsOf(instant, timeZone);
  const wallAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return wallAsUtc - (instant.getTime() - instant.getMilliseconds());
};

/** Instante da meia-noite do dia no fuso (`month` de 0 a 11; valores fora do intervalo rolam mês e ano). */
export function zonedStartOfDay(year: number, month: number, day: number, timeZone: string): Date {
  const wallAsUtc = Date.UTC(year, month, day);
  // Duas passadas: o deslocamento do fuso pode mudar entre o palpite e o instante real (horário de verão).
  const first = wallAsUtc - offsetMs(new Date(wallAsUtc), timeZone);
  return new Date(wallAsUtc - offsetMs(new Date(first), timeZone));
}

/** Instante da meia-noite do dia 1 do mês (`month` de 0 a 11; valores fora do intervalo rolam o ano). */
export const zonedStartOfMonth = (year: number, month: number, timeZone: string): Date =>
  zonedStartOfDay(year, month, 1, timeZone);

/**
 * O mês corrente até agora e os mesmos dias corridos do mês anterior, com os meses cortados no fuso
 * do restaurante. O anterior nunca passa do começo do mês corrente (março contra fevereiro).
 */
export function monthToDateRanges(
  now: Date,
  timeZone: string,
): { current: TimeRange; previous: TimeRange } {
  const { year, month } = partsOf(now, timeZone);
  const currentStart = zonedStartOfMonth(year, month - 1, timeZone);
  const previousStart = zonedStartOfMonth(year, month - 2, timeZone);
  const elapsed = now.getTime() - currentStart.getTime();
  const previousEnd = new Date(Math.min(previousStart.getTime() + elapsed, currentStart.getTime()));
  return {
    current: { from: currentStart, to: now },
    previous: { from: previousStart, to: previousEnd },
  };
}

/** O dia de hoje no fuso, como data de calendário ("2026-12-11"). */
export function zonedToday(now: Date, timeZone: string): string {
  const { year, month, day } = partsOf(now, timeZone);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
