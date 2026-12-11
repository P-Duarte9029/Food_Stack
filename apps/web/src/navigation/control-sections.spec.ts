import { describe, expect, it } from 'vitest';
import { controlSectionFromHash, controlSectionModule, isControlSectionEnabled } from './control-sections';

describe('controlSectionFromHash', () => {
  it('resolve cada seção do controle', () => {
    expect(controlSectionFromHash('#/controle/equipe')).toBe('equipe');
    expect(controlSectionFromHash('#/controle/adicionais')).toBe('adicionais');
    expect(controlSectionFromHash('#/controle/mesas')).toBe('mesas');
    expect(controlSectionFromHash('#/controle/historico')).toBe('historico');
    expect(controlSectionFromHash('#/controle/cardapio')).toBe('cardapio');
    expect(controlSectionFromHash('#/controle/painel')).toBe('painel');
    expect(controlSectionFromHash('#/controle/financeiro')).toBe('financeiro');
    expect(controlSectionFromHash('#/controle/despesas')).toBe('despesas');
  });

  it('usa o painel como seção padrão', () => {
    expect(controlSectionFromHash('#/controle')).toBe('painel');
    expect(controlSectionFromHash('#/controle/qualquer-coisa')).toBe('painel');
  });
});

describe('seções de módulo opcional', () => {
  it('só o financeiro e as despesas dependem de módulo', () => {
    expect(controlSectionModule('financeiro')).toBe('finance');
    expect(controlSectionModule('despesas')).toBe('finance');
    expect(controlSectionModule('painel')).toBeUndefined();
    expect(controlSectionModule('cardapio')).toBeUndefined();
  });

  it('o financeiro só vale com o módulo ligado; as demais seções sempre valem', () => {
    expect(isControlSectionEnabled('financeiro', { finance: false })).toBe(false);
    expect(isControlSectionEnabled('financeiro', { finance: true })).toBe(true);
    expect(isControlSectionEnabled('despesas', { finance: false })).toBe(false);
    expect(isControlSectionEnabled('despesas', { finance: true })).toBe(true);
    expect(isControlSectionEnabled('painel', { finance: false })).toBe(true);
    expect(isControlSectionEnabled('historico', { finance: false })).toBe(true);
  });
});
