import { describe, expect, it } from 'vitest';
import {
  createUserInputSchema,
  forgotPasswordInputSchema,
  loginInputSchema,
  resetPasswordInputSchema,
} from './auth';

describe('loginInputSchema', () => {
  it('normaliza o e-mail', () => {
    expect(loginInputSchema.parse({ email: '  Ana@Exemplo.COM ', password: 'x' }).email).toBe(
      'ana@exemplo.com',
    );
  });

  it('rejeita e-mail inválido e senha vazia', () => {
    expect(loginInputSchema.safeParse({ email: 'ana', password: 'x' }).success).toBe(false);
    expect(loginInputSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
  });
});

describe('createUserInputSchema', () => {
  const valid = { name: 'Ana', email: 'ana@exemplo.com', password: '1234567890', role: 'waiter' };

  it('aceita usuário válido', () => {
    expect(createUserInputSchema.safeParse(valid).success).toBe(true);
  });

  it('rejeita senha curta e papel desconhecido', () => {
    expect(createUserInputSchema.safeParse({ ...valid, password: '123456789' }).success).toBe(false);
    expect(createUserInputSchema.safeParse({ ...valid, role: 'cashier' }).success).toBe(false);
  });
});

describe('recuperação de senha', () => {
  it('normaliza o e-mail e recusa e-mail inválido', () => {
    expect(forgotPasswordInputSchema.parse({ email: ' Ana@Exemplo.COM ' }).email).toBe('ana@exemplo.com');
    expect(forgotPasswordInputSchema.safeParse({ email: 'ana' }).success).toBe(false);
  });

  it('a nova senha segue o mesmo mínimo e máximo do cadastro', () => {
    expect(resetPasswordInputSchema.safeParse({ token: 'abc', password: '1234567890' }).success).toBe(true);
    expect(resetPasswordInputSchema.safeParse({ token: 'abc', password: 'curta' }).success).toBe(false);
    expect(resetPasswordInputSchema.safeParse({ token: 'abc', password: 'x'.repeat(129) }).success).toBe(false);
  });

  it('exige o token e limita o tamanho', () => {
    expect(resetPasswordInputSchema.safeParse({ token: '', password: '1234567890' }).success).toBe(false);
    expect(resetPasswordInputSchema.safeParse({ token: 'a'.repeat(201), password: '1234567890' }).success).toBe(false);
  });
});
