import { useState, useEffect } from 'react';
import type { View } from '../App';
import { getAllReports } from '../lib/offlineQueue';

interface HomePageProps {
  setView: (v: View) => void;
  isOnline: boolean;
}

const QUICK_ACTIONS = [
  { icon: '🕳️', label: 'Pothole',          color: '#DC2626', bg: '#FEF2F2' },
  { icon: '💡', label: 'Streetlight',       color: '#D97706', bg: '#FFFBEB' },
  { icon: '🌊', label: 'Waterlogging',      color: '#0284C7', bg: '#F0F9FF' },
  { icon: '🗑️', label: 'Garbage',           color: '#16A34A', bg: '#ECFDF5' },
  { icon: '🚧', label: 'Road Damage',       color: '#7C3AED', bg: '#F5F3FF' },
  { icon: '📝', label: 'Other Issue',       color: '#475569', bg: '#F1F5F9' },
];

const NOTICE_ITEMS = [
  { icon: '📢', title: 'Road Maintenance — MG Road', desc: 'Resurfacing under PWD supervision', tag: 'In Progress', tagColor: '#D97706', tagBg: '#FFFBEB' },
  { icon: '💡', title: 'Smart LED Upgrades', desc: 'Kakkanad & Infopark ward area', tag: 'Active', tagColor: '#0284C7', tagBg: '#F0F9FF' },
  { icon: '✅', title: 'Pothole Repairs Complete', desc: 'Palarivattom–Edapally corridor', tag: 'Resolved', tagColor: '#16A34A', tagBg: '#ECFDF5' },
];

const TIMELINE_STEPS = ['Submitted', 'AI Verified', 'GIS Routed', 'Assigned', 'Resolved'];

function StatCard({ value, label, icon, color }: { value: string | number; label: string; icon: string; color: string }) {
  return (
    <div
      className="card card-sm"
      style={{
        textAlign: 'center',
        background: '#FFFFFF',
        border: '1px solid var(--border)',
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      <div style={{ fontSize: '1.5rem', marginBottom: 4 }}>{icon}</div>
      <div style={{ fontSize: '1.5rem', fontWeight: 900, color, letterSpacing: '-0.04em' }}>{value}</div>
      <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: 2, fontWeight: 500 }}>{label}</div>
    </div>
  );
}

