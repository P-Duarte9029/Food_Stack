import { useState, type FormEvent } from 'react';
import { MailCheck, Send } from 'lucide-react';
import { forgotPasswordInputSchema } from '@food-stack/shared';
import { requestPasswordReset } from '../auth/password-reset';
import { AuthError, AuthField, AuthLayout, AuthTitle, authButtonClasses, authLinkClasses } from '../components/AuthLayout';
import { AUTH_ROUTE_HREF } from '../navigation/auth-routes';

export function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = forgotPasswordInputSchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Informe um e-mail válido');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await requestPasswordReset(parsed.data);
      setSent(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível enviar o link.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      {sent ? (
        <>
          <AuthTitle>Verifique o seu e-mail</AuthTitle>
          <p role="status" className="flex flex-col items-center gap-3 text-center text-sm text-muted">
            <MailCheck aria-hidden className="size-8 text-success" />
            Se esse e-mail estiver cadastrado, enviamos um link para criar uma nova senha. Ele vale por 30 minutos.
            Confira também a caixa de spam.
          </p>
        </>
      ) : (
        <>
          <AuthTitle subtitle="Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.">
            Esqueci a senha
          </AuthTitle>
          <form
            onSubmit={(event) => void submit(event)}
            className="flex w-full flex-col items-center gap-4 lg:gap-5"
            noValidate
          >
            <AuthField
              id="esqueci-email"
              label="E-mail"
              type="email"
              autoComplete="username"
              inputMode="email"
              value={email}
              onChange={setEmail}
            />
            <AuthError id="esqueci-erro" message={error} />
            <button type="submit" disabled={submitting} className={authButtonClasses}>
              <Send aria-hidden className="size-5" />
              {submitting ? 'Enviando...' : 'Enviar link'}
            </button>
          </form>
        </>
      )}
      <a href={AUTH_ROUTE_HREF.login} className={authLinkClasses}>
        Voltar ao login
      </a>
    </AuthLayout>
  );
}
