import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma.service';
import { REQUIRED_MODULE } from './auth.decorators';
import { ModuleGuard } from './module.guard';

const contextOf = (user: unknown): ExecutionContext =>
  ({
    getHandler: () => 'handler',
    getClass: () => 'class',
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as unknown as ExecutionContext;

const guardWith = (required: string | undefined, restaurant: { financeEnabled: boolean; performanceEnabled: boolean } | null) => {
  const reflector = { getAllAndOverride: vi.fn().mockReturnValue(required) } as unknown as Reflector;
  const findUnique = vi.fn().mockResolvedValue(restaurant);
  const guard = new ModuleGuard(reflector, { restaurant: { findUnique } } as unknown as PrismaService);
  return { guard, findUnique, reflector };
};

describe('ModuleGuard', () => {
  const user = { restaurantId: 'r1' };

  it('rota sem módulo exigido passa sem consultar o banco', async () => {
    const { guard, findUnique } = guardWith(undefined, null);
    await expect(guard.canActivate(contextOf(user))).resolves.toBe(true);
    expect(findUnique).not.toHaveBeenCalled();
  });

  it('lê o módulo exigido da rota ou do controller', async () => {
    const { guard, reflector } = guardWith('finance', { financeEnabled: true, performanceEnabled: false });
    await guard.canActivate(contextOf(user));
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(REQUIRED_MODULE, ['handler', 'class']);
  });

  it('com o módulo ligado no restaurante do usuário, passa', async () => {
    const { guard, findUnique } = guardWith('finance', { financeEnabled: true, performanceEnabled: false });
    await expect(guard.canActivate(contextOf(user))).resolves.toBe(true);
    expect(findUnique.mock.calls[0]?.[0].where).toEqual({ id: 'r1' });
  });

  it('com o módulo desligado, 403 dizendo que não está configurado', async () => {
    const { guard } = guardWith('finance', { financeEnabled: false, performanceEnabled: false });
    await expect(guard.canActivate(contextOf(user))).rejects.toBeInstanceOf(ForbiddenException);
    await expect(guard.canActivate(contextOf(user))).rejects.toThrow('Este módulo não está configurado no seu restaurante');
  });

  it('cada módulo olha a própria flag: financeiro ligado não libera performance e vice-versa', async () => {
    const onlyFinance = { financeEnabled: true, performanceEnabled: false };
    await expect(guardWith('performance', onlyFinance).guard.canActivate(contextOf(user))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    const onlyPerformance = { financeEnabled: false, performanceEnabled: true };
    await expect(guardWith('performance', onlyPerformance).guard.canActivate(contextOf(user))).resolves.toBe(true);
    await expect(guardWith('finance', onlyPerformance).guard.canActivate(contextOf(user))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('restaurante inexistente ou sem usuário, 403', async () => {
    await expect(guardWith('finance', null).guard.canActivate(contextOf(user))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(
      guardWith('finance', { financeEnabled: true, performanceEnabled: false }).guard.canActivate(contextOf(undefined)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
