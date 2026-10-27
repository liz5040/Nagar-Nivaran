import { useState } from 'react';
import type { View } from '../App';
import type { OfficerUser } from '../types/officer';
import type { CitizenUser } from '../types/citizen';

interface PortalGatewayPageProps {
  setView: (v: View) => void;
  officer: OfficerUser | null;
  citizen: CitizenUser | null;
  isOnline: boolean;
}

export default function PortalGatewayPage({ setView, officer, citizen, isOnline: _isOnline }: PortalGatewayPageProps) {
  const [hoveredCard, setHoveredCard] = useState<'citizen' | 'authority' | null>(null);
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);
  const [hoveredAction, setHoveredAction] = useState<number | null>(null);

  const navItems = [
    { label: 'Home', icon: '🏠', target: 'gateway' },
    { label: 'About', icon: 'ℹ️', target: 'about' },
    { label: 'How It Works', icon: '⚙️', target: 'how-it-works' },
    { label: 'FAQs', icon: '❓', target: 'faqs' },
    { label: 'Contact', icon: '✉️', target: 'contact' },
  ];

  return (
    <div style={{ fontFamily: "'Inter','Outfit',system-ui,sans-serif", minHeight: '100vh', background: '#F4F6F8', display: 'flex', flexDirection: 'column' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Outfit:wght@400;600;700;800;900&display=swap');
        *,*::before,*::after { box-sizing: border-box; margin: 0; padding: 0; }

        /* NAV LINKS */
        .gw-navlink {
          display: inline-flex; align-items: center; gap: 6px;
          font-size: .85rem; font-weight: 600; color: #1A2A4A;
          padding: 6px 0; border-bottom: 2px solid transparent;
          transition: color .18s, border-color .18s; cursor: pointer; text-decoration: none;
        }
        .gw-navlink:hover, .gw-navlink.active { color: #0D6E3F; border-bottom-color: #0D6E3F; }
        .gw-navlink .gw-nav-icon { font-size: .72rem; opacity: 0.7; }

        /* PORTAL CARDS */
        .gw-portal-card {
          background: rgba(255,255,255,0.95); backdrop-filter: blur(16px);
          border-radius: 18px; padding: 32px 28px 28px;
          border: 1.5px solid rgba(255,255,255,0.6);
          display: flex; flex-direction: column; align-items: center; text-align: center;
          width: 260px; transition: box-shadow .25s, transform .25s, border-color .25s; cursor: pointer;
          box-shadow: 0 8px 32px rgba(0,0,0,0.12);
        }
        .gw-portal-card:hover { transform: translateY(-8px); }

        /* CTA BUTTONS */
        .gw-btn-solid {
          display: inline-flex; align-items: center; gap: 8px; padding: 13px 0;
          border-radius: 50px; font-size: .88rem; font-weight: 700;
          border: none; cursor: pointer; transition: all .2s;
          width: 100%; justify-content: center;
          background: linear-gradient(135deg, #0D4A35, #0D6E3F);
          color: #fff; box-shadow: 0 4px 16px rgba(13,78,53,.3);
          font-family: inherit;
        }
        .gw-btn-solid:hover { background: linear-gradient(135deg, #0A3D2B, #0B5E35); transform: translateY(-1px); }

        .gw-btn-outline {
          display: inline-flex; align-items: center; gap: 8px; padding: 12px 0;
          border-radius: 50px; font-size: .88rem; font-weight: 700;
          border: 2px solid #0D4A35; background: transparent; color: #0D4A35;
          cursor: pointer; transition: all .2s; width: 100%; justify-content: center;
          font-family: inherit;
        }
        .gw-btn-outline:hover { background: #0D4A35; color: #fff; transform: translateY(-1px); }

        /* QUICK ACTION CARDS */
        .gw-action-card {
          background: #fff; border-radius: 14px; padding: 20px 24px;
          border: 1.5px solid #E8EDF5; display: flex; align-items: center; gap: 16;
          transition: all .22s; cursor: pointer; flex: 1; min-width: 200px;
        }
        .gw-action-card:hover {
          border-color: #0D6E3F; box-shadow: 0 6px 24px rgba(13,110,63,.1);
          transform: translateY(-3px);
        }

        /* STATS */
        .gw-stat-item {
          display: flex; align-items: center; gap: 10;
        }
        .gw-stat-icon {
          width: 40px; height: 40px; border-radius: 50%;
          display: flex; align-items: center; justify-content: center; font-size: 1rem;
        }

        /* FEATURE STRIP */
        .gw-features {
          display: flex; align-items: stretch; gap: 12; flex-wrap: wrap;
          justify-content: center;
        }

        /* RESPONSIVE */
        @media(max-width: 900px) {
          .gw-nav-links { display: none !important; }
          .gw-hero-inner { flex-direction: column !important; align-items: flex-start !important; }
          .gw-cards-row { flex-direction: column !important; align-items: center !important; }
          .gw-portal-card { width: 100% !important; max-width: 340px; }
          .gw-features { flex-direction: column !important; }
          .gw-stats-row { flex-wrap: wrap !important; gap: 16px !important; }
          .gw-hero-left { max-width: 100% !important; }
        }
      `}</style>

      {/* ═══ NAVBAR ═══ */}
      <nav style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: 'rgba(255,255,255,0.97)', backdropFilter: 'blur(14px)',
        borderBottom: '1px solid #E2E8F0',
        padding: '0 48px', height: 64,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        boxShadow: '0 1px 14px rgba(0,0,0,.06)',
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
          <div style={{
            width: 44, height: 44,
            background: 'linear-gradient(135deg,#0D4A35,#0D6E3F)',
            borderRadius: 10,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.35rem',
            boxShadow: '0 4px 12px rgba(13,78,53,.25)',
          }}>🏛️</div>
          <div>
            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0D2B55', lineHeight: 1.1 }}>Nagar Nivaran</div>
            <div style={{ fontSize: '.62rem', color: '#64748B', fontWeight: 500, letterSpacing: '.03em' }}>
              Citizen Grievance System
            </div>
            <div style={{ fontSize: '.55rem', color: '#94A3B8', fontWeight: 500 }}>Government of Kerala</div>
          </div>
        </div>

        {/* Nav Links */}
        <div className="gw-nav-links" style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
          {navItems.map(l => (
            <span
              key={l.label}
              className={'gw-navlink' + (l.label === 'Home' ? ' active' : '')}
              style={{
                color: hoveredNav === l.label ? '#0D6E3F' : (l.label === 'Home' ? '#0D6E3F' : '#1A2A4A'),
                borderBottomColor: hoveredNav === l.label || l.label === 'Home' ? '#0D6E3F' : 'transparent',
              }}
              onMouseEnter={() => setHoveredNav(l.label)}
              onMouseLeave={() => setHoveredNav(null)}
              onClick={() => {
                if (l.target === 'gateway') { /* already here */ }
                else setView(l.target as any);
              }}
            >
              <span className="gw-nav-icon">{l.icon}</span>
              {l.label}
            </span>
          ))}
        </div>

        {/* Right side - Kerala selector only, NO profile icon */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '7px 16px',
            border: '1.5px solid #D1D9E8', borderRadius: 50,
            fontSize: '.82rem', color: '#374151', cursor: 'pointer',
            background: '#F8FAFE', transition: 'all .15s',
          }}>
            <span style={{ fontSize: '1rem' }}>🌐</span>
            <span style={{ fontWeight: 600 }}>Kerala</span>
            <span style={{ fontSize: '.6rem', color: '#6B7280' }}>▼</span>
          </div>
        </div>
      </nav>

      {/* ═══ HERO SECTION ═══ */}
      <div style={{
        position: 'relative', minHeight: '78vh',
        background: 'linear-gradient(135deg, #0A1628 0%, #0D2B55 30%, #1A4A8A 60%, #2D6B4F 100%)',
        display: 'flex', alignItems: 'center', overflow: 'hidden',
      }}>
        {/* Decorative gradient overlay */}
        <div style={{
          position: 'absolute', inset: 0,
          background: 'radial-gradient(ellipse at 20% 80%, rgba(13,110,63,0.2) 0%, transparent 60%), radial-gradient(ellipse at 80% 20%, rgba(96,165,250,0.15) 0%, transparent 50%)',
        }} />
        {/* Subtle pattern */}
        <div style={{
          position: 'absolute', inset: 0, opacity: 0.04,
          backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23ffffff\' fill-opacity=\'1\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")',
        }} />

        <div className="gw-hero-inner" style={{
          position: 'relative', zIndex: 2,
          width: '100%', maxWidth: 1200, margin: '0 auto',
          padding: '64px 48px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 48,
        }}>

          {/* Left Content */}
          <div className="gw-hero-left" style={{ maxWidth: 480, color: '#fff' }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8,
              fontSize: '.72rem', fontWeight: 700, letterSpacing: '.12em',
              color: 'rgba(255,255,255,.7)', marginBottom: 24, textTransform: 'uppercase',
            }}>
              <span style={{ width: 28, height: 1.5, background: 'rgba(255,255,255,.4)', borderRadius: 2 }} />
              <span>Cleaner Streets</span>
              <span style={{ fontSize: '.45rem', color: 'rgba(255,255,255,.35)' }}>●</span>
              <span>Safer Communities</span>
              <span style={{ fontSize: '.45rem', color: 'rgba(255,255,255,.35)' }}>●</span>
              <span>A Better Tomorrow</span>
            </div>

            <h1 style={{
              fontSize: 'clamp(2rem, 4.5vw, 3.2rem)', fontWeight: 900,
              lineHeight: 1.12, marginBottom: 22, color: '#fff',
              fontFamily: "'Outfit',sans-serif",
            }}>
              Your Voice Builds a Better{' '}
              <span style={{
                background: 'linear-gradient(90deg,#60A5FA,#34D399)',
                WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
              }}>Kerala</span>
            </h1>

            <p style={{
              fontSize: '.95rem', lineHeight: 1.7, color: 'rgba(255,255,255,.8)',
              marginBottom: 40, maxWidth: 420,
            }}>
              Report civic issues, track their progress and help us build cleaner, safer and more livable communities across Kerala.
            </p>

            {/* Stats */}
            <div className="gw-stats-row" style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
              {[
                { icon: '📋', bg: 'rgba(255,255,255,.15)', val: '12,482+', lbl: 'Total Reports' },
                { icon: '✅', bg: 'rgba(52,211,153,.25)', val: '10,215+', lbl: 'Resolved' },
                { icon: '⏱️', bg: 'rgba(251,191,36,.22)', val: '2.8 days', lbl: 'Avg. Resolution Time' },
              ].map((s, i) => (
                <div key={s.lbl} className="gw-stat-item">
                  {i > 0 && <div style={{ width: 1, height: 40, background: 'rgba(255,255,255,.15)', marginRight: 8 }} />}
                  <div className="gw-stat-icon" style={{ background: s.bg }}>{s.icon}</div>
                  <div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff', lineHeight: 1 }}>{s.val}</div>
                    <div style={{ fontSize: '.67rem', color: 'rgba(255,255,255,.55)', marginTop: 3 }}>{s.lbl}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Portal Cards */}
          <div className="gw-cards-row" style={{ display: 'flex', gap: 20, alignItems: 'stretch' }}>
            {/* Citizen Card */}
            <div
              className="gw-portal-card"
              onClick={() => setView('home')}
              onMouseEnter={() => setHoveredCard('citizen')}
              onMouseLeave={() => setHoveredCard(null)}
              style={{
                boxShadow: hoveredCard === 'citizen' ? '0 20px 56px rgba(13,78,53,.25)' : '0 8px 32px rgba(0,0,0,0.12)',
                borderColor: hoveredCard === 'citizen' ? '#0D6E3F' : 'rgba(255,255,255,0.6)',
              }}
            >
              <div style={{
                width: 72, height: 72, marginBottom: 18, borderRadius: 18,
                background: 'linear-gradient(135deg,#E8F5F0,#C8E6DC)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '2rem', boxShadow: '0 4px 16px rgba(13,110,63,.1)',
              }}>👤</div>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0D2B55', marginBottom: 6 }}>I am a Citizen</h2>
              {citizen ? (
                <div style={{ fontSize: '.74rem', background: '#ECFDF5', color: '#065F46', padding: '3px 10px', borderRadius: 20, fontWeight: 700, marginBottom: 10 }}>
                  ✓ Signed in as {citizen.name.split(' ')[0]}
                </div>
              ) : null}
              <p style={{ fontSize: '.82rem', color: '#64748B', lineHeight: 1.55, marginBottom: 20, flexGrow: 1 }}>
                {citizen
                  ? `Report issues in ${citizen.district}, verify completed resolutions, and review audit logs.`
                  : 'Report an issue, track your complaints, verify officer fixes and give feedback.'}
              </p>
              <button className="gw-btn-solid">
                {citizen ? `Enter as ${citizen.name.split(' ')[0]}` : 'Enter as citizen'} →
              </button>
              <div
                onClick={(e) => { e.stopPropagation(); setView('citizen-login'); }}
                style={{ fontSize: '.74rem', color: '#0D6E3F', fontWeight: 600, marginTop: 12, textDecoration: 'underline', cursor: 'pointer' }}
              >
                {citizen ? 'Switch / Change Citizen' : 'Switch / Change Citizen'}
              </div>
            </div>

            {/* Authority Card */}
            <div
              className="gw-portal-card"
              onClick={() => setView(officer ? 'authority-dashboard' : 'authority-login')}
              onMouseEnter={() => setHoveredCard('authority')}
              onMouseLeave={() => setHoveredCard(null)}
              style={{
                boxShadow: hoveredCard === 'authority' ? '0 20px 56px rgba(13,43,85,.2)' : '0 8px 32px rgba(0,0,0,0.12)',
                borderColor: hoveredCard === 'authority' ? '#1565C0' : 'rgba(255,255,255,0.6)',
              }}
            >
              <div style={{
                width: 72, height: 72, marginBottom: 18, borderRadius: 18,
                background: 'linear-gradient(135deg,#EEF4FF,#DBEAFE)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '2rem', boxShadow: '0 4px 16px rgba(21,101,192,.1)',
              }}>🏛️</div>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0D2B55', marginBottom: 8 }}>I am an Authority</h2>
              <p style={{ fontSize: '.82rem', color: '#64748B', lineHeight: 1.55, marginBottom: 24, flexGrow: 1 }}>
                {officer
                  ? `Welcome back, ${officer.name}. Access your officer dashboard.`
                  : 'Access the officer dashboard, manage complaints and take action.'}
              </p>
              <button className="gw-btn-outline">
                {officer ? `Enter as ${officer.name.split(' ')[0]}` : 'Enter as Authority'} →
              </button>
            </div>
          </div>
        </div>

        {/* Bottom-right tagline */}
        <div style={{
          position: 'absolute', bottom: 28, right: 40, zIndex: 2,
          color: 'rgba(255,255,255,.5)', fontSize: '.88rem', fontStyle: 'italic',
          fontWeight: 600, textAlign: 'right', lineHeight: 1.4,
          fontFamily: "'Georgia',serif",
          display: 'flex', alignItems: 'center', gap: 12,
        }}>
          <span style={{ fontSize: '1.2rem' }}>🌿</span>
          <span>Together for a cleaner, safer Kerala</span>
        </div>
      </div>

      {/* ═══ QUICK ACTIONS STRIP ═══ */}
      <div style={{
        background: '#fff', borderTop: '1px solid #E8EDF5', borderBottom: '1px solid #E8EDF5',
        padding: '24px 48px', boxShadow: '0 2px 12px rgba(0,0,0,.03)',
      }}>
        <div className="gw-features" style={{ maxWidth: 1200, margin: '0 auto' }}>
          {[
            {
              icon: '📍', bg: '#FFF0F0', color: '#DC2626',
              title: 'Report an Issue',
              desc: 'Garbage, potholes, streetlights and more',
              action: () => setView('home'),
            },
            {
              icon: '🔄', bg: '#EEF4FF', color: '#1565C0',
              title: 'Track Progress',
              desc: 'Stay updated on your complaints',
              action: () => setView('home'),
            },
            {
              icon: '🗺️', bg: '#F0FFF4', color: '#16A34A',
              title: 'View Hotspots',
              desc: 'Explore problem areas on the map',
              action: () => setView('home'),
            },
            {
              icon: '🛡️', bg: '#FFF7ED', color: '#EA580C',
              title: 'Authority Dashboard',
              desc: 'Monitor, assign and resolve issues efficiently',
              action: () => setView(officer ? 'authority-dashboard' : 'authority-login'),
            },
          ].map((a, i) => (
            <div
              key={a.title}
              className="gw-action-card"
              onMouseEnter={() => setHoveredAction(i)}
              onMouseLeave={() => setHoveredAction(null)}
              onClick={a.action}
              style={{
                borderColor: hoveredAction === i ? '#0D6E3F' : '#E8EDF5',
              }}
            >
              <div style={{
                width: 44, height: 44, borderRadius: 12, background: a.bg,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.2rem', flexShrink: 0,
              }}>{a.icon}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '.85rem', fontWeight: 700, color: '#0D2B55', marginBottom: 2 }}>{a.title}</div>
                <div style={{ fontSize: '.72rem', color: '#64748B' }}>{a.desc}</div>
              </div>
              <span style={{ fontSize: '.75rem', color: '#94A3B8', fontWeight: 700 }}>→</span>
            </div>
          ))}

          {/* Kerala Badge */}
          <div style={{
            background: 'linear-gradient(135deg,#0D4A35,#0D6E3F)',
            borderRadius: 14, padding: '20px 24px', minWidth: 160,
            display: 'flex', flexDirection: 'column', justifyContent: 'center',
            color: '#fff',
          }}>
            <div style={{ fontSize: '.82rem', fontWeight: 800, marginBottom: 4 }}>Kerala</div>
            <div style={{ fontSize: '.7rem', color: 'rgba(255,255,255,.7)', lineHeight: 1.4 }}>
              Together for a<br />Cleaner, Safer Tomorrow
            </div>
          </div>
        </div>
      </div>

      {/* ═══ FOOTER ═══ */}
      <footer style={{
        background: '#0D2B55', color: 'rgba(255,255,255,.72)',
        padding: '26px 48px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        flexWrap: 'wrap', gap: 20, marginTop: 'auto',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 38, height: 38, background: 'rgba(255,255,255,.12)', borderRadius: 9,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem',
          }}>🏛️</div>
          <div>
            <div style={{ fontSize: '.9rem', fontWeight: 800, color: '#fff' }}>Nagar Nivaran</div>
            <div style={{ fontSize: '.63rem', color: 'rgba(255,255,255,.45)', letterSpacing: '.04em' }}>Citizen Grievance System</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '.77rem', color: 'rgba(255,255,255,.5)' }}>
          <span>Smart Technology</span>
          <span style={{ fontSize: '.4rem' }}>●</span>
          <span>Transparent Governance</span>
          <span style={{ fontSize: '.4rem' }}>●</span>
          <span>Stronger Communities</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 38, height: 38, background: 'rgba(255,255,255,.1)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem' }}>🇮🇳</div>
          <div>
            <div style={{ fontSize: '.77rem', fontWeight: 700, color: '#fff' }}>Government of Kerala</div>
            <div style={{ fontSize: '.61rem', color: 'rgba(255,255,255,.45)' }}>Local Self Government Department</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