export default function HomePage({ setView, isOnline }: HomePageProps) {
  const [reportCount, setReportCount] = useState(0);
  const [latestIssue, setLatestIssue] = useState<string | null>(null);

  useEffect(() => {
    const reports = getAllReports();
    setReportCount(reports.length);
    if (reports.length > 0) {
      setLatestIssue(reports[0].issueType || 'Civic Issue');
    }
  }, []);

  return (
    <div>
      {/* ── Hero Banner ── */}
      <div
        className="card"
        style={{
          background: '#FFFFFF',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-xl)',
          padding: '28px 28px 24px',
          marginBottom: 24,
          boxShadow: 'var(--shadow)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: '8px',
              background: '#EFF6FF',
              color: '#2563EB',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.2rem',
              fontWeight: 800,
            }}
          >
            🏛️
          </div>
          <div>
            <div style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--primary)' }}>
              Nagar Nivaran · Citizen PWA
            </div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              AI Computer Vision & PostGIS Governance Engine
            </div>
          </div>
        </div>

        <h1 style={{ fontSize: '1.75rem', fontWeight: 900, letterSpacing: '-0.03em', lineHeight: 1.2, color: 'var(--text-primary)', marginBottom: 8 }}>
          Your City. Your Voice.<br />
          <span style={{ color: 'var(--primary)' }}>
            Verified by AI & Mapped by GIS.
          </span>
        </h1>
        <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.6, maxWidth: 460, marginBottom: 20 }}>
          Capture road hazards or civic defects. The system runs YOLO11 neural analysis, detects defects in real-time, and pinpoints the responsible local body.
        </p>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <button className="btn btn-primary btn-lg" onClick={() => setView('report')}>
            📸 File a Civic Report
          </button>
          <button className="btn btn-secondary btn-lg" onClick={() => setView('my-reports')}>
            🗂️ Track My Reports ({reportCount})
          </button>
          <button className="btn btn-secondary btn-lg" onClick={() => setView('hotspots')}>
            🗺️ GIS Hotspots
          </button>
        </div>

        {!isOnline && (
          <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem', color: 'var(--warning)' }}>
            ⚠️ Offline mode active — reports will be stored securely on device and sync when reconnected.
          </div>
        )}
      </div>

      {/* ── Quick Report Buttons ── */}
      <div style={{ marginBottom: 28 }}>
        <div style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', marginBottom: 12 }}>
          Quick Report Categories
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {QUICK_ACTIONS.map((a) => (
            <button
              key={a.label}
              className="btn"
              style={{
                flexDirection: 'column',
                gap: 8,
                padding: '16px 10px',
                background: '#FFFFFF',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-lg)',
                boxShadow: 'var(--shadow-sm)',
              }}
              onClick={() => setView('report')}
            >
              <span
                style={{
                  fontSize: '1.6rem',
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  background: a.bg,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {a.icon}
              </span>
              <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-primary)' }}>{a.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── Citizen Reports Summary ── */}
      {reportCount > 0 && (
        <div
          className="card"
          style={{
            marginBottom: 26,
            cursor: 'pointer',
            background: '#FFFFFF',
            border: '1px solid var(--border)',
            boxShadow: 'var(--shadow)',
          }}
          onClick={() => setView('my-reports')}
        >
          <div className="flex-between">
            <div className="flex-gap-2">
              <span style={{ fontSize: '1.6rem' }}>🗂️</span>
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                  {reportCount} Civic Report{reportCount > 1 ? 's' : ''} on Record
                </div>
                {latestIssue && (
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                    Recent issue: <strong>{latestIssue}</strong>
                  </div>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="badge badge-primary">Track Status →</span>
            </div>
          </div>

          {/* Mini timeline */}
          <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 0 }}>
            {TIMELINE_STEPS.map((s, i) => (
              <div key={s} style={{ display: 'flex', alignItems: 'center', flex: i < TIMELINE_STEPS.length - 1 ? 1 : 'none' }}>
                <div
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    flexShrink: 0,
                    background: i <= 2 ? '#16A34A' : i === 3 ? '#2563EB' : '#E2E8F0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.62rem',
                    fontWeight: 800,
                    color: i <= 3 ? '#FFFFFF' : '#64748B',
                  }}
                >
                  {i <= 2 ? '✓' : i + 1}
                </div>
                {i < TIMELINE_STEPS.length - 1 && (
                  <div
                    style={{
                      flex: 1,
                      height: 2,
                      borderRadius: 99,
                      background: i < 2 ? '#16A34A' : '#E2E8F0',
                      margin: '0 4px',
                    }}
                  />
                )}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
            {TIMELINE_STEPS.map((s, i) => (
              <div
                key={s}
                style={{
                  fontSize: '0.6rem',
                  color: i <= 2 ? '#15803D' : i === 3 ? '#1D4ED8' : 'var(--text-muted)',
                  fontWeight: i <= 3 ? 700 : 500,
                  flex: i < TIMELINE_STEPS.length - 1 ? 1 : 'none',
                  textAlign: 'center',
                }}
              >
                {s}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── PostGIS Spatial Hotspot Feature Banner ── */}
      <div
        className="card"
        style={{
          marginBottom: 26,
          cursor: 'pointer',
          background: 'linear-gradient(135deg, #F0F9FF 0%, #FFFFFF 100%)',
          border: '1px solid #BAE6FD',
          boxShadow: 'var(--shadow)',
        }}
        onClick={() => setView('hotspots')}
      >
        <div className="flex-between">
          <div className="flex-gap-2">
            <span style={{ fontSize: '1.8rem' }}>🗺️</span>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.96rem', color: '#0369A1' }}>
                PostGIS Spatial Hotspot Radar (ST_ClusterDBSCAN :8003)
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                Live density clustering & OSM road snapping: Aggregates recurring defect clusters across Kerala LSGD boundaries.
              </div>
            </div>
          </div>
          <span className="badge badge-info" style={{ fontSize: '0.74rem', padding: '4px 10px' }}>
            Open Radar →
          </span>
        </div>
      </div>

      {/* ── System Live Metrics ── */}
      <div className="grid-4" style={{ marginBottom: 28 }}>
        <StatCard value="YOLO11" label="CV Model (8001)" icon="🤖" color="#16A34A" />
        <StatCard value="PostGIS" label="Road & Hotspots (8003)" icon="📍" color="#0284C7" />
        <StatCard value="Offline" label="Indexed PWA Sync" icon="📡" color="#2563EB" />
        <StatCard value="24/7" label="Civic Action" icon="⚡" color="#D97706" />
      </div>

      {/* ── Ward Notices ── */}
      <div style={{ marginBottom: 24 }}>
        <div className="flex-between" style={{ marginBottom: 12 }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)' }}>
            Ward Infrastructure Notices
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {NOTICE_ITEMS.map((n) => (
            <div
              key={n.title}
              className="card card-sm"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                background: '#FFFFFF',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <span style={{ fontSize: '1.4rem', flexShrink: 0 }}>{n.icon}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-primary)' }}>{n.title}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 2 }}>{n.desc}</div>
              </div>
              <span className="badge" style={{ background: n.tagBg, color: n.tagColor, flexShrink: 0 }}>{n.tag}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
