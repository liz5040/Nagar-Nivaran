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

const NAV = [
  { id: 'home' as View,       icon: '⊞',  label: 'Dashboard' },
  { id: 'report' as View,     icon: '📋', label: 'File a Complaint' },
  { id: 'my-reports' as View, icon: '🔎', label: 'Track Complaints' },
  { id: 'hotspots' as View,   icon: '🗺️', label: 'Civic Hotspots Radar' },
];

export default function Layout({ view, setView, isOnline, citizen, setCitizen, children }: LayoutProps) {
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

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#F5F7FA', fontFamily: "'Inter','Outfit',system-ui,sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Outfit:wght@700;800&display=swap');
        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}

        .cb-sidebar {
          width:156px;min-width:156px;background:#fff;border-right:1px solid #E8EDF5;
          display:flex;flex-direction:column;position:fixed;top:0;left:0;bottom:0;z-index:50;
          transition:transform .25s ease;
        }
        .cb-sidebar-logo {
          padding:18px 14px 12px;border-bottom:1px solid #F0F4F8;
          display:flex;align-items:center;gap:8px;cursor:pointer;
        }
        .cb-logo-icon {
          width:34px;height:34px;border-radius:8px;
          background:linear-gradient(135deg,#0D2B55,#1565C0);
          display:flex;align-items:center;justify-content:center;font-size:1rem;
          box-shadow:0 3px 8px rgba(13,43,85,.22);flex-shrink:0;
        }
        .cb-nav-section { padding:12px 10px 4px; font-size:.6rem; font-weight:700; text-transform:uppercase; letter-spacing:.1em; color:#94A3B8; }
        .cb-nav-item {
          display:flex;align-items:center;gap:9px;
          padding:8px 12px;margin:2px 6px;border-radius:8px;
          font-size:.8rem;font-weight:500;color:#4B5563;cursor:pointer;
          border:none;background:transparent;width:calc(100% - 12px);text-align:left;
          transition:all .15s ease;position:relative;
        }
        .cb-nav-item:hover { background:#F0F4FA; color:#1565C0; }
        .cb-nav-item.active { background:#EEF4FF; color:#1565C0; font-weight:700; }
        .cb-nav-item.active::before {
          content:'';position:absolute;left:-6px;top:50%;transform:translateY(-50%);
          width:3px;height:24px;border-radius:0 3px 3px 0;background:#1565C0;
        }
        .cb-nav-badge {
          margin-left:auto;min-width:18px;height:18px;border-radius:9px;
          background:#EF4444;color:#fff;font-size:.6rem;font-weight:700;
          display:flex;align-items:center;justify-content:center;padding:0 4px;
        }

        /* HEADER */
        .cb-header {
          position:fixed;top:0;left:156px;right:0;height:56px;z-index:40;
          background:#fff;border-bottom:1px solid #E8EDF5;
          display:flex;align-items:center;gap:14px;padding:0 24px;
          box-shadow:0 1px 6px rgba(0,0,0,.05);
        }
        .cb-search {
          flex:1;max-width:440px;display:flex;align-items:center;gap:8px;
          background:#F5F7FA;border:1px solid #E8EDF5;border-radius:50px;
          padding:7px 16px;font-size:.82rem;color:#94A3B8;cursor:text;
        }
        .cb-header-right { margin-left:auto;display:flex;align-items:center;gap:14px;position:relative; }
        .cb-bell {
          position:relative;width:36px;height:36px;border-radius:50%;
          background:#F5F7FA;border:1px solid #E8EDF5;
          display:flex;align-items:center;justify-content:center;
          font-size:1rem;cursor:pointer;
        }
        .cb-bell-badge {
          position:absolute;top:4px;right:4px;
          width:8px;height:8px;border-radius:50%;background:#EF4444;
          border:1.5px solid #fff;
        }
        .cb-user {
          display:flex;align-items:center;gap:8px;cursor:pointer;
          padding:4px 12px 4px 4px;border-radius:50px;border:1px solid #E8EDF5;
          background:#F9FAFB;transition:all .15s;
        }
        .cb-user:hover { background:#F0F4FA; border-color:#CBD5E1; }
        .cb-avatar {
          width:32px;height:32px;border-radius:50%;
          background:linear-gradient(135deg,#10B981,#059669);
          color:#fff;font-size:.78rem;font-weight:800;
          display:flex;align-items:center;justify-content:center;
        }
        .cb-user-info { line-height:1.25; }
        .cb-user-name { font-size:.78rem;font-weight:700;color:#1A2A4A; }
        .cb-user-role { font-size:.62rem;color:#94A3B8; }

        /* User Dropdown */
        .cb-user-menu {
          position:absolute;top:48px;right:0;width:240px;background:#fff;
          border-radius:12px;border:1px solid #E2E8F0;box-shadow:0 10px 25px rgba(0,0,0,.1);
          padding:12px;z-index:100;
        }

        /* MAIN */
        .cb-main { margin-left:156px;margin-top:56px;flex:1;min-height:calc(100vh - 56px);overflow-y:auto; }
        .cb-page { padding:24px;max-width:1200px;margin:0 auto; }

        /* MOBILE */
        @media(max-width:768px){
          .cb-sidebar{transform:translateX(-100%)}
          .cb-sidebar.mobile-open{transform:translateX(0)}
          .cb-header{left:0}
          .cb-main{margin-left:0}
        }

        /* Notification permission banner */
        .cb-notif-banner {
          display:flex;align-items:center;gap:14px;flex-wrap:wrap;
          background:linear-gradient(135deg,#EEF4FF 0%,#E8F0FF 100%);
          border:1.5px solid #C7D9FF;border-radius:12px;
          padding:14px 18px;margin-bottom:20px;
          box-shadow:0 2px 10px rgba(21,101,192,.08);
          animation:cb-banner-in .3s ease;
        }
        @keyframes cb-banner-in{
          from{opacity:0;transform:translateY(-8px)}
          to{opacity:1;transform:translateY(0)}
        }
        .cb-notif-banner-icon{
          width:38px;height:38px;border-radius:10px;
          background:linear-gradient(135deg,#1565C0,#1976D2);
          display:flex;align-items:center;justify-content:center;
          font-size:1.1rem;flex-shrink:0;
          box-shadow:0 3px 8px rgba(21,101,192,.3);
        }
        .cb-notif-banner-allow{
          background:#1565C0;color:#fff;border:none;
          padding:8px 18px;border-radius:50px;
          font-size:.78rem;font-weight:700;cursor:pointer;
          transition:all .15s;box-shadow:0 3px 10px rgba(21,101,192,.3);
          white-space:nowrap;
        }
        .cb-notif-banner-allow:hover{background:#0D47A1;transform:translateY(-1px);}
        .cb-notif-banner-dismiss{
          background:transparent;color:#64748B;border:1.5px solid #CBD5E1;
          padding:7px 14px;border-radius:50px;
          font-size:.78rem;font-weight:600;cursor:pointer;
          transition:all .15s;white-space:nowrap;
        }
        .cb-notif-banner-dismiss:hover{background:#F1F5F9;border-color:#94A3B8;}
      `}</style>

      {/* ── Sidebar ── */}
      <aside className={`cb-sidebar${mobileOpen ? ' mobile-open' : ''}`}>
        {/* Logo */}
        <div className="cb-sidebar-logo" onClick={() => setView('gateway')}>
          <div className="cb-logo-icon">🏛️</div>
          <div>
            <div style={{ fontSize:'.78rem', fontWeight:800, color:'#0D2B55', lineHeight:1.1 }}>Nagar Nivaran</div>
            <div style={{ fontSize:'.55rem', color:'#94A3B8', fontWeight:500 }}>Citizen Grievance System</div>
          </div>
        </div>

        {/* Main Nav */}
        <div className="cb-nav-section">Main Menu</div>
        {NAV.map(item => (
          <button key={item.id} className={`cb-nav-item${view === item.id ? ' active' : ''}`} onClick={() => { setView(item.id); setMobileOpen(false); }}>
            <span style={{ fontSize:'1rem', width:18, textAlign:'center' }}>{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}

        <div className="cb-nav-section" style={{ marginTop:16 }}>Account</div>
        <button className="cb-nav-item" onClick={() => { setView('my-reports'); clearUnread(); }}>
          <span style={{ fontSize:'1rem', width:18, textAlign:'center' }}>🔔</span>
          <span>Notifications</span>
          {unread > 0 && <span className="cb-nav-badge">{unread > 9 ? '9+' : unread}</span>}
        </button>
        <button className="cb-nav-item" onClick={() => setView('citizen-login')}>
          <span style={{ fontSize:'1rem', width:18, textAlign:'center' }}>👤</span>
          <span>Switch Citizen</span>
        </button>
        <button className="cb-nav-item" onClick={() => setView('gateway')}>
          <span style={{ fontSize:'1rem', width:18, textAlign:'center' }}>🚪</span>
          <span>Gateway</span>
        </button>
      </aside>

      {/* ── Header ── */}
      <header className="cb-header">
        <div className="cb-search">
          <span style={{ fontSize:'.9rem' }}>🔍</span>
          <span>Search services, complaints, resolutions...</span>
        </div>
        <div className="cb-header-right">
          <div style={{ display:'flex', alignItems:'center', gap:6, fontSize:'.72rem', color: isOnline ? '#16A34A' : '#CA8A04' }}>
            <span style={{ width:6, height:6, borderRadius:'50%', background: isOnline ? '#22C55E' : '#EAB308', display:'inline-block' }}/>
            {isOnline ? 'Live' : 'Offline'}
          </div>
          <div
            className="cb-bell"
            title={unread > 0 ? `${unread} unread notification${unread > 1 ? 's' : ''}` : 'Notifications'}
            onClick={() => { setView('my-reports'); clearUnread(); }}
            style={{ transition:'transform .15s' }}
            onMouseEnter={e => (e.currentTarget.style.transform='scale(1.12)')}
            onMouseLeave={e => (e.currentTarget.style.transform='scale(1)')}
          >
            🔔
            {unread > 0 && (
              <span
                className="cb-bell-badge"
                style={{
                  width:'auto', minWidth:16, height:16, padding:'0 4px',
                  borderRadius:8, fontSize:'.58rem', fontWeight:800,
                  display:'flex', alignItems:'center', justifyContent:'center',
                  top:2, right:2,
                }}
              >
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </div>

          {/* Citizen Profile Trigger */}
          <div className="cb-user" onClick={() => setUserMenuOpen(!userMenuOpen)}>
            <div
              className="cb-avatar"
              style={{ background: citizen ? citizen.avatarColor : 'linear-gradient(135deg,#10B981,#059669)' }}
            >
              {citizen ? citizen.initials : '👤'}
            </div>
            <div className="cb-user-info">
              <div className="cb-user-name">{citizen ? citizen.name : 'Sign In'}</div>
              <div className="cb-user-role">{citizen ? (citizen.ward || `${citizen.district} Citizen`) : 'Guest Access'}</div>
            </div>
            <span style={{ fontSize:'.6rem', color:'#94A3B8', marginLeft:2 }}>▼</span>
          </div>

          {/* Profile Popover Menu */}
          {userMenuOpen && (
            <div className="cb-user-menu">
              {citizen ? (
                <div>
                  <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:8 }}>
                    <div style={{ width:32, height:32, borderRadius:'50%', background:citizen.avatarColor, color:'#fff', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'.8rem', fontWeight:800 }}>
                      {citizen.initials}
                    </div>
                    <div>
                      <div style={{ fontSize:'.82rem', fontWeight:800, color:'#0D2B55' }}>{citizen.name}</div>
                      <div style={{ fontSize:'.68rem', color:'#64748B' }}>{citizen.phone}</div>
                    </div>
                  </div>
                  <div style={{ fontSize:'.68rem', color:'#059669', background:'#ECFDF5', padding:'4px 8px', borderRadius:6, marginBottom:10, fontWeight:700 }}>
                    ✓ Verified Citizen Identity
                  </div>
                  <div style={{ fontSize:'.72rem', color:'#64748B', lineHeight:1.4, marginBottom:10 }}>
                    {citizen.localBody || citizen.district}
                  </div>
                  <div style={{ borderTop:'1px solid #F1F5F9', paddingTop:8, display:'flex', flexDirection:'column', gap:6 }}>
                    <button
                      onClick={() => { setUserMenuOpen(false); setView('citizen-login'); }}
                      style={{ border:'none', background:'#F1F5F9', padding:'7px 10px', borderRadius:6, fontSize:'.75rem', fontWeight:700, color:'#1565C0', cursor:'pointer', textAlign:'left' }}
                    >
                      🔄 Switch Citizen / Login
                    </button>
                    <button
                      onClick={() => {
                        logoutCitizen();
                        setCitizen(null);
                        setUserMenuOpen(false);
                      }}
                      style={{ border:'none', background:'#FEF2F2', padding:'7px 10px', borderRadius:6, fontSize:'.75rem', fontWeight:700, color:'#DC2626', cursor:'pointer', textAlign:'left' }}
                    >
                      🚪 Sign Out
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ textAlign:'center', padding:'6px 0' }}>
                  <div style={{ fontSize:'.82rem', fontWeight:700, color:'#0D2B55', marginBottom:6 }}>You are currently browsing as Guest</div>
                  <button
                    onClick={() => { setUserMenuOpen(false); setView('citizen-login'); }}
                    style={{ width:'100%', border:'none', background:'#0D2B55', color:'#fff', padding:'8px 12px', borderRadius:50, fontSize:'.78rem', fontWeight:700, cursor:'pointer' }}
                  >
                    Citizen Sign In / OTP →
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* ── Main ── */}
      <main className="cb-main">
        <div className="cb-page">

          {/* ── Real-Time SMS Delivered Notification Toast ── */}
          {activeSms && (
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 12,
                background: '#FFFFFF',
                border: '1.5px solid #2563EB',
                borderRadius: 12,
                padding: '14px 18px',
                marginBottom: 20,
                boxShadow: '0 8px 24px rgba(37,99,235,0.18)',
                animation: 'cb-banner-in .3s ease',
              }}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: 'linear-gradient(135deg,#1D4ED8,#2563EB)',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.1rem',
                  flexShrink: 0,
                  boxShadow: '0 2px 8px rgba(37,99,235,0.3)',
                }}
              >
                📱
              </div>
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                  <span style={{ fontSize: '.78rem', fontWeight: 800, color: '#1E3A8A' }}>
                    SMS Delivered to {activeSms.phone}
                  </span>
                  <span
                    style={{
                      fontSize: '.62rem',
                      fontWeight: 700,
                      background: '#DBEAFE',
                      color: '#1D4ED8',
                      padding: '2px 6px',
                      borderRadius: 4,
                    }}
                  >
                    NAGAR-NIVARAN ALERT
                  </span>
                </div>
                <div style={{ fontSize: '.8rem', fontWeight: 700, color: '#0F172A', marginBottom: 2 }}>
                  {activeSms.title}
                </div>
                <div style={{ fontSize: '.74rem', color: '#475569', lineHeight: 1.4 }}>
                  {activeSms.body}
                </div>
              </div>
              <button
                onClick={() => setActiveSms(null)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94A3B8',
                  fontSize: '1.2rem',
                  lineHeight: 1,
                  cursor: 'pointer',
                  padding: '2px 6px',
                }}
                title="Dismiss"
              >
                ×
              </button>
            </div>
          )}

          {children}
        </div>
      </main>
    </div>
  );
}
