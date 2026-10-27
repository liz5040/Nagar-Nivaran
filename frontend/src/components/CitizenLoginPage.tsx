import { useState } from 'react';
import type { View } from '../App';
import { type CitizenUser, DEMO_CITIZENS } from '../types/citizen';
import { loginCitizen } from '../lib/citizenAuthService';
import { requestCitizenOtp, verifyCitizenOtp } from '../lib/apiService';

interface CitizenLoginPageProps {
  setView: (v: View) => void;
  onLoginSuccess?: (citizen: CitizenUser) => void;
}

const KERALA_DISTRICTS = [
  'Alappuzha',
  'Ernakulam',
  'Idukki',
  'Kannur',
  'Kasaragod',
  'Kollam',
  'Kottayam',
  'Kozhikode',
  'Malappuram',
  'Palakkad',
  'Pathanamthitta',
  'Thiruvananthapuram',
  'Thrissur',
  'Wayanad',
];

export default function CitizenLoginPage({ setView, onLoginSuccess }: CitizenLoginPageProps) {
  const [tab, setTab] = useState<'otp' | 'demo' | 'register'>('otp');
  const [phone, setPhone] = useState('9847012345');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Whether the backend OTP flow is active (123456) or local fallback (1234)
  const [backendMode, setBackendMode] = useState(false);

  // Registration state
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regDistrict, setRegDistrict] = useState('Ernakulam');
  const [regWard, setRegWard] = useState('');

  async function handleSendOtp() {
    if (phone.replace(/\D/g, '').length < 10) {
      setError('Please enter a valid 10-digit mobile number');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await requestCitizenOtp(phone.replace(/\D/g, ''));
      setBackendMode(true);
      setOtp('123456'); // Auto-fill backend demo OTP
    } catch {
      // Backend offline - fall back to local simulation
      setBackendMode(false);
      setOtp('1234'); // Auto-fill local demo OTP
    } finally {
      setOtpSent(true);
      setLoading(false);
    }
  }

  async function handleVerifyOtp() {
    const validOtp = backendMode ? '123456' : '1234';
    if (otp !== validOtp && otp !== '123456' && otp !== '1234') {
      setError(`Invalid OTP code. Enter ${validOtp} to verify.`);
      return;
    }
    setLoading(true);
    // Try backend verification first
    if (backendMode || otp === '123456') {
      try {
        const cleanPhone = phone.replace(/\D/g, '');
        const resp = await verifyCitizenOtp(cleanPhone, otp);
        // Store JWT for API calls
        localStorage.setItem('nagar-nivaran:citizen-token', resp.access_token);
        localStorage.setItem('nagar-nivaran:user-phone', cleanPhone);
        const backendCitizen: CitizenUser = {
          id: resp.user.id,
          name: resp.user.name,
          phone: `+91 ${cleanPhone.slice(-10)}`,
          district: resp.user.district || 'Ernakulam',
          localBody: 'Kochi Municipal Corporation',
          ward: 'Ward 10',
          verified: true,
          joinedAt: new Date().toISOString(),
          avatarColor: '#10B981',
          initials: resp.user.name.slice(0, 2).toUpperCase(),
        };
        loginCitizen(backendCitizen);
        if (onLoginSuccess) onLoginSuccess(backendCitizen);
        setView('home');
        setLoading(false);
        return;
      } catch {
        // Fall through to local simulation
      }
    }

    // Local simulation fallback
    const cleanPhone = phone.replace(/\D/g, '');
    const matched = DEMO_CITIZENS.find((c) => c.phone.replace(/\D/g, '').includes(cleanPhone));

    const citizenUser: CitizenUser = matched || {
      id: `cit-${Date.now().toString().slice(-4)}`,
      name: 'Kerala Citizen',
      phone: `+91 ${cleanPhone.slice(-10)}`,
      district: 'Ernakulam',
      localBody: 'Kochi Municipal Corporation',
      ward: 'Ward 10',
      verified: true,
      joinedAt: new Date().toISOString(),
      avatarColor: '#10B981',
      initials: 'KC',
    };

    loginCitizen(citizenUser);
    if (onLoginSuccess) onLoginSuccess(citizenUser);
    setView('home');
    setLoading(false);
  }

  function handleSelectDemo(citizen: CitizenUser) {
    loginCitizen(citizen);
    if (onLoginSuccess) onLoginSuccess(citizen);
    setView('home');
  }

  function handleRegister() {
    if (!regName.trim() || regPhone.replace(/\D/g, '').length < 10) {
      setError('Please provide your name and 10-digit phone number');
      return;
    }

    const words = regName.trim().split(' ');
    const initials =
      words.length >= 2
        ? (words[0][0] + words[1][0]).toUpperCase()
        : regName.slice(0, 2).toUpperCase();

    const newCitizen: CitizenUser = {
      id: `cit-${Date.now().toString().slice(-4)}`,
      name: regName.trim(),
      phone: `+91 ${regPhone.replace(/\D/g, '').slice(-10)}`,
      district: regDistrict,
      localBody: `${regDistrict} LSGD Division`,
      ward: regWard.trim() ? `Ward ${regWard.trim()}` : 'Ward 01',
      verified: true,
      joinedAt: new Date().toISOString(),
      avatarColor: '#2563EB',
      initials,
    };

    loginCitizen(newCitizen);
    if (onLoginSuccess) onLoginSuccess(newCitizen);
    setView('home');
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#F0F4F9',
        fontFamily: "'Inter','Outfit',system-ui,sans-serif",
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Outfit:wght@600;700;800;900&display=swap');
        *,*::before,*::after { box-sizing: border-box; }
        .cl-tab-btn {
          flex: 1; padding: 11px 8px; border: none; background: transparent;
          font-size: .84rem; font-weight: 700; cursor: pointer; border-bottom: 2.5px solid transparent;
          color: #64748B; transition: all .18s;
        }
        .cl-tab-btn.active {
          color: #0D2B55; border-bottom-color: #1565C0;
        }
        .cl-input {
          width: 100%; padding: 12px 14px; border: 1.5px solid #CBD5E1; border-radius: 10px;
          font-size: .92rem; color: #1E293B; outline: none; transition: border-color .15s;
          background: #fff;
        }
        .cl-input:focus { border-color: #1565C0; box-shadow: 0 0 0 3px rgba(21,101,192,0.12); }
        .cl-btn-primary {
          width: 100%; padding: 13px; border-radius: 50px; background: #0D2B55; color: #fff;
          font-size: .9rem; font-weight: 700; border: none; cursor: pointer; transition: all .2s;
          display: flex; align-items: center; justify-content: center; gap: 8px;
          box-shadow: 0 4px 14px rgba(13,43,85,.24);
        }
        .cl-btn-primary:hover { background: #1A4A8A; transform: translateY(-1px); }
        .cl-demo-card {
          border: 1.5px solid #E2E8F0; border-radius: 12px; padding: 14px;
          display: flex; align-items: center; gap: 14px; cursor: pointer;
          transition: all .18s; background: #fff;
        }
        .cl-demo-card:hover {
          border-color: #1565C0; transform: translateY(-2px); box-shadow: 0 6px 16px rgba(21,101,192,0.1);
        }
      `}</style>

      {/* Top Header */}
      <header
        style={{
          background: '#fff',
          borderBottom: '1px solid #E2E8F0',
          padding: '0 36px',
          height: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div
          style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}
          onClick={() => setView('gateway')}
        >
          <div
            style={{
              width: 38,
              height: 38,
              background: 'linear-gradient(135deg,#0D2B55,#1565C0)',
              borderRadius: 9,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.2rem',
            }}
          >
            🏛️
          </div>
          <div>
            <div style={{ fontSize: '.94rem', fontWeight: 800, color: '#0D2B55', lineHeight: 1.1 }}>
              Nagar Nivaran
            </div>
            <div style={{ fontSize: '.62rem', color: '#64748B', fontWeight: 600 }}>
              Citizen Grievance & Resolution Portal
            </div>
          </div>
        </div>

        <button
          onClick={() => setView('gateway')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            background: 'transparent',
            border: '1.5px solid #CBD5E1',
            borderRadius: 50,
            padding: '7px 16px',
            fontSize: '.82rem',
            fontWeight: 600,
            color: '#334155',
            cursor: 'pointer',
          }}
        >
          ← Back to Gateway
        </button>
      </header>

      {/* Main Content Card */}
      <main
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '32px 16px',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: 480,
            background: '#fff',
            borderRadius: 20,
            boxShadow: '0 10px 32px rgba(13,43,85,0.08)',
            border: '1px solid #E2E8F0',
            overflow: 'hidden',
          }}
        >
          {/* Card Banner */}
          <div
            style={{
              background: 'linear-gradient(135deg, #0D2B55 0%, #1565C0 100%)',
              color: '#fff',
              padding: '28px 24px 22px',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: '50%',
                background: 'rgba(255,255,255,0.15)',
                margin: '0 auto 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.6rem',
                border: '1.5px solid rgba(255,255,255,0.3)',
              }}
            >
              👤
            </div>
            <h1
              style={{
                fontSize: '1.35rem',
                fontWeight: 900,
                marginBottom: 4,
                fontFamily: "'Outfit', sans-serif",
              }}
            >
              Citizen Portal Access
            </h1>
            <p style={{ fontSize: '.8rem', color: 'rgba(255,255,255,0.85)', lineHeight: 1.45 }}>
              Track complaints, receive resolution notices, and verify fixes directly with LSGD & PWD
              officers.
            </p>
          </div>

          {/* Navigation Tabs */}
          <div style={{ display: 'flex', borderBottom: '1px solid #E2E8F0', background: '#F8FAFC' }}>
            <button
              className={`cl-tab-btn ${tab === 'otp' ? 'active' : ''}`}
              onClick={() => {
                setTab('otp');
                setError(null);
              }}
            >
              📱 Mobile OTP
            </button>
            <button
              className={`cl-tab-btn ${tab === 'demo' ? 'active' : ''}`}
              onClick={() => {
                setTab('demo');
                setError(null);
              }}
            >
              ⚡ Quick Select
            </button>
            <button
              className={`cl-tab-btn ${tab === 'register' ? 'active' : ''}`}
              onClick={() => {
                setTab('register');
                setError(null);
              }}
            >
              ✍️ Register
            </button>
          </div>

          {/* Tab Body */}
          <div style={{ padding: '26px 24px' }}>
            {error && (
              <div
                style={{
                  background: '#FEF2F2',
                  border: '1px solid #FCA5A5',
                  color: '#B91C1C',
                  padding: '10px 14px',
                  borderRadius: 8,
                  fontSize: '.82rem',
                  marginBottom: 16,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <span>⚠️</span>
                <span>{error}</span>
              </div>
            )}

            {/* TAB 1: Mobile OTP */}
            {tab === 'otp' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '.78rem',
                      fontWeight: 700,
                      color: '#334155',
                      marginBottom: 6,
                    }}
                  >
                    Mobile Number
                  </label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <div
                      style={{
                        padding: '12px 14px',
                        background: '#F1F5F9',
                        border: '1.5px solid #CBD5E1',
                        borderRadius: 10,
                        fontSize: '.88rem',
                        fontWeight: 700,
                        color: '#475569',
                      }}
                    >
                      +91
                    </div>
                    <input
                      type="tel"
                      className="cl-input"
                      placeholder="Enter 10-digit mobile"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      maxLength={12}
                    />
                  </div>
                  <div style={{ fontSize: '.72rem', color: '#64748B', marginTop: 4 }}>
                    Default demo number: <strong>98470 12345</strong> (Aishwarya S.)
                  </div>
                </div>

                {!otpSent ? (
                  <button className="cl-btn-primary" onClick={handleSendOtp} disabled={loading}>
                    {loading ? 'Sending OTP...' : 'Send OTP Verification Code →'}
                  </button>
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 14,
                      background: '#F8FAFC',
                      padding: 16,
                      borderRadius: 12,
                      border: '1px solid #E2E8F0',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <label style={{ fontSize: '.8rem', fontWeight: 700, color: '#334155' }}>
                        Enter 4-Digit OTP
                      </label>
                      <span
                        style={{
                          fontSize: '.74rem',
                          color: '#1565C0',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                        onClick={handleSendOtp}
                      >
                        Resend OTP
                      </span>
                    </div>

                    <input
                      type="text"
                      className="cl-input"
                      style={{
                        textAlign: 'center',
                        fontSize: '1.3rem',
                        fontWeight: 800,
                        letterSpacing: '0.4em',
                      }}
                      placeholder="1234"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      maxLength={4}
                    />

                    <div
                      style={{
                        fontSize: '.74rem',
                        color: '#059669',
                        background: '#ECFDF5',
                        padding: '6px 10px',
                        borderRadius: 6,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <span>ℹ️</span> Demo OTP code <strong>1234</strong> has been pre-filled for you.
                    </div>

                    <button className="cl-btn-primary" onClick={handleVerifyOtp}>
                      Verify & Access Dashboard →
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: Demo Citizen Selection */}
            {tab === 'demo' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <p style={{ fontSize: '.78rem', color: '#64748B', marginBottom: 4 }}>
                  Select an authenticated demo citizen profile to experience personalized tracking and
                  issue resolution:
                </p>

                {DEMO_CITIZENS.map((c) => (
                  <div key={c.id} className="cl-demo-card" onClick={() => handleSelectDemo(c)}>
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: '50%',
                        background: c.avatarColor,
                        color: '#fff',
                        fontSize: '.95rem',
                        fontWeight: 800,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {c.initials}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: '.88rem',
                          fontWeight: 700,
                          color: '#0D2B55',
                        }}
                      >
                        <span>{c.name}</span>
                        <span
                          style={{
                            fontSize: '.62rem',
                            background: '#ECFDF5',
                            color: '#059669',
                            padding: '1px 6px',
                            borderRadius: 10,
                            fontWeight: 700,
                          }}
                        >
                          ✓ Verified
                        </span>
                      </div>
                      <div style={{ fontSize: '.74rem', color: '#64748B', marginTop: 2 }}>
                        {c.district} • {c.ward}
                      </div>
                      <div style={{ fontSize: '.7rem', color: '#94A3B8' }}>{c.phone}</div>
                    </div>
                    <span style={{ fontSize: '.88rem', color: '#1565C0', fontWeight: 700 }}>
                      Enter →
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* TAB 3: New Citizen Registration */}
            {tab === 'register' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '.78rem',
                      fontWeight: 700,
                      color: '#334155',
                      marginBottom: 5,
                    }}
                  >
                    Full Name
                  </label>
                  <input
                    type="text"
                    className="cl-input"
                    placeholder="e.g. Maya Nair"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                  />
                </div>

                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '.78rem',
                      fontWeight: 700,
                      color: '#334155',
                      marginBottom: 5,
                    }}
                  >
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    className="cl-input"
                    placeholder="10-digit mobile"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label
                      style={{
                        display: 'block',
                        fontSize: '.78rem',
                        fontWeight: 700,
                        color: '#334155',
                        marginBottom: 5,
                      }}
                    >
                      District
                    </label>
                    <select
                      className="cl-input"
                      value={regDistrict}
                      onChange={(e) => setRegDistrict(e.target.value)}
                      style={{ padding: '11px 12px' }}
                    >
                      {KERALA_DISTRICTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      style={{
                        display: 'block',
                        fontSize: '.78rem',
                        fontWeight: 700,
                        color: '#334155',
                        marginBottom: 5,
                      }}
                    >
                      Ward / Locality
                    </label>
                    <input
                      type="text"
                      className="cl-input"
                      placeholder="e.g. Ward 08"
                      value={regWard}
                      onChange={(e) => setRegWard(e.target.value)}
                    />
                  </div>
                </div>

                <button className="cl-btn-primary" style={{ marginTop: 8 }} onClick={handleRegister}>
                  Create Verified Citizen Account →
                </button>
              </div>
            )}
          </div>

          {/* Footer security tag */}
          <div
            style={{
              background: '#F8FAFC',
              borderTop: '1px solid #E2E8F0',
              padding: '12px 24px',
              fontSize: '.7rem',
              color: '#64748B',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
            }}
          >
            <span>🔒</span>
            <span>LSGD Kerala • Official Citizen Grievance Identity Framework</span>
          </div>
        </div>
      </main>
    </div>
  );
}
