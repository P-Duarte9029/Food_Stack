import { describe, expect, it } from 'vitest';
import { NO_MODULES, restaurantSettingsSchema, restaurantSettingsViewSchema } from './restaurant';

describe('configurações do restaurante', () => {
  it('sem módulos na resposta (servidor ou cache antigos), tudo vale desligado', () => {
    expect(restaurantSettingsViewSchema.parse({ tablesCount: 12 })).toEqual({
      tablesCount: 12,
      modules: NO_MODULES,
    });
    expect(restaurantSettingsViewSchema.parse({ tablesCount: 12, modules: {} }).modules.finance).toBe(false);
  });

  it('lê o módulo financeiro ligado', () => {
    expect(restaurantSettingsViewSchema.parse({ tablesCount: 12, modules: { finance: true } }).modules.finance).toBe(true);
  });

  it('lê o módulo Performance e, ausente, vale desligado', () => {
    expect(restaurantSettingsViewSchema.parse({ tablesCount: 12, modules: { performance: true } }).modules).toEqual({
      finance: false,
      performance: true,
    });
    expect(restaurantSettingsViewSchema.parse({ tablesCount: 12, modules: { finance: true } }).modules.performance).toBe(
      false,
    );
  });

  it('o gerente só envia o número de mesas: módulos enviados por ele são descartados', () => {
    expect(restaurantSettingsSchema.parse({ tablesCount: 8, modules: { finance: true } })).toEqual({ tablesCount: 8 });
  });
});
