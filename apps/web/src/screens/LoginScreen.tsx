import { useState, type FormEvent } from 'react';
import { Flame, LogIn } from 'lucide-react';
import { loginInputSchema } from '@food-stack/shared';
import { login } from '../auth/auth-store';
import { Collapsible } from '../components/Collapsible';
import { HeroSlideshow } from '../components/HeroSlideshow';

// Fotos do painel: qualquer arquivo src/images/login-hero*.<extensão>, em ordem alfabética. Sem nenhum, só o fundo escuro.
const heroImages = import.meta.glob<string>('../images/login-hero*.*', {
  eager: true,
  query: '?url',
  import: 'default',
});
const heroUrls = Object.entries(heroImages)
  .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
  .map(([, url]) => url);

const labelClasses = 'text-[13px] font-medium text-muted';
// 16 px (text-base): abaixo disso o Safari do iPhone dá zoom ao focar o campo.
const fieldClasses =
  'min-h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-base text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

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
    <main className="flex min-h-dvh flex-col bg-canvas lg:flex-row">
      {/* No celular a foto fica no topo (até 320 px, ou 38% da altura em telas baixas); no desktop vira a coluna da esquerda. */}
      <div className="relative h-[min(20rem,38dvh)] shrink-0 overflow-hidden bg-stone-900 lg:h-auto lg:basis-5/9">
        <HeroSlideshow urls={heroUrls} />
        <div
          aria-hidden
          className="absolute inset-0 hidden bg-linear-to-b from-stone-900/0 via-stone-900/35 via-55% to-stone-900/90 lg:block"
        />
        <div className="absolute inset-x-12 bottom-36 hidden flex-col gap-2.5 lg:flex">
          <p className="text-lg font-bold text-orange-200">Food Stack</p>
          <p className="max-w-[700px] text-4xl leading-tight font-bold text-stone-50">
            O salão e a cozinha, no mesmo pulso.
          </p>
        </div>
      </div>

      <div className="flex flex-1 items-start justify-center px-6 pt-6 pb-8 lg:items-center lg:px-[72px] lg:py-8">
        <form
          onSubmit={(event) => void submit(event)}
          className="flex w-full max-w-sm flex-col items-center gap-4 lg:max-w-[420px] lg:gap-5 lg:rounded-[20px] lg:bg-surface lg:px-8 lg:py-9 lg:shadow-raised"
          noValidate
        >
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-brand text-surface">
            <Flame className="size-5" />
          </span>
          <h1 className="text-2xl font-bold text-stone-900 lg:text-[26px]">
            <span className="sr-only">Food Stack: </span>Login
          </h1>
          <p className="hidden text-sm text-muted lg:block">Entre com a sua conta</p>

          <div className="flex w-full flex-col gap-1.5">
            <label htmlFor="login-email" className={labelClasses}>
              E-mail
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="username"
              inputMode="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={fieldClasses}
            />
          </div>
          <div className="flex w-full flex-col gap-1.5">
            <label htmlFor="login-senha" className={labelClasses}>
              Senha
            </label>
            <input
              id="login-senha"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={fieldClasses}
            />
          </div>

          <div role="alert" className="w-full">
            <Collapsible id="login-erro" open={error !== null}>
              <p className="text-sm font-medium text-red-700">{error}</p>
            </Collapsible>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand font-semibold text-white active:bg-brand-hover disabled:bg-slate-300 disabled:text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <LogIn aria-hidden className="size-5" />
            {submitting ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
      </div>
    </main>
  );
}
