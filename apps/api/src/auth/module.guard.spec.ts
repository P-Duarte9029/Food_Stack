import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import type { RestaurantModules } from '@food-stack/shared';
import { REQUIRED_MODULE } from './auth.decorators';
import { ModuleGuard } from './module.guard';

const contextOf = (request: { user?: unknown; modules?: RestaurantModules }): ExecutionContext =>
  ({
    getHandler: () => 'handler',
    getClass: () => 'class',
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

const guardWith = (required: string | undefined) => {
  const reflector = { getAllAndOverride: vi.fn().mockReturnValue(required) } as unknown as Reflector;
  return { guard: new ModuleGuard(reflector), reflector };
};

const user = { restaurantId: 'r1' };
const only = (module: keyof RestaurantModules): RestaurantModules => ({
  finance: module === 'finance',
  performance: module === 'performance',
});

describe('ModuleGuard', () => {
  it('rota sem módulo exigido passa, mesmo sem usuário na requisição', () => {
    expect(guardWith(undefined).guard.canActivate(contextOf({}))).toBe(true);
  });

  it('lê o módulo exigido da rota ou do controller', () => {
    const { guard, reflector } = guardWith('finance');
    guard.canActivate(contextOf({ user, modules: only('finance') }));
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(REQUIRED_MODULE, ['handler', 'class']);
  });

  it('com o módulo ligado no restaurante do usuário, passa', () => {
    expect(guardWith('finance').guard.canActivate(contextOf({ user, modules: only('finance') }))).toBe(true);
  });

  it('com o módulo desligado, 403 dizendo que não está configurado', () => {
    const { guard } = guardWith('finance');
    const request = { user, modules: only('performance') };
    expect(() => guard.canActivate(contextOf(request))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(contextOf(request))).toThrow('Este módulo não está configurado no seu restaurante');
  });

  it('cada módulo olha a própria flag: financeiro ligado não libera performance e vice-versa', () => {
    expect(() => guardWith('performance').guard.canActivate(contextOf({ user, modules: only('finance') }))).toThrow(
      ForbiddenException,
    );
    expect(guardWith('performance').guard.canActivate(contextOf({ user, modules: only('performance') }))).toBe(true);
    expect(() => guardWith('finance').guard.canActivate(contextOf({ user, modules: only('performance') }))).toThrow(
      ForbiddenException,
    );
  });

  it('falha fechado: sem usuário ou sem módulos na requisição, 403', () => {
    const { guard } = guardWith('finance');
    expect(() => guard.canActivate(contextOf({ modules: only('finance') }))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(contextOf({ user }))).toThrow(ForbiddenException);
  });
});
