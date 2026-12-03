'use client';

import { useAuth, getRoleDashboardUrl } from '../context/AuthContext';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function ProtectedRoute({ children, allowedRoles = [] }) {
  const router = useRouter();
  const { user, isAuthenticated, loading, logout } = useAuth();

  // 1. Session is still hydrating / verifying
  if (loading) {
    return (
      <div className="container" style={{ maxWidth: '480px', marginTop: '6rem', textAlign: 'center' }}>
        <div className="card" style={{ padding: '3rem 2rem' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              border: '3px solid var(--border-color)',
              borderTopColor: 'var(--accent-blue)',
              borderRadius: '50%',
              margin: '0 auto 1.5rem',
              animation: 'spin 1s linear infinite',
            }}
          />
          <h3 style={{ fontSize: '1.2rem', marginBottom: '0.5rem' }}>Verifying Session...</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            Checking cryptographic token authorization and permissions.
          </p>
          <style jsx>{`
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          `}</style>
        </div>
      </div>
    );
  }

  // 2. Unauthenticated user -> Prompt login
  if (!isAuthenticated || !user) {
    return (
      <div className="container" style={{ maxWidth: '520px', marginTop: '5rem' }}>
        <div className="card" style={{ textAlign: 'center', padding: '3rem 2rem' }}>
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🔒</div>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>Authentication Required</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '2rem', lineHeight: 1.5 }}>
            You must be signed in with a valid cryptographic JWT session to access this protected area.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
            <Link href="/login" className="btn btn-primary">
              Sign In to Continue
            </Link>
            <Link href="/register" className="btn btn-outline">
              Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 3. User is authenticated, but their role is NOT authorized for this view -> 403 Forbidden
  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    const userHome = getRoleDashboardUrl(user.role);
    return (
      <div className="container" style={{ maxWidth: '580px', marginTop: '5rem' }}>
        <div
          className="card"
          style={{
            textAlign: 'center',
            padding: '3rem 2rem',
            borderColor: 'rgba(239, 68, 68, 0.4)',
          }}
        >
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🚫</div>
          <span className="badge badge-red" style={{ marginBottom: '1rem' }}>
            403 - Role Access Restricted
          </span>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '0.75rem' }}>Access Denied</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '1.5rem', lineHeight: 1.6 }}>
            Your account is currently signed in as <strong>{user.fullName}</strong> with role{' '}
            <code style={{ color: 'var(--accent-amber)' }}>{user.role}</code>.
            <br />
            This portal is strictly segregated for:{' '}
            <strong>{allowedRoles.join(', ')}</strong>.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', alignItems: 'center' }}>
            <button
              onClick={() => router.push(userHome)}
              className="btn btn-primary"
              style={{ width: '100%', maxWidth: '320px' }}
            >
              Go to Your Portal ({user.role})
            </button>
            <button
              onClick={() => {
                logout();
                router.push('/login');
              }}
              className="btn btn-secondary btn-sm"
              style={{ marginTop: '0.5rem' }}
            >
              Switch Account (Log Out)
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 4. Authorized -> Render portal content
  return <>{children}</>;
}
