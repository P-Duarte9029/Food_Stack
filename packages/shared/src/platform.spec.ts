import { describe, expect, it } from 'vitest';
import {
  ROLE_LABEL,
  createUserInputSchema,
  platformUpdateUserInputSchema,
  roleSchema,
  staffRoleSchema,
} from './auth';
import {
  DEFAULT_TABLES_COUNT,
  createRestaurantInputSchema,
  platformRestaurantSchema,
  updateRestaurantInputSchema,
} from './platform';

const manager = { name: 'Marta', email: ' Marta@Bistro.co ', password: 'senha-bem-longa-1' };

describe('papéis', () => {
  it('o super admin existe como papel, com rótulo', () => {
    expect(roleSchema.safeParse('super_admin').success).toBe(true);
    expect(ROLE_LABEL.super_admin).toBe('Super admin');
  });

  it('a equipe de um restaurante não inclui o super admin', () => {
    expect(staffRoleSchema.options).toEqual(['waiter', 'cook', 'manager']);
  });

  it('criar usuário pela equipe recusa o papel super admin', () => {
    const input = { name: 'X', email: 'x@y.co', password: 'senha-bem-longa-1' };
    expect(createUserInputSchema.safeParse({ ...input, role: 'manager' }).success).toBe(true);
    expect(createUserInputSchema.safeParse({ ...input, role: 'super_admin' }).success).toBe(false);
  });
});

describe('createRestaurantInputSchema', () => {
  it('usa 12 mesas por padrão e normaliza nome e e-mail do gerente', () => {
    const parsed = createRestaurantInputSchema.parse({ name: '  Bistrô ', manager });
    expect(parsed.name).toBe('Bistrô');
    expect(parsed.tablesCount).toBe(DEFAULT_TABLES_COUNT);
    expect(parsed.manager.email).toBe('marta@bistro.co');
  });

  it('exige nome do restaurante e dados válidos do gerente', () => {
    expect(createRestaurantInputSchema.safeParse({ name: ' ', manager }).success).toBe(false);
    expect(
      createRestaurantInputSchema.safeParse({ name: 'Bistrô', manager: { ...manager, password: 'curta' } })
        .success,
    ).toBe(false);
    expect(createRestaurantInputSchema.safeParse({ name: 'Bistrô' }).success).toBe(false);
  });

  it('limita a quantidade de mesas', () => {
    expect(createRestaurantInputSchema.safeParse({ name: 'B', tablesCount: 0, manager }).success).toBe(false);
    expect(createRestaurantInputSchema.safeParse({ name: 'B', tablesCount: 100, manager }).success).toBe(
      false,
    );
  });

  it('o cliente não escolhe o papel do primeiro usuário: ele é sempre gerente', () => {
    const parsed = createRestaurantInputSchema.parse({
      name: 'B',
      manager: { ...manager, role: 'super_admin' },
    });
    expect('role' in parsed.manager).toBe(false);
  });
});

describe('updateRestaurantInputSchema', () => {
  it('aceita alterar só um campo', () => {
    expect(updateRestaurantInputSchema.safeParse({ active: false }).success).toBe(true);
    expect(updateRestaurantInputSchema.safeParse({ tablesCount: 20 }).success).toBe(true);
  });

  it('exige ao menos um campo', () => {
    expect(updateRestaurantInputSchema.safeParse({}).success).toBe(false);
  });
});

describe('platformUpdateUserInputSchema', () => {
  it('aceita só ativar/desativar', () => {
    expect(platformUpdateUserInputSchema.safeParse({ active: false }).success).toBe(true);
  });

  it('aceita editar um ou mais campos do perfil', () => {
    expect(platformUpdateUserInputSchema.safeParse({ name: 'Ana' }).success).toBe(true);
    expect(
      platformUpdateUserInputSchema.safeParse({ email: ' ANA@X.CO ', role: 'cook' }).success,
    ).toBe(true);
  });

  it('normaliza o e-mail como na criação', () => {
    const parsed = platformUpdateUserInputSchema.parse({ email: ' ANA@X.CO ' });
    expect(parsed).toEqual({ email: 'ana@x.co' });
  });

  it('recusa corpo vazio, misturar active com perfil e papel de plataforma', () => {
    expect(platformUpdateUserInputSchema.safeParse({}).success).toBe(false);
    expect(platformUpdateUserInputSchema.safeParse({ active: true, name: 'Ana' }).success).toBe(false);
    expect(platformUpdateUserInputSchema.safeParse({ role: 'super_admin' }).success).toBe(false);
  });

  it('recusa senha curta', () => {
    expect(platformUpdateUserInputSchema.safeParse({ password: 'curta' }).success).toBe(false);
  });
});

describe('módulo financeiro do restaurante', () => {
  it('a edição aceita ligar ou desligar o módulo, sozinho', () => {
    expect(updateRestaurantInputSchema.parse({ financeEnabled: true })).toEqual({ financeEnabled: true });
    expect(updateRestaurantInputSchema.parse({ financeEnabled: false })).toEqual({ financeEnabled: false });
  });

  it('a leitura de um restaurante sem o campo (resposta antiga) vale desligado', () => {
    const parsed = platformRestaurantSchema.parse({
      id: 'r1',
      name: 'Bistrô',
      tablesCount: 12,
      active: true,
      createdAt: '2026-12-01T10:00:00.000Z',
    });
    expect(parsed.financeEnabled).toBe(false);
    expect(parsed.performanceEnabled).toBe(false);
  });

  it('a edição aceita ligar o módulo Performance, sozinho ou junto de outro campo', () => {
    expect(updateRestaurantInputSchema.parse({ performanceEnabled: true })).toEqual({ performanceEnabled: true });
    expect(updateRestaurantInputSchema.safeParse({ performanceEnabled: 'sim' }).success).toBe(false);
  });
});
