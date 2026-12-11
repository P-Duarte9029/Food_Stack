import { createHash } from 'node:crypto';
import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { MailService } from '../mail/mail.service';
import type { PrismaService } from '../prisma.service';
import { verifyPassword } from './password';
import { PasswordResetService, RESET_TTL_MS } from './password-reset.service';

const sha = (value: string): string => createHash('sha256').update(value).digest('hex');
const ana = { id: 'u1', name: 'Ana', email: 'ana@x.co', active: true, restaurant: { active: true } };

function setup(
  options: { user?: typeof ana | null; record?: Record<string, unknown> | null; claimed?: number; origins?: string } = {},
) {
  const tx = {
    passwordReset: {
      updateMany: vi.fn().mockResolvedValue({ count: options.claimed ?? 1 }),
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    user: { update: vi.fn().mockResolvedValue({}) },
    session: { deleteMany: vi.fn().mockResolvedValue({ count: 2 }) },
  };
  const prisma = {
    user: { findUnique: vi.fn().mockResolvedValue(options.user === undefined ? ana : options.user) },
    passwordReset: {
      findUnique: vi.fn().mockResolvedValue(options.record ?? null),
      deleteMany: vi.fn().mockReturnValue('deleteMany'),
      create: vi.fn().mockReturnValue('create'),
    },
    $transaction: vi.fn(async (work: unknown) => (typeof work === 'function' ? work(tx) : work)),
  };
  const mail = { send: vi.fn().mockResolvedValue(undefined) };
  const service = new PasswordResetService(
    prisma as unknown as PrismaService,
    mail as unknown as MailService,
    options.origins ?? 'https://app.exemplo.com',
  );
  return { service, prisma, tx, mail };
}

const validRecord = (overrides: Record<string, unknown> = {}) => ({
  id: 'r1',
  userId: 'u1',
  expiresAt: new Date(Date.now() + 60_000),
  usedAt: null,
  user: { active: true },
  ...overrides,
});

describe('PasswordResetService.request', () => {
  it('guarda só o hash do token e envia o link no fragmento da URL', async () => {
    const { service, prisma, mail } = setup();
    await service.request('ana@x.co');

    const stored = prisma.passwordReset.create.mock.calls[0]?.[0].data;
    expect(stored.userId).toBe('u1');
    expect(stored.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(RESET_TTL_MS);

    const message = mail.send.mock.calls[0]?.[0];
    const link: string = message.link ?? message.text.match(/https:\/\/\S+/)?.[0];
    const url = new URL(link);
    expect(url.origin).toBe('https://app.exemplo.com');
    expect(url.search).toBe('');
    const token = new URLSearchParams(url.hash.split('?')[1]).get('token') ?? '';
    expect(token.length).toBeGreaterThanOrEqual(40);
    expect(stored.tokenHash).toBe(sha(token));
    expect(stored.tokenHash).not.toContain(token);
    expect(message.to).toBe('ana@x.co');
  });

  it('com várias origens configuradas, o link usa a primeira', async () => {
    const { service, mail } = setup({ origins: 'https://app.exemplo.com, https://outra.exemplo.com' });
    await service.request('ana@x.co');
    expect(mail.send.mock.calls[0]?.[0].text).toContain('https://app.exemplo.com/#/redefinir-senha');
  });

  it('apaga os links anteriores do usuário ao criar um novo', async () => {
    const { service, prisma } = setup();
    await service.request('ana@x.co');
    expect(prisma.passwordReset.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
  });

  it.each([
    ['e-mail inexistente', null],
    ['usuário inativo', { ...ana, active: false }],
    ['restaurante desativado', { ...ana, restaurant: { active: false } }],
  ])('não cria link nem envia e-mail: %s', async (_name, user) => {
    const { service, prisma, mail } = setup({ user });
    await expect(service.request('ana@x.co')).resolves.toBeUndefined();
    expect(prisma.passwordReset.create).not.toHaveBeenCalled();
    expect(mail.send).not.toHaveBeenCalled();
  });

  it('falha no envio não derruba o pedido', async () => {
    const { service, mail } = setup();
    mail.send.mockRejectedValue(new Error('fora do ar'));
    await expect(service.request('ana@x.co')).resolves.toBeUndefined();
  });
});

describe('PasswordResetService.reset', () => {
  it('troca a senha, gasta o link e encerra todas as sessões', async () => {
    const { service, prisma, tx } = setup({ record: validRecord() });
    await service.reset({ token: 'tok', password: 'senha-nova-123' });

    expect(prisma.passwordReset.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tokenHash: sha('tok') } }),
    );
    const { passwordHash } = tx.user.update.mock.calls[0]?.[0].data;
    expect(passwordHash).not.toContain('senha-nova-123');
    expect(await verifyPassword('senha-nova-123', passwordHash)).toBe(true);
    expect(tx.session.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
    expect(tx.passwordReset.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'r1', usedAt: null } }),
    );
  });

  it.each([
    ['link desconhecido', null],
    ['link já usado', validRecord({ usedAt: new Date() })],
    ['link expirado', validRecord({ expiresAt: new Date(Date.now() - 1) })],
    ['usuário inativo', validRecord({ user: { active: false } })],
  ])('recusa: %s', async (_name, record) => {
    const { service, tx } = setup({ record });
    await expect(service.reset({ token: 'tok', password: 'senha-nova-123' })).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it('só o primeiro a gastar o link vence', async () => {
    const { service, tx } = setup({ record: validRecord(), claimed: 0 });
    await expect(service.reset({ token: 'tok', password: 'senha-nova-123' })).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(tx.session.deleteMany).not.toHaveBeenCalled();
  });
});
