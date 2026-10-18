import { useState, useEffect } from 'react';
import Layout from './components/Layout';
import HomePage from './components/HomePage';
import ReportFormPage from './components/ReportFormPage';
import MyReportsPage from './components/MyReportsPage';
import HotspotsMapPage from './components/HotspotsMapPage';
import { syncQueuedReports, recoverStuckSyncs } from './lib/offlineQueue';

export type View = 'home' | 'report' | 'my-reports' | 'hotspots';

function App() {
  const [view, setView] = useState<View>('home');
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    recoverStuckSyncs();

    const on = () => {
      setIsOnline(true);
      syncQueuedReports();
    };
    const off = () => setIsOnline(false);

    window.addEventListener('online', on);
    window.addEventListener('offline', off);

    // Initial background sync if online
    if (navigator.onLine) {
      syncQueuedReports();
    }

    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  return (
    <Layout view={view} setView={setView} isOnline={isOnline}>
      <div key={view} className="view-wrapper">
        {view === 'home'       && <HomePage        setView={setView} isOnline={isOnline} />}
        {view === 'report'     && <ReportFormPage  setView={setView} />}
        {view === 'my-reports' && <MyReportsPage   setView={setView} />}
        {view === 'hotspots'   && <HotspotsMapPage setView={setView} />}
      </div>
    </Layout>
  );
}

export default App;