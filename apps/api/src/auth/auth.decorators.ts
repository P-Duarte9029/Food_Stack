import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import type { RestaurantModule, RestaurantModules, Role } from '@food-stack/shared';
import type { AuthUser } from './session.service';

export const IS_PUBLIC = 'isPublic';
export const ROLES = 'roles';
export const REQUIRED_MODULE = 'requiredModule';

export type AuthenticatedRequest = Request & { user?: AuthUser; modules?: RestaurantModules };

export const Public = () => SetMetadata(IS_PUBLIC, true);
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);
/** A rota só funciona se o módulo estiver ligado no restaurante do usuário (403 caso contrário). */
export const RequiresModule = (module: RestaurantModule) => SetMetadata(REQUIRED_MODULE, module);

export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const user = context.switchToHttp().getRequest<AuthenticatedRequest>().user;
  if (!user) throw new Error('CurrentUser usado em rota sem autenticação');
  return user;
});
