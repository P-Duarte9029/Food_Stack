import { Flame } from 'lucide-react';

/** Página inexistente. `href` leva de volta ao início (painel do papel, ou a tela de login). */
export function NotFoundScreen({ href, actionLabel }: { href: string; actionLabel: string }) {
  return (
    <div className="grid min-h-[70dvh] place-items-center px-6 py-12">
      <div className="flex max-w-120 flex-col items-center gap-4 text-center">
        <span aria-hidden className="grid size-14 place-items-center rounded-xl bg-brand text-white">
          <Flame className="size-6" />
        </span>
        <h1 className="text-3xl font-bold text-slate-900">Esta página não existe</h1>
        <p className="text-slate-600">
          A rota que você abriu não faz parte do Food Stack. Volte ao painel para continuar o turno.
        </p>
        <a
          href={href}
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-white active:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          {actionLabel}
        </a>
      </div>
    </div>
  );
}
