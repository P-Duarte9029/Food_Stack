import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useHasUnsavedChanges } from '../navigation/unsaved-changes';

export interface SubNavTab {
  href: string;
  label: string;
  active: boolean;
  badge?: ReactNode;
}

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700';

export function SubNav({
  label,
  tabs,
  sidebarOnDesktop = false,
  collapsibleOnMobile = false,
}: {
  label: string;
  tabs: readonly SubNavTab[];
  sidebarOnDesktop?: boolean;
  /** No mobile, as abas ficam guardadas num botão que mostra a seção atual e abre a lista. */
  collapsibleOnMobile?: boolean;
}) {
  const locked = useHasUnsavedChanges();
  const [open, setOpen] = useState(false);
  const listId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const activeLabel = tabs.find((tab) => tab.active)?.label ?? label;

  // A lista aberta fica por cima da tela: um toque fora dela fecha.
  useEffect(() => {
    if (!open) return;
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (event.target instanceof Node && !navRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsidePress);
    return () => document.removeEventListener('pointerdown', closeOnOutsidePress);
  }, [open]);

  const closeOnEscape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !open) return;
    setOpen(false);
    toggleRef.current?.focus();
  };

  // `lg:top-24` (6rem) = cabeçalho de `lg:min-h-20` (5rem) + borda + `p-4` do SectionLayout; assim o menu
  // lateral já nasce na posição em que gruda e não "pula" entre telas curtas e longas.
  const navClasses = `px-4 pt-4 ${collapsibleOnMobile ? 'relative' : 'flex gap-1'} ${sidebarOnDesktop ? 'lg:sticky lg:top-24 lg:p-0' : ''} ${sidebarOnDesktop && !collapsibleOnMobile ? 'lg:flex-col' : ''}`;
  const listClasses = collapsibleOnMobile
    ? `absolute inset-x-4 top-full z-20 mt-1 flex-col gap-1 rounded-lg border border-slate-200 bg-white p-2 shadow-lg lg:static lg:mt-0 lg:flex lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none ${open ? 'flex' : 'hidden'}`
    : 'contents';

  return (
    <nav ref={navRef} aria-label={label} onKeyDown={collapsibleOnMobile ? closeOnEscape : undefined} className={navClasses}>
      {collapsibleOnMobile && (
        <button
          ref={toggleRef}
          type="button"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((current) => !current)}
          className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-lg border border-slate-300 bg-white px-4 text-left active:bg-slate-100 lg:hidden ${focusRing}`}
        >
          <span className="min-w-0 break-words">
            <span className="block text-xs font-medium uppercase tracking-wide text-slate-600">{label}</span>
            <span className="block text-sm font-semibold text-slate-900">{activeLabel}</span>
          </span>
          <ChevronDown
            aria-hidden
            className={`size-5 shrink-0 text-slate-600 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
      )}
      <div id={listId} className={listClasses}>
        {tabs.map(({ href, label: tabLabel, active, badge }) => {
          const blocked = locked && !active;
          const alignment = collapsibleOnMobile
            ? 'justify-start px-4 text-left'
            : `flex-1 justify-center px-2 text-center ${sidebarOnDesktop ? 'lg:flex-none lg:justify-start lg:px-4 lg:text-left' : ''}`;
          return (
            <a
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              aria-disabled={blocked || undefined}
              onClick={blocked ? (event) => event.preventDefault() : () => setOpen(false)}
              className={`flex min-h-11 items-center rounded-lg border text-sm font-semibold ${alignment} ${focusRing} ${
                active
                  ? 'border-brand-700 bg-brand-50 text-brand-700'
                  : 'border-slate-300 bg-white text-slate-700'
              } ${blocked ? 'cursor-not-allowed opacity-40' : ''}`}
            >
              {tabLabel}
              {badge}
            </a>
          );
        })}
      </div>
    </nav>
  );
}
