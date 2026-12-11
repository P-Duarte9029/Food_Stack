import { createHash, randomBytes } from 'node:crypto';
import { Global, Injectable, Module } from '@nestjs/common';
import type { RestaurantModules, Role } from '@food-stack/shared';
import { PrismaService } from '../prisma.service';
import { modulesSelect, toModules } from '../restaurant/modules';
import { MailService, mailConfigFromEnv } from '../mail/mail.service';
import { parseEnv } from '../env';
import { LoginRateLimiter } from './login-rate-limiter';
import { PasswordResetService } from './password-reset.service';
import { SESSION_TTL_MS } from './cookies';

export interface AuthUser {
  id: string;
  restaurantId: string;
  name: string;
  email: string;
  role: Role;
}

/** Quem está logado e o que o restaurante dele tem ligado, lidos na mesma consulta da sessão. */
export interface AuthSession {
  user: AuthUser;
  modules: RestaurantModules;
}

const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

@Injectable()
export class SessionService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await this.prisma.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } });
    await this.prisma.session.create({
      data: { id: hashToken(token), userId, expiresAt: new Date(Date.now() + SESSION_TTL_MS) },
    });
    return token;
  }

  async validate(token: string | undefined): Promise<AuthUser | null> {
    return (await this.find(token))?.user ?? null;
  }

  /**
   * Sessão válida com o usuário e os módulos do restaurante. Uma consulta só: com o banco distante, cada
   * consulta em sequência por requisição pesa na resposta.
   */
  async find(token: string | undefined): Promise<AuthSession | null> {
    if (!token) return null;
    const session = await this.prisma.session.findUnique({
      where: { id: hashToken(token) },
      include: { user: { include: { restaurant: { select: { active: true, ...modulesSelect } } } } },
    });
    if (
      !session ||
      session.expiresAt < new Date() ||
      !session.user.active ||
      !session.user.restaurant.active
    ) {
      return null;
    }
    const { user } = session;
    return {
      user: {
        id: user.id,
        restaurantId: user.restaurantId,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      modules: toModules(user.restaurant),
    };
  }

  async destroy(token: string | undefined): Promise<void> {
    if (!token) return;
    await this.prisma.session.deleteMany({ where: { id: hashToken(token) } });
  }

  async destroyAllOf(userId: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { userId } });
  }
}

@Global()
@Module({
  providers: [
    SessionService,
    LoginRateLimiter,
    { provide: MailService, useFactory: () => new MailService(mailConfigFromEnv()) },
    {
      provide: PasswordResetService,
      inject: [PrismaService, MailService],
      useFactory: (prisma: PrismaService, mail: MailService) =>
        new PasswordResetService(prisma, mail, parseEnv(process.env).WEB_ORIGIN),
    },
  ],
  exports: [SessionService, LoginRateLimiter, PasswordResetService],
})
export class AuthModule {}
