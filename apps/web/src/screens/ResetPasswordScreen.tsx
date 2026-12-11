import { useState, type FormEvent } from 'react';
import { CircleCheck, KeyRound } from 'lucide-react';
import { MIN_PASSWORD_LENGTH, resetPasswordInputSchema } from '@food-stack/shared';
import { resetPassword } from '../auth/password-reset';
import { AuthError, AuthField, AuthLayout, AuthTitle, authButtonClasses, authLinkClasses } from '../components/AuthLayout';
import { AUTH_ROUTE_HREF } from '../navigation/auth-routes';

export function ResetPasswordScreen({ token }: { token: string | null }) {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (token === null) return;
    const parsed = resetPasswordInputSchema.safeParse({ token, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Dados inválidos');
      return;
    }
    if (password !== confirmation) {
      setError('As senhas não são iguais.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await resetPassword(parsed.data);
      setDone(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível trocar a senha.');
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <AuthLayout>
        <AuthTitle>Senha alterada</AuthTitle>
        <p role="status" className="flex flex-col items-center gap-3 text-center text-sm text-muted">
          <CircleCheck aria-hidden className="size-8 text-success" />
          Pronto. Entre com a nova senha. Por segurança, as sessões abertas dessa conta foram encerradas.
        </p>
        <a href={AUTH_ROUTE_HREF.login} className={authButtonClasses}>
          Ir para o login
        </a>
      </AuthLayout>
    );
  }

  if (token === null) {
    return (
      <AuthLayout>
        <AuthTitle subtitle="Este link está incompleto. Peça um novo para criar a sua senha.">Link inválido</AuthTitle>
        <a href={AUTH_ROUTE_HREF.forgot} className={authButtonClasses}>
          Pedir novo link
        </a>
        <a href={AUTH_ROUTE_HREF.login} className={authLinkClasses}>
          Voltar ao login
        </a>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <AuthTitle subtitle={`Escolha uma senha com ao menos ${MIN_PASSWORD_LENGTH} caracteres.`}>Nova senha</AuthTitle>
      <form
        onSubmit={(event) => void submit(event)}
        className="flex w-full flex-col items-center gap-4 lg:gap-5"
        noValidate
      >
        <AuthField
          id="nova-senha"
          label="Nova senha"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
        />
        <AuthField
          id="nova-senha-confirmacao"
          label="Repita a nova senha"
          type="password"
          autoComplete="new-password"
          value={confirmation}
          onChange={setConfirmation}
        />
        <AuthError id="nova-senha-erro" message={error} />
        <button type="submit" disabled={submitting} className={authButtonClasses}>
          <KeyRound aria-hidden className="size-5" />
          {submitting ? 'Salvando...' : 'Salvar nova senha'}
        </button>
      </form>
      <a href={AUTH_ROUTE_HREF.forgot} className={authLinkClasses}>
        Pedir novo link
      </a>
    </AuthLayout>
  );
}
