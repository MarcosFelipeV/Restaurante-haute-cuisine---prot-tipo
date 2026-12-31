import { useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthGate } from './components/AuthGate';
import { CustomerExperience } from './components/CustomerExperience';
import { ErrorBoundary } from './components/ErrorBoundary';
import { useMenueData } from './hooks/useMenueData';
import { loadStoredSession, saveStoredSession } from './lib/auth';
import { AccountSession } from './types/menue';

const THEME_STORAGE_KEY = 'menue_dark_mode_v1';

function detectInitialTable(): number {
  if (typeof window === 'undefined') return 4;
  const params = new URLSearchParams(window.location.search);
  const raw = Number(params.get('mesa'));
  if (Number.isInteger(raw) && raw >= 1 && raw <= 60) {
    return raw;
  }
  return 4;
}

function MenueAppShell() {
  const [session, setSession] = useState<AccountSession | null>(() => loadStoredSession());
  const [adminViewMode, setAdminViewMode] = useState<'admin' | 'cliente'>('admin');
  const [tableNumber, setTableNumber] = useState<number>(() => detectInitialTable());
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(THEME_STORAGE_KEY) === '1';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem(THEME_STORAGE_KEY, darkMode ? '1' : '0');
  }, [darkMode]);

  const handleChangeTable = (nextTable: number) => {
    setTableNumber(nextTable);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('mesa', String(nextTable));
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore in restricted iframe contexts
    }
  };

  const data = useMenueData(Boolean(session));

  const handleAuthenticated = (nextSession: AccountSession) => {
    setSession(nextSession);
    setAdminViewMode(nextSession.role === 'administrador' ? 'admin' : 'cliente');
  };

  const handleLogout = () => {
    saveStoredSession(null);
    setSession(null);
  };

  if (!session) {
    return (
      <AuthGate
        onAuthenticated={handleAuthenticated}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        detectedTable={tableNumber}
      />
    );
  }

  if (session.role === 'administrador' && adminViewMode === 'admin') {
    return (
      <AdminDashboard
        session={session}
        menuItems={data.menuItems}
        orders={data.orders}
        waiterCalls={data.waiterCalls}
        reservations={data.reservations}
        revenueRecords={data.revenueRecords}
        settings={data.settings}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        isOffline={data.isOffline}
        onLogout={handleLogout}
        onPreviewCustomer={() => setAdminViewMode('cliente')}
        onUpdateOrderStatus={data.updateOrderStatus}
        onResolveWaiterCall={data.resolveWaiterCall}
        onUpdateReservationStatus={data.updateReservationStatus}
        onSaveMenuItem={data.saveMenuItem}
        onDeleteMenuItem={data.deleteMenuItem}
        onSaveSettings={data.saveSettings}
      />
    );
  }

  return (
    <CustomerExperience
      session={session}
      menuItems={data.menuItems}
      orders={data.orders}
      waiterCalls={data.waiterCalls}
      reservations={data.reservations}
      settings={data.settings}
      tableNumber={tableNumber}
      onChangeTable={handleChangeTable}
      darkMode={darkMode}
      onToggleDarkMode={() => setDarkMode((d) => !d)}
      isOffline={data.isOffline}
      onLogout={handleLogout}
      onSwitchToAdmin={
        session.role === 'administrador' ? () => setAdminViewMode('admin') : undefined
      }
      onCreateOrder={data.createOrder}
      onPayOrder={(order, method) => data.updateOrderStatus(order, 'pago', method)}
      onCreateWaiterCall={data.createWaiterCall}
      onCreateReservation={data.createReservation}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MenueAppShell />
    </ErrorBoundary>
  );
}
