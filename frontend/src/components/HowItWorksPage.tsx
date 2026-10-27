import type { View } from '../App';

interface HowItWorksPageProps {
  setView: (v: View) => void;
  setGatewaySection: (s: string) => void;
}

export default function HowItWorksPage({ setView, setGatewaySection }: HowItWorksPageProps) {
  return (
    <div style={{ fontFamily: "'Inter','Outfit',system-ui,sans-serif", minHeight: '100vh', background: '#F4F6F8', display: 'flex', flexDirection: 'column' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Outfit:wght@400;600;700;800;900&display=swap');
        *,*::before,*::after { box-sizing: border-box; }
        .hiw-hero-bg {
          background: linear-gradient(135deg, #0A1628 0%, #0D2B55 40%, #1A4A8A 100%);
          position: relative; overflow: hidden;
        }
        .hiw-hero-bg::before {
          content: ''; position: absolute; inset: 0;
          background: radial-gradient(ellipse at 30% 30%, rgba(96,165,250,0.12) 0%, transparent 60%),
                      radial-gradient(ellipse at 80% 70%, rgba(16,185,129,0.08) 0%, transparent 50%);
        }
        .hiw-step-card {
          background: #fff; border-radius: 20px; padding: 36px 32px;
          border: 1px solid #E8EDF5; box-shadow: 0 2px 12px rgba(0,0,0,0.04);
          position: relative; transition: transform 0.25s, box-shadow 0.25s;
        }
        .hiw-step-card:hover { transform: translateY(-6px); box-shadow: 0 16px 40px rgba(0,0,0,0.08); }
        .hiw-step-number {
          position: absolute; top: -18px; left: 32px;
          width: 36px; height: 36px; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          font-size: .9rem; font-weight: 900; color: #fff;
          box-shadow: 0 4px 14px rgba(0,0,0,0.2);
        }
        .hiw-connector {
          width: 2px; height: 40px; margin: 0 auto;
          background: linear-gradient(to bottom, #CBD5E1, transparent);
        }
        .hiw-tech-badge {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 4px 12px; border-radius: 50px; font-size: .72rem;
          font-weight: 700; letter-spacing: .02em;
        }
        .hiw-role-card {
          background: #fff; border-radius: 16px; padding: 28px;
          border: 1px solid #E8EDF5; text-align: center;
          transition: transform 0.2s, box-shadow 0.2s;
        }
        .hiw-role-card:hover { transform: translateY(-4px); box-shadow: 0 12px 32px rgba(0,0,0,0.08); }
        .hiw-nav-link {
          font-size: .88rem; font-weight: 500; color: rgba(255,255,255,0.7);
          cursor: pointer; transition: color 0.2s; text-decoration: none;
          padding: 4px 0; border-bottom: 2px solid transparent;
        }
        .hiw-nav-link:hover { color: #fff; border-bottom-color: #60A5FA; }
        @media(max-width: 768px) {
          .hiw-steps-grid { grid-template-columns: 1fr !important; }
          .hiw-roles-grid { grid-template-columns: 1fr !important; }
          .hiw-nav-links { display: none !important; }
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
        <div className="hiw-nav-links" style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
          {[
            { label: 'Home', section: 'home' },
            { label: 'About', section: 'about' },
            { label: 'How It Works', section: 'how-it-works' },
            { label: 'FAQs', section: 'faqs' },
            { label: 'Contact', section: 'contact' },
          ].map(l => (
            <span
              key={l.label}
              className="hiw-nav-link"
              style={{ color: l.label === 'How It Works' ? '#fff' : undefined, borderBottomColor: l.label === 'How It Works' ? '#60A5FA' : undefined }}
              onClick={() => {
                if (l.section === 'home') { setView('gateway'); setGatewaySection('home'); }
                else if (l.section === 'about') { setView('about' as any); }
                else if (l.section === 'how-it-works') { /* already here */ }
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

      {/* Hero */}
      <div className="hiw-hero-bg" style={{ padding: '80px 48px 60px', textAlign: 'center' }}>
        <div style={{ position: 'relative', zIndex: 2, maxWidth: 800, margin: '0 auto' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(96,165,250,0.15)', border: '1px solid rgba(96,165,250,0.3)', borderRadius: 50, padding: '6px 18px', marginBottom: 24 }}>
            <span style={{ fontSize: '.75rem', fontWeight: 700, color: '#93C5FD', letterSpacing: '.05em' }}>STEP-BY-STEP GUIDE</span>
          </div>
          <h1 style={{ fontSize: 'clamp(2rem, 4vw, 3rem)', fontWeight: 900, color: '#fff', lineHeight: 1.15, marginBottom: 20, fontFamily: "'Outfit',sans-serif" }}>
            How Nagar Nivaran<br />
            <span style={{ background: 'linear-gradient(90deg,#60A5FA,#34D399)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Works for You</span>
          </h1>
          <p style={{ fontSize: '1.05rem', color: 'rgba(255,255,255,0.7)', lineHeight: 1.7, maxWidth: 600, margin: '0 auto' }}>
            From filing a complaint to verified resolution — here's the complete journey of your civic grievance through our intelligent platform.
          </p>
        </div>
      </div>

      {/* Steps */}
      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '56px 32px', width: '100%' }}>

        {/* Citizen Journey */}
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 900, color: '#0D2B55', marginBottom: 8, fontFamily: "'Outfit',sans-serif" }}>The Citizen Journey</h2>
          <p style={{ fontSize: '.92rem', color: '#64748B', maxWidth: 550, margin: '0 auto' }}>How your complaint travels from submission to verified resolution</p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 64 }}>
          {[
            {
              num: 1, color: '#1565C0', bg: '#EEF4FF',
              title: 'Report a Civic Issue',
              desc: 'Open the app, snap a photo of the issue (pothole, garbage, broken streetlight, etc.), and submit your complaint. The offline-first PWA lets you report even without internet — your report queues and auto-syncs when you reconnect.',
              techs: [
                { label: 'PWA Offline-First', bg: '#EEF4FF', color: '#1565C0' },
                { label: 'Auto-Sync Queue', bg: '#F0FFF4', color: '#16A34A' },
              ],
              icon: '📸'
            },
            {
              num: 2, color: '#7C3AED', bg: '#F5F0FF',
              title: 'AI Verifies Your Report',
              desc: 'Our YOLOv11 computer vision model automatically analyzes the photo you submitted. It detects and classifies the issue (e.g., pothole, garbage pile) and assigns a confidence score. Verified complaints are fast-tracked into the system.',
              techs: [
                { label: 'YOLOv11 Detection', bg: '#F5F0FF', color: '#7C3AED' },
                { label: 'Computer Vision', bg: '#FFF7ED', color: '#EA580C' },
              ],
              icon: '🤖'
            },
            {
              num: 3, color: '#EA580C', bg: '#FFF7ED',
              title: 'Smart Location & Routing',
              desc: 'GIS services pinpoint your exact location, determine the ward and jurisdiction, and identify the correct local body (Corporation, Municipality, or Panchayat). RAG-based intelligent routing then matches your complaint to the right government department and officer.',
              techs: [
                { label: 'GIS Geolocation', bg: '#FFF7ED', color: '#EA580C' },
                { label: 'RAG Routing', bg: '#EEF4FF', color: '#1565C0' },
                { label: 'Ward Detection', bg: '#F0FFF4', color: '#16A34A' },
              ],
              icon: '📍'
            },
            {
              num: 4, color: '#DC2626', bg: '#FFF0F0',
              title: 'Duplicate Detection & Clustering',
              desc: 'Before creating a new work order, the system checks for similar existing complaints in the same geographic area. If duplicates are found, they are clustered together — amplifying the community signal while avoiding redundant dispatch.',
              techs: [
                { label: 'Spatial Clustering', bg: '#FFF0F0', color: '#DC2626' },
                { label: 'Similarity Matching', bg: '#F5F0FF', color: '#7C3AED' },
              ],
              icon: '🔍'
            },
            {
              num: 5, color: '#16A34A', bg: '#F0FFF4',
              title: 'Authority Takes Action',
              desc: 'The assigned officer receives the complaint on their Authority Dashboard with full context — AI analysis, location data, priority scoring, and relevant legislation references. They create work orders, dispatch maintenance crews, and update the status in real-time.',
              techs: [
                { label: 'Authority Dashboard', bg: '#F0FFF4', color: '#16A34A' },
                { label: 'Work Order System', bg: '#FFF7ED', color: '#EA580C' },
              ],
              icon: '🛡️'
            },
            {
              num: 6, color: '#059669', bg: '#ECFDF5',
              title: 'Citizen Verifies Resolution',
              desc: 'Once the officer marks the issue as resolved, you receive an SMS notification. You can then verify the fix by comparing before-and-after photos, rating the quality of resolution (1-5 stars), and providing feedback. This closes the accountability loop.',
              techs: [
                { label: 'Before/After Photos', bg: '#ECFDF5', color: '#059669' },
                { label: 'Star Rating', bg: '#FFF7ED', color: '#EA580C' },
                { label: 'SMS Alerts', bg: '#EEF4FF', color: '#1565C0' },
              ],
              icon: '✅'
            },
          ].map((step, i, arr) => (
            <div key={step.num}>
              <div className="hiw-step-card" style={{ borderTop: `3px solid ${step.color}` }}>
                <div className="hiw-step-number" style={{ background: `linear-gradient(135deg, ${step.color}, ${step.color}dd)` }}>{step.num}</div>
                <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start', marginTop: 8 }}>
                  <div style={{ width: 56, height: 56, borderRadius: 14, background: step.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.6rem', flexShrink: 0 }}>{step.icon}</div>
                  <div style={{ flex: 1 }}>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0D2B55', marginBottom: 8 }}>{step.title}</h3>
                    <p style={{ fontSize: '.88rem', color: '#475569', lineHeight: 1.7, marginBottom: 14 }}>{step.desc}</p>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {step.techs.map(t => (
                        <span key={t.label} className="hiw-tech-badge" style={{ background: t.bg, color: t.color }}>{t.label}</span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              {i < arr.length - 1 && <div className="hiw-connector" />}
            </div>
          ))}
        </div>

        {/* Role Comparison */}
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 900, color: '#0D2B55', marginBottom: 8, fontFamily: "'Outfit',sans-serif" }}>Two Portals, One Platform</h2>
          <p style={{ fontSize: '.92rem', color: '#64748B' }}>Citizens and authorities work together through dedicated, purpose-built interfaces</p>
        </div>

        <div className="hiw-roles-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28, marginBottom: 56 }}>
          <div className="hiw-role-card" style={{ borderTop: '3px solid #1565C0' }}>
            <div style={{ width: 72, height: 72, borderRadius: 18, background: '#EEF4FF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', margin: '0 auto 20px', boxShadow: '0 4px 16px rgba(21,101,192,0.1)' }}>👤</div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0D2B55', marginBottom: 16 }}>Citizen Portal</h3>
            <div style={{ textAlign: 'left' }}>
              {[
                'Submit complaints with photos & location',
                'Track real-time status updates',
                'Receive SMS notifications on progress',
                'Verify resolutions with before/after comparison',
                'Rate and provide feedback on fixes',
                'View civic hotspot maps in your area',
              ].map(item => (
                <div key={item} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 10 }}>
                  <span style={{ color: '#1565C0', fontWeight: 800, fontSize: '.9rem', marginTop: 1 }}>✓</span>
                  <span style={{ fontSize: '.85rem', color: '#475569', lineHeight: 1.5 }}>{item}</span>
                </div>
              ))}
            </div>
            <button
              onClick={() => setView('home')}
              style={{ marginTop: 20, width: '100%', padding: '12px 0', borderRadius: 50, background: '#0D2B55', color: '#fff', border: 'none', fontSize: '.88rem', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s' }}
            >
              Enter Citizen Portal →
            </button>
          </div>
          <div className="hiw-role-card" style={{ borderTop: '3px solid #16A34A' }}>
            <div style={{ width: 72, height: 72, borderRadius: 18, background: '#F0FFF4', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', margin: '0 auto 20px', boxShadow: '0 4px 16px rgba(22,163,74,0.1)' }}>🛡️</div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0D2B55', marginBottom: 16 }}>Authority Dashboard</h3>
            <div style={{ textAlign: 'left' }}>
              {[
                'View and triage incoming complaints',
                'AI-prioritized action queue with urgency scores',
                'Create and manage work orders',
                'Before/After photo analysis with CV verification',
                'Access governance analytics and reports',
                'Spatial ward map with hotspot visualization',
              ].map(item => (
                <div key={item} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 10 }}>
                  <span style={{ color: '#16A34A', fontWeight: 800, fontSize: '.9rem', marginTop: 1 }}>✓</span>
                  <span style={{ fontSize: '.85rem', color: '#475569', lineHeight: 1.5 }}>{item}</span>
                </div>
              ))}
            </div>
            <button
              onClick={() => setView('authority-login')}
              style={{ marginTop: 20, width: '100%', padding: '12px 0', borderRadius: 50, background: 'transparent', color: '#0D2B55', border: '2px solid #0D2B55', fontSize: '.88rem', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s' }}
            >
              Access Authority Dashboard →
            </button>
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
