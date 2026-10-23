import { useState } from 'react';
import type { OfficerUser } from '../types/officer';

export type AuthorityTab = 'inbox' | 'map' | 'work-orders' | 'analytics' | 'admin';

interface AuthorityLayoutProps {
  currentTab: AuthorityTab;
  setTab: (t: AuthorityTab) => void;
  officer: OfficerUser;
  onLogout: () => void;
  onExitToCitizen: () => void;
  children: React.ReactNode;
  tabs?: AuthorityTab[];
}

const AUTH_NAV: { id: AuthorityTab; icon: string; label: string; badge?: string }[] = [
  { id: 'inbox',       icon: '📥', label: 'Grievance Inbox' },
  { id: 'map',         icon: '🗺️', label: 'Spatial Ward Map' },
  { id: 'work-orders', icon: '📋', label: 'Work Orders' },
  { id: 'analytics',   icon: '📊', label: 'Governance Analytics' },
];

const TAB_META: Record<string, { title: string; subtitle: string }> = {
  'inbox':       { title: 'Grievance Inbox & Triage Queue', subtitle: 'Review verified complaints, dispatch field work orders & track resolution' },
  'map':         { title: 'Spatial Ward Map & Hotspots', subtitle: 'GIS territorial clustering and defect concentration across local body wards' },
  'work-orders': { title: 'Work Orders & Field Maintenance', subtitle: 'Track contractor assignments, scheduled repair dates and execution evidence' },
  'analytics':   { title: 'Statutory Governance Analytics', subtitle: 'SLA turnaround compliance, department metrics and resolution benchmarks' },
  'admin':       { title: 'Arbitration & Department Oversight', subtitle: 'Inter-departmental dispute resolution and municipal supervision' },
};

