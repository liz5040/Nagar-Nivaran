import type { OfficerUser } from '../types/officer';

export type AuthorityTab = 'inbox' | 'map' | 'work-orders' | 'analytics';

interface AuthorityLayoutProps {
  currentTab: AuthorityTab;
  setTab: (t: AuthorityTab) => void;
  officer: OfficerUser;
  onLogout: () => void;
  onExitToCitizen: () => void;
  children: React.ReactNode;
}

const AUTH_NAV: { id: AuthorityTab; icon: string; label: string; badgeCount?: number }[] = [
  { id: 'inbox',       icon: '📥', label: 'Grievance Inbox' },
  { id: 'map',         icon: '🗺️', label: 'Spatial Ward Map' },
  { id: 'work-orders', icon: '📋', label: 'Work Orders' },
  { id: 'analytics',   icon: '📊', label: 'Analytics & SLA' },
];

const TAB_TITLE: Record<AuthorityTab, string> = {
  'inbox':       'Grievance Inbox & Triage Queue',
  'map':         'GIS Spatial Heatmap & PostGIS Clusters (:8003)',
  'work-orders': 'Work Orders & Field Repair Dispatches',
  'analytics':   'Statutory Governance Analytics & Performance',
};

export default function AuthorityLayout({
  currentTab,
  setTab,
  officer,
  onLogout,
  onExitToCitizen,
  children,
}: AuthorityLayoutProps) {
  return (
    <div style={{
      display: 'flex',
      minHeight: '100vh',
      background: '#0B1120',
      color: '#F8FAFC',
      fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
    }}>
      {/* ──── Dedicated Authority Sidebar (NO citizen menu) ──── */}
      <aside style={{
        width: 270,
        background: '#0F172A',
        borderRight: '1px solid rgba(255,255,255,0.08)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        flexShrink: 0,
        zIndex: 50,
      }}>
        <div>
          {/* Official Gov Header */}
          <div style={{
            padding: '24px 20px',
            borderBottom: '1px solid rgba(255,255,255,0.06)',
            background: 'linear-gradient(180deg, rgba(30, 41, 59, 0.6) 0%, rgba(15, 23, 42, 0) 100%)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: 'linear-gradient(135deg, #F59E0B, #D97706)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.4rem',
                boxShadow: '0 8px 16px rgba(217,119,6,0.3)',
              }}>
                🏛️
              </div>
              <div>
                <div style={{
                  fontSize: '0.62rem',
                  fontWeight: 700,
                  color: '#FBBF24',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                }}>
                  Official Portal
                </div>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: '#fff', letterSpacing: '-0.02em' }}>
                  Nagar Nivaran
                </div>
              </div>
            </div>

            <div style={{
              marginTop: 14,
              padding: '8px 10px',
              borderRadius: 8,
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.08)',
              fontSize: '0.72rem',
              color: '#94A3B8',
              lineHeight: 1.4,
            }}>
              <span style={{ color: '#E2E8F0', fontWeight: 600 }}>{officer.localBody}</span><br />
              {officer.departmentName}
            </div>
          </div>

          {/* Dedicated Navigation Items */}
          <div style={{ padding: '16px 12px' }}>
            <div style={{
              fontSize: '0.66rem',
              fontWeight: 700,
              color: '#64748B',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              padding: '0 8px 10px',
            }}>
              Department Workstation
            </div>

            <nav style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {AUTH_NAV.map((item) => {
                const isActive = currentTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setTab(item.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      width: '100%',
                      padding: '11px 14px',
                      borderRadius: 10,
                      border: '1px solid',
                      borderColor: isActive ? 'rgba(59, 130, 246, 0.4)' : 'transparent',
                      background: isActive ? 'linear-gradient(90deg, rgba(37, 99, 235, 0.2) 0%, rgba(37, 99, 235, 0.05) 100%)' : 'transparent',
                      color: isActive ? '#60A5FA' : '#94A3B8',
                      fontWeight: isActive ? 700 : 500,
                      fontSize: '0.86rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.15s ease',
                    }}
                    onMouseEnter={(e) => {
                      if (!isActive) {
                        e.currentTarget.style.background = 'rgba(255,255,255,0.04)';
                        e.currentTarget.style.color = '#E2E8F0';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isActive) {
                        e.currentTarget.style.background = 'transparent';
                        e.currentTarget.style.color = '#94A3B8';
                      }
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontSize: '1.1rem' }}>{item.icon}</span>
                      <span>{item.label}</span>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Sidebar Bottom: Officer Card & Exit to Citizen */}
        <div style={{
          padding: '16px',
          borderTop: '1px solid rgba(255,255,255,0.06)',
          background: 'rgba(15, 23, 42, 0.8)',
        }}>
          {/* Officer Profile Badge */}
          <div style={{
            padding: '12px',
            borderRadius: 12,
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.08)',
            marginBottom: 12,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 34,
                height: 34,
                borderRadius: 8,
                background: officer.avatarColor,
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.8rem',
                fontWeight: 800,
                flexShrink: 0,
              }}>
                {officer.department}
              </div>
              <div style={{ overflow: 'hidden' }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#fff', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                  {officer.name}
                </div>
                <div style={{ fontSize: '0.68rem', color: '#94A3B8' }}>
                  {officer.designation}
                </div>
              </div>
            </div>
            <div style={{
              marginTop: 8,
              fontSize: '0.66rem',
              color: '#38BDF8',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}>
              <span>🛡️</span> {officer.jurisdictionScope.slice(0, 32)}...
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={onLogout}
              style={{
                flex: 1,
                padding: '8px 10px',
                borderRadius: 8,
                background: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                color: '#FCA5A5',
                fontSize: '0.74rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Sign Out
            </button>
            <button
              onClick={onExitToCitizen}
              style={{
                flex: 1,
                padding: '8px 10px',
                borderRadius: 8,
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.12)',
                color: '#CBD5E1',
                fontSize: '0.74rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Citizen App →
            </button>
          </div>
        </div>
      </aside>

      {/* ──── Main Content Area (Official Workspace) ──── */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
        {/* Authority Header */}
        <header style={{
          height: 64,
          background: '#0F172A',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          padding: '0 28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: '0.78rem', color: '#64748B' }}>Authority Portal</span>
            <span style={{ color: '#475569' }}>/</span>
            <h2 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, color: '#E2E8F0' }}>
              {TAB_TITLE[currentTab]}
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 10px',
              borderRadius: 20,
              background: 'rgba(34, 197, 94, 0.12)',
              border: '1px solid rgba(34, 197, 94, 0.25)',
              fontSize: '0.72rem',
              fontWeight: 700,
              color: '#86EFAC',
            }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#22C55E' }} />
              Live Statutory Dispatch Active
            </span>
          </div>
        </header>

        {/* Scrollable Workspace Body */}
        <main style={{ flex: 1, overflowY: 'auto', padding: '24px 28px' }}>
          {children}
        </main>
      </div>
    </div>
  );
}
