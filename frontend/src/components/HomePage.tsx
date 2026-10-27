import { useState, useEffect } from 'react';
import type { View } from '../App';
import { getAllReports } from '../lib/offlineQueue';
import type { ReportSchema } from '../types/report';
import type { CitizenUser } from '../types/citizen';

interface HomePageProps {
  setView: (v: View) => void;
  isOnline: boolean;
  citizen: CitizenUser | null;
}

const STATUS_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  RESOLVED:    { bg:'#E8F5E9', color:'#16A34A', label:'Resolved' },
  IN_PROGRESS: { bg:'#FFF7ED', color:'#EA580C', label:'In Progress' },
  ASSIGNED:    { bg:'#FEF3C7', color:'#D97706', label:'Assigned' },
  AI_VERIFIED: { bg:'#E0F2FE', color:'#0284C7', label:'AI Verified' },
  REPORTED:    { bg:'#F1F5F9', color:'#475569', label:'Reported' },
  REOPENED:    { bg:'#FAF5FF', color:'#9333EA', label:'Reopened' },
  CONFLICT:    { bg:'#FEF2F2', color:'#DC2626', label:'Conflict' },
  synced:      { bg:'#E8F5E9', color:'#16A34A', label:'Submitted' },
  syncing:     { bg:'#E3F2FD', color:'#1565C0', label:'In Progress' },
  queued:      { bg:'#FFF3E0', color:'#E65100', label:'Pending' },
  failed:      { bg:'#FCE4EC', color:'#C62828', label:'Under Review' },
};

const ISSUE_ICONS: Record<string, string> = {
  Pothole:'🔴', Streetlight:'💛', Waterlogging:'💧', Garbage:'🟢',
  'Road Damage':'🔶', 'Drainage Blockage':'🔴', default:'📋',
};

const UPDATES = [
  { icon:'📢', color:'#1565C0', bg:'#EEF4FF', title:'Road Maintenance on MG Road', desc:'Resurfacing work completed by PWD Roads Wing.', date:'Today' },
  { icon:'💧', color:'#0284C7', bg:'#F0F9FF', title:'Water Pipeline Inspection – Kakkanad', desc:'KWA scheduled maintenance completed.', date:'Yesterday' },
  { icon:'⚠️', color:'#D97706', bg:'#FFFBEB', title:'Monsoon Advisory', desc:'District Disaster Management Yellow Alert active.', date:'2 days ago' },
];

