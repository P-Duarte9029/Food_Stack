export type ControlSection =
  | 'painel'
  | 'financeiro'
  | 'cardapio'
  | 'adicionais'
  | 'mesas'
  | 'equipe'
  | 'historico';

export const controlSectionFromHash = (hash: string): ControlSection => {
  if (hash.startsWith('#/controle/financeiro')) return 'financeiro';
  if (hash.startsWith('#/controle/cardapio')) return 'cardapio';
  if (hash.startsWith('#/controle/adicionais')) return 'adicionais';
  if (hash.startsWith('#/controle/mesas')) return 'mesas';
  if (hash.startsWith('#/controle/equipe')) return 'equipe';
  if (hash.startsWith('#/controle/historico')) return 'historico';
  return 'painel';
};
