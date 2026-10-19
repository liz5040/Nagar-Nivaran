import type { View } from '../App';
import type { OfficerUser } from '../types/officer';

interface LayoutProps {
  view: View;
  setView: (v: View) => void;
  isOnline: boolean;
  officer: OfficerUser | null;
  children: React.ReactNode;
}

const NAV: { id: View; icon: string; label: string }[] = [
  { id: 'home',       icon: '🏠', label: 'Home' },
  { id: 'report',     icon: '📋', label: 'File Report' },
  { id: 'my-reports', icon: '🗂️', label: 'My Reports' },
  { id: 'hotspots',   icon: '🗺️', label: 'GIS Hotspots' },
];

const PAGE_TITLE: Record<View, string> = {
  'gateway':             'Portal Gateway',
  'home':                'Home',
  'report':              'File Civic Report',
  'my-reports':          'My Reports',
  'hotspots':            'Spatial Hotspots (PostGIS :8003)',
  'authority-login':     'Authority Portal Login',
  'authority-dashboard': 'Municipal & Line Dept Dashboard',
};

export default function Layout({ view, setView, isOnline, officer, children }: LayoutProps) {
  return (
    <div className="app-shell">
      {/* ──── Desktop Sidebar ──── */}
      <aside className="sidebar">
        {/* Logo */}
        <div className="sidebar-logo" onClick={() => setView('gateway')} style={{ cursor: 'pointer' }} title="Return to Portal Gateway">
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
              AI Civic Governance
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

          <div className="nav-section-label" style={{ marginTop: 20 }}>Government / Authorities</div>
          <button
            className={`nav-item ${view === 'authority-dashboard' || view === 'authority-login' ? 'active' : ''}`}
            onClick={() => setView(officer ? 'authority-dashboard' : 'authority-login')}
            style={officer ? { borderColor: 'rgba(37,99,235,0.3)', background: 'rgba(37,99,235,0.06)' } : {}}
          >
            <span className="nav-icon">⚖️</span>
            {officer ? `${officer.department} Workspace` : 'Authority Login'}
          </button>

          <div className="nav-section-label" style={{ marginTop: 20 }}>Gateway</div>
          <button
            className="nav-item"
            onClick={() => setView('gateway')}
            style={{ color: 'var(--text-muted)' }}
          >
            <span className="nav-icon">🌐</span>
            Switch Portal
          </button>
        </nav>

        {/* Footer */}
        <div className="sidebar-footer">
          {officer ? (
            <div style={{
              padding: '10px',
              borderRadius: 10,
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.08)',
              marginBottom: 10,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{
                  width: 24,
                  height: 24,
                  borderRadius: 6,
                  background: officer.avatarColor,
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.65rem',
                  fontWeight: 800,
                }}>
                  {officer.department}
                </div>
                <div style={{ overflow: 'hidden' }}>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                    {officer.name}
                  </div>
                  <div style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>
                    {officer.designation}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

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
          <div style={{ marginTop: 8, padding: '0 4px', fontSize: '0.62rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
            YOLO11 CV (8001) · PostGIS (8003) · RAG (8000)
          </div>
        </div>
      </aside>

      {/* ──── Main ──── */}
      <div className="main-content">
        {/* Desktop header */}
        <header className="main-header">
          <div className="breadcrumb">
            <span
              onClick={() => setView('gateway')}
              style={{ color: 'var(--text-muted)', cursor: 'pointer' }}
              title="Return to Gateway"
            >
              Nagar Nivaran
            </span>
            <span className="breadcrumb-sep">/</span>
            <span className="breadcrumb-current">{PAGE_TITLE[view]}</span>
          </div>
          <div className="header-actions">
            {officer && (
              <span style={{
                background: '#EFF6FF',
                border: '1px solid #BFDBFE',
                color: '#1E40AF',
                padding: '4px 10px',
                borderRadius: 8,
                fontSize: '0.76rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}>
                <span>🏛️</span> {officer.department}: {officer.name}
              </span>
            )}
            <span className={`badge-online ${isOnline ? 'on' : 'off'}`}>
              <span style={{ fontSize: '0.55rem' }}>●</span>
              {isOnline ? 'Online' : 'Offline'}
            </span>
            {view !== 'report' && view !== 'authority-dashboard' && (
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
          <button
            className={`mobile-nav-btn ${view === 'authority-dashboard' || view === 'authority-login' ? 'active' : ''}`}
            onClick={() => setView(officer ? 'authority-dashboard' : 'authority-login')}
          >
            <span className="mobile-nav-icon">⚖️</span>
            <span>{officer ? officer.department : 'Authority'}</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
