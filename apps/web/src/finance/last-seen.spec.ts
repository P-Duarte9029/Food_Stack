import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { forgetAllResources, recallResource, rememberResource } from './last-seen';

const schema = z.object({ total: z.number() });

describe('última resposta vista', () => {
  it('devolve nulo para uma rota nunca vista', () => {
    forgetAllResources();
    expect(recallResource('/finance/summary', schema)).toBeNull();
  });

  it('devolve o que foi visto, por rota', () => {
    forgetAllResources();
    rememberResource('/finance/summary', { total: 10 });
    rememberResource('/finance/cash', { total: 99 });
    expect(recallResource('/finance/summary', schema)).toEqual({ total: 10 });
    expect(recallResource('/finance/cash', schema)).toEqual({ total: 99 });
  });

  it('ignora o que não bate com o formato esperado (resposta de versão antiga)', () => {
    forgetAllResources();
    rememberResource('/finance/summary', { total: 'dez' });
    expect(recallResource('/finance/summary', schema)).toBeNull();
  });

  it('esquecer apaga tudo, para um usuário nunca ver dado de outro', () => {
    rememberResource('/finance/summary', { total: 10 });
    forgetAllResources();
    expect(recallResource('/finance/summary', schema)).toBeNull();
  });
});
