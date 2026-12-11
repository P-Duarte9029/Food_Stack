import { describe, expect, it } from 'vitest';
import { bucketTotals, dayKeys, monthKeys } from './series';

describe('monthKeys', () => {
  it('os seis meses até o atual, do mais antigo ao mais novo', () => {
    expect(monthKeys('2026-12-11', 6)).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
  });

  it('atravessa a virada do ano', () => {
    expect(monthKeys('2026-02-10', 4)).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
  });
});

describe('dayKeys', () => {
  it('os catorze dias até hoje, do mais antigo ao mais novo', () => {
    const keys = dayKeys('2026-12-11', 14);
    expect(keys).toHaveLength(14);
    expect(keys[0]).toBe('2026-11-28');
    expect(keys.at(-1)).toBe('2026-12-11');
  });

  it('respeita meses de tamanhos diferentes e ano bissexto', () => {
    expect(dayKeys('2028-03-02', 4)).toEqual(['2028-02-28', '2028-02-29', '2028-03-01', '2028-03-02']);
    expect(dayKeys('2026-03-02', 4)).toEqual(['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02']);
  });
});

describe('bucketTotals', () => {
  it('preenche com zero o que não teve movimento e ignora chaves fora da janela', () => {
    const keys = ['2026-12-09', '2026-12-10', '2026-12-11'];
    const rows = [
      { bucket: '2026-12-09', cents: 500 },
      { bucket: '2026-12-11', cents: 1200 },
      { bucket: '2026-01-01', cents: 999 },
    ];
    expect(bucketTotals(keys, rows)).toEqual([500, 0, 1200]);
  });

  it('soma linhas da mesma chave', () => {
    expect(bucketTotals(['a'], [{ bucket: 'a', cents: 1 }, { bucket: 'a', cents: 2 }])).toEqual([3]);
  });
});
