import type { View } from '../App';

interface AboutPageProps {
  setView: (v: View) => void;
  setGatewaySection: (s: string) => void;
}

export default function AboutPage({ setView, setGatewaySection }: AboutPageProps) {
  return (
    <div style={{ fontFamily: "'Inter','Outfit',system-ui,sans-serif", minHeight: '100vh', background: '#F4F6F8', display: 'flex', flexDirection: 'column' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Outfit:wght@400;600;700;800;900&display=swap');
        *,*::before,*::after { box-sizing: border-box; }
        .about-hero-bg {
          background: linear-gradient(135deg, #0A1628 0%, #0D2B55 40%, #1A4A8A 100%);
          position: relative; overflow: hidden;
        }
        .about-hero-bg::before {
          content: ''; position: absolute; inset: 0;
          background: radial-gradient(ellipse at 70% 20%, rgba(96,165,250,0.15) 0%, transparent 60%),
                      radial-gradient(ellipse at 20% 80%, rgba(16,185,129,0.1) 0%, transparent 50%);
        }
        .about-card {
          background: #fff; border-radius: 16px; padding: 32px;
          border: 1px solid #E8EDF5; box-shadow: 0 2px 12px rgba(0,0,0,0.04);
          transition: transform 0.2s, box-shadow 0.2s;
        }
        .about-card:hover { transform: translateY(-4px); box-shadow: 0 12px 32px rgba(0,0,0,0.08); }
        .about-value-icon {
          width: 56px; height: 56px; border-radius: 14px;
          display: flex; align-items: center; justify-content: center;
          font-size: 1.5rem; margin-bottom: 16px;
        }
        .about-stat {
          text-align: center; padding: 24px 16px;
        }
        .about-nav-link {
          font-size: .88rem; font-weight: 500; color: rgba(255,255,255,0.7);
          cursor: pointer; transition: color 0.2s; text-decoration: none;
          padding: 4px 0; border-bottom: 2px solid transparent;
        }
        .about-nav-link:hover { color: #fff; border-bottom-color: #60A5FA; }
        @media(max-width: 768px) {
          .about-grid { grid-template-columns: 1fr !important; }
          .about-stats-row { flex-direction: column !important; }
          .about-nav-links { display: none !important; }
        }
      `}</style>

      {/* Navigation */}
      <nav style={{ position: 'sticky', top: 0, zIndex: 100, background: 'rgba(13,43,85,0.97)', backdropFilter: 'blur(14px)', borderBottom: '1px solid rgba(255,255,255,0.1)', padding: '0 48px', height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }} onClick={() => setView('gateway')}>
          <div style={{ width: 42, height: 42, background: 'linear-gradient(135deg,#1565C0,#42A5F5)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.3rem', boxShadow: '0 4px 12px rgba(21,101,192,.35)' }}>🏛️</div>
          <div>
            <div style={{ fontSize: '1rem', fontWeight: 800, color: '#fff', lineHeight: 1.1 }}>Nagar Nivaran</div>
            <div style={{ fontSize: '.65rem', color: 'rgba(255,255,255,.5)', fontWeight: 500, letterSpacing: '.03em' }}>Government of Kerala</div>
          </div>
        </div>
        <div className="about-nav-links" style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
          {[
            { label: 'Home', section: 'home' },
            { label: 'About', section: 'about' },
            { label: 'How It Works', section: 'how-it-works' },
            { label: 'FAQs', section: 'faqs' },
            { label: 'Contact', section: 'contact' },
          ].map(l => (
            <span
              key={l.label}
              className="about-nav-link"
              style={{ color: l.label === 'About' ? '#fff' : undefined, borderBottomColor: l.label === 'About' ? '#60A5FA' : undefined }}
              onClick={() => {
                if (l.section === 'home') { setView('gateway'); setGatewaySection('home'); }
                else if (l.section === 'about') { /* already here */ }
                else if (l.section === 'how-it-works') { setView('how-it-works' as any); }
                else if (l.section === 'faqs') { setView('faqs' as any); }
                else if (l.section === 'contact') { setView('contact' as any); }
              }}
            >
              {l.label}
            </span>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 14px', border: '1.5px solid rgba(255,255,255,0.2)', borderRadius: 50, fontSize: '.82rem', color: '#fff', cursor: 'pointer', background: 'rgba(255,255,255,0.08)' }}>
            <span style={{ fontSize: '1rem' }}>🌐</span>
            <span style={{ fontWeight: 600 }}>Kerala</span>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="about-hero-bg" style={{ padding: '80px 48px 60px', textAlign: 'center' }}>
        <div style={{ position: 'relative', zIndex: 2, maxWidth: 800, margin: '0 auto' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(96,165,250,0.15)', border: '1px solid rgba(96,165,250,0.3)', borderRadius: 50, padding: '6px 18px', marginBottom: 24 }}>
            <span style={{ fontSize: '.75rem', fontWeight: 700, color: '#93C5FD', letterSpacing: '.05em' }}>ABOUT NAGAR NIVARAN</span>
          </div>
          <h1 style={{ fontSize: 'clamp(2rem, 4vw, 3rem)', fontWeight: 900, color: '#fff', lineHeight: 1.15, marginBottom: 20, fontFamily: "'Outfit',sans-serif" }}>
            Transforming Civic Governance<br />
            <span style={{ background: 'linear-gradient(90deg,#60A5FA,#34D399)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Through Technology</span>
          </h1>
          <p style={{ fontSize: '1.05rem', color: 'rgba(255,255,255,0.7)', lineHeight: 1.7, maxWidth: 600, margin: '0 auto' }}>
            Nagar Nivaran is Kerala's first AI-powered citizen grievance redressal platform, bridging the gap between citizens and local self-government institutions.
          </p>
        </div>
      </div>

      {/* Mission & Vision */}
      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '56px 32px', width: '100%' }}>
        <div className="about-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28, marginBottom: 56 }}>
          <div className="about-card" style={{ borderLeft: '4px solid #1565C0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: '#EEF4FF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.3rem' }}>🎯</div>
              <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0D2B55' }}>Our Mission</h2>
            </div>
            <p style={{ fontSize: '.92rem', color: '#475569', lineHeight: 1.75 }}>
              To empower every citizen of Kerala with a transparent, efficient, and accountable platform for reporting and resolving civic issues. We aim to eliminate bureaucratic delays by leveraging cutting-edge AI, computer vision, and geospatial intelligence to ensure that no grievance goes unheard and every community gets the attention it deserves.
            </p>
          </div>
          <div className="about-card" style={{ borderLeft: '4px solid #10B981' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: '#ECFDF5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.3rem' }}>🔭</div>
              <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0D2B55' }}>Our Vision</h2>
            </div>
            <p style={{ fontSize: '.92rem', color: '#475569', lineHeight: 1.75 }}>
              A Kerala where civic infrastructure is maintained proactively, where citizens are active partners in governance, and where technology bridges the gap between the people and public administration. We envision zero-delay grievance resolution, complete transparency in government operations, and thriving, safe communities across all 14 districts.
            </p>
          </div>
        </div>

        {/* What We Do */}
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <h2 style={{ fontSize: '1.8rem', fontWeight: 900, color: '#0D2B55', marginBottom: 12, fontFamily: "'Outfit',sans-serif" }}>What We Do</h2>
          <p style={{ fontSize: '.95rem', color: '#64748B', maxWidth: 650, margin: '0 auto', lineHeight: 1.65 }}>
            Nagar Nivaran integrates multiple advanced technologies to create a seamless grievance lifecycle — from complaint submission to verified resolution.
          </p>
        </div>

        <div className="about-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24, marginBottom: 56 }}>
          {[
            { icon: '🤖', bg: '#EEF4FF', color: '#1565C0', title: 'AI-Powered Verification', desc: 'Our YOLOv11 computer vision model automatically validates reported issues by analyzing photos submitted by citizens, ensuring only genuine complaints enter the system.' },
            { icon: '🗺️', bg: '#FFF7ED', color: '#EA580C', title: 'Geospatial Intelligence', desc: 'Using GIS services, we automatically determine ward boundaries, identify the correct jurisdiction, and route complaints to the appropriate local body and officer.' },
            { icon: '🔍', bg: '#F0FFF4', color: '#16A34A', title: 'Smart Duplicate Detection', desc: 'Our system intelligently identifies and clusters duplicate reports from the same area, preventing redundant work orders while amplifying community-verified complaints.' },
            { icon: '📊', bg: '#F5F0FF', color: '#7C3AED', title: 'RAG-Based Routing', desc: 'Retrieval-Augmented Generation technology matches complaints with the correct government department and legislation reference, ensuring accurate bureaucratic routing.' },
            { icon: '📱', bg: '#FFF0F0', color: '#DC2626', title: 'Offline-First PWA', desc: 'Works offline in areas with poor connectivity. Citizens can file complaints that automatically sync when internet is restored, ensuring no grievance is lost.' },
            { icon: '✅', bg: '#ECFDF5', color: '#059669', title: 'Citizen Verification Loop', desc: 'After resolution, citizens verify fixes with before-and-after photo comparison, star ratings, and feedback — creating a closed-loop accountability system.' },
          ].map(item => (
            <div key={item.title} className="about-card" style={{ padding: 28 }}>
              <div className="about-value-icon" style={{ background: item.bg }}>{item.icon}</div>
              <h3 style={{ fontSize: '1rem', fontWeight: 800, color: '#0D2B55', marginBottom: 8 }}>{item.title}</h3>
              <p style={{ fontSize: '.84rem', color: '#64748B', lineHeight: 1.65 }}>{item.desc}</p>
            </div>
          ))}
        </div>

        {/* Stats */}
        <div style={{ background: 'linear-gradient(135deg,#0D2B55,#1A4A8A)', borderRadius: 20, padding: '40px 32px', marginBottom: 56 }}>
          <h2 style={{ textAlign: 'center', fontSize: '1.5rem', fontWeight: 900, color: '#fff', marginBottom: 32, fontFamily: "'Outfit',sans-serif" }}>Impact So Far</h2>
          <div className="about-stats-row" style={{ display: 'flex', justifyContent: 'space-around', flexWrap: 'wrap', gap: 16 }}>
            {[
              { val: '12,482+', label: 'Total Reports Filed', icon: '📋' },
              { val: '10,215+', label: 'Issues Resolved', icon: '✅' },
              { val: '2.8 days', label: 'Avg. Resolution Time', icon: '⏱️' },
              { val: '14', label: 'Districts Covered', icon: '🗺️' },
              { val: '94%', label: 'Citizen Satisfaction', icon: '⭐' },
            ].map(s => (
              <div key={s.label} className="about-stat">
                <div style={{ fontSize: '1.6rem', marginBottom: 8 }}>{s.icon}</div>
                <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#fff', marginBottom: 4, fontFamily: "'Outfit',sans-serif" }}>{s.val}</div>
                <div style={{ fontSize: '.78rem', color: 'rgba(255,255,255,0.6)', fontWeight: 500 }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Government Partnership */}
        <div className="about-card" style={{ padding: '40px 48px', textAlign: 'center', marginBottom: 56, border: '2px solid #E8EDF5' }}>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 20, marginBottom: 24 }}>
            <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#EEF4FF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.8rem' }}>🏛️</div>
            <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#FFF7ED', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.8rem' }}>🇮🇳</div>
          </div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 900, color: '#0D2B55', marginBottom: 12 }}>A Government of Kerala Initiative</h2>
          <p style={{ fontSize: '.92rem', color: '#64748B', lineHeight: 1.7, maxWidth: 600, margin: '0 auto', marginBottom: 24 }}>
            Nagar Nivaran is developed under the Local Self Government Department (LSGD) of Kerala, working in partnership with Municipal Corporations, Municipalities, and Grama Panchayats across the state to deliver responsive civic governance.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 16, flexWrap: 'wrap' }}>
            {['Local Self Government Dept.', 'Municipal Corporations', 'Grama Panchayats', 'PWD Kerala'].map(tag => (
              <span key={tag} style={{ padding: '6px 16px', background: '#F0F4FA', borderRadius: 50, fontSize: '.78rem', fontWeight: 600, color: '#1565C0' }}>{tag}</span>
            ))}
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer style={{ background: '#0D2B55', color: 'rgba(255,255,255,.72)', padding: '26px 48px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 20, marginTop: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 38, height: 38, background: 'rgba(255,255,255,.12)', borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem' }}>🏛️</div>
          <div>
            <div style={{ fontSize: '.9rem', fontWeight: 800, color: '#fff' }}>Nagar Nivaran</div>
            <div style={{ fontSize: '.63rem', color: 'rgba(255,255,255,.45)', letterSpacing: '.04em' }}>Citizen Grievance System</div>
          </div>
        </div>
        <div style={{ fontSize: '.77rem', color: 'rgba(255,255,255,.5)' }}>
          © 2026 Government of Kerala · Local Self Government Department
        </div>
      </footer>
    </div>
  );
}
