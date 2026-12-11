import type { ReactNode } from 'react';
import { Flame } from 'lucide-react';
import { Collapsible } from './Collapsible';
import { HeroSlideshow } from './HeroSlideshow';

// Fotos do painel: qualquer arquivo src/images/login-hero*.<extensão>, em ordem alfabética. Sem nenhum, só o fundo escuro.
const heroImages = import.meta.glob<string>('../images/login-hero*.*', {
  eager: true,
  query: '?url',
  import: 'default',
});
const heroUrls = Object.entries(heroImages)
  .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
  .map(([, url]) => url);

// 16 px (text-base): abaixo disso o Safari do iPhone dá zoom ao focar o campo.
const fieldClasses =
  'min-h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-base text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

export const authButtonClasses =
  'flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand font-semibold text-white active:bg-brand-hover disabled:bg-slate-300 disabled:text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

export const authLinkClasses =
  'min-h-11 content-center rounded-full px-3 text-sm font-medium text-brand-strong underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

/** Foto à esquerda (desktop) ou no topo (celular) e, ao lado, o cartão com o conteúdo da tela de acesso. */
export function AuthLayout({ children }: { children: ReactNode }) {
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
            Da cozinha à mesa, na sua mão.
          </p>
        </div>
      </div>

      <div className="flex flex-1 items-start justify-center px-6 pt-6 pb-8 lg:items-center lg:px-[72px] lg:py-8">
        <div className="flex w-full max-w-sm flex-col items-center gap-4 lg:max-w-[420px] lg:gap-5 lg:rounded-[20px] lg:bg-surface lg:px-8 lg:py-9 lg:shadow-raised">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-brand text-surface">
            <Flame className="size-5" />
          </span>
          {children}
        </div>
      </div>
    </main>
  );
}

export function AuthTitle({ children, subtitle }: { children: string; subtitle?: string }) {
  return (
    <>
      <h1 className="text-2xl font-bold text-stone-900 lg:text-[26px]">{children}</h1>
      {subtitle && <p className="text-center text-sm text-muted">{subtitle}</p>}
    </>
  );
}

export function AuthField({
  id,
  label,
  type,
  autoComplete,
  inputMode,
  value,
  onChange,
}: {
  id: string;
  label: string;
  type: 'email' | 'password';
  autoComplete: string;
  inputMode?: 'email';
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex w-full flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-muted">
        {label}
      </label>
      <input
        id={id}
        type={type}
        autoComplete={autoComplete}
        inputMode={inputMode}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={fieldClasses}
      />
    </div>
  );
}

/** Mensagem de erro do formulário: abre com transição e é anunciada por leitor de tela. */
export function AuthError({ id, message }: { id: string; message: string | null }) {
  return (
    <div role="alert" className="w-full">
      <Collapsible id={id} open={message !== null}>
        <p className="text-sm font-medium text-red-700">{message}</p>
      </Collapsible>
    </div>
  );
}
