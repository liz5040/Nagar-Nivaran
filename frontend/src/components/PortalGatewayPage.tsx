import type { View } from '../App';
import type { OfficerUser } from '../types/officer';

interface PortalGatewayPageProps {
  setView: (v: View) => void;
  officer: OfficerUser | null;
  isOnline: boolean;
}

export default function PortalGatewayPage({ setView, officer, isOnline }: PortalGatewayPageProps) {
  return (
    <div style={{
      minHeight: '100vh',
      background: 'radial-gradient(ellipse at top, #1E293B 0%, #0F172A 70%, #020617 100%)',
      color: '#F8FAFC',
      padding: '36px 20px 60px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Background Ambient Glows */}
      <div style={{
        position: 'absolute',
        top: -120,
        left: '20%',
        width: 480,
        height: 480,
        background: 'radial-gradient(circle, rgba(37,99,235,0.2) 0%, transparent 70%)',
        borderRadius: '50%',
        pointerEvents: 'none',
      }} />
      <div style={{
        position: 'absolute',
        bottom: -100,
        right: '15%',
        width: 440,
        height: 440,
        background: 'radial-gradient(circle, rgba(217,119,6,0.15) 0%, transparent 70%)',
        borderRadius: '50%',
        pointerEvents: 'none',
      }} />

      {/* Top Pill / Badge */}
      <div style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        padding: '6px 16px',
        borderRadius: 30,
        background: 'rgba(255,255,255,0.06)',
        border: '1px solid rgba(255,255,255,0.12)',
        fontSize: '0.8rem',
        color: '#93C5FD',
        marginBottom: 20,
        backdropFilter: 'blur(8px)',
      }}>
        <span>🏛️</span>
        <span>Government of Kerala · Urban Governance & Public Works</span>
        <span style={{
          width: 6,
          height: 6,
          borderRadius: '50%',
          background: isOnline ? '#22C55E' : '#EAB308',
          display: 'inline-block',
        }} />
        <span style={{ fontSize: '0.72rem', color: isOnline ? '#86EFAC' : '#FDE047' }}>
          {isOnline ? 'Engines Online' : 'Offline Ready'}
        </span>
      </div>

      {/* Hero Title */}
      <div style={{ textAlign: 'center', maxWidth: 760, marginBottom: 48 }}>
        <h1 style={{
          fontSize: 'clamp(2.2rem, 5vw, 3.4rem)',
          fontWeight: 900,
          letterSpacing: '-0.03em',
          lineHeight: 1.15,
          margin: '0 0 16px',
          background: 'linear-gradient(135deg, #FFFFFF 30%, #94A3B8 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
        }}>
          Nagar Nivaran
        </h1>
        <p style={{
          fontSize: 'clamp(0.95rem, 2vw, 1.15rem)',
          color: '#94A3B8',
          lineHeight: 1.6,
          margin: 0,
        }}>
          AI-Powered Civic Redressal & Inter-Agency Jurisdiction Platform.<br />
          Select your portal to continue:
        </p>
      </div>

      {/* Two Portal Selection Cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 440px))',
        gap: 28,
        width: '100%',
        maxWidth: 960,
        zIndex: 2,
      }}>
        {/* Card 1: Citizen Portal */}
        <div
          onClick={() => setView('home')}
          style={{
            background: 'linear-gradient(180deg, rgba(30, 41, 59, 0.7) 0%, rgba(15, 23, 42, 0.85) 100%)',
            borderRadius: 24,
            padding: '36px 32px',
            border: '1px solid rgba(59, 130, 246, 0.3)',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.3)',
            cursor: 'pointer',
            transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative',
            overflow: 'hidden',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-6px)';
            e.currentTarget.style.borderColor = '#3B82F6';
            e.currentTarget.style.boxShadow = '0 24px 50px rgba(37, 99, 235, 0.25)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'none';
            e.currentTarget.style.borderColor = 'rgba(59, 130, 246, 0.3)';
            e.currentTarget.style.boxShadow = '0 20px 40px rgba(0, 0, 0, 0.3)';
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <div style={{
                width: 60,
                height: 60,
                borderRadius: 16,
                background: 'linear-gradient(135deg, #2563EB, #06B6D4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.9rem',
                boxShadow: '0 10px 20px rgba(37,99,235,0.3)',
              }}>
                📱
              </div>
              <span style={{
                padding: '4px 12px',
                borderRadius: 20,
                background: 'rgba(59, 130, 246, 0.15)',
                color: '#60A5FA',
                fontSize: '0.72rem',
                fontWeight: 700,
                border: '1px solid rgba(59, 130, 246, 0.3)',
              }}>
                Public Citizen PWA
              </span>
            </div>

            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: '0 0 10px', color: '#fff' }}>
              Citizen Portal
            </h2>
            <p style={{ fontSize: '0.88rem', color: '#94A3B8', lineHeight: 1.6, margin: '0 0 24px' }}>
              Report road defects, potholes, streetlights, sanitation, or water issues. Features automatic YOLOv11 AI defect verification, GPS road snapping, and offline sync.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 32 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.82rem', color: '#CBD5E1' }}>
                <span style={{ color: '#38BDF8' }}>✓</span> Instant Photo Defect Scan (YOLOv11 AI)
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.82rem', color: '#CBD5E1' }}>
                <span style={{ color: '#38BDF8' }}>✓</span> GPS Road Snapping & Kerala Ward Resolution
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.82rem', color: '#CBD5E1' }}>
                <span style={{ color: '#38BDF8' }}>✓</span> Works 100% Offline with Auto-Sync
              </div>
            </div>
          </div>

          <button
            style={{
              width: '100%',
              padding: '14px',
              borderRadius: 12,
              background: 'linear-gradient(135deg, #2563EB, #1D4ED8)',
              color: '#fff',
              fontSize: '0.95rem',
              fontWeight: 700,
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              boxShadow: '0 8px 20px rgba(37,99,235,0.35)',
            }}
          >
            Enter Citizen App <span>→</span>
          </button>
        </div>

        {/* Card 2: Authority Portal */}
        <div
          onClick={() => setView(officer ? 'authority-dashboard' : 'authority-login')}
          style={{
            background: 'linear-gradient(180deg, rgba(30, 41, 59, 0.7) 0%, rgba(15, 23, 42, 0.85) 100%)',
            borderRadius: 24,
            padding: '36px 32px',
            border: '1px solid rgba(217, 119, 6, 0.35)',
            boxShadow: '0 20px 40px rgba(0, 0, 0, 0.3)',
            cursor: 'pointer',
            transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative',
            overflow: 'hidden',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-6px)';
            e.currentTarget.style.borderColor = '#F59E0B';
            e.currentTarget.style.boxShadow = '0 24px 50px rgba(217, 119, 6, 0.25)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'none';
            e.currentTarget.style.borderColor = 'rgba(217, 119, 6, 0.35)';
            e.currentTarget.style.boxShadow = '0 20px 40px rgba(0, 0, 0, 0.3)';
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <div style={{
                width: 60,
                height: 60,
                borderRadius: 16,
                background: 'linear-gradient(135deg, #F59E0B, #D97706)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.9rem',
                boxShadow: '0 10px 20px rgba(217,119,6,0.3)',
              }}>
                🏛️
              </div>
              <span style={{
                padding: '4px 12px',
                borderRadius: 20,
                background: 'rgba(217, 119, 6, 0.15)',
                color: '#FBBF24',
                fontSize: '0.72rem',
                fontWeight: 700,
                border: '1px solid rgba(217, 119, 6, 0.3)',
              }}>
                Official Authority Portal
              </span>
            </div>

            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: '0 0 10px', color: '#fff' }}>
              Authority Portal
            </h2>
            <p style={{ fontSize: '0.88rem', color: '#94A3B8', lineHeight: 1.6, margin: '0 0 24px' }}>
              For Municipal Engineers (LSGD), PWD Roads Wing, KSEB & Ward Officers. View statutory RAG legal citations, review AI severity, issue work orders, and re-route jurisdiction.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 32 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.82rem', color: '#CBD5E1' }}>
                <span style={{ color: '#F59E0B' }}>✓</span> Role-Based Workspace (LSGD · PWD · KSEB)
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.82rem', color: '#F59E0B' }}>
                <span style={{ color: '#F59E0B' }}>✓</span> Statutory Citations & Kerala Municipal Act RAG
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.82rem', color: '#F59E0B' }}>
                <span style={{ color: '#F59E0B' }}>✓</span> Work Order Dispatch & Redressal Tracking
              </div>
            </div>
          </div>

          <button
            style={{
              width: '100%',
              padding: '14px',
              borderRadius: 12,
              background: 'linear-gradient(135deg, #D97706, #B45309)',
              color: '#fff',
              fontSize: '0.95rem',
              fontWeight: 700,
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              boxShadow: '0 8px 20px rgba(217,119,6,0.35)',
            }}
          >
            {officer ? `Enter as ${officer.name} (${officer.department})` : 'Official Officer Login'} <span>→</span>
          </button>
        </div>
      </div>

      {/* Footer System Status */}
      <div style={{
        marginTop: 52,
        fontSize: '0.78rem',
        color: '#64748B',
        textAlign: 'center',
        lineHeight: 1.8,
      }}>
        Nagar Nivaran Public Works & Statutory Grievance Redressal Architecture<br />
        <span style={{ color: '#94A3B8' }}>Microservices:</span> YOLOv11 Computer Vision (:8001) · PostGIS Spatial Engine (:8003) · Legal RAG Hybrid Routing (:8000)
      </div>
    </div>
  );
}
