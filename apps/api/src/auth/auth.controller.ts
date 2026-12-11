import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  forgotPasswordInputSchema,
  loginInputSchema,
  resetPasswordInputSchema,
  type ForgotPasswordInput,
  type LoginInput,
  type ResetPasswordInput,
  type SessionUser,
} from '@food-stack/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { PrismaService } from '../prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { CurrentUser, Public, type AuthenticatedRequest } from './auth.decorators';
import { readCookie, SESSION_COOKIE, SESSION_TTL_MS } from './cookies';
import { LoginRateLimiter } from './login-rate-limiter';
import { DUMMY_HASH, verifyPassword } from './password';
import { PasswordResetService } from './password-reset.service';
import { SessionService, type AuthUser } from './session.service';

const toSessionUser = ({ id, name, email, role }: AuthUser): SessionUser => ({
  id,
  name,
  email,
  role,
});

@Controller('auth')
export class AuthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionService,
    private readonly limiter: LoginRateLimiter,
    private readonly realtime: RealtimeGateway,
    private readonly passwordResets: PasswordResetService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(
    @Body(new ZodValidationPipe(loginInputSchema)) body: LoginInput,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<SessionUser> {
    const key = `${request.ip ?? 'desconhecido'}|${body.email}`;
    this.limiter.assertAllowed(key);

    const user = await this.prisma.user.findUnique({
      where: { email: body.email },
      include: { restaurant: { select: { active: true } } },
    });
    const valid = await verifyPassword(body.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !user.active || !valid) {
      this.limiter.registerFailure(key);
      throw new UnauthorizedException('E-mail ou senha inválidos');
    }

    // Só depois de provar a senha: quem não é dono da conta não descobre se o restaurante existe.
    if (!user.restaurant.active) {
      throw new ForbiddenException('Este restaurante está desativado. Fale com o suporte.');
    }

    this.limiter.reset(key);
    const token = await this.sessions.create(user.id);
    response.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: SESSION_TTL_MS,
    });
    return toSessionUser(user);
  }

  /** Sempre 204, exista o e-mail ou não. Limita por IP+e-mail e por e-mail, contando cada pedido. */
  @Public()
  @Post('forgot-password')
  @HttpCode(204)
  async forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordInputSchema)) body: ForgotPasswordInput,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    const keys = [`reset|${request.ip ?? 'desconhecido'}|${body.email}`, `reset|${body.email}`];
    for (const key of keys) this.limiter.assertAllowed(key);
    for (const key of keys) this.limiter.registerFailure(key);
    await this.passwordResets.request(body.email);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(204)
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordInputSchema)) body: ResetPasswordInput,
    @Req() request: AuthenticatedRequest,
  ): Promise<void> {
    const key = `reset-token|${request.ip ?? 'desconhecido'}`;
    this.limiter.assertAllowed(key);
    try {
      await this.passwordResets.reset(body);
    } catch (failure) {
      this.limiter.registerFailure(key);
      throw failure;
    }
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser): SessionUser {
    return toSessionUser(user);
  }

  @Post('logout')
  @HttpCode(204)
  async logout(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const token = readCookie(request.headers.cookie, SESSION_COOKIE);
    await this.sessions.destroy(token);
    response.clearCookie(SESSION_COOKIE, { path: '/' });
    this.realtime.disconnectSession(token);
  }
}
