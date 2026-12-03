import { describe, expect, it } from 'vitest';
import { formatPriceCents } from './money';

describe('formatPriceCents', () => {
  it('formata centavos como real brasileiro', () => {
    expect(formatPriceCents(1250).replace(/\s/g, ' ')).toBe('R$ 12,50');
    expect(formatPriceCents(5).replace(/\s/g, ' ')).toBe('R$ 0,05');
    expect(formatPriceCents(123456).replace(/\s/g, ' ')).toBe('R$ 1.234,56');
  });
});
