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

export default function PortalGatewayPage({ setView, officer, citizen, isOnline }: PortalGatewayPageProps) {
  const [hoveredCard, setHoveredCard] = useState<'citizen' | 'authority' | null>(null);
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);
  const [loginHover, setLoginHover] = useState(false);

  return (
    <div style={{ fontFamily: "'Inter','Outfit',system-ui,sans-serif", minHeight: '100vh', background: '#F4F6F8', display: 'flex', flexDirection: 'column' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Outfit:wght@400;600;700;800;900&display=swap');
        *,*::before,*::after { box-sizing: border-box; }
        .nn-navlink { font-size:.88rem; font-weight:500; color:#1A2A4A; padding:4px 0; border-bottom:2px solid transparent; transition:color .18s,border-color .18s; cursor:pointer; text-decoration:none; }
        .nn-navlink:hover, .nn-navlink.active { color:#1565C0; border-bottom-color:#1565C0; }
        .nn-card { background:#fff; border-radius:18px; padding:32px 28px 28px; border:2px solid #E8EDF5; display:flex; flex-direction:column; align-items:center; text-align:center; width:260px; transition:box-shadow .22s,transform .22s,border-color .22s; cursor:pointer; }
        .nn-btn-solid { display:inline-flex; align-items:center; gap:8px; padding:13px 0; border-radius:50px; font-size:.88rem; font-weight:700; border:none; cursor:pointer; transition:all .2s; width:100%; justify-content:center; background:#0D2B55; color:#fff; box-shadow:0 4px 16px rgba(13,43,85,.28); }
        .nn-btn-solid:hover { background:#1A4A8A; transform:translateY(-1px); }
        .nn-btn-outline { display:inline-flex; align-items:center; gap:8px; padding:12px 0; border-radius:50px; font-size:.88rem; font-weight:700; border:2px solid #0D2B55; background:transparent; color:#0D2B55; cursor:pointer; transition:all .2s; width:100%; justify-content:center; }
        .nn-btn-outline:hover { background:#0D2B55; color:#fff; transform:translateY(-1px); }
        .nn-feature { display:flex; flex-direction:column; align-items:center; text-align:center; flex:1; min-width:150px; padding:0 12px; }
        .nn-fi { width:48px; height:48px; border-radius:12px; display:flex; align-items:center; justify-content:center; font-size:1.25rem; margin-bottom:12px; }
        @media(max-width:900px) {
          .nn-hnl { display:none!important; }
          .nn-hi { flex-direction:column!important; align-items:flex-start!important; }
          .nn-cr { flex-direction:column!important; align-items:center!important; }
          .nn-card { width:100%!important; max-width:340px; }
          .nn-fr { flex-wrap:wrap!important; gap:28px!important; }
          .nn-hl { max-width:100%!important; }
          .nn-st { flex-wrap:wrap!important; gap:16px!important; }
        }
      `}</style>

      {/* NAVBAR */}
      <nav style={{ position:'sticky', top:0, zIndex:100, background:'rgba(255,255,255,.97)', backdropFilter:'blur(14px)', borderBottom:'1px solid #E2E8F0', padding:'0 48px', height:64, display:'flex', alignItems:'center', justifyContent:'space-between', boxShadow:'0 1px 14px rgba(0,0,0,.06)' }}>
        <div style={{ display:'flex', alignItems:'center', gap:12, cursor:'pointer' }}>
          <div style={{ width:42, height:42, background:'linear-gradient(135deg,#0D2B55,#1565C0)', borderRadius:10, display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.3rem', boxShadow:'0 4px 12px rgba(13,43,85,.25)' }}>🏛️</div>
          <div>
            <div style={{ fontSize:'1rem', fontWeight:800, color:'#0D2B55', lineHeight:1.1 }}>Nagar Nivaran</div>
            <div style={{ fontSize:'.68rem', color:'#64748B', fontWeight:500, letterSpacing:'.03em' }}>Citizen Grievance System</div>
          </div>
        </div>
        <div className="nn-hnl" style={{ display:'flex', alignItems:'center', gap:32 }}>
          {['Home','About','How It Works','FAQs','Contact'].map(l => (
            <span key={l} className={'nn-navlink' + (l === 'Home' ? ' active' : '')} style={{ color: hoveredNav === l || l === 'Home' ? '#1565C0' : '#1A2A4A' }} onMouseEnter={() => setHoveredNav(l)} onMouseLeave={() => setHoveredNav(null)}>{l}</span>
          ))}
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:12 }}>
          <div style={{ display:'flex', alignItems:'center', gap:6, padding:'6px 14px', border:'1.5px solid #D1D9E8', borderRadius:50, fontSize:'.82rem', color:'#374151', cursor:'pointer', background:'#F8FAFE' }}>
            <span style={{ fontSize:'1rem' }}>🌐</span>
            <span style={{ fontWeight:600 }}>Kerala</span>
            <span style={{ fontSize:'.6rem', color:'#6B7280' }}>▼</span>
          </div>
          <button onClick={() => setView(officer ? 'authority-dashboard' : 'authority-login')} style={{ display:'flex', alignItems:'center', gap:7, padding:'7px 20px', border:'1.5px solid #0D2B55', borderRadius:50, fontSize:'.82rem', fontWeight:700, background: loginHover ? '#0D2B55' : 'transparent', color: loginHover ? '#fff' : '#0D2B55', cursor:'pointer', transition:'all .2s' }} onMouseEnter={() => setLoginHover(true)} onMouseLeave={() => setLoginHover(false)}>
            <span>👤</span>
            <span>{officer ? officer.name.split(' ')[0] : 'Login'}</span>
          </button>
          <div style={{ display:'flex', alignItems:'center', gap:5, fontSize:'.72rem', color: isOnline ? '#16A34A' : '#CA8A04' }}>
            <span style={{ width:7, height:7, borderRadius:'50%', background: isOnline ? '#22C55E' : '#EAB308', display:'inline-block' }}/>
            {isOnline ? 'Live' : 'Offline'}
          </div>
        </div>
      </nav>

      {/* HERO */}
      <div style={{ position:'relative', minHeight:'82vh', backgroundImage:"url('/kerala-hero.jpg')", backgroundSize:'cover', backgroundPosition:'center 40%', display:'flex', alignItems:'center', overflow:'hidden' }}>
        <div style={{ position:'absolute', inset:0, background:'linear-gradient(105deg,rgba(8,25,60,.84) 0%,rgba(10,30,70,.66) 48%,rgba(5,15,40,.35) 100%)' }}/>
        <div className="nn-hi" style={{ position:'relative', zIndex:2, width:'100%', maxWidth:1200, margin:'0 auto', padding:'64px 48px', display:'flex', alignItems:'center', justifyContent:'space-between', gap:48 }}>

          {/* Left */}
          <div className="nn-hl" style={{ maxWidth:480, color:'#fff' }}>
            <div style={{ display:'flex', alignItems:'center', gap:8, fontSize:'.72rem', fontWeight:700, letterSpacing:'.12em', color:'rgba(255,255,255,.7)', marginBottom:20, textTransform:'uppercase' }}>
              <span>Cleaner Streets</span>
              <span style={{ fontSize:'.45rem', color:'rgba(255,255,255,.35)' }}>●</span>
              <span>Safer Communities</span>
              <span style={{ fontSize:'.45rem', color:'rgba(255,255,255,.35)' }}>●</span>
              <span>A Better Tomorrow</span>
            </div>
            <h1 style={{ fontSize:'clamp(2rem,4.5vw,3.1rem)', fontWeight:900, lineHeight:1.12, marginBottom:20, color:'#fff', fontFamily:"'Outfit',sans-serif" }}>
              Your Voice<br/>Builds a Better<br/>
              <span style={{ background:'linear-gradient(90deg,#60A5FA,#A5F3FC)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>Kerala</span>
            </h1>
            <p style={{ fontSize:'.95rem', lineHeight:1.65, color:'rgba(255,255,255,.82)', marginBottom:36, maxWidth:400 }}>Report civic issues, track their progress and help us build cleaner, safer and more livable communities across Kerala.</p>
            <div className="nn-st" style={{ display:'flex', alignItems:'center', gap:24 }}>
              {[
                { icon:'📋', bg:'rgba(255,255,255,.18)', val:'12,482+', lbl:'Total Reports' },
                { icon:'✅', bg:'rgba(34,197,94,.25)', val:'10,215+', lbl:'Resolved' },
                { icon:'⏱️', bg:'rgba(251,191,36,.22)', val:'2.8 days', lbl:'Avg. Resolution Time' },
              ].map((s, i) => (
                <div key={s.lbl} style={{ display:'flex', alignItems:'center', gap:8 }}>
                  {i > 0 && <div style={{ width:1, height:36, background:'rgba(255,255,255,.2)', marginRight:8 }}/>}
                  <div style={{ width:36, height:36, background:s.bg, borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'.9rem' }}>{s.icon}</div>
                  <div>
                    <div style={{ fontSize:'1.1rem', fontWeight:800, color:'#fff', lineHeight:1 }}>{s.val}</div>
                    <div style={{ fontSize:'.67rem', color:'rgba(255,255,255,.58)', marginTop:2 }}>{s.lbl}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Cards */}
          <div className="nn-cr" style={{ display:'flex', gap:18, alignItems:'stretch' }}>
            <div className="nn-card" onClick={() => setView('home')} onMouseEnter={() => setHoveredCard('citizen')} onMouseLeave={() => setHoveredCard(null)} style={{ boxShadow: hoveredCard === 'citizen' ? '0 18px 50px rgba(13,43,85,.22)' : '0 6px 24px rgba(0,0,0,.1)', borderColor: hoveredCard === 'citizen' ? '#1565C0' : '#E8EDF5', transform: hoveredCard === 'citizen' ? 'translateY(-6px)' : 'none' }}>
              <div style={{ width:88, height:88, marginBottom:18, borderRadius:20, background:'linear-gradient(135deg,#EEF4FF,#DBEAFE)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'2.4rem', boxShadow:'0 4px 16px rgba(21,101,192,.12)' }}>👤</div>
              <h2 style={{ fontSize:'1.12rem', fontWeight:800, color:'#0D2B55', marginBottom:6 }}>I am a Citizen</h2>
              {citizen ? (
                <div style={{ fontSize:'.74rem', background:'#ECFDF5', color:'#065F46', padding:'3px 10px', borderRadius:20, fontWeight:700, marginBottom:10 }}>
                  ✓ Signed in as {citizen.name.split(' ')[0]}
                </div>
              ) : null}
              <p style={{ fontSize:'.82rem', color:'#64748B', lineHeight:1.55, marginBottom:18, flexGrow:1 }}>
                {citizen
                  ? `Report issues in ${citizen.district}, verify completed resolutions, and review audit logs.`
                  : 'Report an issue, track your complaints, verify officer fixes and give feedback.'}
              </p>
              <button className="nn-btn-solid">
                {citizen ? `Enter as ${citizen.name.split(' ')[0]}` : 'Continue as Citizen'} →
              </button>
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  setView('citizen-login');
                }}
                style={{ fontSize:'.74rem', color:'#1565C0', fontWeight:600, marginTop:10, textDecoration:'underline', cursor:'pointer' }}
              >
                {citizen ? 'Switch / Change Citizen' : 'Citizen Login with OTP'}
              </div>
            </div>
            <div className="nn-card" onClick={() => setView(officer ? 'authority-dashboard' : 'authority-login')} onMouseEnter={() => setHoveredCard('authority')} onMouseLeave={() => setHoveredCard(null)} style={{ boxShadow: hoveredCard === 'authority' ? '0 18px 50px rgba(46,125,50,.16)' : '0 6px 24px rgba(0,0,0,.1)', borderColor: hoveredCard === 'authority' ? '#2E7D32' : '#E8EDF5', transform: hoveredCard === 'authority' ? 'translateY(-6px)' : 'none' }}>
              <div style={{ width:88, height:88, marginBottom:18, borderRadius:20, background:'linear-gradient(135deg,#E8F5E9,#C8E6C9)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'2.4rem', boxShadow:'0 4px 16px rgba(46,125,50,.12)' }}>🛡️</div>
              <h2 style={{ fontSize:'1.12rem', fontWeight:800, color:'#0D2B55', marginBottom:8 }}>I am an Authority</h2>
              <p style={{ fontSize:'.82rem', color:'#64748B', lineHeight:1.55, marginBottom:24, flexGrow:1 }}>{officer ? `Welcome back, ${officer.name}. Access your officer dashboard.` : 'Access the officer dashboard, manage complaints and take action.'}</p>
              <button className="nn-btn-outline">{officer ? `Enter as ${officer.name.split(' ')[0]}` : 'Continue as Authority'} →</button>
            </div>
          </div>
        </div>
        <div style={{ position:'absolute', bottom:28, right:40, zIndex:2, color:'rgba(255,255,255,.52)', fontSize:'.88rem', fontStyle:'italic', fontWeight:600, textAlign:'right', lineHeight:1.4, fontFamily:"'Georgia',serif", transform:'rotate(-3deg)', textShadow:'0 1px 4px rgba(0,0,0,.4)' }}>Together for a<br/>cleaner, safer Kerala</div>
      </div>

      {/* FEATURES */}
      <div style={{ background:'#F0F5FF', borderTop:'1px solid #DDE6F5', borderBottom:'1px solid #DDE6F5', padding:'44px 48px' }}>
        <div className="nn-fr" style={{ maxWidth:1200, margin:'0 auto', display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:8 }}>
          {[
            { icon:'🤖', bg:'#EEF4FF', label:'AI-Powered Verification', desc:'YOLO detects issues like potholes and verifies with images.' },
            { icon:'🗺️', bg:'#FFF7ED', label:'Smart Routing', desc:'RAG matches complaints with the right department & authority.' },
            { icon:'📍', bg:'#F0FFF4', label:'Location Intelligence', desc:'GIS resolves jurisdiction, wards and identifies hotspots.' },
            { icon:'🔍', bg:'#FFF0F0', label:'Duplicate Detection', desc:'Finds similar reports nearby to avoid duplication.' },
            { icon:'📊', bg:'#F5F0FF', label:'Transparent Tracking', desc:'Track status, view updates and ensure accountability.' },
          ].map(f => (
            <div key={f.label} className="nn-feature">
              <div className="nn-fi" style={{ background:f.bg }}>{f.icon}</div>
              <div style={{ fontSize:'.8rem', fontWeight:700, color:'#0D2B55', marginBottom:6, lineHeight:1.3 }}>{f.label}</div>
              <div style={{ fontSize:'.74rem', color:'#64748B', lineHeight:1.5 }}>{f.desc}</div>
            </div>
          ))}
        </div>
      </div>

      {/* FOOTER */}
      <footer style={{ background:'#0D2B55', color:'rgba(255,255,255,.72)', padding:'26px 48px', display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:20 }}>
        <div style={{ display:'flex', alignItems:'center', gap:12 }}>
          <div style={{ width:38, height:38, background:'rgba(255,255,255,.12)', borderRadius:9, display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.1rem' }}>🏛️</div>
          <div>
            <div style={{ fontSize:'.9rem', fontWeight:800, color:'#fff' }}>Nagar Nivaran</div>
            <div style={{ fontSize:'.63rem', color:'rgba(255,255,255,.45)', letterSpacing:'.04em' }}>Citizen Grievance System</div>
          </div>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:8, fontSize:'.77rem', color:'rgba(255,255,255,.5)' }}>
          <span>Smart Technology</span>
          <span style={{ fontSize:'.4rem' }}>●</span>
          <span>Transparent Governance</span>
          <span style={{ fontSize:'.4rem' }}>●</span>
          <span>Stronger Communities</span>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <div style={{ width:38, height:38, background:'rgba(255,255,255,.1)', borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.2rem' }}>🇮🇳</div>
          <div>
            <div style={{ fontSize:'.77rem', fontWeight:700, color:'#fff' }}>Government of Kerala</div>
            <div style={{ fontSize:'.61rem', color:'rgba(255,255,255,.45)' }}>Local Self Government Department</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
