import { useEffect } from 'react';
import type { SessionUser } from '@food-stack/shared';
import { logout as signOut, useAuth } from './auth/auth-store';
import { canAccess, homeScreenOf, isKnownRoute, screenFromHash } from './auth/permissions';
import { authRouteFromHash } from './navigation/auth-routes';
import { useHash } from './navigation/use-hash';
import { useHasUnsavedChanges } from './navigation/unsaved-changes';
import { useOutbox } from './offline/outbox';
import './orders/ready-notifications';
import { useIsConnected } from './realtime/socket';
import { DesktopSidebar, MobileTopBar, type LogoutControl } from './components/AppSidebar';
import { NoticeToasts } from './components/NoticeToasts';
import { ControlScreen } from './screens/ControlScreen';
import { ForgotPasswordScreen } from './screens/ForgotPasswordScreen';
import { KitchenScreen } from './screens/KitchenScreen';
import { LoginScreen } from './screens/LoginScreen';
import { NotFoundScreen } from './screens/NotFoundScreen';
import { PlatformScreen } from './screens/PlatformScreen';
import { ResetPasswordScreen } from './screens/ResetPasswordScreen';
import { ReservationsScreen } from './screens/ReservationsScreen';
import { SentOrdersScreen } from './screens/SentOrdersScreen';
import { WaiterScreen } from './screens/WaiterScreen';

function Shell({ user }: { user: SessionUser }) {
  const hash = useHash();
  const known = isKnownRoute(location.pathname, hash);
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
    if (known && (!allowed || hash === '')) location.replace(`#/${homeScreenOf(user.role)}`);
  }, [known, allowed, hash, user.role]);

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
        {known && allowed && screen === 'atendente' && <NoticeToasts />}
        <main className="lg:p-6">
        {!known && (
          <NotFoundScreen href={`/#/${homeScreenOf(user.role)}`} actionLabel="Voltar ao painel" />
        )}
        {known && allowed && screen === 'atendente' &&
          (hash === '#/atendente/enviados' ? (
            <SentOrdersScreen />
          ) : hash === '#/atendente/reservas' ? (
            <ReservationsScreen />
          ) : (
            <WaiterScreen />
          ))}
        {known && allowed && screen === 'cozinha' && <KitchenScreen />}
        {known && allowed && screen === 'controle' && <ControlScreen />}
        {known && allowed && screen === 'plataforma' && <PlatformScreen />}
        </main>
      </div>
    </div>
  );
}

export function App() {
  const { status, user } = useAuth();
  const authRoute = authRouteFromHash(useHash());

  if (status === 'loading') {
    return (
      <p role="status" className="grid min-h-screen place-items-center text-slate-600">
        Carregando...
      </p>
    );
  }
  if (!isKnownRoute(location.pathname, '')) {
    return (
      <main className="min-h-screen bg-slate-100">
        <NotFoundScreen href="/" actionLabel={user ? 'Voltar ao painel' : 'Ir para o login'} />
      </main>
    );
  }
  if (status === 'anonymous' || !user) {
    if (authRoute?.name === 'forgot') return <ForgotPasswordScreen />;
    if (authRoute?.name === 'reset') return <ResetPasswordScreen token={authRoute.token} />;
    return <LoginScreen />;
  }
  return <Shell user={user} />;
}
