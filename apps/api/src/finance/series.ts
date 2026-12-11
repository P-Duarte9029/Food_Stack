export interface MonthPoint {
  /** "AAAA-MM". */
  month: string;
  revenueCents: number;
  expensesCents: number;
}

export interface DayPoint {
  /** "AAAA-MM-DD". */
  date: string;
  inflowCents: number;
  outflowCents: number;
}

const pad = (value: number): string => String(value).padStart(2, '0');

/** Os `count` meses até o de `today` ("AAAA-MM-DD"), do mais antigo ao atual: ["2026-07", ..., "2026-12"]. */
export function monthKeys(today: string, count: number): string[] {
  const [year, month] = today.split('-').map(Number) as [number, number];
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - (count - 1 - index), 1));
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`;
  });
}

/** Os `count` dias até `today` ("AAAA-MM-DD"), do mais antigo ao atual. */
export function dayKeys(today: string, count: number): string[] {
  const [year, month, day] = today.split('-').map(Number) as [number, number, number];
  return Array.from({ length: count }, (_, index) =>
    new Date(Date.UTC(year, month - 1, day - (count - 1 - index))).toISOString().slice(0, 10),
  );
}

/** Soma por chave; dias ou meses sem movimento ficam com zero para o gráfico não pular lacunas. */
export function bucketTotals(keys: readonly string[], rows: readonly { bucket: string; cents: number }[]): number[] {
  const byKey = new Map<string, number>();
  for (const row of rows) byKey.set(row.bucket, (byKey.get(row.bucket) ?? 0) + row.cents);
  return keys.map((key) => byKey.get(key) ?? 0);
}
