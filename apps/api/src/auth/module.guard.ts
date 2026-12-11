import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RestaurantModule } from '@food-stack/shared';
import { PrismaService } from '../prisma.service';
import { REQUIRED_MODULE, type AuthenticatedRequest } from './auth.decorators';

/**
 * Barra rotas de módulos opcionais quando o restaurante do usuário não os ligou. Esconder a aba é só
 * interface; este guard é quem garante. Roda depois do `AuthGuard`, que preenche `request.user`.
 */
@Injectable()
export class ModuleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<RestaurantModule | undefined>(REQUIRED_MODULE, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required) return true;

    const user = context.switchToHttp().getRequest<AuthenticatedRequest>().user;
    if (!user) throw new ForbiddenException('Módulo indisponível');
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id: user.restaurantId },
      select: { financeEnabled: true, performanceEnabled: true },
    });
    const enabled = {
      finance: restaurant?.financeEnabled === true,
      performance: restaurant?.performanceEnabled === true,
    } satisfies Record<RestaurantModule, boolean>;
    if (!enabled[required]) throw new ForbiddenException('Este módulo não está configurado no seu restaurante');
    return true;
  }
}
