import { Injectable, Logger } from '@nestjs/common';
import { parseEnv } from '../env';

export interface MailConfig {
  apiKey: string | undefined;
  from: string;
  production: boolean;
}

export const mailConfigFromEnv = (source: NodeJS.ProcessEnv = process.env): MailConfig => {
  const env = parseEnv(source);
  return { apiKey: env.RESEND_API_KEY, from: env.MAIL_FROM, production: source.NODE_ENV === 'production' };
};

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

const RESEND_URL = 'https://api.resend.com/emails';
const SEND_TIMEOUT_MS = 10_000;

/**
 * Envia e-mail pela API HTTP do Resend (SMTP é bloqueado em hospedagens gratuitas). Sem `RESEND_API_KEY` não
 * envia: fora de produção escreve o e-mail no log, para o fluxo poder ser testado; em produção só avisa.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly config: MailConfig) {}

  async send(message: MailMessage): Promise<void> {
    const { apiKey, from, production } = this.config;
    if (!apiKey) {
      if (production) this.logger.warn('RESEND_API_KEY não configurada: e-mail não enviado.');
      else this.logger.log(`E-mail (não enviado, sem RESEND_API_KEY)\nPara: ${message.to}\n${message.text}`);
      return;
    }
    const response = await fetch(RESEND_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
    });
    if (!response.ok) {
      const detail = (await response.text().catch(() => '')).slice(0, 300);
      throw new Error(`Resend respondeu ${response.status}${detail ? `: ${detail}` : ''}`);
    }
  }
}
