'use client';

import { useState } from 'react';
import ProtectedRoute from '../../components/ProtectedRoute';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';

export default function AdminDashboard() {
  const { user, accessToken } = useAuth();
  const [testResult, setTestResult] = useState(null);
  const [testLoading, setTestLoading] = useState(false);

  const testEndpoint = async (endpointName) => {
    setTestLoading(true);
    setTestResult(null);
    try {
      const data = await api.auth.testRoleEndpoint(endpointName, accessToken);
      setTestResult({ success: true, data });
    } catch (err) {
      setTestResult({
        success: false,
        status: err.status,
        message: err.message,
        code: err.code,
      });
    } finally {
      setTestLoading(false);
    }
  };

  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <main className="container" style={{ paddingTop: '2.5rem', paddingBottom: '4rem' }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
              <h1 style={{ fontSize: '2rem', fontWeight: 800 }}>Platform Administration</h1>
              <span className="badge badge-purple">Admin Master Access</span>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              Logged in as <strong>{user?.fullName}</strong>. System status, database health, and user role management.
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Role:</span>{' '}
            <span className="badge badge-purple">Admin</span>
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1.25rem',
            marginBottom: '2rem',
          }}
        >
          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>MongoDB Atlas</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.35rem' }}>Connected</div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-green)' }}>rwa_platform database</span>
          </div>
          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Backend API Port</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.35rem' }}>5000</div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-blue)' }}>Node.js + Express JS</span>
          </div>
          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>User Roles Configured</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.35rem' }}>6 Roles</div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-purple)' }}>PRD Section 6 Strict RBAC</span>
          </div>
          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Frontend Framework</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.35rem' }}>Next.js 14</div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)' }}>App Router (JSX)</span>
          </div>
        </div>

        {/* Backend RBAC Verification Card */}
        <div className="card" style={{ marginBottom: '2.5rem', borderColor: 'var(--accent-purple)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                🔐 Live Backend RBAC Authorization Verification
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.2rem' }}>
                Verify Platform Admin authorization with Express RBAC middleware.
              </p>
            </div>
            <span className="badge badge-purple">JWT Bearer Validated</span>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <button
              onClick={() => testEndpoint('admin-only')}
              className="btn btn-primary btn-sm"
              disabled={testLoading}
            >
              Test Authorized Admin Endpoint (/test/admin-only)
            </button>
            <button
              onClick={() => testEndpoint('investor-only')}
              className="btn btn-danger btn-sm"
              disabled={testLoading}
            >
              Test Investor-Only Segregation (/test/investor-only)
            </button>
          </div>

          {testLoading && (
            <div style={{ fontSize: '0.85rem', color: 'var(--accent-blue)' }}>Testing API endpoint...</div>
          )}

          {testResult && (
            <div
              style={{
                background: testResult.success ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                border: `1px solid ${testResult.success ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                borderRadius: '8px',
                padding: '1rem',
                fontSize: '0.85rem',
              }}
            >
              <div style={{ fontWeight: 600, marginBottom: '0.4rem', color: testResult.success ? 'var(--accent-green)' : '#f87171' }}>
                {testResult.success ? '✅ Status 200 OK — Admin Authorized by Backend' : `🚫 Status ${testResult.status} — Access Denied as Expected`}
              </div>
              <pre style={{ overflowX: 'auto', background: '#090d16', padding: '0.75rem', borderRadius: '6px', fontSize: '0.8rem' }}>
                {JSON.stringify(testResult, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* Modules */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
          <div className="card" id="users">
            <h3 style={{ fontSize: '1.15rem', marginBottom: '0.5rem' }}>👥 User Account Management</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '1rem' }}>
              Manage user accounts, assign roles, inspect account status, and manage security parameters.
            </p>
            <div style={{ background: '#0f172a', padding: '0.85rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                <strong>User Model MongoDB Atlas Collection</strong>
                <span className="badge badge-green">Indexed</span>
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Schema: User.model.js (Mongoose)</div>
            </div>
          </div>

          <div className="card" id="system">
            <h3 style={{ fontSize: '1.15rem', marginBottom: '0.5rem' }}>⚙️ System Settings & Security</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '1rem' }}>
              JWT token configuration (15m access / 7d refresh), bcrypt salt rounds (12), CORS policies.
            </p>
            <div style={{ background: '#0f172a', padding: '0.85rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                <strong>JWT & Password Security</strong>
                <span className="badge badge-purple">Bcrypt 12 Rounds</span>
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Tokens stored in localStorage with auto-refresh</div>
            </div>
          </div>
        </div>
      </main>
    </ProtectedRoute>
  );
}
