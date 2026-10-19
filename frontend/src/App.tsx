import { useState, useEffect } from 'react';
import Layout from './components/Layout';
import HomePage from './components/HomePage';
import ReportFormPage from './components/ReportFormPage';
import MyReportsPage from './components/MyReportsPage';
import HotspotsMapPage from './components/HotspotsMapPage';
import AuthorityLoginPage from './components/AuthorityLoginPage';
import AuthorityDashboardPage from './components/AuthorityDashboardPage';
import PortalGatewayPage from './components/PortalGatewayPage';
import { syncQueuedReports, recoverStuckSyncs } from './lib/offlineQueue';
import { getCurrentOfficer } from './lib/authService';
import type { OfficerUser } from './types/officer';

export type View =
  | 'gateway'
  | 'home'
  | 'report'
  | 'my-reports'
  | 'hotspots'
  | 'authority-login'
  | 'authority-dashboard';

function App() {
  const [view, setView] = useState<View>('gateway');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [officer, setOfficer] = useState<OfficerUser | null>(() => getCurrentOfficer());

  useEffect(() => {
    recoverStuckSyncs();

    const on = () => {
      setIsOnline(true);
      syncQueuedReports();
    };
    const off = () => setIsOnline(false);

    window.addEventListener('online', on);
    window.addEventListener('offline', off);

    const handleAuthChange = (e: any) => {
      setOfficer(e.detail || null);
    };
    window.addEventListener('nn:officer-auth-changed', handleAuthChange);

    // Initial background sync if online
    if (navigator.onLine) {
      syncQueuedReports();
    }

    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      window.removeEventListener('nn:officer-auth-changed', handleAuthChange);
    };
  }, []);

  // ──── 1. Full-Screen Gateway Entry ────
  if (view === 'gateway') {
    return <PortalGatewayPage setView={setView} officer={officer} isOnline={isOnline} />;
  }

  // ──── 2. Official Authority Login (Independent Official View) ────
  if (view === 'authority-login') {
    return <AuthorityLoginPage setView={setView} onLoginSuccess={(off) => setOfficer(off)} />;
  }

  // ──── 3. Dedicated Authority Dashboard (NO Citizen Menu, Isolated AuthorityLayout) ────
  if (view === 'authority-dashboard') {
    if (officer) {
      return (
        <AuthorityDashboardPage
          officer={officer}
          setView={setView}
          onLogout={() => {
            setOfficer(null);
            setView('authority-login');
          }}
        />
      );
    }
    return <AuthorityLoginPage setView={setView} onLoginSuccess={(off) => setOfficer(off)} />;
  }

  // ──── 4. Public Citizen PWA App (Citizen Layout & Menus) ────
  return (
    <Layout view={view} setView={setView} isOnline={isOnline} officer={officer}>
      <div key={view} className="view-wrapper">
        {view === 'home'       && <HomePage setView={setView} isOnline={isOnline} />}
        {view === 'report'     && <ReportFormPage setView={setView} />}
        {view === 'my-reports' && <MyReportsPage setView={setView} />}
        {view === 'hotspots'   && <HotspotsMapPage setView={setView} />}
      </div>
    </Layout>
  );
}

export default App;