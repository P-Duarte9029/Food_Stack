import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RestaurantModule } from '@food-stack/shared';
import { REQUIRED_MODULE, type AuthenticatedRequest } from './auth.decorators';

/**
 * Barra rotas de módulos opcionais quando o restaurante do usuário não os ligou. Esconder a aba é só
 * interface; este guard é quem garante. Roda depois do `AuthGuard`, que preenche `request.user` e
 * `request.modules` com o que a consulta da própria sessão trouxe. Sem isso, falha fechado.
 */
@Injectable()
export class ModuleGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<RestaurantModule | undefined>(REQUIRED_MODULE, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.user || !request.modules) throw new ForbiddenException('Módulo indisponível');
    if (!request.modules[required]) throw new ForbiddenException('Este módulo não está configurado no seu restaurante');
    return true;
  }
}
