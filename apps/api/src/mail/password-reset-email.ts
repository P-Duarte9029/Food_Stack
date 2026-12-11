import type { MailMessage } from './mail.service';

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** E-mail do link de redefinição de senha. `minutes` é a validade do link. */
export function passwordResetEmail(input: {
  to: string;
  name: string;
  link: string;
  minutes: number;
}): MailMessage {
  const { to, name, link, minutes } = input;
  const text = [
    `Olá, ${name}.`,
    '',
    `Recebemos um pedido para redefinir a sua senha no Food Stack. Abra o link abaixo (vale por ${minutes} minutos e só pode ser usado uma vez):`,
    '',
    link,
    '',
    'Se você não pediu isso, ignore este e-mail: a sua senha continua a mesma.',
  ].join('\n');
  const html = `<p>Olá, ${escapeHtml(name)}.</p>
<p>Recebemos um pedido para redefinir a sua senha no Food Stack. O link vale por ${minutes} minutos e só pode ser usado uma vez.</p>
<p><a href="${escapeHtml(link)}">Redefinir minha senha</a></p>
<p>Se você não pediu isso, ignore este e-mail: a sua senha continua a mesma.</p>`;
  return { to, subject: 'Redefinir a sua senha no Food Stack', text, html };
}
