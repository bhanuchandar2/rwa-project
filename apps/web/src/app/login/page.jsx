'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth, getRoleDashboardUrl } from '../../context/AuthContext';

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, user } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // If already authenticated, offer quick navigation
  if (isAuthenticated && user) {
    const targetUrl = getRoleDashboardUrl(user.role);
    return (
      <div className="container" style={{ maxWidth: '480px', marginTop: '4rem' }}>
        <div className="card" style={{ textAlign: 'center', padding: '2.5rem' }}>
          <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>👋</div>
          <h2 style={{ marginBottom: '0.5rem' }}>Already Logged In</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
            You are signed in as <strong>{user.fullName}</strong> ({user.role}).
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
            <button
              onClick={() => router.push(targetUrl)}
              className="btn btn-primary"
            >
              Go to Your Dashboard ({user.role})
            </button>
            <Link href="/" className="btn btn-outline">
              Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!email || !password) {
      setFormError('Please enter both your email and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await login({ email: email.trim().toLowerCase(), password });
      if (result.success && result.user) {
        const dest = getRoleDashboardUrl(result.user.role);
        router.push(dest);
      } else {
        setFormError(result.error || 'Invalid email or password.');
      }
    } catch (err) {
      setFormError(err.message || 'An unexpected error occurred during login.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Helper to quickly fill credentials for testing
  const fillSampleAccount = (sampleEmail, sampleRole) => {
    setEmail(sampleEmail);
    setPassword('Password123!');
    setFormError('');
  };

  return (
    <div className="container" style={{ maxWidth: '520px', paddingTop: '3rem', paddingBottom: '3rem' }}>
      <div className="card" style={{ padding: '2.5rem 2rem' }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #38bdf8 0%, #6366f1 100%)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 'bold',
              color: '#fff',
              fontSize: '1.25rem',
              marginBottom: '0.75rem',
            }}
          >
            R
          </div>
          <h1 style={{ fontSize: '1.65rem', fontWeight: 700, letterSpacing: '-0.02em' }}>
            Sign In to Platform
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginTop: '0.35rem' }}>
            Access your compliant RWA tokenization workspace
          </p>
        </div>

        {/* Error Alert */}
        {formError && (
          <div className="alert alert-error">
            <span>⚠️</span>
            <div>{formError}</div>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="login-email">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              className="form-input"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="login-password">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              className="form-input"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={isSubmitting}
            style={{ width: '100%', marginTop: '0.75rem', padding: '0.75rem' }}
          >
            {isSubmitting ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>

        {/* Footer Link */}
        <div
          style={{
            marginTop: '1.75rem',
            paddingTop: '1.25rem',
            borderTop: '1px solid var(--border-color)',
            textAlign: 'center',
            fontSize: '0.875rem',
            color: 'var(--text-muted)',
          }}
        >
          Don&apos;t have an account yet?{' '}
          <Link href="/register" style={{ color: 'var(--accent-blue)', fontWeight: 600 }}>
            Register new account
          </Link>
        </div>

        {/* Demo Fast-Fill Section */}
        <div
          style={{
            marginTop: '1.5rem',
            padding: '1rem',
            background: 'rgba(15, 23, 42, 0.6)',
            borderRadius: '8px',
            border: '1px dashed var(--border-color)',
          }}
        >
          <div
            style={{
              fontSize: '0.75rem',
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              color: 'var(--text-muted)',
              marginBottom: '0.6rem',
            }}
          >
            Quick Fill Demo Accounts (Password123!)
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fillSampleAccount('investor@rwa.test', 'investor')}
            >
              Investor
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fillSampleAccount('manager@rwa.test', 'asset_manager')}
            >
              Asset Manager
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fillSampleAccount('compliance@rwa.test', 'compliance_officer')}
            >
              Compliance
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fillSampleAccount('legal@rwa.test', 'legal_officer')}
            >
              Legal
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fillSampleAccount('auditor@rwa.test', 'auditor')}
            >
              Auditor
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fillSampleAccount('admin@rwa.test', 'admin')}
            >
              Admin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
