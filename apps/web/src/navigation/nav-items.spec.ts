import { describe, expect, it } from 'vitest';
import { NAV_ITEMS, navSectionsFor } from './nav-items';

const labels = (role: Parameters<typeof navSectionsFor>[0], modules?: Parameters<typeof navSectionsFor>[1]) =>
  navSectionsFor(role, modules).map((section) => [section.group, section.items.map((item) => item.label)]);

describe('navSectionsFor', () => {
  it('garçom vê só o atendimento', () => {
    expect(labels('waiter')).toEqual([['Atendimento', ['Novo pedido', 'Pedidos enviados', 'Reservas']]]);
  });

  it('cozinheiro vê só a cozinha', () => {
    expect(labels('cook')).toEqual([['Cozinha', ['Cozinha']]]);
  });

  it('gerente vê atendimento, cozinha e gestão, sem a plataforma e sem o financeiro desligado', () => {
    expect(labels('manager')).toEqual([
      ['Atendimento', ['Novo pedido', 'Pedidos enviados', 'Reservas']],
      ['Cozinha', ['Cozinha']],
      ['Gestão', ['Painel', 'Cardápio', 'Adicionais', 'Mesas', 'Equipe', 'Histórico']],
    ]);
  });

  it('com o módulo financeiro ligado, o gerente ganha o item logo após o painel', () => {
    expect(labels('manager', { finance: true, performance: false })[2]).toEqual([
      'Gestão',
      ['Painel', 'Financeiro', 'Despesas', 'Cardápio', 'Adicionais', 'Mesas', 'Equipe', 'Histórico'],
    ]);
  });

  it('o módulo ligado não dá o item a quem não tem acesso à tela', () => {
    expect(labels('waiter', { finance: true, performance: false })).toEqual([
      ['Atendimento', ['Novo pedido', 'Pedidos enviados', 'Reservas']],
    ]);
  });

  it('super admin vê só os restaurantes', () => {
    expect(labels('super_admin')).toEqual([['Plataforma', ['Restaurantes']]]);
  });
});

describe('isActive', () => {
  const activeId = (hash: string) => NAV_ITEMS.filter((item) => item.isActive(hash)).map((item) => item.id);

  it('cada rota ativa exatamente um item', () => {
    expect(activeId('#/atendente')).toEqual(['novo-pedido']);
    expect(activeId('#/atendente/enviados')).toEqual(['enviados']);
    expect(activeId('#/atendente/reservas')).toEqual(['reservas']);
    expect(activeId('#/cozinha')).toEqual(['cozinha']);
    expect(activeId('#/controle/mesas')).toEqual(['mesas']);
    expect(activeId('#/controle/historico')).toEqual(['historico']);
    expect(activeId('#/plataforma')).toEqual(['plataforma']);
  });

  it('o controle sem seção cai no painel, como a tela', () => {
    expect(activeId('#/controle')).toEqual(['painel']);
    expect(activeId('#/controle/qualquer-coisa')).toEqual(['painel']);
  });
});
