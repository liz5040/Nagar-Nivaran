import { useState } from 'react';
import type { View } from '../App';

interface FAQsPageProps {
  setView: (v: View) => void;
  setGatewaySection: (s: string) => void;
}

const FAQ_DATA = [
  {
    category: 'Getting Started',
    icon: '🚀',
    color: '#1565C0',
    bg: '#EEF4FF',
    items: [
      {
        q: 'What is Nagar Nivaran?',
        a: 'Nagar Nivaran is Kerala\'s AI-powered citizen grievance redressal platform. It enables citizens to report civic issues like potholes, garbage, broken streetlights, and more — and track their resolution in real-time. The platform uses advanced computer vision, geospatial intelligence, and smart routing to ensure fast and accountable governance.'
      },
      {
        q: 'Do I need to create an account to file a complaint?',
        a: 'Yes, you need to verify your identity using your phone number via OTP authentication. This ensures accountability and allows us to send you SMS updates on your complaint status. The process takes less than 30 seconds.'
      },
      {
        q: 'Is Nagar Nivaran available in all districts of Kerala?',
        a: 'Yes, Nagar Nivaran covers all 14 districts of Kerala — from Thiruvananthapuram to Kasaragod. The system works with Municipal Corporations, Municipalities, and Grama Panchayats across the state.'
      },
      {
        q: 'Can I use the app without internet?',
        a: 'Absolutely! Nagar Nivaran is built as an offline-first Progressive Web App (PWA). You can file complaints even without internet connectivity. Your reports are saved locally and automatically sync when you regain internet access.'
      },
    ]
  },
  {
    category: 'Filing Complaints',
    icon: '📋',
    color: '#7C3AED',
    bg: '#F5F0FF',
    items: [
      {
        q: 'What types of issues can I report?',
        a: 'You can report a wide range of civic issues including potholes, road damage, garbage accumulation, broken streetlights, drainage problems, water supply issues, illegal dumping, fallen trees, damaged signage, and more. Our AI system is trained to recognize and verify these categories.'
      },
      {
        q: 'Do I need to upload a photo?',
        a: 'While not strictly mandatory, uploading a clear photo greatly improves the efficiency of your complaint. Our AI system uses the photo to verify and classify the issue automatically, which fast-tracks your complaint through the system. You can either take a photo with your camera or upload from your gallery.'
      },
      {
        q: 'How does the AI verification work?',
        a: 'When you submit a photo, our YOLOv11 computer vision model analyzes it in real-time. It detects and classifies the civic issue (e.g., pothole, garbage pile) and assigns a confidence score. Verified complaints are marked as "AI Verified" and receive priority processing.'
      },
      {
        q: 'What happens if I report a duplicate issue?',
        a: 'Our smart duplicate detection system automatically identifies similar complaints in the same geographic area. If a duplicate is found, your report is clustered with existing complaints — this amplifies the community signal to authorities without creating redundant work orders.'
      },
      {
        q: 'How is my complaint routed to the right authority?',
        a: 'We use GIS (Geographic Information System) to determine your exact ward and jurisdiction, then RAG (Retrieval-Augmented Generation) AI to match your complaint type with the correct government department and officer. This ensures your complaint reaches the right person without manual intervention.'
      },
    ]
  },
  {
    category: 'Tracking & Resolution',
    icon: '🔍',
    color: '#EA580C',
    bg: '#FFF7ED',
    items: [
      {
        q: 'How can I track my complaint status?',
        a: 'Navigate to "Track Complaints" in the citizen portal to see all your filed reports with real-time status updates. Each complaint shows a detailed timeline including AI verification, department assignment, work order creation, and resolution status. You also receive SMS notifications at each stage.'
      },
      {
        q: 'What do the different complaint statuses mean?',
        a: 'REPORTED: Complaint submitted. AI VERIFIED: Photo verified by our AI. ASSIGNED: Routed to the correct officer. IN PROGRESS: Work order created, maintenance underway. RESOLVED: Officer has marked the issue as fixed. CONFIRMED: You have verified the resolution. REOPENED: You reported the fix was unsatisfactory.'
      },
      {
        q: 'How do I verify a resolution?',
        a: 'When your complaint is resolved, you\'ll receive an SMS notification. Open the complaint to see the before-and-after photo comparison. You can then confirm the fix is satisfactory (with a 1-5 star rating and optional feedback), or reopen the complaint if the issue persists.'
      },
      {
        q: 'What is the average resolution time?',
        a: 'The current average resolution time across Kerala is approximately 2.8 days, though this varies by issue type and jurisdiction. Critical infrastructure issues like road damage are typically prioritized and resolved faster.'
      },
    ]
  },
  {
    category: 'Authority & Technical',
    icon: '🛡️',
    color: '#16A34A',
    bg: '#F0FFF4',
    items: [
      {
        q: 'I am a government officer. How do I access the authority dashboard?',
        a: 'Click "I am an Authority" on the gateway page and log in with your official LSGD credentials. The dashboard gives you access to the grievance inbox, spatial ward map, work order management, and governance analytics for your jurisdiction.'
      },
      {
        q: 'Is my personal data safe?',
        a: 'Yes. We follow strict data protection protocols. Your phone number is used only for OTP verification and SMS notifications. Location data is used solely for routing your complaint to the correct jurisdiction. We do not share personal information with third parties.'
      },
      {
        q: 'What technology powers Nagar Nivaran?',
        a: 'Nagar Nivaran is built on a modern tech stack: React PWA frontend, Python/FastAPI backend, YOLOv11 for computer vision, GIS services for geospatial intelligence, RAG-based AI for smart routing, and SQLite for data storage. The system is designed for reliability, speed, and offline capability.'
      },
      {
        q: 'Can I access Nagar Nivaran on any device?',
        a: 'Yes! Nagar Nivaran is a Progressive Web App (PWA) that works on any device with a web browser — smartphones, tablets, laptops, and desktops. You can install it on your phone for a native app-like experience.'
      },
    ]
  },
];

