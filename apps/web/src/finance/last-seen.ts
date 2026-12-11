import type { ZodType } from 'zod';

// Última resposta de cada rota do Financeiro vista nesta sessão, só em memória (dado financeiro não vai para
// o disco). Serve para a aba abrir já com o que se viu antes, enquanto a resposta nova chega.
const lastSeen = new Map<string, unknown>();

export function rememberResource(path: string, data: unknown): void {
  lastSeen.set(path, data);
}

/** O que se viu antes nesta rota, revalidado pelo schema; nulo se nunca viu ou se o formato mudou. */
export function recallResource<T>(path: string, schema: ZodType<T>): T | null {
  const parsed = schema.safeParse(lastSeen.get(path));
  return parsed.success ? parsed.data : null;
}

/** Esquece tudo: chamado quando o usuário entra ou sai, para um usuário nunca ver dado de outro. */
export function forgetAllResources(): void {
  lastSeen.clear();
}
