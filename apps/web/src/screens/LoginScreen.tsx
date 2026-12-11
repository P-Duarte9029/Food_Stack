import { useState, type FormEvent } from 'react';
import { LogIn } from 'lucide-react';
import { loginInputSchema } from '@food-stack/shared';
import { login } from '../auth/auth-store';
import { AUTH_ROUTE_HREF } from '../navigation/auth-routes';
import {
  AuthError,
  AuthField,
  AuthLayout,
  authButtonClasses,
  authLinkClasses,
} from '../components/AuthLayout';

export function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = loginInputSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Dados inválidos');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await login(parsed.data);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível entrar.');
      setPassword('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <h1 className="text-2xl font-bold text-stone-900 lg:text-[26px]">
        <span className="sr-only">Food Stack: </span>Login
      </h1>
      <p className="hidden text-sm text-muted lg:block">Entre com a sua conta</p>

      <form
        onSubmit={(event) => void submit(event)}
        className="flex w-full flex-col items-center gap-4 lg:gap-5"
        noValidate
      >
        <AuthField
          id="login-email"
          label="E-mail"
          type="email"
          autoComplete="username"
          inputMode="email"
          value={email}
          onChange={setEmail}
        />
        <AuthField
          id="login-senha"
          label="Senha"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
        />
        <a href={AUTH_ROUTE_HREF.forgot} className={`${authLinkClasses} self-end`}>
          Esqueci a senha
        </a>
        <AuthError id="login-erro" message={error} />
        <button type="submit" disabled={submitting} className={authButtonClasses}>
          <LogIn aria-hidden className="size-5" />
          {submitting ? 'Entrando...' : 'Entrar'}
        </button>
      </form>
    </AuthLayout>
  );
}
