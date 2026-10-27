import { useState, useEffect } from 'react';
import type { View } from '../App';
import type { OfficerUser } from '../types/officer';
import type { CitizenUser } from '../types/citizen';
import { getAllReports } from '../lib/offlineQueue';

interface PortalGatewayPageProps {
  setView: (v: View) => void;
  officer: OfficerUser | null;
  citizen: CitizenUser | null;
  isOnline: boolean;
}

export default function PortalGatewayPage({ setView, officer, citizen, isOnline: _isOnline }: PortalGatewayPageProps) {
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);
  const [stats, setStats] = useState({ total: 12482, resolved: 10215, avgTime: '2.8 days' });

  useEffect(() => {
    try {
      const reports = getAllReports();
      if (reports && reports.length > 0) {
        const resolvedCount = reports.filter(r => r.stage === 'RESOLVED' || r.citizenConfirmed).length;
        setStats({
          total: Math.max(reports.length, 12482),
          resolved: Math.max(resolvedCount, 10215),
          avgTime: '2.8 days',
        });
      }
    } catch {
      // Keep defaults
    }
  }, []);

  const navItems = [
    {
      label: 'Home',
      target: 'gateway',
      icon: (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
      ),
    },
    {
      label: 'About',
      target: 'about',
      icon: (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
      ),
    },
    {
      label: 'How It Works',
      target: 'how-it-works',
      icon: (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      ),
    },
    {
      label: 'FAQs',
      target: 'faqs',
      icon: (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      ),
    },
    {
      label: 'Contact',
      target: 'contact',
      icon: (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
          <polyline points="22,6 12,13 2,6" />
        </svg>
      ),
    },
  ];

  const citizenDisplayName = citizen?.name?.split(' ')[0] || 'Citizen';
  const officerDisplayName = officer
    ? officer.name.startsWith('Er.') || officer.name.startsWith('Dr.')
      ? officer.name
      : `Er. ${officer.name.split(' ')[0]}`
    : 'Authority';

  return (
    <div style={{ fontFamily: "'Inter','Outfit',system-ui,sans-serif", minHeight: '100vh', background: '#F7F6F0', display: 'flex', flexDirection: 'column', color: '#123451' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Outfit:wght@500;600;700;800;900&display=swap');
        *,*::before,*::after { box-sizing: border-box; margin: 0; padding: 0; }

        /* NAV LINKS */
        .nn-navlink {
          display: inline-flex; align-items: center; gap: 7px;
          font-size: .86rem; font-weight: 500; color: #123451;
          padding: 8px 0; border-bottom: 2.5px solid transparent;
          transition: all .18s ease; cursor: pointer; text-decoration: none;
        }
        .nn-navlink:hover {
          color: #1F4E79;
          border-bottom-color: #2F6F68;
        }
        .nn-navlink.active {
          color: #123451;
          font-weight: 600;
          border-bottom-color: #2F6F68;
        }
        .nn-navlink .nn-nav-icon {
          display: inline-flex; align-items: center; justify-content: center;
          color: #526779;
          transition: color .18s ease;
        }
        .nn-navlink.active .nn-nav-icon,
        .nn-navlink:hover .nn-nav-icon {
          color: #2F6F68;
        }

        /* ACCESS CARDS */
        .nn-access-card {
          background: #FFFFFF;
          border-radius: 18px;
          padding: 34px 28px 28px;
          border: 1px solid rgba(220, 227, 233, 0.9);
          display: flex; flex-direction: column; align-items: center; text-align: center;
          width: 255px;
          box-shadow: 0 10px 32px rgba(18, 52, 81, 0.12), 0 2px 6px rgba(18, 52, 81, 0.04);
          transition: transform .22s ease, box-shadow .22s ease, border-color .22s ease;
          cursor: pointer;
        }
        .nn-access-card:hover {
          transform: translateY(-5px);
          box-shadow: 0 16px 42px rgba(18, 52, 81, 0.18), 0 4px 12px rgba(18, 52, 81, 0.06);
          border-color: #9FC7B8;
        }

        /* BUTTONS */
        .nn-btn-navy {
          display: inline-flex; align-items: center; justify-content: center; gap: 8px;
          padding: 12px 18px; border-radius: 50px; font-size: .86rem; font-weight: 600;
          border: none; cursor: pointer; transition: all .2s ease;
          width: 100%;
          background: #1B4568;
          color: #FFFFFF;
          box-shadow: 0 4px 14px rgba(18, 52, 81, 0.25);
          font-family: inherit;
        }
        .nn-btn-navy:hover {
          background: #123451;
          transform: translateY(-1px);
          box-shadow: 0 6px 18px rgba(18, 52, 81, 0.32);
        }

        .nn-btn-outline {
          display: inline-flex; align-items: center; justify-content: center; gap: 8px;
          padding: 11px 18px; border-radius: 50px; font-size: .86rem; font-weight: 600;
          border: 1.5px solid #2F6F68;
          background: transparent;
          color: #123451;
          cursor: pointer; transition: all .2s ease;
          width: 100%;
          font-family: inherit;
        }
        .nn-btn-outline:hover {
          background: #E8EFF2;
          border-color: #123451;
          color: #123451;
          transform: translateY(-1px);
        }

        /* 4-ACTION STRIP TILES */
        .nn-strip-tile {
          flex: 1;
          display: flex; align-items: center; gap: 14px;
          padding: 16px 20px;
          border-radius: 12px;
          cursor: pointer;
          transition: background-color .18s ease, transform .18s ease;
          text-decoration: none;
        }
        .nn-strip-tile:hover {
          background: rgba(255, 255, 255, 0.65);
          transform: translateY(-2px);
        }
        .nn-strip-icon-circle {
          width: 44px; height: 44px; border-radius: 50%;
          background: #DCE6EB;
          display: flex; align-items: center; justify-content: center;
          color: #1E465A;
          flex-shrink: 0;
          transition: background-color .18s ease, color .18s ease;
        }
        .nn-strip-tile:hover .nn-strip-icon-circle {
          background: #C9D9E0;
          color: #123451;
        }

        /* STATS ITEM */
        .nn-stat-item {
          display: flex; align-items: center; gap: 12px;
        }
        .nn-stat-circle {
          width: 38px; height: 38px; border-radius: 50%;
          background: rgba(220, 230, 235, 0.85);
          display: flex; align-items: center; justify-content: center;
          color: #1E465A;
          flex-shrink: 0;
        }

        /* RESPONSIVE */
        @media(max-width: 1024px) {
          .nn-hero-inner {
            flex-direction: column !important;
            align-items: flex-start !important;
            padding: 44px 28px !important;
          }
          .nn-cards-row {
            width: 100% !important;
            justify-content: center !important;
            margin-top: 32px !important;
          }
          .nn-action-strip-inner {
            grid-template-columns: repeat(2, 1fr) !important;
          }
          .nn-strip-divider { display: none !important; }
        }

        @media(max-width: 768px) {
          .nn-nav-links { display: none !important; }
          .nn-cards-row {
            flex-direction: column !important;
            align-items: center !important;
          }
          .nn-access-card {
            width: 100% !important;
            max-width: 340px !important;
          }
          .nn-stats-container {
            flex-direction: column !important;
            align-items: flex-start !important;
            gap: 16px !important;
          }
          .nn-stat-divider { display: none !important; }
          .nn-action-strip-inner {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>

      {/* ══════════════════════════════════════════════════════════════
          1. HEADER (Warm off-white #F7F6F0, Kerala Emblem, Nav, Location, Officer)
      ══════════════════════════════════════════════════════════════ */}
      <header style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: '#F7F6F0',
        borderBottom: '1px solid #E5E4DC',
        padding: '0 40px', height: 68,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        boxShadow: '0 1px 4px rgba(18, 52, 81, 0.04)',
      }}>
        {/* Logo & Emblem */}
        <div
          style={{ display: 'flex', alignItems: 'center', gap: 14, cursor: 'pointer' }}
          onClick={() => setView('gateway')}
        >
          {/* Detailed Kerala State Seal Style Emblem */}
          <svg width="44" height="44" viewBox="0 0 100 100" fill="none" style={{ color: '#123451' }}>
            <circle cx="50" cy="50" r="46" stroke="currentColor" strokeWidth="2.5" fill="none" />
            <circle cx="50" cy="50" r="41" stroke="currentColor" strokeWidth="1" strokeDasharray="2 2" fill="none" />
            {/* Ashoka Chakra Center */}
            <circle cx="50" cy="46" r="13" stroke="currentColor" strokeWidth="2" fill="none" />
            <circle cx="50" cy="46" r="3" fill="currentColor" />
            {[...Array(12)].map((_, i) => {
              const angle = (i * 30 * Math.PI) / 180;
              const x1 = 50 + 3.5 * Math.cos(angle);
              const y1 = 46 + 3.5 * Math.sin(angle);
              const x2 = 50 + 12.5 * Math.cos(angle);
              const y2 = 46 + 12.5 * Math.sin(angle);
              return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" strokeWidth="1.2" />;
            })}
            {/* Supporting Elephants Left and Right */}
            <path d="M22 68 C22 56, 32 48, 38 48 C41 48, 42 52, 42 56 L42 68 C42 71, 38 72, 36 68 L36 64 C33 66, 27 68, 22 68 Z" fill="currentColor" opacity="0.85" />
            <path d="M78 68 C78 56, 68 48, 62 48 C59 48, 58 52, 58 56 L58 68 C58 71, 62 72, 64 68 L64 64 C67 66, 73 68, 78 68 Z" fill="currentColor" opacity="0.85" />
            {/* Base floral ribbon */}
            <path d="M26 73 C38 78, 62 78, 74 73 C72 79, 64 83, 50 83 C36 83, 28 79, 26 73 Z" fill="currentColor" opacity="0.8" />
            <path d="M46 25 L50 18 L54 25 Z" fill="currentColor" />
          </svg>

          <div>
            <div style={{
              fontSize: '1.18rem', fontWeight: 800, color: '#123451',
              lineHeight: 1.15, fontFamily: "'Outfit',serif,sans-serif",
              letterSpacing: '-0.01em',
            }}>
              Nagar Nivaran
            </div>
            <div style={{
              fontSize: '.72rem', color: '#526779', fontWeight: 500,
              lineHeight: 1.25, marginTop: 1,
            }}>
              Citizen Grievance System
            </div>
            <div style={{
              fontSize: '.62rem', color: '#7E91A0', fontWeight: 500,
              lineHeight: 1.1,
            }}>
              Government of Kerala
            </div>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="nn-nav-links" style={{ display: 'flex', alignItems: 'center', gap: 26 }}>
          {navItems.map(item => (
            <span
              key={item.label}
              className={`nn-navlink${item.label === 'Home' ? ' active' : ''}`}
              style={{
                color: hoveredNav === item.label ? '#1F4E79' : (item.label === 'Home' ? '#123451' : '#123451'),
                borderBottomColor: item.label === 'Home' || hoveredNav === item.label ? '#2F6F68' : 'transparent',
              }}
              onMouseEnter={() => setHoveredNav(item.label)}
              onMouseLeave={() => setHoveredNav(null)}
              onClick={() => {
                if (item.target === 'gateway') {
                  // already on gateway
                } else {
                  setView(item.target as any);
                }
              }}
            >
              <span className="nn-nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </span>
          ))}
        </nav>

        {/* Right Header: Kerala Jurisdiction & Logged-in Indicator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {/* Location Badge */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '7px 14px',
            border: '1px solid #D8DFE4',
            borderRadius: 50,
            fontSize: '.82rem',
            color: '#123451',
            background: '#F1F4F6',
            fontWeight: 600,
            cursor: 'pointer',
          }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#123451" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <span>Kerala</span>
            <span style={{ fontSize: '.6rem', color: '#7E91A0', marginLeft: 2 }}>▼</span>
          </div>

          {/* User/Officer Header Pill */}
          <div
            onClick={() => {
              if (officer) setView('authority-dashboard');
              else if (citizen) setView('home');
              else setView('citizen-login');
            }}
            title={officer ? `Signed in as ${officer.name}` : citizen ? `Signed in as ${citizen.name}` : 'Sign In'}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '7px 14px',
              border: '1px solid #D8DFE4',
              borderRadius: 50,
              fontSize: '.82rem',
              color: '#123451',
              background: '#F1F4F6',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#123451" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            <span>{officer ? 'Er.' : citizen ? citizenDisplayName : 'Sign In'}</span>
            <span style={{ fontSize: '.6rem', color: '#7E91A0', marginLeft: 2 }}>▼</span>
          </div>
        </div>
      </header>

      {/* ══════════════════════════════════════════════════════════════
          2. HERO SECTION (Kerala sunset background, text & stats on left, 2 cards on right)
      ══════════════════════════════════════════════════════════════ */}
      <section style={{
        position: 'relative',
        minHeight: '74vh',
        backgroundImage: "url('/kerala-hero.jpg')",
        backgroundSize: 'cover',
        backgroundPosition: 'center 40%',
        backgroundRepeat: 'no-repeat',
        display: 'flex',
        alignItems: 'center',
        overflow: 'hidden',
      }}>
        {/* Subtle Navy overlay ensuring high legibility while keeping the sunset, skyline, water, and palms clearly visible */}
        <div style={{
          position: 'absolute', inset: 0,
          background: 'linear-gradient(90deg, rgba(18, 52, 81, 0.58) 0%, rgba(18, 52, 81, 0.42) 55%, rgba(18, 52, 81, 0.35) 100%)',
          pointerEvents: 'none',
        }} />

        <div className="nn-hero-inner" style={{
          position: 'relative', zIndex: 2,
          width: '100%', maxWidth: 1240, margin: '0 auto',
          padding: '56px 40px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: 40,
        }}>
          {/* Left Column: Tagline, Heading, Description */}
          <div style={{ maxWidth: 540, color: '#FFFFFF' }}>
            {/* Small uppercase tagline */}
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8,
              fontSize: '.74rem', fontWeight: 700, letterSpacing: '.14em',
              color: 'rgba(255, 255, 255, 0.92)', marginBottom: 18,
              textTransform: 'uppercase',
            }}>
              <span style={{ width: 22, height: 2, background: 'rgba(255, 255, 255, 0.8)', borderRadius: 2 }} />
              <span>Cleaner Streets · Safer Communities · A Better Tomorrow</span>
            </div>

            {/* Large, bold, elegant heading */}
            <h1 style={{
              fontSize: 'clamp(2.3rem, 4.2vw, 3.5rem)',
              fontWeight: 800,
              lineHeight: 1.14,
              marginBottom: 20,
              color: '#FFFFFF',
              fontFamily: "'Outfit',serif,sans-serif",
              letterSpacing: '-0.02em',
              textShadow: '0 2px 10px rgba(0, 0, 0, 0.35)',
            }}>
              Your Voice Builds a<br />
              Better <span style={{ color: '#9FC7B8' }}>Tomorrow</span>
            </h1>

            {/* Sub-description */}
            <p style={{
              fontSize: '.98rem',
              lineHeight: 1.65,
              color: 'rgba(255, 255, 255, 0.92)',
              marginBottom: 10,
              maxWidth: 480,
              textShadow: '0 1px 4px rgba(0, 0, 0, 0.4)',
            }}>
              Report civic issues, track their progress and help us build cleaner, safer and more livable communities across Kerala.
            </p>
          </div>

          {/* Right Column: Two equal-sized Access Cards */}
          <div className="nn-cards-row" style={{
            display: 'flex',
            gap: 20,
            alignItems: 'stretch',
            flexShrink: 0,
          }}>
            {/* ── Citizen Card ── */}
            <div
              className="nn-access-card"
              onClick={() => setView('home')}
            >
              {/* Muted blue/teal circle icon */}
              <div style={{
                width: 68, height: 68, borderRadius: '50%',
                background: '#D9E6E9',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#2F6F68',
                marginBottom: 16,
              }}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                </svg>
              </div>

              <h2 style={{ fontSize: '1.22rem', fontWeight: 700, color: '#123451', marginBottom: 10, fontFamily: "'Outfit',sans-serif" }}>
                I am a Citizen
              </h2>

              <p style={{ fontSize: '.84rem', color: '#526779', lineHeight: 1.5, marginBottom: 22, flexGrow: 1, minHeight: 48 }}>
                {citizen
                  ? `Report issues in ${citizen.district || 'Ernakulam'}, verify completed resolutions, and review audit logs.`
                  : 'Report issues in Ernakulam, verify completed resolutions, and review audit logs.'}
              </p>

              <button
                className="nn-btn-navy"
                onClick={(e) => {
                  e.stopPropagation();
                  setView('home');
                }}
              >
                <span>{citizen ? `Enter as ${citizenDisplayName.toLowerCase()}` : 'Enter as citizen'}</span>
                <span>→</span>
              </button>

              <div
                onClick={(e) => {
                  e.stopPropagation();
                  setView('citizen-login');
                }}
                style={{
                  fontSize: '.74rem', color: '#2F6F68', fontWeight: 600,
                  marginTop: 12, textDecoration: 'underline', cursor: 'pointer',
                }}
              >
                Switch / Change Citizen
              </div>
            </div>

            {/* ── Authority Card ── */}
            <div
              className="nn-access-card"
              onClick={() => setView(officer ? 'authority-dashboard' : 'authority-login')}
            >
              {/* Muted teal government building / shield icon */}
              <div style={{
                width: 68, height: 68, borderRadius: '50%',
                background: '#D1E3DF',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#2F6F68',
                marginBottom: 16,
              }}>
                <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-1 6h2v2h-2V7zm0 4h2v6h-2v-6z" />
                </svg>
              </div>

              <h2 style={{ fontSize: '1.22rem', fontWeight: 700, color: '#123451', marginBottom: 10, fontFamily: "'Outfit',sans-serif" }}>
                I am an Authority
              </h2>

              <p style={{ fontSize: '.84rem', color: '#526779', lineHeight: 1.5, marginBottom: 22, flexGrow: 1, minHeight: 48 }}>
                {officer
                  ? `Welcome back, ${officer.name}. Access your officer dashboard.`
                  : 'Welcome back, Er. Sreekumar P. Access your officer dashboard.'}
              </p>

              <button
                className="nn-btn-outline"
                onClick={(e) => {
                  e.stopPropagation();
                  setView(officer ? 'authority-dashboard' : 'authority-login');
                }}
              >
                <span>{officer ? `Enter as ${officerDisplayName}` : 'Enter as Er. →'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════
          STATS BAR (Directly below hero or docked at the base of hero)
      ══════════════════════════════════════════════════════════════ */}
      <div style={{
        background: '#EAEFEF',
        borderBottom: '1px solid #D8DFE4',
        padding: '16px 40px',
      }}>
        <div style={{
          maxWidth: 1240, margin: '0 auto',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexWrap: 'wrap', gap: 20,
        }}>
          {/* Three horizontal stats */}
          <div className="nn-stats-container" style={{ display: 'flex', alignItems: 'center', gap: 28, flexWrap: 'wrap' }}>
            {/* Total Reports */}
            <div className="nn-stat-item">
              <div className="nn-stat-circle">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                  <polyline points="10 9 9 9 8 9" />
                </svg>
              </div>
              <div>
                <div style={{ fontSize: '1.18rem', fontWeight: 800, color: '#123451', lineHeight: 1.1 }}>
                  {stats.total.toLocaleString()}+
                </div>
                <div style={{ fontSize: '.72rem', color: '#526779', fontWeight: 500, marginTop: 2 }}>
                  Total Reports
                </div>
              </div>
            </div>

            <div className="nn-stat-divider" style={{ width: 1, height: 32, background: '#CBD5DC' }} />

            {/* Resolved */}
            <div className="nn-stat-item">
              <div className="nn-stat-circle">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              </div>
              <div>
                <div style={{ fontSize: '1.18rem', fontWeight: 800, color: '#123451', lineHeight: 1.1 }}>
                  {stats.resolved.toLocaleString()}+
                </div>
                <div style={{ fontSize: '.72rem', color: '#526779', fontWeight: 500, marginTop: 2 }}>
                  Resolved
                </div>
              </div>
            </div>

            <div className="nn-stat-divider" style={{ width: 1, height: 32, background: '#CBD5DC' }} />

            {/* Avg. Resolution Time */}
            <div className="nn-stat-item">
              <div className="nn-stat-circle">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
              <div>
                <div style={{ fontSize: '1.18rem', fontWeight: 800, color: '#123451', lineHeight: 1.1 }}>
                  {stats.avgTime}
                </div>
                <div style={{ fontSize: '.72rem', color: '#526779', fontWeight: 500, marginTop: 2 }}>
                  Avg. Resolution Time
                </div>
              </div>
            </div>
          </div>

          {/* Right side subtle tagline */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10,
            color: '#2F6F68', fontStyle: 'italic', fontSize: '.84rem',
            fontWeight: 500,
          }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 12h20M7 8s2-4 5-4 5 4 5 4M7 16s2 4 5 4 5-4 5-4" />
            </svg>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d="M17 8C8 10 5.9 16.17 3.82 21.34l1.89.66.95-2.3c.48.17.98.3 1.34.3C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75C7 8 17 8 17 8z" />
            </svg>
            <span>Together for a cleaner, safer Kerala</span>
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════
          4. QUICK-ACTION STRIP (Exactly 4 evenly distributed actions, NO 5th promotional card)
      ══════════════════════════════════════════════════════════════ */}
      <section style={{
        background: '#EDF2F4',
        borderBottom: '1px solid #D8DFE4',
        padding: '18px 40px',
      }}>
        <div
          className="nn-action-strip-inner"
          style={{
            maxWidth: 1240, margin: '0 auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: 12,
            alignItems: 'center',
          }}
        >
          {/* Action 1: Report an Issue */}
          <div
            className="nn-strip-tile"
            onClick={() => setView('report')}
          >
            <div className="nn-strip-icon-circle">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '.88rem', fontWeight: 700, color: '#123451', marginBottom: 2 }}>
                Report an Issue
              </div>
              <div style={{ fontSize: '.73rem', color: '#526779', lineHeight: 1.3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                Garbage, potholes, streetlights and more
              </div>
            </div>
            <span style={{ fontSize: '.82rem', color: '#7E91A0', fontWeight: 700, marginLeft: 4 }}>→</span>
          </div>

          <div className="nn-strip-divider" style={{ width: 1, height: 38, background: '#CBD5DC', position: 'absolute', display: 'none' }} />

          {/* Action 2: Track Progress */}
          <div
            className="nn-strip-tile"
            onClick={() => setView('my-reports')}
          >
            <div className="nn-strip-icon-circle">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '.88rem', fontWeight: 700, color: '#123451', marginBottom: 2 }}>
                Track Progress
              </div>
              <div style={{ fontSize: '.73rem', color: '#526779', lineHeight: 1.3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                Stay updated on your complaints
              </div>
            </div>
            <span style={{ fontSize: '.82rem', color: '#7E91A0', fontWeight: 700, marginLeft: 4 }}>→</span>
          </div>

          {/* Action 3: View Hotspots */}
          <div
            className="nn-strip-tile"
            onClick={() => setView('hotspots')}
          >
            <div className="nn-strip-icon-circle">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
                <line x1="8" y1="2" x2="8" y2="18" />
                <line x1="16" y1="6" x2="16" y2="22" />
              </svg>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '.88rem', fontWeight: 700, color: '#123451', marginBottom: 2 }}>
                View Hotspots
              </div>
              <div style={{ fontSize: '.73rem', color: '#526779', lineHeight: 1.3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                Explore problem areas on the map
              </div>
            </div>
            <span style={{ fontSize: '.82rem', color: '#7E91A0', fontWeight: 700, marginLeft: 4 }}>→</span>
          </div>

          {/* Action 4: Authority Dashboard */}
          <div
            className="nn-strip-tile"
            onClick={() => setView(officer ? 'authority-dashboard' : 'authority-login')}
          >
            <div className="nn-strip-icon-circle">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '.88rem', fontWeight: 700, color: '#123451', marginBottom: 2 }}>
                Authority Dashboard
              </div>
              <div style={{ fontSize: '.73rem', color: '#526779', lineHeight: 1.3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                Monitor, assign and resolve issues efficiently
              </div>
            </div>
            <span style={{ fontSize: '.82rem', color: '#7E91A0', fontWeight: 700, marginLeft: 4 }}>→</span>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════
          5. FOOTER (Credible Kerala Government portal styling)
      ══════════════════════════════════════════════════════════════ */}
      <footer style={{
        background: '#123451', color: '#DCE6EB',
        padding: '24px 40px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        flexWrap: 'wrap', gap: 20, marginTop: 'auto',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 36, height: 36, background: 'rgba(255,255,255,0.1)', borderRadius: 8,
            display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFFFFF',
          }}>
            🏛️
          </div>
          <div>
            <div style={{ fontSize: '.92rem', fontWeight: 800, color: '#FFFFFF' }}>Nagar Nivaran</div>
            <div style={{ fontSize: '.65rem', color: '#9FC7B8' }}>Citizen Grievance System · Government of Kerala</div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '.78rem', color: '#94A3B8' }}>
          <span>Smart Technology</span>
          <span style={{ fontSize: '.4rem' }}>●</span>
          <span>Transparent Governance</span>
          <span style={{ fontSize: '.4rem' }}>●</span>
          <span>Stronger Communities</span>
        </div>

        <div style={{ fontSize: '.72rem', color: '#7E91A0' }}>
          Local Self Government Department, Government of Kerala
        </div>
      </footer>
    </div>
  );
}
