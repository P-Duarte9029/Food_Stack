import { afterEach, describe, expect, it, vi } from 'vitest';
import { MailService } from './mail.service';
import { passwordResetEmail } from './password-reset-email';

const message = { to: 'ana@x.co', subject: 'Assunto', text: 'corpo', html: '<p>corpo</p>' };

afterEach(() => vi.unstubAllGlobals());

describe('MailService', () => {
  it('envia pelo Resend com a chave no cabeçalho', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    await new MailService({ apiKey: 're_chave', from: 'Food Stack <a@b.co>', production: true }).send(message);

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.headers.Authorization).toBe('Bearer re_chave');
    expect(JSON.parse(init.body)).toMatchObject({ from: 'Food Stack <a@b.co>', to: ['ana@x.co'], subject: 'Assunto' });
  });

  it('erro do provedor vira exceção', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 403, text: async () => '{"message":"domínio não verificado"}' }),
    );
    await expect(new MailService({ apiKey: 're_chave', from: 'x@y.co', production: true }).send(message)).rejects.toThrow(/403.*domínio não verificado/);
  });

  it('sem chave não chama a rede', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await new MailService({ apiKey: undefined, from: 'x@y.co', production: true }).send(message);
    await new MailService({ apiKey: undefined, from: 'x@y.co', production: false }).send(message);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('passwordResetEmail', () => {
  it('escapa o nome no HTML e traz o link e a validade', () => {
    const email = passwordResetEmail({
      to: 'a@b.co',
      name: '<script>alert(1)</script>',
      link: 'https://app/#/redefinir-senha?token=abc',
      minutes: 30,
    });
    expect(email.html).not.toContain('<script>');
    expect(email.text).toContain('https://app/#/redefinir-senha?token=abc');
    expect(email.text).toContain('30 minutos');
  });
});
