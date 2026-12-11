import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Flame, LogOut, Menu, X } from 'lucide-react';
import { ROLE_LABEL, type SessionUser } from '@food-stack/shared';
import { useAuth } from '../auth/auth-store';
import { useHasUnsavedChanges } from '../navigation/unsaved-changes';
import { navSectionsFor, type NavItem } from '../navigation/nav-items';
import { useModules } from '../restaurant/restaurant-store';
import { useOutbox } from '../offline/outbox';
import { countReadyToDeliver } from '../orders/delivery-rule';
import { useOrders } from '../orders/orders-store';

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

const initialsOf = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden className="grid size-10 place-items-center rounded-xl bg-brand text-white">
        <Flame className="size-5" />
      </span>
      <span className="text-lg font-bold text-slate-900">Food Stack</span>
    </div>
  );
}

/** Contagens do atendente: pedidos prontos para entregar (verde) e aguardando envio (âmbar). */
function OrdersBadges() {
  const waiting = useOutbox().length;
  const { user } = useAuth();
  const ready = countReadyToDeliver(useOrders(), user);
  return (
    <>
      {ready > 0 && (
        <span
          className="ml-auto rounded-full bg-success-soft px-2 py-0.5 text-xs font-bold text-success-strong"
          aria-label={`${ready} ${ready === 1 ? 'pedido pronto' : 'pedidos prontos'} para entregar`}
        >
          {ready}
        </span>
      )}
      {waiting > 0 && (
        <span
          className={`${ready > 0 ? 'ml-2' : 'ml-auto'} rounded-full bg-amber-200 px-2 py-0.5 text-xs font-bold text-amber-950`}
          aria-label={`${waiting} aguardando envio`}
        >
          {waiting}
        </span>
      )}
    </>
  );
}

function NavLink({ item, hash, onNavigate }: { item: NavItem; hash: string; onNavigate?: () => void }) {
  const locked = useHasUnsavedChanges();
  const active = item.isActive(hash);
  const blocked = locked && !active;
  const Icon = item.icon;
  return (
    <a
      href={item.href}
      aria-current={active ? 'page' : undefined}
      aria-disabled={blocked || undefined}
      onClick={blocked ? (event) => event.preventDefault() : onNavigate}
      className={`flex min-h-11 items-center gap-3 rounded-full px-3 text-sm font-semibold transition-colors motion-reduce:transition-none ${focusRing} ${
        active ? 'bg-brand-soft text-brand-strong' : 'text-slate-700 active:bg-slate-100'
      } ${blocked ? 'cursor-not-allowed opacity-40' : ''}`}
    >
      <Icon aria-hidden className="size-5 shrink-0" />
      <span className="min-w-0 truncate">{item.label}</span>
      {item.id === 'enviados' && <OrdersBadges />}
    </a>
  );
}

function NavList({ user, hash, onNavigate }: { user: SessionUser; hash: string; onNavigate?: () => void }) {
  const modules = useModules();
  const sections = navSectionsFor(user.role, modules);
  return (
    <nav aria-label="Menu principal" className="space-y-5">
      {sections.map((section) => (
        <div key={section.group}>
          {sections.length > 1 && (
            <p className="mb-1 px-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
              {section.group}
            </p>
          )}
          <div className="space-y-1">
            {section.items.map((item) => (
              <NavLink key={item.id} item={item} hash={hash} onNavigate={onNavigate} />
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

export interface LogoutControl {
  onLogout: () => void;
  disabled: boolean;
  title: string | undefined;
}

function UserCard({ user, logout }: { user: SessionUser; logout: LogoutControl }) {
  return (
    <div className="flex items-center gap-3 border-t border-slate-200 pt-4">
      <span
        aria-hidden
        className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-bold text-brand"
      >
        {initialsOf(user.name)}
      </span>
      <p className="min-w-0 flex-1 text-sm">
        <span className="block truncate font-semibold text-slate-900">{user.name}</span>
        <span className="block truncate text-slate-600">{ROLE_LABEL[user.role]}</span>
      </p>
      <button
        type="button"
        aria-label="Sair"
        title={logout.title}
        disabled={logout.disabled}
        onClick={logout.onLogout}
        className={`grid size-11 shrink-0 place-items-center rounded-full border border-slate-300 text-slate-800 disabled:opacity-40 ${focusRing}`}
      >
        <LogOut aria-hidden className="size-5" />
      </button>
    </div>
  );
}

/** Desktop: coluna lateral fixa com o menu e o usuário. */
export function DesktopSidebar({ user, hash, logout }: { user: SessionUser; hash: string; logout: LogoutControl }) {
  return (
    <aside className="sticky top-0 hidden h-screen w-64 flex-col gap-6 border-r border-slate-200 bg-white p-4 lg:flex">
      <Brand />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <NavList user={user} hash={hash} />
      </div>
      <UserCard user={user} logout={logout} />
    </aside>
  );
}

/** Mobile: barra no topo; o menu abre por cima da tela, sem empurrar o conteúdo. */
export function MobileTopBar({ user, hash, logout }: { user: SessionUser; hash: string; logout: LogoutControl }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const barRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (event.target instanceof Node && !barRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsidePress);
    return () => document.removeEventListener('pointerdown', closeOnOutsidePress);
  }, [open]);

  const closeOnEscape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !open) return;
    setOpen(false);
    toggleRef.current?.focus();
  };

  return (
    <header
      ref={barRef}
      onKeyDown={closeOnEscape}
      className="sticky top-0 z-20 border-b border-slate-200 bg-white lg:hidden"
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <Brand />
        <button
          ref={toggleRef}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={open ? 'Fechar menu' : 'Abrir menu'}
          onClick={() => setOpen((current) => !current)}
          className={`grid size-11 place-items-center rounded-full border border-slate-300 text-slate-900 ${focusRing}`}
        >
          {open ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
        </button>
      </div>
      <div
        id={panelId}
        inert={!open}
        className={`absolute inset-x-0 top-full max-h-[calc(100vh-4.5rem)] overflow-y-auto border-b border-slate-200 bg-white p-4 shadow-lg transition duration-200 ease-out motion-reduce:transition-none ${
          open ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-2 opacity-0'
        }`}
      >
        <div className="space-y-4">
          <NavList user={user} hash={hash} onNavigate={() => setOpen(false)} />
          <UserCard user={user} logout={logout} />
        </div>
      </div>
    </header>
  );
}
