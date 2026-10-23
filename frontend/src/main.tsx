import React, { Component, type ErrorInfo, type ReactNode } from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class RootErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught React Error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '40px 24px', maxWidth: 600, margin: '60px auto', background: '#fff', borderRadius: 16, border: '2px solid #FCA5A5', boxShadow: '0 8px 30px rgba(0,0,0,0.1)', fontFamily: 'system-ui, sans-serif' }}>
          <div style={{ fontSize: '2rem', marginBottom: 12 }}>⚠️</div>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 800, color: '#B91C1C', marginBottom: 8 }}>Application Encountered an Error</h2>
          <p style={{ fontSize: '.88rem', color: '#64748B', lineHeight: 1.5, marginBottom: 16 }}>
            {this.state.error?.message || 'Unknown runtime error occurred.'}
          </p>
          <pre style={{ background: '#F8FAFC', padding: 12, borderRadius: 8, fontSize: '.75rem', overflowX: 'auto', marginBottom: 20, color: '#334155' }}>
            {this.state.error?.stack || ''}
          </pre>
          <button
            onClick={() => {
              localStorage.clear();
              window.location.reload();
            }}
            style={{ background: '#0D2B55', color: '#fff', border: 'none', padding: '10px 20px', borderRadius: 50, fontWeight: 700, cursor: 'pointer' }}
          >
            Clear Cache & Reload →
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// Safely register PWA Service Worker
try {
  import('virtual:pwa-register').then(({ registerSW }) => {
    registerSW({ immediate: true });
  }).catch(() => {});
} catch {}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RootErrorBoundary>
      <App />
    </RootErrorBoundary>
  </React.StrictMode>
)