export default function FAQsPage({ setView, setGatewaySection }: FAQsPageProps) {
  const [openItems, setOpenItems] = useState<Set<string>>(new Set());

  const toggleItem = (key: string) => {
    setOpenItems(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div style={{ fontFamily: "'Inter','Outfit',system-ui,sans-serif", minHeight: '100vh', background: '#F4F6F8', display: 'flex', flexDirection: 'column' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Outfit:wght@400;600;700;800;900&display=swap');
        *,*::before,*::after { box-sizing: border-box; }
        .faq-hero-bg {
          background: linear-gradient(135deg, #0A1628 0%, #0D2B55 40%, #1A4A8A 100%);
          position: relative; overflow: hidden;
        }
        .faq-hero-bg::before {
          content: ''; position: absolute; inset: 0;
          background: radial-gradient(ellipse at 50% 30%, rgba(96,165,250,0.12) 0%, transparent 60%);
        }
        .faq-item {
          background: #fff; border-radius: 12px; border: 1px solid #E8EDF5;
          margin-bottom: 8px; overflow: hidden;
          transition: box-shadow 0.2s;
        }
        .faq-item:hover { box-shadow: 0 4px 16px rgba(0,0,0,0.06); }
        .faq-question {
          display: flex; align-items: center; justify-content: space-between;
          padding: 18px 24px; cursor: pointer; gap: 16;
          background: transparent; border: none; width: 100%;
          text-align: left; font-family: inherit;
        }
        .faq-question:hover { background: #F8FAFE; }
        .faq-answer {
          padding: 0 24px 20px; font-size: .88rem; color: #475569;
          line-height: 1.75; border-top: 1px solid #F0F4F8;
          padding-top: 16px; margin: 0 12px;
        }
        .faq-chevron {
          width: 28px; height: 28px; border-radius: 50%;
          background: #F0F4FA; display: flex; align-items: center;
          justify-content: center; flex-shrink: 0;
          transition: transform 0.25s, background 0.2s;
          font-size: .8rem; color: #64748B;
        }
        .faq-chevron.open { transform: rotate(180deg); background: #EEF4FF; color: #1565C0; }
        .faq-nav-link {
          font-size: .88rem; font-weight: 500; color: rgba(255,255,255,0.7);
          cursor: pointer; transition: color 0.2s; text-decoration: none;
          padding: 4px 0; border-bottom: 2px solid transparent;
        }
        .faq-nav-link:hover { color: #fff; border-bottom-color: #60A5FA; }
        @media(max-width: 768px) {
          .faq-nav-links { display: none !important; }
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
        <div className="faq-nav-links" style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
          {[
            { label: 'Home', section: 'home' },
            { label: 'About', section: 'about' },
            { label: 'How It Works', section: 'how-it-works' },
            { label: 'FAQs', section: 'faqs' },
            { label: 'Contact', section: 'contact' },
          ].map(l => (
            <span
              key={l.label}
              className="faq-nav-link"
              style={{ color: l.label === 'FAQs' ? '#fff' : undefined, borderBottomColor: l.label === 'FAQs' ? '#60A5FA' : undefined }}
              onClick={() => {
                if (l.section === 'home') { setView('gateway'); setGatewaySection('home'); }
                else if (l.section === 'about') { setView('about' as any); }
                else if (l.section === 'how-it-works') { setView('how-it-works' as any); }
                else if (l.section === 'faqs') { /* already here */ }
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
      <div className="faq-hero-bg" style={{ padding: '80px 48px 60px', textAlign: 'center' }}>
        <div style={{ position: 'relative', zIndex: 2, maxWidth: 800, margin: '0 auto' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(96,165,250,0.15)', border: '1px solid rgba(96,165,250,0.3)', borderRadius: 50, padding: '6px 18px', marginBottom: 24 }}>
            <span style={{ fontSize: '.75rem', fontWeight: 700, color: '#93C5FD', letterSpacing: '.05em' }}>HELP & SUPPORT</span>
          </div>
          <h1 style={{ fontSize: 'clamp(2rem, 4vw, 3rem)', fontWeight: 900, color: '#fff', lineHeight: 1.15, marginBottom: 20, fontFamily: "'Outfit',sans-serif" }}>
            Frequently Asked<br />
            <span style={{ background: 'linear-gradient(90deg,#60A5FA,#34D399)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Questions</span>
          </h1>
          <p style={{ fontSize: '1.05rem', color: 'rgba(255,255,255,0.7)', lineHeight: 1.7, maxWidth: 600, margin: '0 auto' }}>
            Everything you need to know about using Nagar Nivaran for reporting and tracking civic issues across Kerala.
          </p>
        </div>
      </div>

      {/* FAQ Content */}
      <div style={{ maxWidth: 900, margin: '0 auto', padding: '48px 32px', width: '100%' }}>
        {FAQ_DATA.map(cat => (
          <div key={cat.category} style={{ marginBottom: 48 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: cat.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.3rem' }}>{cat.icon}</div>
              <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#0D2B55' }}>{cat.category}</h2>
              <span style={{ fontSize: '.72rem', fontWeight: 600, color: cat.color, background: cat.bg, padding: '3px 10px', borderRadius: 50 }}>{cat.items.length} questions</span>
            </div>
            {cat.items.map((item, i) => {
              const key = `${cat.category}-${i}`;
              const isOpen = openItems.has(key);
              return (
                <div key={key} className="faq-item">
                  <button className="faq-question" onClick={() => toggleItem(key)}>
                    <span style={{ fontSize: '.92rem', fontWeight: 700, color: '#0D2B55' }}>{item.q}</span>
                    <div className={`faq-chevron${isOpen ? ' open' : ''}`}>▼</div>
                  </button>
                  {isOpen && (
                    <div className="faq-answer">{item.a}</div>
                  )}
                </div>
              );
            })}
          </div>
        ))}

        {/* Still have questions */}
        <div style={{ background: 'linear-gradient(135deg,#0D2B55,#1A4A8A)', borderRadius: 20, padding: '40px 32px', textAlign: 'center', marginTop: 20 }}>
          <div style={{ fontSize: '2rem', marginBottom: 16 }}>💬</div>
          <h3 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#fff', marginBottom: 10 }}>Still Have Questions?</h3>
          <p style={{ fontSize: '.92rem', color: 'rgba(255,255,255,0.7)', marginBottom: 24, maxWidth: 450, margin: '0 auto 24px' }}>
            Can't find what you're looking for? Reach out to our support team and we'll get back to you within 24 hours.
          </p>
          <button
            onClick={() => setView('contact' as any)}
            style={{ padding: '12px 32px', borderRadius: 50, background: '#fff', color: '#0D2B55', border: 'none', fontSize: '.9rem', fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 16px rgba(0,0,0,0.15)', transition: 'all 0.2s' }}
          >
            Contact Support →
          </button>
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
