import { useState, useEffect } from 'react';
import Layout from './components/Layout';
import HomePage from './components/HomePage';
import ReportFormPage from './components/ReportFormPage';
import MyReportsPage from './components/MyReportsPage';
import HotspotsMapPage from './components/HotspotsMapPage';
import AuthorityLoginPage from './components/AuthorityLoginPage';
import AuthorityDashboardPage from './components/AuthorityDashboardPage';
import PortalGatewayPage from './components/PortalGatewayPage';
import CitizenLoginPage from './components/CitizenLoginPage';
import AboutPage from './components/AboutPage';
import HowItWorksPage from './components/HowItWorksPage';
import FAQsPage from './components/FAQsPage';
import ContactPage from './components/ContactPage';
import { syncQueuedReports, recoverStuckSyncs } from './lib/offlineQueue';
import { getCurrentOfficer } from './lib/authService';
import { getCurrentCitizen, seedResolvedDemoReport } from './lib/citizenAuthService';
import type { OfficerUser } from './types/officer';
import type { CitizenUser } from './types/citizen';

export type View =
  | 'gateway'
  | 'home'
  | 'report'
  | 'my-reports'
  | 'hotspots'
  | 'citizen-login'
  | 'authority-login'
  | 'authority-dashboard'
  | 'about'
  | 'how-it-works'
  | 'faqs'
  | 'contact';

function App() {
  const [view, setView] = useState<View>('gateway');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [officer, setOfficer] = useState<OfficerUser | null>(() => getCurrentOfficer());
  const [citizen, setCitizen] = useState<CitizenUser | null>(() => getCurrentCitizen());
  const [_gatewaySection, setGatewaySection] = useState<string>('home');

  useEffect(() => {
    recoverStuckSyncs();

    // Ensure demo resolved report exists for resolution verification testing
    if (citizen) {
      seedResolvedDemoReport(citizen);
    }

    const on = () => {
      setIsOnline(true);
      syncQueuedReports();
    };
    const off = () => setIsOnline(false);

    window.addEventListener('online', on);
    window.addEventListener('offline', off);

    const handleOfficerAuthChange = (e: any) => {
      setOfficer(e.detail || null);
    };
    window.addEventListener('nn:officer-auth-changed', handleOfficerAuthChange);

    const handleCitizenAuthChange = (e: any) => {
      setCitizen(e.detail || null);
    };
    window.addEventListener('nn:citizen-auth-changed', handleCitizenAuthChange);

    // Initial background sync if online
    if (navigator.onLine) {
      syncQueuedReports();
    }

    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      window.removeEventListener('nn:officer-auth-changed', handleOfficerAuthChange);
      window.removeEventListener('nn:citizen-auth-changed', handleCitizenAuthChange);
    };
  }, [citizen]);

  // ──── 1. Full-Screen Gateway Entry ────
  if (view === 'gateway') {
    return <PortalGatewayPage setView={setView} officer={officer} citizen={citizen} isOnline={isOnline} />;
  }

  // ──── 2. About Page ────
  if (view === 'about') {
    return <AboutPage setView={setView} setGatewaySection={setGatewaySection} />;
  }

  // ──── 3. How It Works Page ────
  if (view === 'how-it-works') {
    return <HowItWorksPage setView={setView} setGatewaySection={setGatewaySection} />;
  }

  // ──── 4. FAQs Page ────
  if (view === 'faqs') {
    return <FAQsPage setView={setView} setGatewaySection={setGatewaySection} />;
  }

  // ──── 5. Contact Page ────
  if (view === 'contact') {
    return <ContactPage setView={setView} setGatewaySection={setGatewaySection} />;
  }

  // ──── 6. Official Authority Login ────
  if (view === 'authority-login') {
    return <AuthorityLoginPage setView={setView} onLoginSuccess={(off) => setOfficer(off)} />;
  }

  // ──── 7. Dedicated Authority Dashboard ────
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

  // ──── 8. Citizen Login / Register Page ────
  if (view === 'citizen-login') {
    return <CitizenLoginPage setView={setView} onLoginSuccess={(c) => setCitizen(c)} />;
  }

  // ──── 9. Public Citizen PWA App (Citizen Layout & Menus) ────
  return (
    <Layout view={view} setView={setView} isOnline={isOnline} citizen={citizen} setCitizen={setCitizen}>
      <div key={view} className="view-wrapper">
        {view === 'home'       && <HomePage setView={setView} isOnline={isOnline} citizen={citizen} />}
        {view === 'report'     && <ReportFormPage setView={setView} citizen={citizen} />}
        {view === 'my-reports' && <MyReportsPage setView={setView} citizen={citizen} />}
        {view === 'hotspots'   && <HotspotsMapPage setView={setView} />}
      </div>
    </Layout>
  );
}

export default App;