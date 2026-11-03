import { useState, type FormEvent } from 'react';
import { DEMO_OFFICERS, type OfficerUser } from '../types/officer';
import { loginOfficerByCredentials, loginAsDemoOfficer, setCurrentOfficer } from '../lib/authService';
import { officerLogin } from '../lib/apiService';
import type { View } from '../App';

interface AuthorityLoginPageProps {
  setView: (v: View) => void;
  onLoginSuccess: (officer: OfficerUser) => void;
}

export default function AuthorityLoginPage({ setView, onLoginSuccess }: AuthorityLoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('demo123');
  const [error, setError] = useState<string | null>(null);

  const handleManualLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    // Try backend JWT auth first
    try {
      const resp = await officerLogin(email, password);
      localStorage.setItem('nagar-nivaran:officer-token', resp.access_token);
      // Map backend user to local OfficerUser shape
      const agencyDept = (resp.user.agency || 'LSGD') as any;
      const officer: OfficerUser = {
        id: resp.user.id,
        name: resp.user.name,
        role: 'ae_lsgd',
        designation: `Officer - ${agencyDept}`,
        department: agencyDept,
        departmentName: `${agencyDept} Department`,
        localBody: 'Municipal Corporation',
        district: resp.user.district || 'Ernakulam',
        email: resp.user.email || email,
        avatarColor: '#1565C0',
        jurisdictionScope: `${agencyDept} jurisdiction`,
      };
      setCurrentOfficer(officer);
      onLoginSuccess(officer);
      setView('authority-dashboard');
      return;
    } catch {
      // Backend offline or wrong credentials — fall through to local demo
    }

    const result = loginOfficerByCredentials(email, password);
    if (result.success && result.officer) {
      onLoginSuccess(result.officer);
      setView('authority-dashboard');
    } else {
      setError(result.error || 'Authentication failed. Please verify credentials.');
    }
  };

  const handleQuickDemoLogin = async (officer: OfficerUser) => {
    loginAsDemoOfficer(officer.id);

    // Map department to backend demo credentials so the officer token is saved
    const demoCredentials: Record<string, { email: string; pass: string }> = {
      LSGD: { email: 'lsgd@nagarnivaran.gov.in', pass: 'password123' },
      PWD: { email: 'pwd@nagarnivaran.gov.in', pass: 'password123' },
      KSEB: { email: 'kseb@nagarnivaran.gov.in', pass: 'password123' },
      DDMA: { email: 'ddma@nagarnivaran.gov.in', pass: 'password123' },
    };
    const cred = officer.role === 'secretary'
      ? { email: 'admin@nagarnivaran.gov.in', pass: 'adminpassword' }
      : (demoCredentials[officer.department] || { email: 'admin@nagarnivaran.gov.in', pass: 'adminpassword' });

    try {
      const resp = await officerLogin(cred.email, cred.pass);
      if (resp?.access_token) {
        localStorage.setItem('nagar-nivaran:officer-token', resp.access_token);
      }
    } catch (err) {
      console.warn('Backend login for demo persona failed, falling back to local session:', err);
    }

    onLoginSuccess(officer);
    setView('authority-dashboard');
  };

  return (
    <div style={{ maxWidth: 1040, margin: '0 auto', padding: '24px 16px 80px' }}>
      {/* Top Banner / Gov Header */}
      <div style={{
        background: 'linear-gradient(135deg, #0D2B55 0%, #1565C0 100%)',
        borderRadius: 20,
        padding: '36px 32px',
        color: '#fff',
        border: '1px solid rgba(255,255,255,0.15)',
        boxShadow: '0 12px 32px rgba(13,43,85,0.18)',
        marginBottom: 32,
        position: 'relative',
        overflow: 'hidden',
      }}>
        <div style={{
          position: 'absolute',
          top: -40,
          right: -40,
          width: 220,
          height: 220,
          background: 'radial-gradient(circle, rgba(255,255,255,0.15) 0%, transparent 70%)',
          borderRadius: '50%',
          pointerEvents: 'none',
        }} />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <div style={{
              width: 58,
              height: 58,
              borderRadius: 14,
              background: 'rgba(255,255,255,0.15)',
              border: '1.5px solid rgba(255,255,255,0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.9rem',
              boxShadow: '0 4px 14px rgba(0,0,0,0.15)',
            }}>
              🏛️
            </div>
            <div>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '3px 10px',
                borderRadius: 20,
                background: 'rgba(255,255,255,0.1)',
                fontSize: '0.72rem',
                fontWeight: 600,
                color: '#93C5FD',
                marginBottom: 6,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
              }}>
                <span>⚖️</span> Government of Kerala · LSGD & Line Departments
              </div>
              <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 800, letterSpacing: '-0.02em', color: '#fff' }}>
                Municipal & Statutory Authority Portal
              </h1>
              <p style={{ margin: '6px 0 0', color: '#94A3B8', fontSize: '0.88rem' }}>
                Unified Civic Redressal & Inter-Agency Jurisdiction Execution System
              </p>
            </div>
          </div>

          <button
            onClick={() => setView('gateway')}
            style={{
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.15)',
              color: '#E2E8F0',
              padding: '10px 18px',
              borderRadius: 10,
              fontSize: '0.85rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              transition: 'all 0.2s',
            }}
          >
            <span>←</span> Back to Citizen App
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 28 }}>
        {/* Left: Official Credentials Form */}
        <div style={{
          background: 'var(--card-bg, #ffffff)',
          borderRadius: 18,
          padding: '32px 28px',
          border: '1px solid var(--border-color, #E2E8F0)',
          boxShadow: '0 10px 30px rgba(0,0,0,0.05)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <span style={{ fontSize: '1.2rem' }}>🔐</span>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700 }}>Official Login</h2>
          </div>
          <p style={{ margin: '0 0 24px', fontSize: '0.85rem', color: 'var(--text-muted, #64748B)' }}>
            Enter your departmental government email and security key to access your division grievance queue.
          </p>

          {error && (
            <div style={{
              background: '#FEE2E2',
              border: '1px solid #FCA5A5',
              color: '#991B1B',
              padding: '12px 16px',
              borderRadius: 10,
              fontSize: '0.84rem',
              marginBottom: 20,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}>
              <span>⚠️</span>
              <div>{error}</div>
            </div>
          )}

          <form onSubmit={handleManualLogin}>
            <div style={{ marginBottom: 18 }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 6 }}>
                Official Email / Officer ID
              </label>
              <input
                type="email"
                placeholder="e.g. ae.kochi@lsgd.kerala.gov.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  borderRadius: 10,
                  border: '1px solid #CBD5E1',
                  fontSize: '0.9rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <div style={{ marginBottom: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Security Key / Password</label>
                <span style={{ fontSize: '0.75rem', color: '#64748B' }}>Default: demo123</span>
              </div>
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  borderRadius: 10,
                  border: '1px solid #CBD5E1',
                  fontSize: '0.9rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            <button
              type="submit"
              style={{
                width: '100%',
                padding: '13px',
                borderRadius: 10,
                background: 'linear-gradient(135deg, #1E293B, #0F172A)',
                color: '#fff',
                fontSize: '0.92rem',
                fontWeight: 700,
                border: 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                boxShadow: '0 6px 14px rgba(15,23,42,0.25)',
              }}
            >
              <span>🏛️</span> Authenticate to Dashboard
            </button>
          </form>

          <div style={{ marginTop: 24, padding: '14px', borderRadius: 10, background: '#F8FAFC', border: '1px dashed #CBD5E1' }}>
            <div style={{ fontSize: '0.78rem', color: '#475569', lineHeight: 1.5 }}>
              🛡️ <strong>Statutory Redressal Engine:</strong> Integrated with Kerala Municipality Act 1994, Kerala Highway Protection Act 1999, and KSEB Supply Code 2014.
            </div>
          </div>
        </div>

        {/* Right: 1-Click Demo Personas */}
        <div style={{
          background: 'var(--card-bg, #ffffff)',
          borderRadius: 18,
          padding: '32px 28px',
          border: '1px solid var(--border-color, #E2E8F0)',
          boxShadow: '0 10px 30px rgba(0,0,0,0.05)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: '1.2rem' }}>⚡</span>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700 }}>1-Click Demo Personas</h2>
            </div>
            <span style={{
              background: '#DCFCE7',
              color: '#166534',
              padding: '3px 8px',
              borderRadius: 6,
              fontSize: '0.7rem',
              fontWeight: 700,
            }}>
              Instant Access
            </span>
          </div>
          <p style={{ margin: '0 0 20px', fontSize: '0.85rem', color: 'var(--text-muted, #64748B)' }}>
            Select any official role below to immediately enter their departmental workspace with filtered jurisdiction:
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {DEMO_OFFICERS.map((officer) => (
              <div
                key={officer.id}
                onClick={() => handleQuickDemoLogin(officer)}
                style={{
                  padding: '14px 16px',
                  borderRadius: 12,
                  border: '1px solid #E2E8F0',
                  background: '#F8FAFC',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = officer.avatarColor;
                  e.currentTarget.style.background = '#FFFFFF';
                  e.currentTarget.style.transform = 'translateY(-2px)';
                  e.currentTarget.style.boxShadow = '0 6px 16px rgba(0,0,0,0.06)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = '#E2E8F0';
                  e.currentTarget.style.background = '#F8FAFC';
                  e.currentTarget.style.transform = 'none';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{
                    width: 44,
                    height: 44,
                    borderRadius: 10,
                    background: officer.avatarColor,
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    fontSize: '0.95rem',
                    flexShrink: 0,
                  }}>
                    {officer.department}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 700, fontSize: '0.92rem', color: '#0F172A' }}>
                        {officer.name}
                      </span>
                      <span style={{
                        fontSize: '0.68rem',
                        padding: '2px 6px',
                        borderRadius: 4,
                        background: '#E2E8F0',
                        color: '#475569',
                        fontWeight: 600,
                      }}>
                        {officer.designation}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#64748B', marginTop: 3 }}>
                      📍 {officer.localBody} {officer.wardAssigned ? `· ${officer.wardAssigned}` : ''}
                    </div>
                  </div>
                </div>

                <div style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  background: '#EFF6FF',
                  color: '#2563EB',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  flexShrink: 0,
                }}>
                  Enter →
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
