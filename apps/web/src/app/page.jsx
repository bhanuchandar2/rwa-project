'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth, getRoleDashboardUrl } from '../context/AuthContext';

export default function HomePage() {
  const { user, isAuthenticated } = useAuth();
  const [health, setHealth] = useState(null);
  const [loadingHealth, setLoadingHealth] = useState(true);
  const [healthError, setHealthError] = useState(null);

  const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000')
    .trim()
    .replace(/\/+$/, '');

  useEffect(() => {
    fetch(`${apiUrl}/api/health`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
        return res.json();
      })
      .then((json) => {
        if (json.success && json.data) {
          setHealth(json.data);
        } else {
          setHealthError('Backend response invalid');
        }
      })
      .catch((err) => {
        setHealthError(err.message || 'Cannot reach backend service');
      })
      .finally(() => setLoadingHealth(false));
  }, [apiUrl]);

  return (
    <main style={{ minHeight: '100vh', paddingBottom: '4rem' }}>
      {/* Hero Section */}
      <section className="container" style={{ paddingTop: '3.5rem', paddingBottom: '2.5rem' }}>
        <div style={{ maxWidth: '850px' }}>
          <div style={{ display: 'inline-flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
            <span className="badge badge-green">Pure JavaScript (JSX)</span>
            <span className="badge badge-amber">MongoDB Atlas Connected</span>
            <span className="badge badge-purple">Milestone 1 Task 1.4 Active</span>
          </div>

          <h1
            style={{
              fontSize: '2.85rem',
              fontWeight: 800,
              lineHeight: 1.2,
              marginBottom: '1.25rem',
              background: 'linear-gradient(135deg, #ffffff 0%, #cbd5e1 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Real-World Asset Tokenization Infrastructure
          </h1>

          <p
            style={{
              fontSize: '1.15rem',
              color: 'var(--text-muted)',
              marginBottom: '2rem',
              lineHeight: 1.6,
            }}
          >
            An end-to-end compliant platform to tokenize commercial real estate, private funds,
            and environmental assets. Connecting legal structuring, on-chain compliance, and
            automated investor servicing.
          </p>

          {/* Action Call to Action */}
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '2.5rem' }}>
            {isAuthenticated && user ? (
              <Link href={getRoleDashboardUrl(user.role)} className="btn btn-primary">
                Open Your {user.role.replace('_', ' ').toUpperCase()} Dashboard →
              </Link>
            ) : (
              <>
                <Link href="/login" className="btn btn-primary">
                  Sign In to Platform →
                </Link>
                <Link href="/register" className="btn btn-outline">
                  Create New Account
                </Link>
              </>
            )}
          </div>

          {/* Backend Status Live Card */}
          <div
            className="card"
            style={{
              borderLeft:
                health?.status === 'ok'
                  ? '4px solid var(--accent-green)'
                  : '4px solid var(--accent-amber)',
              marginBottom: '2rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-main)' }}>
                  Backend API & Database Health (Port 5000)
                </h4>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                  Target: <code>{apiUrl}/api/health</code>
                </p>
              </div>
              <div>
                {loadingHealth && <span className="badge badge-amber">Checking...</span>}
                {!loadingHealth && health?.status === 'ok' && (
                  <span className="badge badge-green">Connected • Healthy</span>
                )}
                {!loadingHealth && healthError && (
                  <span className="badge badge-amber">Offline (Run npm run dev)</span>
                )}
              </div>
            </div>

            {health && (
              <div
                style={{
                  marginTop: '1rem',
                  paddingTop: '0.75rem',
                  borderTop: '1px solid var(--border-color)',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                  gap: '1rem',
                  fontSize: '0.8rem',
                }}
              >
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Service:</span>{' '}
                  <strong>{health.service}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Version:</span>{' '}
                  <strong>{health.version}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Database:</span>{' '}
                  <strong style={{ color: 'var(--accent-green)' }}>{health.database}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Uptime:</span>{' '}
                  <strong>{health.uptimeSeconds}s</strong>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Role Portals Grid */}
      <section className="container" style={{ marginBottom: '3.5rem' }}>
        <div style={{ marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>
            Role-Based Portals (PRD Section 18)
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
            Click any portal below to test role navigation and role-based route protection:
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: '1.5rem',
          }}
        >
          {/* 1. Investor */}
          <Link href="/investor" style={{ textDecoration: 'none' }}>
            <div className="card" style={{ height: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span className="badge badge-blue">investor</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--accent-blue)' }}>Protected →</span>
              </div>
              <h3 style={{ fontSize: '1.2rem', marginBottom: '0.5rem' }}>Investor Portal</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1rem' }}>
                Explore open offerings, complete KYC verification, e-sign subscription agreements, and track holdings.
              </p>
            </div>
          </Link>

          {/* 2. Asset Manager */}
          <Link href="/issuer" style={{ textDecoration: 'none' }}>
            <div className="card" style={{ height: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span className="badge badge-green">asset_manager</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--accent-green)' }}>Protected →</span>
              </div>
              <h3 style={{ fontSize: '1.2rem', marginBottom: '0.5rem' }}>Asset Manager Workspace</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1rem' }}>
                Onboard commercial real estate, configure SPV legal terms, manage cap tables, and execute rent distributions.
              </p>
            </div>
          </Link>

          {/* 3. Compliance Officer */}
          <Link href="/compliance" style={{ textDecoration: 'none' }}>
            <div className="card" style={{ height: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span className="badge badge-amber">compliance_officer</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--accent-amber)' }}>Protected →</span>
              </div>
              <h3 style={{ fontSize: '1.2rem', marginBottom: '0.5rem' }}>Compliance Console</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1rem' }}>
                Review investor KYC submissions, manage jurisdiction transfer rules, and monitor blocked transfers with audit logs.
              </p>
            </div>
          </Link>

          {/* 4. Legal Officer */}
          <Link href="/legal" style={{ textDecoration: 'none' }}>
            <div className="card" style={{ height: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span className="badge badge-cyan">legal_officer</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)' }}>Protected →</span>
              </div>
              <h3 style={{ fontSize: '1.2rem', marginBottom: '0.5rem' }}>Legal Officer Workspace</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1rem' }}>
                Draft & verify Delaware LLC SPV deeds, review subscription agreements, and cryptographic document anchors.
              </p>
            </div>
          </Link>

          {/* 5. Auditor */}
          <Link href="/auditor" style={{ textDecoration: 'none' }}>
            <div className="card" style={{ height: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span className="badge badge-blue">auditor</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--accent-blue)' }}>Protected →</span>
              </div>
              <h3 style={{ fontSize: '1.2rem', marginBottom: '0.5rem' }}>Auditor Portal</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1rem' }}>
                Read-only explorer with cryptographic document hash verifier and exportable evidence packs for regulatory review.
              </p>
            </div>
          </Link>

          {/* 6. Admin */}
          <Link href="/admin" style={{ textDecoration: 'none' }}>
            <div className="card" style={{ height: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span className="badge badge-purple">admin</span>
                <span style={{ fontSize: '0.75rem', color: 'var(--accent-purple)' }}>Protected →</span>
              </div>
              <h3 style={{ fontSize: '1.2rem', marginBottom: '0.5rem' }}>Platform Administrator</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1rem' }}>
                Configure system settings, monitor service health, and manage user accounts and security roles.
              </p>
            </div>
          </Link>
        </div>
      </section>

      {/* Roadmap Tracker */}
      <section className="container">
        <div
          className="card"
          style={{
            background: 'linear-gradient(135deg, #182234 0%, #0f172a 100%)',
            borderColor: 'var(--accent-blue)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Project Roadmap (Target: 50% Guide Review)</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                Pure JavaScript architecture (Next.js + Node.js + Express + MongoDB Atlas).
              </p>
            </div>
            <span className="badge badge-green">Pure JavaScript</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.9rem' }}>
              <span>✅ <strong>Task 1.1:</strong> Monorepo Scaffolding (Next.js, Express, Shared Packages in JS)</span>
              <span className="badge badge-green">Done</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.9rem' }}>
              <span>✅ <strong>Task 1.2:</strong> MongoDB Atlas Connection & User Mongoose Model (JS)</span>
              <span className="badge badge-green">Done</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.9rem' }}>
              <span>✅ <strong>Task 1.3:</strong> Authentication & Role-Based Middleware in Express (JS)</span>
              <span className="badge badge-green">Done</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.9rem' }}>
              <span>🔄 <strong>Task 1.4:</strong> Next.js Role-Based Navigation & Auth Context (JSX)</span>
              <span className="badge badge-blue">Implemented & Testing</span>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