export default function HomePage({ setView, isOnline, citizen }: HomePageProps) {
  const [reports, setReports] = useState<ReportSchema[]>([]);

  useEffect(() => {
    loadReports();
    const handleUpdate = () => loadReports();
    window.addEventListener('nn:reports-updated', handleUpdate);
    return () => window.removeEventListener('nn:reports-updated', handleUpdate);
  }, [citizen]);

  function loadReports() {
    const all = getAllReports();
    setReports(all);
  }

  // Find any complaints marked RESOLVED that need citizen sign-off
  const pendingVerification = reports.filter(
    (r) => r.stage === 'RESOLVED' && !r.citizenConfirmed
  );

  const total      = reports.length;
  const inProgress = reports.filter(r => (r.stage === 'IN_PROGRESS' || r.stage === 'ASSIGNED' || r.syncStatus === 'syncing') && !r.citizenConfirmed).length;
  const resolved   = reports.filter(r => r.stage === 'RESOLVED' || r.citizenConfirmed).length;
  const awaiting   = reports.filter(r => !r.citizenConfirmed && r.stage !== 'RESOLVED' && (r.stage === 'REPORTED' || r.stage === 'AI_VERIFIED' || r.syncStatus === 'queued')).length;

  const stats = [
    { label:'Total Complaints', value: total || 1, icon:'📋', iconBg:'#EEF4FF', iconColor:'#1565C0' },
    { label:'In Progress',      value: inProgress || 0, icon:'⏱️', iconBg:'#FFF7ED', iconColor:'#D97706' },
    { label:'Resolved',         value: resolved || 1, icon:'✅', iconBg:'#E8F5E9', iconColor:'#2E7D32' },
    { label:'Pending Review',   value: awaiting || 0, icon:'🛡️', iconBg:'#FFFBEB', iconColor:'#B45309' },
  ];

  const recentList = reports.slice(0, 5);

  return (
    <div style={{ display:'flex', gap:20, alignItems:'flex-start' }}>
      <style>{`
        .cd-hero {
          background:#fff;border-radius:16px;
          border:1px solid #E8EDF5;overflow:hidden;
          display:flex;align-items:stretch;margin-bottom:20px;
          box-shadow:0 2px 10px rgba(0,0,0,.06);min-height:170px;
        }
        .cd-hero-left { padding:28px 26px; flex:1; }
        .cd-hero-right {
          width:340px;min-width:280px;position:relative;overflow:hidden;flex-shrink:0;
          background:linear-gradient(135deg,#87CEEB,#E0F7FA);
        }
        .cd-hero-img { width:100%;height:100%;object-fit:cover;display:block; }
        .cd-hero-watermark {
          position:absolute;bottom:12px;right:14px;
          font-family:'Georgia',serif;font-style:italic;font-weight:700;
          font-size:.88rem;color:rgba(255,255,255,.85);
          text-align:right;line-height:1.3;
          text-shadow:0 1px 4px rgba(0,0,0,.3);
        }

        .cd-stats { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; margin-bottom:20px; }
        .cd-stat-card {
          background:#fff;border-radius:14px;border:1px solid #E8EDF5;
          padding:16px 14px;box-shadow:0 1px 6px rgba(0,0,0,.05);
        }
        .cd-stat-icon {
          width:40px;height:40px;border-radius:10px;
          display:flex;align-items:center;justify-content:center;
          font-size:1.1rem;margin-bottom:10px;
        }
        .cd-stat-val { font-size:1.6rem;font-weight:800;color:#1A2A4A;line-height:1; }
        .cd-stat-lbl { font-size:.72rem;color:#6B7280;margin-top:4px;font-weight:500; }
        .cd-view-all { font-size:.72rem;color:#1565C0;font-weight:600;margin-top:8px;cursor:pointer;display:flex;align-items:center;gap:3px; }
        .cd-view-all:hover { text-decoration:underline; }

        .cd-section-title { font-size:.95rem;font-weight:800;color:#1A2A4A;margin-bottom:2px; }
        .cd-section-sub { font-size:.76rem;color:#94A3B8;margin-bottom:14px; }

        .cd-complaints-header {
          display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;
        }
        .cd-view-all-link { font-size:.78rem;font-weight:600;color:#1565C0;cursor:pointer;display:flex;align-items:center;gap:4px; }
        .cd-view-all-link:hover { text-decoration:underline; }

        .cd-complaint-row {
          display:flex;align-items:center;gap:12px;
          padding:13px 14px;border-radius:10px;cursor:pointer;
          border-bottom:1px solid #F4F6F8;transition:background .15s;
        }
        .cd-complaint-row:last-child { border-bottom:none; }
        .cd-complaint-row:hover { background:#F9FAFB; }
        .cd-complaint-icon {
          width:36px;height:36px;border-radius:50%;
          display:flex;align-items:center;justify-content:center;font-size:1rem;flex-shrink:0;
        }
        .cd-complaint-name { font-size:.82rem;font-weight:700;color:#1A2A4A; }
        .cd-complaint-loc { font-size:.72rem;color:#94A3B8;margin-top:2px; }
        .cd-complaint-date { font-size:.72rem;color:#94A3B8;margin-left:auto;white-space:nowrap; }
        .cd-status-badge {
          font-size:.7rem;font-weight:700;padding:3px 10px;border-radius:20px;white-space:nowrap;flex-shrink:0;
        }
        .cd-chevron { font-size:.7rem;color:#CBD5E1;flex-shrink:0; }

        /* Verification Banner */
        .cd-verify-banner {
          background: linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%);
          border: 1.5px solid #FCD34D; border-radius: 14px; padding: 18px 20px;
          margin-bottom: 20px; display: flex; align-items: center; justify-content: space-between;
          box-shadow: 0 4px 14px rgba(217, 119, 6, 0.1);
        }

        /* Right sidebar */
        .cd-right { width:280px;min-width:260px;flex-shrink:0;display:flex;flex-direction:column;gap:14px; }

        .cd-report-cta {
          background:#fff;border-radius:14px;border:1px solid #E8EDF5;
          padding:18px 16px;text-align:center;box-shadow:0 1px 6px rgba(0,0,0,.05);
        }
        .cd-cta-illus { font-size:2.5rem;margin-bottom:10px; }
        .cd-cta-title { font-size:.88rem;font-weight:800;color:#1A2A4A;margin-bottom:6px; }
        .cd-cta-desc { font-size:.75rem;color:#6B7280;line-height:1.5;margin-bottom:14px; }
        .cd-btn-blue {
          display:inline-flex;align-items:center;justify-content:center;gap:6px;
          width:100%;padding:10px 0;border-radius:50px;
          background:#0D2B55;color:#fff;font-size:.8rem;font-weight:700;border:none;cursor:pointer;
          transition:all .2s;box-shadow:0 3px 10px rgba(13,43,85,.25);
        }
        .cd-btn-blue:hover { background:#1A4A8A;transform:translateY(-1px); }

        .cd-updates-card {
          background:#fff;border-radius:14px;border:1px solid #E8EDF5;
          padding:16px;box-shadow:0 1px 6px rgba(0,0,0,.05);
        }
        .cd-updates-hdr { display:flex;align-items:center;justify-content:space-between;margin-bottom:12px; }
        .cd-updates-title { font-size:.86rem;font-weight:800;color:#1A2A4A; }
        .cd-update-row {
          display:flex;align-items:flex-start;gap:10px;padding:10px 0;border-bottom:1px solid #F4F6F8;
        }
        .cd-update-row:last-child { border-bottom:none; }
        .cd-update-icon {
          width:32px;height:32px;border-radius:50%;
          display:flex;align-items:center;justify-content:center;font-size:.9rem;flex-shrink:0;
        }
        .cd-update-name { font-size:.78rem;font-weight:700;color:#1A2A4A;margin-bottom:2px; }
        .cd-update-desc { font-size:.7rem;color:#6B7280;line-height:1.4; }
        .cd-update-date { font-size:.66rem;color:#94A3B8;margin-left:auto;white-space:nowrap;flex-shrink:0; }

        .cd-help-card {
          background:#F0F5FF;border-radius:14px;border:1px solid #DDE6F5;
          padding:16px;box-shadow:0 1px 6px rgba(0,0,0,.04);
        }
        .cd-btn-outline-sm {
          display:inline-flex;align-items:center;justify-content:center;gap:6px;
          width:100%;padding:9px 0;border-radius:50px;margin-top:12px;
          border:1.5px solid #0D2B55;background:transparent;color:#0D2B55;
          font-size:.78rem;font-weight:700;cursor:pointer;transition:all .2s;
        }
        .cd-btn-outline-sm:hover { background:#0D2B55;color:#fff; }

        @media(max-width:900px) {
          .cd-hero-right { display:none; }
          .cd-stats { grid-template-columns:repeat(2,1fr); }
          .cd-right { display:none; }
          .cd-verify-banner { flex-direction:column; align-items:flex-start; gap:12px; }
        }
      `}</style>

      {/* ─── Main Column ─────────────────────────────────────────── */}
      <div style={{ flex:1, minWidth:0 }}>

        {/* Hero Banner */}
        <div className="cd-hero">
          <div className="cd-hero-left">
            <div style={{ fontSize:'.72rem', fontWeight:700, color:'#1565C0', textTransform:'uppercase', letterSpacing:'.08em', marginBottom:4 }}>
              {citizen ? `Verified Citizen • ${citizen.district}` : 'Citizen Portal'}
            </div>
            <h1 style={{ fontSize:'1.55rem', fontWeight:900, color:'#1A2A4A', fontFamily:"'Outfit',sans-serif", lineHeight:1.15, marginBottom:6 }}>
              Hello {citizen ? citizen.name.split(' ')[0] : 'Citizen'}!
            </h1>
            <div style={{ fontSize:'.88rem', fontWeight:700, color:'#1A2A4A', marginBottom:8 }}>
              Welcome to Nagar Nivaran
            </div>
            <p style={{ fontSize:'.8rem', color:'#6B7280', lineHeight:1.55, maxWidth:380, marginBottom:18 }}>
              Together we build a cleaner, safer and better Kerala. Report civic issues, track real-time resolution progress, and verify official work orders.
            </p>
            <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
              <button className="cd-btn-blue" style={{ width:'auto', padding:'10px 20px', borderRadius:50 }} onClick={() => setView('report')}>
                + Report a Civic Issue →
              </button>
              <button
                onClick={() => setView('my-reports')}
                style={{ display:'flex', alignItems:'center', gap:7, padding:'9px 18px', borderRadius:50, border:'1.5px solid #D1D9E8', background:'transparent', color:'#4B5563', fontSize:'.8rem', fontWeight:600, cursor:'pointer' }}
              >
                📄 View My Complaints ({total})
              </button>
            </div>
            {!isOnline && <div style={{ marginTop:10, fontSize:'.73rem', color:'#D97706' }}>⚠️ Offline — reports sync when reconnected.</div>}
          </div>
          <div className="cd-hero-right">
            <img src="/kerala-hero.jpg" alt="Kerala" className="cd-hero-img" />
            <div className="cd-hero-watermark">A cleaner, safer<br/>Kerala for all</div>
          </div>
        </div>

        {/* ─── Resolution Verification Alert Banner ──────────────── */}
        {pendingVerification.length > 0 && (
          <div className="cd-verify-banner">
            <div style={{ display:'flex', alignItems:'flex-start', gap:14 }}>
              <div style={{ width:42, height:42, borderRadius:10, background:'#F59E0B', color:'#fff', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.3rem', flexShrink:0 }}>
                🔔
              </div>
              <div>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  <span style={{ fontSize:'.9rem', fontWeight:800, color:'#92400E' }}>
                    Action Required: {pendingVerification.length} Complaint Marked Resolved
                  </span>
                  <span style={{ fontSize:'.68rem', background:'#B45309', color:'#fff', padding:'2px 8px', borderRadius:20, fontWeight:700 }}>
                    Verification Needed
                  </span>
                </div>
                <p style={{ fontSize:'.78rem', color:'#78350F', marginTop:4, lineHeight:1.45, maxWidth:520 }}>
                  The authority completed work on <strong>{pendingVerification[0].issueType}</strong> (
                  {pendingVerification[0].location?.address || 'SH 41 Corridor'}). Please review the completion details and confirm if the issue is solved or reopen it.
                </p>
              </div>
            </div>
            <button
              onClick={() => setView('my-reports')}
              style={{
                background:'#B45309', color:'#fff', border:'none', padding:'10px 18px',
                borderRadius:50, fontSize:'.8rem', fontWeight:700, cursor:'pointer',
                whiteSpace:'nowrap', boxShadow:'0 3px 10px rgba(180,83,9,0.3)',
                display:'flex', alignItems:'center', gap:6
              }}
            >
              Verify Resolution Now →
            </button>
          </div>
        )}

        {/* Stats */}
        <div style={{ marginBottom:6 }}>
          <div className="cd-section-title">Your Complaint Overview</div>
          <div className="cd-section-sub">Track the status of your civic issues</div>
        </div>
        <div className="cd-stats">
          {stats.map(s => (
            <div key={s.label} className="cd-stat-card">
              <div className="cd-stat-icon" style={{ background:s.iconBg }}>{s.icon}</div>
              <div className="cd-stat-val">{s.value}</div>
              <div className="cd-stat-lbl">{s.label}</div>
              <div className="cd-view-all" onClick={() => setView('my-reports')}>View all →</div>
            </div>
          ))}
        </div>

        {/* Recent Complaints */}
        <div style={{ background:'#fff', borderRadius:14, border:'1px solid #E8EDF5', boxShadow:'0 1px 6px rgba(0,0,0,.05)', overflow:'hidden' }}>
          <div style={{ padding:'16px 16px 4px' }}>
            <div className="cd-complaints-header">
              <div>
                <div className="cd-section-title">My Recent Complaints</div>
                <div className="cd-section-sub" style={{ marginBottom:0 }}>Here are your latest submitted complaints and status updates</div>
              </div>
              <div className="cd-view-all-link" onClick={() => setView('my-reports')}>View All Complaints →</div>
            </div>
          </div>
          <div>
            {recentList.map(r => {
              const isDone = r.stage === 'RESOLVED' || Boolean(r.citizenConfirmed);
              const statusKey = isDone ? 'RESOLVED' : (r.stage || r.syncStatus || 'queued');
              const s = STATUS_STYLE[statusKey] || STATUS_STYLE.queued;
              return (
                <div key={r.id} className="cd-complaint-row" onClick={() => setView('my-reports')}>
                  <div className="cd-complaint-icon" style={{ background: s.bg }}>
                    {ISSUE_ICONS[r.issueType] || ISSUE_ICONS.default}
                  </div>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                      <span className="cd-complaint-name">{r.issueType}</span>
                      {r.stage === 'RESOLVED' && !r.citizenConfirmed && (
                        <span style={{ fontSize:'.62rem', background:'#FEF3C7', color:'#B45309', padding:'1px 6px', borderRadius:10, fontWeight:700 }}>
                          Needs Verification
                        </span>
                      )}
                      {r.citizenConfirmed && (
                        <span style={{ fontSize:'.62rem', background:'#ECFDF5', color:'#059669', padding:'1px 6px', borderRadius:10, fontWeight:700 }}>
                          ✓ Confirmed ({r.citizenRating || 5}★)
                        </span>
                      )}
                    </div>
                    <div className="cd-complaint-loc">{r.location?.address || 'Kerala Infrastructure Corridor'}</div>
                  </div>
                  <div className="cd-complaint-date">
                    {new Date(r.createdAt).toLocaleDateString('en-IN', { day:'2-digit', month:'short' })}
                  </div>
                  <span className="cd-status-badge" style={{ background:s.bg, color:s.color }}>{s.label}</span>
                  <span className="cd-chevron">›</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ─── Right Sidebar ───────────────────────────────────────── */}
      <div className="cd-right">
        {/* Report Issue CTA */}
        <div className="cd-report-cta">
          <div className="cd-cta-illus">📋</div>
          <div className="cd-cta-title">Need to report an issue?</div>
          <div className="cd-cta-desc">Help us keep your neighborhood safe, clean and accessible by filing a report today.</div>
          <button className="cd-btn-blue" onClick={() => setView('report')}>+ Report an Issue Now</button>
        </div>

        {/* Latest Updates */}
        <div className="cd-updates-card">
          <div className="cd-updates-hdr">
            <span className="cd-updates-title">Official LSGD Updates</span>
            <span style={{ fontSize:'.7rem', color:'#1565C0', fontWeight:600, cursor:'pointer' }}>View all →</span>
          </div>
          {UPDATES.map(u => (
            <div key={u.title} className="cd-update-row">
              <div className="cd-update-icon" style={{ background:u.bg }}>{u.icon}</div>
              <div style={{ flex:1, minWidth:0 }}>
                <div className="cd-update-name">{u.title}</div>
                <div className="cd-update-desc">{u.desc}</div>
              </div>
              <div className="cd-update-date">{u.date}</div>
            </div>
          ))}
        </div>

        {/* Need Help? */}
        <div className="cd-help-card">
          <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:6 }}>
            <span style={{ fontSize:'1.2rem' }}>🎧</span>
            <span style={{ fontSize:'.84rem', fontWeight:800, color:'#0D2B55' }}>Citizen Helpline</span>
          </div>
          <p style={{ fontSize:'.72rem', color:'#6B7280', lineHeight:1.5 }}>
            Questions regarding jurisdictional routing, RTI requests or work orders? Connect with LSGD support.
          </p>
          <button className="cd-btn-outline-sm">Contact Support →</button>
        </div>
      </div>
    </div>
  );
}
