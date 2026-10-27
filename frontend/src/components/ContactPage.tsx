import { useState } from 'react';
import type { View } from '../App';

interface ContactPageProps {
  setView: (v: View) => void;
  setGatewaySection: (s: string) => void;
}

export default function ContactPage({ setView, setGatewaySection }: ContactPageProps) {
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 5000);
    setFormData({ name: '', email: '', phone: '', subject: '', message: '' });
  };

  return (
    <div style={{ fontFamily: "'Inter','Outfit',system-ui,sans-serif", minHeight: '100vh', background: '#F4F6F8', display: 'flex', flexDirection: 'column' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Outfit:wght@400;600;700;800;900&display=swap');
        *,*::before,*::after { box-sizing: border-box; }
        .contact-hero-bg {
          background: linear-gradient(135deg, #0A1628 0%, #0D2B55 40%, #1A4A8A 100%);
          position: relative; overflow: hidden;
        }
        .contact-hero-bg::before {
          content: ''; position: absolute; inset: 0;
          background: radial-gradient(ellipse at 70% 40%, rgba(96,165,250,0.12) 0%, transparent 60%);
        }
        .contact-card {
          background: #fff; border-radius: 16px; padding: 28px;
          border: 1px solid #E8EDF5; box-shadow: 0 2px 12px rgba(0,0,0,0.04);
          transition: transform 0.2s, box-shadow 0.2s;
        }
        .contact-card:hover { transform: translateY(-3px); box-shadow: 0 10px 28px rgba(0,0,0,0.07); }
        .contact-input {
          width: 100%; padding: 12px 16px; border: 1.5px solid #E2E8F0;
          border-radius: 10px; font-size: .88rem; font-family: inherit;
          color: #0F172A; outline: none; transition: border-color 0.2s, box-shadow 0.2s;
          background: #F8FAFE;
        }
        .contact-input:focus {
          border-color: #1565C0; box-shadow: 0 0 0 3px rgba(21,101,192,0.1);
          background: #fff;
        }
        .contact-input::placeholder { color: #94A3B8; }
        .contact-textarea {
          width: 100%; padding: 12px 16px; border: 1.5px solid #E2E8F0;
          border-radius: 10px; font-size: .88rem; font-family: inherit;
          color: #0F172A; outline: none; transition: border-color 0.2s, box-shadow 0.2s;
          background: #F8FAFE; resize: vertical; min-height: 120px;
        }
        .contact-textarea:focus {
          border-color: #1565C0; box-shadow: 0 0 0 3px rgba(21,101,192,0.1);
          background: #fff;
        }
        .contact-textarea::placeholder { color: #94A3B8; }
        .contact-submit {
          width: 100%; padding: 14px 0; border-radius: 50px;
          background: linear-gradient(135deg, #0D2B55, #1565C0); color: #fff;
          border: none; font-size: .92rem; font-weight: 700; cursor: pointer;
          transition: all 0.25s; box-shadow: 0 4px 16px rgba(13,43,85,0.25);
          font-family: inherit;
        }
        .contact-submit:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(13,43,85,0.3); }
        .contact-submit:active { transform: translateY(0); }
        .contact-nav-link {
          font-size: .88rem; font-weight: 500; color: rgba(255,255,255,0.7);
          cursor: pointer; transition: color 0.2s; text-decoration: none;
          padding: 4px 0; border-bottom: 2px solid transparent;
        }
        .contact-nav-link:hover { color: #fff; border-bottom-color: #60A5FA; }
        @media(max-width: 900px) {
          .contact-grid { grid-template-columns: 1fr !important; }
          .contact-nav-links { display: none !important; }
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
        <div className="contact-nav-links" style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
          {[
            { label: 'Home', section: 'home' },
            { label: 'About', section: 'about' },
            { label: 'How It Works', section: 'how-it-works' },
            { label: 'FAQs', section: 'faqs' },
            { label: 'Contact', section: 'contact' },
          ].map(l => (
            <span
              key={l.label}
              className="contact-nav-link"
              style={{ color: l.label === 'Contact' ? '#fff' : undefined, borderBottomColor: l.label === 'Contact' ? '#60A5FA' : undefined }}
              onClick={() => {
                if (l.section === 'home') { setView('gateway'); setGatewaySection('home'); }
                else if (l.section === 'about') { setView('about' as any); }
                else if (l.section === 'how-it-works') { setView('how-it-works' as any); }
                else if (l.section === 'faqs') { setView('faqs' as any); }
                else if (l.section === 'contact') { /* already here */ }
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
      <div className="contact-hero-bg" style={{ padding: '80px 48px 60px', textAlign: 'center' }}>
        <div style={{ position: 'relative', zIndex: 2, maxWidth: 800, margin: '0 auto' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(96,165,250,0.15)', border: '1px solid rgba(96,165,250,0.3)', borderRadius: 50, padding: '6px 18px', marginBottom: 24 }}>
            <span style={{ fontSize: '.75rem', fontWeight: 700, color: '#93C5FD', letterSpacing: '.05em' }}>GET IN TOUCH</span>
          </div>
          <h1 style={{ fontSize: 'clamp(2rem, 4vw, 3rem)', fontWeight: 900, color: '#fff', lineHeight: 1.15, marginBottom: 20, fontFamily: "'Outfit',sans-serif" }}>
            Contact<br />
            <span style={{ background: 'linear-gradient(90deg,#60A5FA,#34D399)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Nagar Nivaran</span>
          </h1>
          <p style={{ fontSize: '1.05rem', color: 'rgba(255,255,255,0.7)', lineHeight: 1.7, maxWidth: 600, margin: '0 auto' }}>
            Have questions, feedback, or need support? We're here to help. Reach out through any of the channels below.
          </p>
        </div>
      </div>

      {/* Content */}
      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '56px 32px', width: '100%' }}>
        <div className="contact-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: 36, marginBottom: 56 }}>

          {/* Contact Info */}
          <div>
            <h2 style={{ fontSize: '1.4rem', fontWeight: 900, color: '#0D2B55', marginBottom: 24, fontFamily: "'Outfit',sans-serif" }}>Contact Information</h2>

            {[
              {
                icon: '📍', bg: '#EEF4FF', color: '#1565C0',
                title: 'Office Address',
                lines: ['Local Self Government Department', 'Government Secretariat, Secretariat Rd', 'Thiruvananthapuram, Kerala 695001']
              },
              {
                icon: '📞', bg: '#F0FFF4', color: '#16A34A',
                title: 'Phone',
                lines: ['Helpline: 1800-425-1550 (Toll Free)', 'Office: +91 471 2518-100', 'Available: Mon-Sat, 9 AM - 6 PM IST']
              },
              {
                icon: '📧', bg: '#FFF7ED', color: '#EA580C',
                title: 'Email',
                lines: ['General: support@nagarnivaran.kerala.gov.in', 'Technical: tech@nagarnivaran.kerala.gov.in', 'RTI Queries: rti@nagarnivaran.kerala.gov.in']
              },
              {
                icon: '🌐', bg: '#F5F0FF', color: '#7C3AED',
                title: 'Online',
                lines: ['Website: nagarnivaran.kerala.gov.in', 'Portal: LSGD Portal (lsgkerala.gov.in)', 'Response Time: Within 24 hours']
              },
            ].map(c => (
              <div key={c.title} className="contact-card" style={{ marginBottom: 16, display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                <div style={{ width: 48, height: 48, borderRadius: 12, background: c.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.3rem', flexShrink: 0 }}>{c.icon}</div>
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 800, color: '#0D2B55', marginBottom: 6 }}>{c.title}</h3>
                  {c.lines.map(line => (
                    <div key={line} style={{ fontSize: '.84rem', color: '#475569', lineHeight: 1.65 }}>{line}</div>
                  ))}
                </div>
              </div>
            ))}

            {/* Working Hours */}
            <div className="contact-card" style={{ marginTop: 16, background: 'linear-gradient(135deg,#0D2B55,#1A4A8A)', border: 'none', padding: '24px 28px' }}>
              <h3 style={{ fontSize: '.95rem', fontWeight: 800, color: '#fff', marginBottom: 14 }}>🕐 Working Hours</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {[
                  { day: 'Monday - Friday', time: '9:00 AM - 6:00 PM', active: true },
                  { day: 'Saturday', time: '9:00 AM - 1:00 PM', active: true },
                  { day: 'Sunday & Holidays', time: 'Closed', active: false },
                ].map(h => (
                  <div key={h.day} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '.82rem', color: 'rgba(255,255,255,0.7)' }}>{h.day}</span>
                    <span style={{
                      fontSize: '.78rem', fontWeight: 700,
                      color: h.active ? '#34D399' : '#F87171',
                      background: h.active ? 'rgba(52,211,153,0.15)' : 'rgba(248,113,113,0.15)',
                      padding: '3px 10px', borderRadius: 50,
                    }}>{h.time}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Contact Form */}
          <div className="contact-card" style={{ padding: '36px 32px' }}>
            <h2 style={{ fontSize: '1.3rem', fontWeight: 900, color: '#0D2B55', marginBottom: 8 }}>Send Us a Message</h2>
            <p style={{ fontSize: '.85rem', color: '#64748B', marginBottom: 28 }}>Fill out the form below and our team will respond within 24 hours.</p>

            {submitted && (
              <div style={{ background: '#ECFDF5', border: '1.5px solid #A7F3D0', borderRadius: 12, padding: '14px 18px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: '1.2rem' }}>✅</span>
                <div>
                  <div style={{ fontSize: '.88rem', fontWeight: 700, color: '#065F46' }}>Message Sent Successfully!</div>
                  <div style={{ fontSize: '.78rem', color: '#059669' }}>We'll get back to you within 24 hours.</div>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '.78rem', fontWeight: 700, color: '#374151', marginBottom: 6 }}>Full Name *</label>
                  <input
                    className="contact-input"
                    placeholder="Enter your full name"
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '.78rem', fontWeight: 700, color: '#374151', marginBottom: 6 }}>Email Address *</label>
                  <input
                    className="contact-input"
                    type="email"
                    placeholder="your.email@example.com"
                    value={formData.email}
                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '.78rem', fontWeight: 700, color: '#374151', marginBottom: 6 }}>Phone Number</label>
                  <input
                    className="contact-input"
                    placeholder="+91 XXXXX XXXXX"
                    value={formData.phone}
                    onChange={e => setFormData({ ...formData, phone: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '.78rem', fontWeight: 700, color: '#374151', marginBottom: 6 }}>Subject *</label>
                  <select
                    className="contact-input"
                    value={formData.subject}
                    onChange={e => setFormData({ ...formData, subject: e.target.value })}
                    required
                    style={{ cursor: 'pointer' }}
                  >
                    <option value="">Select a topic</option>
                    <option value="general">General Inquiry</option>
                    <option value="technical">Technical Support</option>
                    <option value="complaint">Complaint Follow-up</option>
                    <option value="feedback">Feedback & Suggestions</option>
                    <option value="rti">RTI Request</option>
                    <option value="partnership">Government Partnership</option>
                  </select>
                </div>
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'block', fontSize: '.78rem', fontWeight: 700, color: '#374151', marginBottom: 6 }}>Message *</label>
                <textarea
                  className="contact-textarea"
                  placeholder="Describe your query or feedback in detail..."
                  value={formData.message}
                  onChange={e => setFormData({ ...formData, message: e.target.value })}
                  required
                />
              </div>

              <button type="submit" className="contact-submit">
                Send Message →
              </button>
            </form>
          </div>
        </div>

        {/* District Offices */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 900, color: '#0D2B55', marginBottom: 8, fontFamily: "'Outfit',sans-serif" }}>District LSGD Offices</h2>
          <p style={{ fontSize: '.88rem', color: '#64748B' }}>Nagar Nivaran is operational across all 14 districts of Kerala</p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginBottom: 56 }}>
          {[
            'Thiruvananthapuram', 'Kollam', 'Pathanamthitta', 'Alappuzha',
            'Kottayam', 'Idukki', 'Ernakulam', 'Thrissur',
            'Palakkad', 'Malappuram', 'Kozhikode', 'Wayanad',
            'Kannur', 'Kasaragod',
          ].map(d => (
            <span key={d} style={{
              padding: '8px 18px', background: '#fff', borderRadius: 50,
              border: '1px solid #E2E8F0', fontSize: '.82rem', fontWeight: 600,
              color: '#0D2B55', cursor: 'default', transition: 'all 0.2s',
            }}>
              📍 {d}
            </span>
          ))}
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
