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

export default function HomePage({ setView, isOnline: _isOnline, citizen }: HomePageProps) {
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

  // Pending verification count
  const pendingVerification = reports.filter(
    (r) => r.stage === 'RESOLVED' && !r.citizenConfirmed
  );

  const total = reports.length || 5;
  const inProgress = reports.filter(r => (r.stage === 'IN_PROGRESS' || r.stage === 'ASSIGNED' || r.syncStatus === 'syncing') && !r.citizenConfirmed).length;
  const resolved = reports.filter(r => r.stage === 'RESOLVED' || r.citizenConfirmed).length || 5;
  const awaiting = reports.filter(r => !r.citizenConfirmed && r.stage !== 'RESOLVED' && (r.stage === 'REPORTED' || r.stage === 'AI_VERIFIED' || r.syncStatus === 'queued')).length;

  const defaultRecent = [
    { id: 'KNV-005432', category: 'Roads & Infrastructure', desc: 'Pothole on MG Road', loc: 'Ernakulam', date: '12 Oct 2025', status: 'Resolved' },
    { id: 'KNV-005421', category: 'Waste Management', desc: 'Garbage not collected', loc: 'Kochi, Ward 13', date: '08 Oct 2025', status: 'Resolved' },
    { id: 'KNV-005398', category: 'Street Lighting', desc: 'Street light not working', loc: 'Kadavanthra', date: '02 Oct 2025', status: 'Resolved' },
    { id: 'KNV-005376', category: 'Water Supply', desc: 'Low water pressure', loc: 'Vyttila', date: '27 Sep 2025', status: 'Resolved' },
    { id: 'KNV-005362', category: 'Public Services', desc: 'Broken bench in park', loc: 'Ernakulam', date: '20 Sep 2025', status: 'Resolved' },
  ];

  const recentList = reports.length > 0
    ? reports.slice(0, 5).map((r, i) => ({
        id: `#KNV-00${5432 - i}`,
        category: r.issueType === 'Pothole' || r.issueType === 'Road Damage' ? 'Roads & Infrastructure' : r.issueType === 'Garbage Dumping' ? 'Waste Management' : r.issueType === 'Broken Streetlight' ? 'Street Lighting' : 'Public Services',
        desc: r.issueType,
        loc: r.location?.address || 'Ernakulam',
        date: new Date(r.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        status: r.stage === 'RESOLVED' || r.citizenConfirmed ? 'Resolved' : r.stage === 'IN_PROGRESS' ? 'In Progress' : 'Submitted',
      }))
    : defaultRecent;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <style>{`
        /* BANNER */
        .cd-hero-banner {
          background: #F3F7FA;
          border-radius: 14px;
          border: 1px solid #DCE6EF;
          overflow: hidden;
          display: flex;
          align-items: stretch;
          justify-content: space-between;
          box-shadow: 0 1px 4px rgba(14, 34, 56, 0.03);
          min-height: 180px;
          position: relative;
        }
        .cd-hero-left {
          padding: 26px 32px;
          flex: 1;
          display: flex;
          flex-direction: column;
          justify-content: center;
          z-index: 2;
        }
        .cd-hero-right {
          width: 480px;
          min-width: 340px;
          position: relative;
          overflow: hidden;
          flex-shrink: 0;
          display: flex;
          align-items: stretch;
          justify-content: flex-end;
          background: #F3F7FA;
        }

        /* BUTTONS */
        .cd-btn-primary {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 22px;
          border-radius: 50px;
          background: #0E2238;
          color: #FFFFFF;
          font-size: .84rem;
          font-weight: 700;
          border: none;
          cursor: pointer;
          transition: all .18s ease;
          font-family: inherit;
        }
        .cd-btn-primary:hover {
          background: #1A3E66;
          transform: translateY(-1px);
        }

        .cd-btn-secondary {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 22px;
          border-radius: 50px;
          background: #FFFFFF;
          color: #0E2238;
          font-size: .84rem;
          font-weight: 700;
          border: 1.5px solid #0E2238;
          cursor: pointer;
          transition: all .18s ease;
          font-family: inherit;
        }
        .cd-btn-secondary:hover {
          background: #F4F7FA;
          transform: translateY(-1px);
        }

        /* 4 OVERVIEW CARDS */
        .cd-overview-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 16px;
        }
        .cd-overview-card {
          background: #FFFFFF;
          border-radius: 12px;
          border: 1px solid #DCE6EF;
          padding: 18px 20px;
          box-shadow: 0 1px 4px rgba(14, 34, 56, 0.03);
          transition: transform .18s ease;
        }
        .cd-overview-card:hover {
          transform: translateY(-2px);
        }
        .cd-card-icon {
          width: 36px;
          height: 36px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 12px;
        }

        /* 2-COLUMN MAIN CONTENT */
        .cd-main-columns {
          display: grid;
          grid-template-columns: 1fr 340px;
          gap: 20px;
          align-items: flex-start;
        }

        .cd-panel {
          background: #FFFFFF;
          border-radius: 12px;
          border: 1px solid #DCE6EF;
          padding: 22px 24px;
          box-shadow: 0 1px 4px rgba(14, 34, 56, 0.03);
        }

        /* RECENT COMPLAINTS TABLE */
        .cd-table {
          width: 100%;
          border-collapse: collapse;
          font-size: .78rem;
          text-align: left;
        }
        .cd-table th {
          padding: 10px 8px;
          color: #64748B;
          font-weight: 600;
          font-size: .72rem;
          border-bottom: 1px solid #EBF1F6;
        }
        .cd-table td {
          padding: 13px 8px;
          color: #0E2238;
          border-bottom: 1px solid #F1F5F8;
          vertical-align: middle;
        }
        .cd-table tr:last-child td {
          border-bottom: none;
        }
        .cd-table tr:hover td {
          background: #F9FBFC;
          cursor: pointer;
        }

        /* STATUS PILLS */
        .cd-status-pill {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          background: #EAF7EE;
          color: #12824C;
          padding: 3px 10px;
          border-radius: 50px;
          font-size: .7rem;
          font-weight: 700;
        }

        /* SIDEBAR PANELS */
        .cd-quick-link-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 11px 0;
          border-bottom: 1px solid #F1F5F8;
          color: #0E2238;
          font-size: .8rem;
          font-weight: 600;
          cursor: pointer;
          transition: color .15s ease;
        }
        .cd-quick-link-row:last-child {
          border-bottom: none;
          padding-bottom: 0;
        }
        .cd-quick-link-row:hover {
          color: #1A426B;
        }

        /* BOTTOM BANNER */
        .cd-bottom-banner {
          background: #FFFFFF;
          border-radius: 12px;
          border: 1px solid #DCE6EF;
          padding: 14px 22px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          box-shadow: 0 1px 4px rgba(14, 34, 56, 0.03);
        }

        /* RESPONSIVE */
        @media(max-width: 1080px) {
          .cd-main-columns {
            grid-template-columns: 1fr;
          }
          .cd-overview-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }
        @media(max-width: 768px) {
          .cd-hero-banner {
            flex-direction: column;
          }
          .cd-hero-right {
            width: 100%;
            height: 120px;
          }
          .cd-overview-grid {
            grid-template-columns: 1fr;
          }
          .cd-table-wrap {
            overflow-x: auto;
          }
        }
      `}</style>

      {/* ─── 1. Welcome Header Banner (Matching Screenshot) ─── */}
      <div className="cd-hero-banner">
        <div className="cd-hero-left">
          <div style={{ fontSize: '.84rem', color: '#64748B', fontWeight: 500, marginBottom: 4 }}>
            Good morning,
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <h1 style={{
              fontSize: '1.9rem',
              fontWeight: 800,
              color: '#0E2238',
              lineHeight: 1.15,
              fontFamily: "'Outfit',sans-serif",
            }}>
              {citizen ? citizen.name.split(' ')[0].toLowerCase() : 'jovi'}
            </h1>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="#1A73E8">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
            </svg>
          </div>

          <div style={{ fontSize: '.84rem', fontWeight: 700, color: '#0E2238', marginBottom: 2 }}>
            Welcome to Nagar Nivaran
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20, flexWrap: 'wrap' }}>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              background: '#E8F5E9', color: '#1B5E20', padding: '4px 12px',
              borderRadius: 50, fontSize: '.72rem', fontWeight: 700,
            }}>
              <span>🛡️</span>
              <span>Verified Citizen</span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button className="cd-btn-primary" onClick={() => setView('report')}>
              <span style={{ fontSize: '1.1rem' }}>+</span>
              <span>Report a Complaint</span>
              <span style={{ marginLeft: 2 }}>→</span>
            </button>
            <button className="cd-btn-secondary" onClick={() => setView('my-reports')}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <span>Track My Complaints</span>
              <span style={{ marginLeft: 2 }}>→</span>
            </button>
          </div>
        </div>

        {/* Right side civic architectural illustration from uploaded picture */}
        <div className="cd-hero-right">
          <img
            src="/civic-banner-bg.png"
            alt="Government of Kerala civic architecture"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'right bottom',
              display: 'block',
              maskImage: 'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.85) 12%, black 25%)',
              WebkitMaskImage: 'linear-gradient(to right, transparent 0%, rgba(0,0,0,0.85) 12%, black 25%)',
            }}
          />
        </div>
      </div>

      {/* ─── Resolution Verification Alert Banner if any ─── */}
      {pendingVerification.length > 0 && (
        <div style={{
          background: '#FFFBEB',
          border: '1.5px solid #FCD34D',
          borderRadius: 12,
          padding: '16px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          flexWrap: 'wrap',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: '1.4rem' }}>🔔</span>
            <div>
              <div style={{ fontSize: '.88rem', fontWeight: 800, color: '#92400E' }}>
                Action Required: {pendingVerification.length} Complaint Marked Resolved
              </div>
              <div style={{ fontSize: '.75rem', color: '#B45309', marginTop: 2 }}>
                Please review the work completed by the municipal authority and verify or reopen.
              </div>
            </div>
          </div>
          <button
            onClick={() => setView('my-reports')}
            style={{
              background: '#D97706', color: '#fff', border: 'none',
              padding: '8px 18px', borderRadius: 50, fontSize: '.78rem',
              fontWeight: 700, cursor: 'pointer',
            }}
          >
            Verify Resolution →
          </button>
        </div>
      )}

      {/* ─── 2. Complaint Summary Cards (4 Cards) ─── */}
      <div className="cd-overview-grid">
        {/* Card 1: Total Complaints */}
        <div className="cd-overview-card">
          <div className="cd-card-icon" style={{ background: '#EAF2F8', color: '#1B4D7E' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
          </div>
          <div style={{ fontSize: '.78rem', color: '#64748B', fontWeight: 600 }}>Total Complaints</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0E2238', margin: '4px 0 6px', lineHeight: 1 }}>
            {total}
          </div>
          <div style={{ fontSize: '.72rem', color: '#12824C', display: 'flex', alignItems: 'center', gap: 3, fontWeight: 600 }}>
            <span>↑</span>
            <span>2 new this month</span>
          </div>
        </div>

        {/* Card 2: In Progress */}
        <div className="cd-overview-card">
          <div className="cd-card-icon" style={{ background: '#FEF6E9', color: '#D97706' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
          <div style={{ fontSize: '.78rem', color: '#64748B', fontWeight: 600 }}>In Progress</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0E2238', margin: '4px 0 6px', lineHeight: 1 }}>
            {inProgress}
          </div>
          <div style={{ fontSize: '.72rem', color: '#64748B', fontWeight: 500 }}>
            — No change
          </div>
        </div>

        {/* Card 3: Resolved */}
        <div className="cd-overview-card">
          <div className="cd-card-icon" style={{ background: '#EAF7EE', color: '#12824C' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <div style={{ fontSize: '.78rem', color: '#64748B', fontWeight: 600 }}>Resolved</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0E2238', margin: '4px 0 6px', lineHeight: 1 }}>
            {resolved}
          </div>
          <div style={{ fontSize: '.72rem', color: '#12824C', display: 'flex', alignItems: 'center', gap: 3, fontWeight: 600 }}>
            <span>↑</span>
            <span>3 this month</span>
          </div>
        </div>

        {/* Card 4: Pending Review */}
        <div className="cd-overview-card">
          <div className="cd-card-icon" style={{ background: '#F2ECF9', color: '#7C3AED' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </div>
          <div style={{ fontSize: '.78rem', color: '#64748B', fontWeight: 600 }}>Pending Review</div>
          <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#0E2238', margin: '4px 0 6px', lineHeight: 1 }}>
            {awaiting}
          </div>
          <div style={{ fontSize: '.72rem', color: '#64748B', fontWeight: 500 }}>
            — No change
          </div>
        </div>
      </div>

      {/* ─── 3. Main Two-Column Section (Table on Left, Quick Links & Updates on Right) ─── */}
      <div className="cd-main-columns">
        {/* Left: Recent Complaints Table */}
        <div className="cd-panel">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <div>
              <h2 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0E2238', fontFamily: "'Outfit',sans-serif" }}>
                Recent Complaints
              </h2>
              <div style={{ fontSize: '.76rem', color: '#64748B', marginTop: 2 }}>
                Your latest complaints and their current status.
              </div>
            </div>
            <div
              onClick={() => setView('my-reports')}
              style={{ fontSize: '.78rem', color: '#1B4D7E', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              <span>View all complaints</span>
              <span>→</span>
            </div>
          </div>

          <div className="cd-table-wrap">
            <table className="cd-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Category</th>
                  <th>Issue / Description</th>
                  <th>Location</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {recentList.map((row, idx) => (
                  <tr key={row.id || idx} onClick={() => setView('my-reports')}>
                    <td style={{ fontWeight: 600, color: '#64748B' }}>{row.id}</td>
                    <td style={{ fontWeight: 600 }}>{row.category}</td>
                    <td style={{ color: '#334155' }}>{row.desc}</td>
                    <td style={{ color: '#64748B' }}>{row.loc}</td>
                    <td style={{ color: '#64748B', whiteSpace: 'nowrap' }}>{row.date}</td>
                    <td>
                      <span className="cd-status-pill">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                        <span>{row.status}</span>
                      </span>
                    </td>
                    <td style={{ color: '#94A3B8', fontSize: '.85rem' }}>›</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Side Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Quick Links Card */}
          <div className="cd-panel">
            <h3 style={{ fontSize: '.92rem', fontWeight: 800, color: '#0E2238', marginBottom: 14, fontFamily: "'Outfit',sans-serif" }}>
              Quick Links
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div className="cd-quick-link-row" onClick={() => window.open('https://kerala.gov.in', '_blank')}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: '1rem', color: '#64748B' }}>🌐</span>
                  <span>Kerala Government Portal</span>
                </div>
                <span style={{ color: '#94A3B8' }}>›</span>
              </div>

              <div className="cd-quick-link-row" onClick={() => setView('contact')}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: '1rem', color: '#64748B' }}>📞</span>
                  <span>Department Contacts</span>
                </div>
                <span style={{ color: '#94A3B8' }}>›</span>
              </div>

              <div className="cd-quick-link-row" onClick={() => setView('faqs')}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: '1rem', color: '#64748B' }}>❓</span>
                  <span>FAQs</span>
                </div>
                <span style={{ color: '#94A3B8' }}>›</span>
              </div>

              <div className="cd-quick-link-row" onClick={() => setView('contact')}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: '1rem', color: '#64748B' }}>🎧</span>
                  <span>Help & Support</span>
                </div>
                <span style={{ color: '#94A3B8' }}>›</span>
              </div>
            </div>
          </div>

          {/* Official Updates Card */}
          <div className="cd-panel">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: '1rem' }}>📢</span>
                <h3 style={{ fontSize: '.92rem', fontWeight: 800, color: '#0E2238', fontFamily: "'Outfit',sans-serif" }}>
                  Official Updates
                </h3>
              </div>
              <div style={{ fontSize: '.74rem', color: '#1B4D7E', fontWeight: 700, cursor: 'pointer' }}>
                View all →
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Update 1 */}
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }} onClick={() => setView('hotspots')}>
                <div style={{
                  background: '#E8F5E9', color: '#1B5E20', fontSize: '.62rem',
                  fontWeight: 800, padding: '2px 6px', borderRadius: 4, marginTop: 2,
                }}>
                  New
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '.78rem', fontWeight: 700, color: '#0E2238' }}>
                    Civic Hotspots Radar now live
                  </div>
                  <div style={{ fontSize: '.7rem', color: '#64748B', marginTop: 1 }}>
                    View and report issues in your area on the map.
                  </div>
                  <div style={{ fontSize: '.64rem', color: '#94A3B8', marginTop: 2 }}>15 Oct 2025</div>
                </div>
                <span style={{ color: '#94A3B8', fontSize: '.75rem' }}>›</span>
              </div>

              {/* Update 2 */}
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
                <div style={{
                  background: '#EAF2F8', color: '#1B4D7E', fontSize: '.75rem',
                  padding: '2px 6px', borderRadius: 4, marginTop: 2,
                }}>
                  🌿
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '.78rem', fontWeight: 700, color: '#0E2238' }}>
                    Clean Kerala Campaign
                  </div>
                  <div style={{ fontSize: '.7rem', color: '#64748B', marginTop: 1 }}>
                    Let's keep our city clean and green.
                  </div>
                  <div style={{ fontSize: '.64rem', color: '#94A3B8', marginTop: 2 }}>10 Oct 2025</div>
                </div>
                <span style={{ color: '#94A3B8', fontSize: '.75rem' }}>›</span>
              </div>

              {/* Update 3 */}
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer' }}>
                <div style={{
                  background: '#E0F2FE', color: '#0284C7', fontSize: '.75rem',
                  padding: '2px 6px', borderRadius: 4, marginTop: 2,
                }}>
                  ℹ️
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '.78rem', fontWeight: 700, color: '#0E2238' }}>
                    Municipal Services Timings
                  </div>
                  <div style={{ fontSize: '.7rem', color: '#64748B', marginTop: 1 }}>
                    Updated service hours for the festive season.
                  </div>
                  <div style={{ fontSize: '.64rem', color: '#94A3B8', marginTop: 2 }}>05 Oct 2025</div>
                </div>
                <span style={{ color: '#94A3B8', fontSize: '.75rem' }}>›</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── 4. Bottom Strip Banner ─── */}
      <div className="cd-bottom-banner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 38, height: 38, borderRadius: '50%',
            background: '#EAF2F8', color: '#1B4D7E',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.1rem', flexShrink: 0,
          }}>
            💡
          </div>
          <div>
            <div style={{ fontSize: '.84rem', fontWeight: 800, color: '#0E2238' }}>
              Together for a cleaner, safer and greener Kerala
            </div>
            <div style={{ fontSize: '.72rem', color: '#64748B' }}>
              Report issues. Get them resolved. Build a better community.
            </div>
          </div>
        </div>

        {/* Small houseboat silhouette on right */}
        <div style={{ opacity: 0.35 }}>
          <svg width="120" height="28" viewBox="0 0 120 28" fill="none" style={{ color: '#0E2238' }}>
            <path d="M40 22 C46 16, 76 16, 84 22 C78 24, 48 24, 40 22 Z" fill="currentColor" />
            <path d="M48 16 L50 11 L74 11 L76 16 Z" fill="currentColor" opacity="0.8" />
            <line x1="10" y1="24" x2="110" y2="24" stroke="currentColor" strokeWidth="1" strokeDasharray="3 2" />
          </svg>
        </div>
      </div>
    </div>
  );
}
