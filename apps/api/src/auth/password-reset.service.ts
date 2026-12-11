import { createHash, randomBytes } from 'node:crypto';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import type { ResetPasswordInput } from '@food-stack/shared';
import { MailService } from '../mail/mail.service';
import { passwordResetEmail } from '../mail/password-reset-email';
import { PrismaService } from '../prisma.service';
import { hashPassword } from './password';

export const RESET_TTL_MS = 30 * 60 * 1000;
const INVALID_LINK = 'Link inválido ou expirado. Peça um novo.';

const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);
  private readonly webOrigin: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    webOrigins: string,
  ) {
    // WEB_ORIGIN aceita várias origens separadas por vírgula; o link do e-mail usa a primeira.
    this.webOrigin = webOrigins.split(',')[0]?.trim() ?? webOrigins;
  }

  /**
   * Cria o link e envia por e-mail, só se a conta existir e estiver ativa. Quem chama responde igual nos dois
   * casos (sem revelar se o e-mail existe); o envio não é aguardado, para o tempo também não revelar.
   */
  async request(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, active: true, restaurant: { select: { active: true } } },
    });
    if (!user || !user.active || !user.restaurant.active) return;

    const token = randomBytes(32).toString('base64url');
    await this.prisma.$transaction([
      this.prisma.passwordReset.deleteMany({ where: { userId: user.id } }),
      this.prisma.passwordReset.create({
        data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) },
      }),
    ]);

    // O token vai no fragmento (#): o navegador não o envia ao servidor, a proxies nem ao Referer.
    const link = new URL(`/#/redefinir-senha?token=${token}`, this.webOrigin).toString();
    void this.mail
      .send(passwordResetEmail({ to: user.email, name: user.name, link, minutes: RESET_TTL_MS / 60_000 }))
      .catch((failure: unknown) =>
        this.logger.error(`Falha ao enviar e-mail de redefinição (usuário ${user.id})`, failure instanceof Error ? failure.stack : undefined),
      );
  }

  /** Troca a senha com o link e encerra todas as sessões da conta. Uso único: o primeiro a gastar o link vence. */
  async reset({ token, password }: ResetPasswordInput): Promise<void> {
    const record = await this.prisma.passwordReset.findUnique({
      where: { tokenHash: hashToken(token) },
      select: { id: true, userId: true, expiresAt: true, usedAt: true, user: { select: { active: true } } },
    });
    if (!record || record.usedAt || record.expiresAt < new Date() || !record.user.active) {
      throw new BadRequestException(INVALID_LINK);
    }

    const passwordHash = await hashPassword(password);
    const spent = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordReset.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      if (claimed.count === 0) return false;
      await tx.user.update({ where: { id: record.userId }, data: { passwordHash } });
      await tx.session.deleteMany({ where: { userId: record.userId } });
      await tx.passwordReset.deleteMany({ where: { userId: record.userId, id: { not: record.id } } });
      return true;
    });
    if (!spent) throw new BadRequestException(INVALID_LINK);
  }
}
