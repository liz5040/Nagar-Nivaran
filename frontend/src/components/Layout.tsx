import type { View } from '../App';

interface LayoutProps {
  view: View;
  setView: (v: View) => void;
  isOnline: boolean;
  children: React.ReactNode;
}

const NAV: { id: View; icon: string; label: string }[] = [
  { id: 'home',       icon: '🏠', label: 'Home' },
  { id: 'report',     icon: '📋', label: 'File Report' },
  { id: 'my-reports', icon: '🗂️', label: 'My Reports' },
  { id: 'hotspots',   icon: '🗺️', label: 'GIS Hotspots' },
];

const PAGE_TITLE: Record<View, string> = {
  'home':       'Home',
  'report':     'File Civic Report',
  'my-reports': 'My Reports',
  'hotspots':   'Spatial Hotspots (PostGIS :8003)',
};

export default function Layout({ view, setView, isOnline, children }: LayoutProps) {
  return (
    <div className="app-shell">
      {/* ──── Desktop Sidebar ──── */}
      <aside className="sidebar">
        {/* Logo */}
        <div className="sidebar-logo">
          <div className="logo-icon" style={{
            background: 'linear-gradient(135deg, #2563EB, #06B6D4)',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.2rem',
            borderRadius: '10px',
            width: 36,
            height: 36,
            fontWeight: 800,
          }}>
            🏛️
          </div>
          <div className="logo-text">
            <div className="logo-name" style={{ fontSize: '1rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
              Nagar Nivaran
            </div>
            <div className="logo-tagline" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
              AI Civic Monitoring
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="sidebar-nav">
          <div className="nav-section-label">Citizen App</div>
          {NAV.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${view === item.id ? 'active' : ''}`}
              onClick={() => setView(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        {/* Footer */}
        <div className="sidebar-footer">
          <div className="online-status">
            <div className={`status-dot ${isOnline ? 'online' : 'offline'}`} />
            <div>
              <div style={{ fontWeight: 600, color: isOnline ? 'var(--success)' : 'var(--warning)', fontSize: '0.78rem' }}>
                {isOnline ? 'Connected' : 'Offline Mode'}
              </div>
              <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                {isOnline ? 'CV & GIS Engines Active' : 'Offline queue will auto-sync'}
              </div>
            </div>
          </div>
          <div style={{ marginTop: 10, padding: '0 4px', fontSize: '0.62rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
            Nagar Nivaran Engine<br />
            YOLO11 CV (8001) · PostGIS (8003)
          </div>
        </div>
      </aside>

      {/* ──── Main ──── */}
      <div className="main-content">
        {/* Desktop header */}
        <header className="main-header">
          <div className="breadcrumb">
            <span style={{ color: 'var(--text-muted)' }}>Nagar Nivaran</span>
            <span className="breadcrumb-sep">/</span>
            <span className="breadcrumb-current">{PAGE_TITLE[view]}</span>
          </div>
          <div className="header-actions">
            <span className={`badge-online ${isOnline ? 'on' : 'off'}`}>
              <span style={{ fontSize: '0.55rem' }}>●</span>
              {isOnline ? 'Online' : 'Offline'}
            </span>
            {view !== 'report' && (
              <button className="btn btn-primary btn-sm" onClick={() => setView('report')}>
                + File Report
              </button>
            )}
          </div>
        </header>

        {/* Scrollable page body */}
        <main className="page-body">
          {children}
        </main>

        {/* ──── Mobile Bottom Navigation ──── */}
        <nav className="mobile-bottom-nav">
          {NAV.map((item) => (
            <button
              key={item.id}
              className={`mobile-nav-btn ${view === item.id ? 'active' : ''}`}
              onClick={() => setView(item.id)}
            >
              <span className="mobile-nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
