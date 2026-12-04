import { useEffect, useSyncExternalStore } from 'react';
import type { SessionUser } from '@food-stack/shared';
import { logout as signOut, useAuth } from './auth/auth-store';
import { canAccess, homeScreenOf, screenFromHash } from './auth/permissions';
import { useHasUnsavedChanges } from './navigation/unsaved-changes';
import { useOutbox } from './offline/outbox';
import './orders/ready-notifications';
import { useIsConnected } from './realtime/socket';
import { DesktopSidebar, MobileTopBar, type LogoutControl } from './components/AppSidebar';
import { NoticeToasts } from './components/NoticeToasts';
import { ControlScreen } from './screens/ControlScreen';
import { KitchenScreen } from './screens/KitchenScreen';
import { LoginScreen } from './screens/LoginScreen';
import { PlatformScreen } from './screens/PlatformScreen';
import { ReservationsScreen } from './screens/ReservationsScreen';
import { SentOrdersScreen } from './screens/SentOrdersScreen';
import { WaiterScreen } from './screens/WaiterScreen';

const subscribe = (listener: () => void): (() => void) => {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
};

function Shell({ user }: { user: SessionUser }) {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  const screen = screenFromHash(hash);
  const allowed = canAccess(user.role, screen);
  const connected = useIsConnected();
  const locked = useHasUnsavedChanges();
  const waitingToSend = useOutbox().length > 0;
  const logout: LogoutControl = {
    onLogout: () => void signOut().catch(() => undefined),
    disabled: locked || waitingToSend || !connected,
    title: waitingToSend
      ? 'Há pedidos aguardando envio'
      : !connected
        ? 'Sem conexão com o servidor'
        : undefined,
  };

  useEffect(() => {
    if (!allowed || hash === '') location.replace(`#/${homeScreenOf(user.role)}`);
  }, [allowed, hash, user.role]);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <DesktopSidebar user={user} hash={hash} logout={logout} />
      <div className="min-w-0">
        <MobileTopBar user={user} hash={hash} logout={logout} />
        {!connected && (
          <p
            role="status"
            className="bg-amber-100 px-4 py-2 text-center text-sm font-medium text-amber-900"
          >
            Sem conexão com o servidor. Tentando reconectar...
            {waitingToSend && ' Pedidos pendentes serão enviados ao reconectar.'}
          </p>
        )}
        {allowed && screen === 'atendente' && <NoticeToasts />}
        <main className="lg:p-6">
        {allowed && screen === 'atendente' &&
          (hash === '#/atendente/enviados' ? (
            <SentOrdersScreen />
          ) : hash === '#/atendente/reservas' ? (
            <ReservationsScreen />
          ) : (
            <WaiterScreen />
          ))}
        {allowed && screen === 'cozinha' && <KitchenScreen />}
        {allowed && screen === 'controle' && <ControlScreen />}
        {allowed && screen === 'plataforma' && <PlatformScreen />}
        </main>
      </div>
    </div>
  );
}

export function App() {
  const { status, user } = useAuth();

  if (status === 'loading') {
    return (
      <p role="status" className="grid min-h-screen place-items-center text-slate-600">
        Carregando...
      </p>
    );
  }
  if (status === 'anonymous' || !user) return <LoginScreen />;
  return <Shell user={user} />;
}
