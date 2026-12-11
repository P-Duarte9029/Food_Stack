import { describe, expect, it } from 'vitest';
import { authRouteFromHash } from './auth-routes';

describe('authRouteFromHash', () => {
  it('reconhece a tela de esqueci a senha', () => {
    expect(authRouteFromHash('#/esqueci-a-senha')).toEqual({ name: 'forgot' });
  });

  it('lê o token do fragmento de redefinição', () => {
    expect(authRouteFromHash('#/redefinir-senha?token=abc_DEF-123')).toEqual({ name: 'reset', token: 'abc_DEF-123' });
  });

  it('redefinição sem token válido vem com token nulo', () => {
    expect(authRouteFromHash('#/redefinir-senha')).toEqual({ name: 'reset', token: null });
    expect(authRouteFromHash('#/redefinir-senha?token=')).toEqual({ name: 'reset', token: null });
    expect(authRouteFromHash('#/redefinir-senha?outro=1')).toEqual({ name: 'reset', token: null });
  });

  it('ignora o resto das rotas', () => {
    expect(authRouteFromHash('')).toBeNull();
    expect(authRouteFromHash('#/controle')).toBeNull();
    expect(authRouteFromHash('#/redefinir-senhas?token=a')).toBeNull();
  });
});
