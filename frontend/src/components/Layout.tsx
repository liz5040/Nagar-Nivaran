import { useState, useEffect } from 'react';
import type { View } from '../App';
import type { CitizenUser } from '../types/citizen';
import { logoutCitizen } from '../lib/citizenAuthService';
import {
  getUnreadCount,
  clearUnread,
  detectAndNotify,
  type SmsLogEntry,
} from '../lib/notificationService';
import { getAllReports } from '../lib/offlineQueue';

interface LayoutProps {
  view: View;
  setView: (v: View) => void;
  isOnline: boolean;
  citizen: CitizenUser | null;
  setCitizen: (c: CitizenUser | null) => void;
  children: React.ReactNode;
}

export default function Layout({ view, setView, isOnline: _isOnline, citizen, setCitizen, children }: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [unread, setUnread] = useState(getUnreadCount);
  const [activeSms, setActiveSms] = useState<SmsLogEntry | null>(null);

  // ── Effects ──────────────────────────────────────────────────────────────
  useEffect(() => {
    // Sync unread count from storage
    const onUnread = () => setUnread(getUnreadCount());
    window.addEventListener('nn:unread-changed', onUnread);

    // Listen for live SMS delivery events on registered phone
    const onSms = (e: Event) => {
      const customEvent = e as CustomEvent<SmsLogEntry>;
      if (customEvent.detail) {
        setActiveSms(customEvent.detail);
        setTimeout(() => setActiveSms((prev) => (prev?.id === customEvent.detail.id ? null : prev)), 6000);
      }
    };
    window.addEventListener('nn:sms-received', onSms);

    // Poll for status changes every 30 s
    const poll = () => detectAndNotify(getAllReports(), citizen?.phone);
    poll(); // run immediately
    const interval = setInterval(poll, 30_000);

    return () => {
      window.removeEventListener('nn:unread-changed', onUnread);
      window.removeEventListener('nn:sms-received', onSms);
      clearInterval(interval);
    };
  }, [citizen]);

  // Re-run detect on every reports update event
  useEffect(() => {
    const onReportsUpdated = () => detectAndNotify(getAllReports());
    window.addEventListener('nn:reports-updated', onReportsUpdated);
    return () => window.removeEventListener('nn:reports-updated', onReportsUpdated);
  }, []);

  const navItems = [
    {
      id: 'home' as View,
      label: 'Dashboard',
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
      ),
    },
    {
      id: 'report' as View,
      label: 'File a Complaint',
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
          <polyline points="10 9 9 9 8 9" />
        </svg>
      ),
    },
    {
      id: 'my-reports' as View,
      label: 'Track Complaints',
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
      ),
    },
    {
      id: 'hotspots' as View,
      label: 'Civic Hotspots Radar',
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
          <line x1="8" y1="2" x2="8" y2="18" />
          <line x1="16" y1="6" x2="16" y2="22" />
        </svg>
      ),
    },
    {
      id: 'notifications' as any,
      label: 'Notifications',
      badge: unread > 0 ? (unread > 9 ? '9+' : unread) : null,
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
      ),
    },
  ];

  return (
    <div style={{
      display: 'flex',
      minHeight: '100vh',
      background: '#F4F7FA',
      fontFamily: "'Inter','Outfit',system-ui,-apple-system,sans-serif",
      position: 'relative',
      overflowX: 'hidden',
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Outfit:wght@600;700;800;900&display=swap');
        *,*::before,*::after { box-sizing: border-box; margin: 0; padding: 0; }

        /* DEEP NAVY BLUE CITIZEN SIDEBAR */
        .cb-sidebar {
          width: 224px; min-width: 224px; background: #0E2238;
          border-right: 1px solid #1A3450;
          display: flex; flex-direction: column; position: fixed; top: 0; left: 0; bottom: 0; z-index: 50;
          transition: transform .25s ease;
        }

        .cb-sidebar-logo {
          padding: 20px 20px 18px;
          border-bottom: 1px solid rgba(255,255,255,0.07);
          display: flex; align-items: center; gap: 12px; cursor: pointer;
        }

        .cb-nav-list {
          padding: 16px 12px;
          display: flex; flex-direction: column; gap: 6px;
        }

        .cb-nav-item {
          display: flex; align-items: center; gap: 12px;
          padding: 10px 14px; border-radius: 9px;
          font-size: .83rem; font-weight: 500; color: #8EA7C4; cursor: pointer;
          border: none; background: transparent; width: 100%; text-align: left;
          transition: all .16s ease; position: relative;
        }
        .cb-nav-item:hover {
          background: rgba(255,255,255,0.06); color: #FFFFFF;
        }
        .cb-nav-item.active {
          background: #1A426B;
          color: #FFFFFF;
          font-weight: 700;
          box-shadow: 0 4px 12px rgba(10,25,45,0.3);
        }
        .cb-nav-item.active .cb-nav-svg {
          color: #FFFFFF;
        }

        .cb-nav-badge {
          margin-left: auto; min-width: 18px; height: 18px; border-radius: 9px;
          background: #DC2626; color: #fff; font-size: .62rem; font-weight: 800;
          display: flex; align-items: center; justify-content: center; padding: 0 4px;
        }

        /* PALM & KERALA SILHOUETTE IN SIDEBAR FOOTER */
        .cb-sidebar-bottom {
          margin-top: auto; padding: 22px 20px 16px;
          display: flex; flex-direction: column; align-items: flex-start;
          opacity: 0.45; border-top: 1px solid rgba(255,255,255,0.05);
        }

        /* TOP NAVBAR */
        .cb-header {
          position: fixed; top: 0; left: 224px; right: 0; height: 64px; z-index: 40;
          background: #FFFFFF; border-bottom: 1px solid #DCE6EF;
          display: flex; align-items: center; gap: 16px; padding: 0 32px;
          box-shadow: 0 1px 4px rgba(14,34,56,0.03);
        }

        .cb-search-bar {
          flex: 1; max-width: 520px; display: flex; align-items: center; gap: 10px;
          background: #EEF4F8; border: 1px solid transparent; border-radius: 8px;
          padding: 8px 16px; font-size: .83rem; color: #64748B; cursor: text;
          transition: border-color .18s, background .18s;
        }
        .cb-search-bar:focus-within {
          background: #FFFFFF; border-color: #1A426B;
        }
        .cb-search-bar input {
          border: none; outline: none; background: transparent; width: 100%;
          font-size: .83rem; color: #0E2238; font-family: inherit;
        }
        .cb-search-bar input::placeholder {
          color: #7B91A6;
        }

        .cb-header-right {
          margin-left: auto; display: flex; align-items: center; gap: 16px; position: relative;
        }

        .cb-bell-btn {
          position: relative; width: 38px; height: 38px; border-radius: 50%;
          background: #EEF4F8; border: none;
          display: flex; align-items: center; justify-content: center;
          color: #0E2238; cursor: pointer; transition: all .16s ease;
        }
        .cb-bell-btn:hover { background: #E2ECF3; }
        .cb-bell-dot {
          position: absolute; top: 8px; right: 8px;
          width: 8px; height: 8px; border-radius: 50%;
          background: #DC2626; border: 1.5px solid #fff;
        }

        .cb-user-pill {
          display: flex; align-items: center; gap: 10px; cursor: pointer;
          padding: 4px 10px 4px 4px; border-radius: 8px;
          background: transparent; transition: all .15s ease;
        }
        .cb-user-pill:hover { background: #EEF4F8; }
        .cb-user-avatar {
          width: 34px; height: 34px; border-radius: 50%;
          background: #D5E1E8; color: #0E2238; font-size: .82rem; font-weight: 800;
          display: flex; align-items: center; justify-content: center;
        }

        /* User Dropdown */
        .cb-user-menu {
          position: absolute; top: 52px; right: 0; width: 250px; background: #FFFFFF;
          border-radius: 12px; border: 1px solid #DCE6EF;
          box-shadow: 0 12px 36px rgba(14,34,56,0.12);
          padding: 14px; z-index: 100;
        }

        /* MAIN CONTAINER */
        .cb-main {
          margin-left: 224px; margin-top: 64px; flex: 1; min-height: calc(100vh - 64px);
          overflow-y: auto; position: relative;
        }
        .cb-page {
          padding: 24px 32px 40px; max-width: 1260px; margin: 0 auto;
        }

        /* MOBILE */
        @media(max-width: 860px) {
          .cb-sidebar { transform: translateX(-100%); }
          .cb-sidebar.mobile-open { transform: translateX(0); }
          .cb-header { left: 0; padding: 0 16px; }
          .cb-main { margin-left: 0; }
          .cb-page { padding: 16px; }
        }
      `}</style>

      {/* ── Deep Navy Sidebar ── */}
      <aside className={`cb-sidebar${mobileOpen ? ' mobile-open' : ''}`}>
        {/* Brand Logo & Kerala Emblem */}
        <div className="cb-sidebar-logo" onClick={() => setView('gateway')}>
          <svg width="34" height="34" viewBox="0 0 100 100" fill="none" style={{ color: '#FFFFFF', flexShrink: 0 }}>
            <circle cx="50" cy="50" r="46" stroke="currentColor" strokeWidth="2.5" fill="none" opacity="0.8" />
            <circle cx="50" cy="50" r="41" stroke="currentColor" strokeWidth="1" strokeDasharray="2 2" fill="none" opacity="0.6" />
            <circle cx="50" cy="46" r="13" stroke="currentColor" strokeWidth="2" fill="none" />
            <circle cx="50" cy="46" r="3" fill="currentColor" />
            <path d="M22 68 C22 56, 32 48, 38 48 C41 48, 42 52, 42 56 L42 68 C42 71, 38 72, 36 68 L36 64 C33 66, 27 68, 22 68 Z" fill="currentColor" opacity="0.9" />
            <path d="M78 68 C78 56, 68 48, 62 48 C59 48, 58 52, 58 56 L58 68 C58 71, 62 72, 64 68 L64 64 C67 66, 73 68, 78 68 Z" fill="currentColor" opacity="0.9" />
            <path d="M26 73 C38 78, 62 78, 74 73 C72 79, 64 83, 50 83 C36 83, 28 79, 26 73 Z" fill="currentColor" opacity="0.8" />
            <path d="M46 25 L50 18 L54 25 Z" fill="currentColor" />
          </svg>
          <div>
            <div style={{ fontSize: '.94rem', fontWeight: 800, color: '#FFFFFF', lineHeight: 1.15, fontFamily: "'Outfit',sans-serif", letterSpacing: '-0.01em' }}>
              Nagar Nivaran
            </div>
            <div style={{ fontSize: '.6rem', color: '#8EA7C4', fontWeight: 500, lineHeight: 1.25, marginTop: 1 }}>
              Citizen Grievance System
            </div>
            <div style={{ fontSize: '.54rem', color: '#6280A3', fontWeight: 500 }}>
              Government of Kerala
            </div>
          </div>
        </div>

        {/* Five Specified Nav Items: Dashboard, File a Complaint, Track Complaints, Civic Hotspots Radar, Notifications */}
        <nav className="cb-nav-list">
          {navItems.map((item) => {
            const isActive =
              (item.id === 'home' && view === 'home') ||
              (item.id === 'report' && view === 'report') ||
              (item.id === 'my-reports' && view === 'my-reports') ||
              (item.id === 'hotspots' && view === 'hotspots');

            return (
              <button
                key={item.label}
                className={`cb-nav-item${isActive ? ' active' : ''}`}
                onClick={() => {
                  if (item.id === 'notifications') {
                    setView('my-reports');
                    clearUnread();
                  } else {
                    setView(item.id);
                  }
                  setMobileOpen(false);
                }}
              >
                <span className="cb-nav-svg" style={{ display: 'inline-flex', alignItems: 'center' }}>
                  {item.icon}
                </span>
                <span>{item.label}</span>
                {item.badge && <span className="cb-nav-badge">{item.badge}</span>}
              </button>
            );
          })}
        </nav>

        {/* Bottom Kerala Line Art Inscription */}
        <div className="cb-sidebar-bottom">
          <svg width="100" height="42" viewBox="0 0 100 45" fill="none" style={{ color: '#8EA7C4' }}>
            <path d="M12 40 Q16 16 6 6 Q20 8 18 40" stroke="currentColor" strokeWidth="1" fill="none" />
            <path d="M17 40 Q24 14 18 3 Q30 9 22 40" stroke="currentColor" strokeWidth="1" fill="none" />
            <path d="M40 38 C44 34, 68 34, 74 38 C70 40, 46 40, 40 38 Z" fill="currentColor" opacity="0.6" />
            <path d="M46 34 L48 29 L66 29 L68 34 Z" stroke="currentColor" strokeWidth="1" fill="none" />
            <line x1="0" y1="42" x2="100" y2="42" stroke="currentColor" strokeWidth="0.8" strokeDasharray="3 2" />
          </svg>
          <div style={{ fontSize: '.58rem', color: '#8EA7C4', marginTop: 4, fontFamily: "'Inter',sans-serif" }}>
            കേരള സർക്കാർ
          </div>
          <div style={{ fontSize: '.54rem', color: '#6280A3' }}>
            Government of Kerala
          </div>
        </div>
      </aside>

      {/* ── Top Navbar ── */}
      <header className="cb-header">
        {/* Mobile menu toggle */}
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          style={{
            display: 'none',
            background: 'transparent',
            border: 'none',
            fontSize: '1.2rem',
            cursor: 'pointer',
            marginRight: 8,
          }}
        >
          ☰
        </button>

        {/* Global Search Field with light blue-grey pill */}
        <div className="cb-search-bar" onClick={() => {}}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            placeholder="Search complaints, reference number, or keywords..."
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                setView('my-reports');
              }
            }}
          />
        </div>

        {/* Header Right */}
        <div className="cb-header-right">
          {/* Notifications bell */}
          <div
            className="cb-bell-btn"
            title={unread > 0 ? `${unread} unread notifications` : 'Notifications'}
            onClick={() => {
              setView('my-reports');
              clearUnread();
            }}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
            {unread > 0 && <span className="cb-bell-dot" />}
          </div>

          {/* Citizen Profile Pill */}
          <div className="cb-user-pill" onClick={() => setUserMenuOpen(!userMenuOpen)}>
            <div className="cb-user-avatar">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="#0E2238">
                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
              </svg>
            </div>
            <div style={{ textAlign: 'left', lineHeight: 1.25 }}>
              <div style={{ fontSize: '.84rem', fontWeight: 700, color: '#0E2238' }}>
                {citizen ? citizen.name.split(' ')[0].toLowerCase() : 'jovi'}
              </div>
              <div style={{ fontSize: '.66rem', color: '#64748B' }}>
                {citizen ? `${citizen.ward || 'Ward 13'} · ${citizen.district || 'Ernakulam'}` : 'Ward 13 · Ernakulam'}
              </div>
            </div>
          </div>

          {/* Profile Menu Popover */}
          {userMenuOpen && (
            <div className="cb-user-menu">
              {citizen ? (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                    <div style={{
                      width: 36, height: 36, borderRadius: '50%',
                      background: citizen.avatarColor || '#0E2238', color: '#fff',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '.85rem', fontWeight: 800,
                    }}>
                      {citizen.initials || citizen.name.charAt(0)}
                    </div>
                    <div>
                      <div style={{ fontSize: '.86rem', fontWeight: 800, color: '#0E2238' }}>{citizen.name}</div>
                      <div style={{ fontSize: '.7rem', color: '#64748B' }}>{citizen.phone}</div>
                    </div>
                  </div>
                  <div style={{
                    fontSize: '.7rem', color: '#0D7B6C', background: '#E6F4F1',
                    padding: '4px 8px', borderRadius: 6, marginBottom: 10, fontWeight: 700,
                  }}>
                    ✓ Verified Citizen Identity
                  </div>
                  <div style={{ fontSize: '.72rem', color: '#64748B', marginBottom: 12 }}>
                    {citizen.localBody || citizen.district}
                  </div>
                  <div style={{ borderTop: '1px solid #EBF1F6', paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <button
                      onClick={() => { setUserMenuOpen(false); setView('citizen-login'); }}
                      style={{
                        border: 'none', background: '#F4F7FA', padding: '8px 10px',
                        borderRadius: 6, fontSize: '.76rem', fontWeight: 600, color: '#1A426B',
                        cursor: 'pointer', textAlign: 'left',
                      }}
                    >
                      🔄 Switch Citizen / Login
                    </button>
                    <button
                      onClick={() => {
                        logoutCitizen();
                        setCitizen(null);
                        setUserMenuOpen(false);
                      }}
                      style={{
                        border: 'none', background: '#FEF2F2', padding: '8px 10px',
                        borderRadius: 6, fontSize: '.76rem', fontWeight: 600, color: '#DC2626',
                        cursor: 'pointer', textAlign: 'left',
                      }}
                    >
                      🚪 Sign Out
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '6px 0' }}>
                  <div style={{ fontSize: '.82rem', fontWeight: 700, color: '#0E2238', marginBottom: 6 }}>
                    Browsing as Guest
                  </div>
                  <button
                    onClick={() => { setUserMenuOpen(false); setView('citizen-login'); }}
                    style={{
                      width: '100%', border: 'none', background: '#0E2238', color: '#fff',
                      padding: '8px 12px', borderRadius: 50, fontSize: '.78rem', fontWeight: 700, cursor: 'pointer',
                    }}
                  >
                    Citizen Sign In / OTP →
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* ── Main Citizen Portal Body ── */}
      <main className="cb-main">
        <div className="cb-page">
          {/* Active SMS Toast if available */}
          {activeSms && (
            <div style={{
              display: 'flex', alignItems: 'flex-start', gap: 12,
              background: '#FFFFFF', border: '1.5px solid #1A426B', borderRadius: 12,
              padding: '12px 18px', marginBottom: 20,
              boxShadow: '0 8px 24px rgba(14,34,56,0.1)',
            }}>
              <div style={{
                width: 32, height: 32, borderRadius: 8,
                background: '#1A426B', color: '#fff',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1rem', flexShrink: 0,
              }}>
                💬
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '.84rem', fontWeight: 800, color: '#0E2238' }}>
                  Citizen SMS Alert Delivered
                </div>
                <div style={{ fontSize: '.75rem', color: '#526779', marginTop: 2 }}>
                  {activeSms.body}
                </div>
              </div>
            </div>
          )}

          {children}
        </div>
      </main>
    </div>
  );
}
