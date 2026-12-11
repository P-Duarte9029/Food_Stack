/** Telas de acesso sem sessão, por hash: pedir o link de nova senha e definir a nova senha. */
export const AUTH_ROUTE_HREF = {
  forgot: '#/esqueci-a-senha',
  reset: '#/redefinir-senha',
  login: '#',
} as const;

export type AuthRoute = { name: 'forgot' } | { name: 'reset'; token: string | null };

/** O token vem no fragmento (`#/redefinir-senha?token=...`), que o navegador não envia ao servidor. */
export function authRouteFromHash(hash: string): AuthRoute | null {
  if (hash === AUTH_ROUTE_HREF.forgot) return { name: 'forgot' };
  const [path, query = ''] = hash.split('?');
  if (path !== AUTH_ROUTE_HREF.reset) return null;
  const token = new URLSearchParams(query).get('token');
  return { name: 'reset', token: token === null || token === '' ? null : token };
}