export default function AuthorityLayout({
  currentTab,
  setTab,
  officer,
  onLogout,
  onExitToCitizen,
  children,
  tabs,
}: AuthorityLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);

  const activeTabs = tabs ?? AUTH_NAV.map((n) => n.id);
  const meta = TAB_META[currentTab] || { title: 'Authority Dashboard', subtitle: officer.departmentName };

  return (
    <div
      style={{
        display: 'flex',
        minHeight: '100vh',
        background: '#F4F8FC',
        color: '#1E293B',
        fontFamily: "'Inter','Outfit',system-ui,-apple-system,sans-serif",
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Outfit:wght@600;700;800;900&display=swap');
        *,*::before,*::after { box-sizing: border-box; margin: 0; padding: 0; }

        .al-sidebar {
          width: 248px; min-width: 248px; background: #FFFFFF;
          border-right: 1px solid #DCE6F2;
          display: flex; flex-direction: column; position: fixed; top: 0; left: 0; bottom: 0;
          z-index: 50; transition: transform .25s ease;
        }

        .al-sidebar-logo {
          padding: 16px 18px; border-bottom: 1px solid #EBF1F8;
          display: flex; align-items: center; gap: 10px; cursor: pointer;
        }
        .al-logo-icon {
          width: 38px; height: 38px; border-radius: 10px;
          background: linear-gradient(135deg, #0D2B55 0%, #1565C0 100%);
          display: flex; align-items: center; justify-content: center; font-size: 1.25rem;
          box-shadow: 0 4px 10px rgba(13,43,85,.18); flex-shrink: 0; color: #fff;
        }

        .al-nav-section {
          padding: 16px 16px 6px; font-size: .65rem; font-weight: 800;
          text-transform: uppercase; letter-spacing: .08em; color: #94A3B8;
        }

        .al-nav-item {
          display: flex; align-items: center; gap: 10px;
          padding: 10px 14px; margin: 2px 8px; border-radius: 9px;
          font-size: .84rem; font-weight: 500; color: #475569; cursor: pointer;
          border: none; background: transparent; width: calc(100% - 16px); text-align: left;
          transition: all .15s ease; position: relative;
        }
        .al-nav-item:hover { background: #F1F6FD; color: #1565C0; }
        .al-nav-item.active {
          background: #EEF4FF; color: #1565C0; font-weight: 700;
        }
        .al-nav-item.active::before {
          content: ''; position: absolute; left: -8px; top: 50%; transform: translateY(-50%);
          width: 3.5px; height: 24px; border-radius: 0 3px 3px 0; background: #1565C0;
        }

        /* Top Header */
        .al-header {
          position: fixed; top: 0; left: 248px; right: 0; height: 64px; z-index: 40;
          background: #FFFFFF; border-bottom: 1px solid #DCE6F2;
          display: flex; align-items: center; justify-content: space-between;
          padding: 0 28px; box-shadow: 0 1px 6px rgba(0,0,0,.03);
        }

        .al-main {
          margin-left: 248px; margin-top: 64px; flex: 1; min-height: calc(100vh - 64px);
          overflow-y: auto; padding: 24px 28px;
        }

        .al-user-btn {
          display: flex; align-items: center; gap: 10px; cursor: pointer;
          padding: 5px 12px 5px 6px; border-radius: 50px; border: 1.5px solid #DCE6F2;
          background: #F8FAFC; transition: all .15s ease;
        }
        .al-user-btn:hover { background: #EEF4FF; border-color: #BFDBFE; }

        .al-badge {
          display: inline-flex; align-items: center; gap: 5px;
          padding: 3px 9px; border-radius: 20px; font-size: .72rem; font-weight: 700;
        }

        @media(max-width: 900px) {
          .al-sidebar { transform: translateX(-100%); }
          .al-sidebar.open { transform: translateX(0); }
          .al-header { left: 0; padding: 0 16px; }
          .al-main { margin-left: 0; padding: 16px; }
        }
      `}</style>

      {/* ──── Left Sidebar (Clean White & Navy Identity) ──── */}
      <aside className={`al-sidebar${mobileMenuOpen ? ' open' : ''}`}>
        {/* Brand Header */}
        <div className="al-sidebar-logo" onClick={() => onExitToCitizen()}>
          <div className="al-logo-icon">🏛️</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '.88rem', fontWeight: 900, color: '#0D2B55', lineHeight: 1.1, fontFamily: "'Outfit',sans-serif" }}>
              Nagar Nivaran
            </div>
            <div style={{ fontSize: '.64rem', color: '#64748B', fontWeight: 600 }}>
              Authority Portal • Kerala LSGD
            </div>
          </div>
        </div>

        {/* Officer Scope Card */}
        <div style={{ padding: '12px 14px 6px' }}>
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              background: '#F0F5FF',
              border: '1px solid #D6E4FA',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span
                style={{
                  fontSize: '.62rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  color: '#1565C0',
                  letterSpacing: '.06em',
                }}
              >
                {officer.department} Division
              </span>
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: '#16A34A',
                  display: 'inline-block',
                }}
              />
            </div>
            <div style={{ fontSize: '.78rem', fontWeight: 700, color: '#0D2B55', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {officer.localBody}
            </div>
            <div style={{ fontSize: '.68rem', color: '#64748B' }}>
              {officer.wardAssigned ? String(officer.wardAssigned) : officer.district}
            </div>
          </div>
        </div>

        {/* Navigation List */}
        <div className="al-nav-section">Municipal Workstation</div>
        <nav style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
          {activeTabs.map((tabId) => {
            const item = AUTH_NAV.find((nav) => nav.id === tabId) || {
              id: tabId,
              icon: '🛡️',
              label: tabId === 'admin' ? 'Admin & Supervision' : tabId,
            };
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                className={`al-nav-item${isActive ? ' active' : ''}`}
                onClick={() => {
                  setTab(item.id);
                  setMobileMenuOpen(false);
                }}
              >
                <span style={{ fontSize: '1.05rem', width: 22, textAlign: 'center' }}>{item.icon}</span>
                <span style={{ flex: 1 }}>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Bottom: Quick Portal Switcher & Version */}
        <div
          style={{
            padding: '14px 16px',
            borderTop: '1px solid #EBF1F8',
            background: '#FAFCFE',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <button
            onClick={onExitToCitizen}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              width: '100%',
              padding: '8px 12px',
              borderRadius: 8,
              background: '#FFFFFF',
              border: '1.5px solid #CBD5E1',
              color: '#334155',
              fontSize: '.76rem',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all .15s',
            }}
          >
            <span>👤</span>
            <span>Switch to Citizen Portal</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '.65rem', color: '#94A3B8', marginTop: 2 }}>
            <span>LSGD Portal v2.4</span>
            <span>Govt of Kerala</span>
          </div>
        </div>
      </aside>

      {/* ──── Top White Header ──── */}
      <header className="al-header">
        {/* Left: Breadcrumbs & Mobile Trigger */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            style={{
              display: 'none',
              background: 'transparent',
              border: '1px solid #DCE6F2',
              borderRadius: 6,
              padding: '6px 10px',
              fontSize: '1rem',
              cursor: 'pointer',
            }}
          >
            ☰
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: '.78rem', color: '#64748B', fontWeight: 600 }}>Authority</span>
            <span style={{ color: '#CBD5E1', fontSize: '.75rem' }}>/</span>
            <h1 style={{ fontSize: '.96rem', fontWeight: 800, color: '#0D2B55', margin: 0, fontFamily: "'Outfit',sans-serif" }}>
              {meta.title}
            </h1>
          </div>
        </div>

        {/* Right Header Status & Officer Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, position: 'relative' }}>
          {/* Live System Indicator */}
          <div
            className="al-badge"
            style={{
              background: '#ECFDF5',
              border: '1px solid #A7F3D0',
              color: '#15803D',
            }}
          >
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#22C55E' }} />
            <span>Official Dispatch Active</span>
          </div>

          {/* Officer Profile Badge & Dropdown */}
          <div className="al-user-btn" onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: '50%',
                background: officer.avatarColor || '#1565C0',
                color: '#fff',
                fontSize: '.76rem',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {officer.department}
            </div>

            <div style={{ textAlign: 'left', lineHeight: 1.2 }}>
              <div style={{ fontSize: '.8rem', fontWeight: 700, color: '#0D2B55', display: 'flex', alignItems: 'center', gap: 6 }}>
                <span>{officer.name}</span>
                <span style={{ fontSize: '.6rem', color: '#94A3B8' }}>▼</span>
              </div>
              <div style={{ fontSize: '.66rem', color: '#64748B' }}>
                {officer.designation}
              </div>
            </div>
          </div>

          {/* Profile Dropdown Popover */}
          {profileDropdownOpen && (
            <div
              style={{
                position: 'absolute',
                top: 52,
                right: 0,
                width: 280,
                background: '#FFFFFF',
                borderRadius: 12,
                border: '1.5px solid #DCE6F2',
                boxShadow: '0 10px 25px rgba(13,43,85,.12)',
                padding: '16px',
                zIndex: 100,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingBottom: 12, borderBottom: '1px solid #EBF1F8' }}>
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 8,
                    background: officer.avatarColor || '#1565C0',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    fontSize: '.88rem',
                  }}
                >
                  {officer.department}
                </div>
                <div style={{ overflow: 'hidden' }}>
                  <div style={{ fontSize: '.86rem', fontWeight: 800, color: '#0D2B55', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {officer.name}
                  </div>
                  <div style={{ fontSize: '.7rem', color: '#64748B' }}>{officer.email}</div>
                </div>
              </div>

              <div style={{ padding: '10px 0', fontSize: '.74rem', color: '#475569', display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div><strong>Role:</strong> {officer.designation}</div>
                <div><strong>Department:</strong> {officer.departmentName}</div>
                <div><strong>Jurisdiction:</strong> {officer.localBody}</div>
                <div style={{ fontSize: '.68rem', color: '#1565C0', background: '#F0F5FF', padding: '4px 8px', borderRadius: 6, marginTop: 4 }}>
                  🛡️ {officer.jurisdictionScope}
                </div>
              </div>

              <div style={{ borderTop: '1px solid #EBF1F8', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <button
                  onClick={() => { setProfileDropdownOpen(false); onExitToCitizen(); }}
                  style={{
                    border: 'none', background: '#F1F6FD', color: '#1565C0',
                    padding: '8px 12px', borderRadius: 6, fontSize: '.76rem',
                    fontWeight: 700, cursor: 'pointer', textAlign: 'left',
                  }}
                >
                  ← Return to Citizen Dashboard
                </button>
                <button
                  onClick={() => { setProfileDropdownOpen(false); onLogout(); }}
                  style={{
                    border: 'none', background: '#FEF2F2', color: '#DC2626',
                    padding: '8px 12px', borderRadius: 6, fontSize: '.76rem',
                    fontWeight: 700, cursor: 'pointer', textAlign: 'left',
                  }}
                >
                  🚪 Sign Out of Official Session
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* ──── Main Content Area (Light Executive Workstation) ──── */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <main className="al-main">
          {children}
        </main>
      </div>
    </div>
  );
}
