'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import ProtectedRoute from '../../components/ProtectedRoute';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';

export default function AssetManagerDashboard() {
  const { user, accessToken } = useAuth();
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);

  // RBAC test state
  const [testResult, setTestResult] = useState(null);
  const [testLoading, setTestLoading] = useState(false);

  useEffect(() => {
    async function loadAssets() {
      try {
        const res = await api.assets.list();
        if (res.data) setAssets(res.data);
      } catch (err) {
        console.warn('Could not load assets:', err);
      } finally {
        setLoading(false);
      }
    }
    loadAssets();
  }, []);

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

  const totalValuation = assets.reduce(
    (acc, a) => acc + (a.financials?.currentValuationUsd || 0),
    0
  );
  const approvedAssets = assets.filter((a) => a.dueDiligence?.status === 'approved').length;

  return (
    <ProtectedRoute allowedRoles={['asset_manager', 'admin']}>
      <main className="container" style={{ paddingTop: '2.5rem', paddingBottom: '4rem' }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
              <h1 style={{ fontSize: '2rem', fontWeight: 800 }}>Asset Manager Workspace</h1>
              <span className="badge badge-green">Issuer Access</span>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              Welcome, <strong>{user?.fullName}</strong>. Manage property onboarding, due diligence files, valuations, and cap table servicing.
            </p>
          </div>
          <div>
            <Link href="/issuer/assets/new" className="btn btn-primary">
              + Onboard New Property
            </Link>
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
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Onboarded Properties</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.35rem' }}>
              {assets.length} Properties
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-green)' }}>Commercial Real Estate</span>
          </div>
          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Total Valuation Under Mgt</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.35rem' }}>
              ${totalValuation.toLocaleString()} USD
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Combined asset value</span>
          </div>
          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Approved for Tokenization</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.35rem' }}>
              {approvedAssets} Approved
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-blue)' }}>Passed Legal Due Diligence</span>
          </div>
          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Cap Table Servicing</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.35rem' }}>Ready</div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-green)' }}>ERC-3643 Distributions</span>
          </div>
        </div>

        {/* Live Onboarded Assets Section */}
        <div className="card" style={{ marginBottom: '2.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                🏢 Managed Commercial Properties (Task 3.1 & 3.5)
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                Onboarded assets, SPV structures, and live data rooms.
              </p>
            </div>
            <Link href="/issuer/assets/new" className="btn btn-primary btn-sm">
              + Add Property
            </Link>
          </div>

          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              Loading managed properties...
            </div>
          ) : assets.length === 0 ? (
            <div style={{ padding: '2.5rem', textAlign: 'center', background: '#0f172a', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🏗️</div>
              <h4 style={{ marginBottom: '0.5rem' }}>No properties onboarded yet</h4>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                Start tokenizing your commercial real estate by launching the onboarding wizard.
              </p>
              <Link href="/issuer/assets/new" className="btn btn-primary">
                Launch Onboarding Wizard →
              </Link>
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                gap: '1.25rem',
              }}
            >
              {assets.map((asset) => {
                const status = asset.dueDiligence?.status || 'draft';
                return (
                  <div
                    key={asset._id}
                    style={{
                      background: '#0f172a',
                      padding: '1.25rem',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                        <span className="badge badge-blue">{asset.assetSymbol}</span>
                        <span
                          className={`badge ${
                            status === 'approved'
                              ? 'badge-green'
                              : status === 'submitted'
                              ? 'badge-amber'
                              : status === 'tokenized'
                              ? 'badge-purple'
                              : 'badge-blue'
                          }`}
                        >
                          {status.toUpperCase()}
                        </span>
                      </div>

                      <h4 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.25rem' }}>
                        {asset.assetName}
                      </h4>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
                        {asset.location?.city}, {asset.location?.state} • {asset.propertyType?.replace('_', ' ')}
                      </p>

                      <div style={{ background: '#090d16', padding: '0.75rem', borderRadius: '6px', fontSize: '0.8rem', marginBottom: '1rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                          <span style={{ color: 'var(--text-muted)' }}>Valuation:</span>
                          <strong>${Number(asset.financials?.currentValuationUsd || 0).toLocaleString()}</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                          <span style={{ color: 'var(--text-muted)' }}>Net Yield:</span>
                          <strong style={{ color: 'var(--accent-green)' }}>{asset.financials?.expectedNetYield || 0}% APY</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ color: 'var(--text-muted)' }}>Documents:</span>
                          <span>{asset.documents?.length || 0} Fingerprinted</span>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        SPV: {asset.spvDetails?.jurisdiction}
                      </span>
                      <Link href={`/issuer/assets/${asset._id}`} className="btn btn-outline btn-sm">
                        Open Data Room →
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Backend RBAC Verification Card */}
        <div className="card" style={{ marginBottom: '2.5rem', borderColor: 'var(--accent-green)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                🔐 Live Backend RBAC Authorization Verification
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.2rem' }}>
                Verify Asset Manager authorization with Node.js Express backend middleware.
              </p>
            </div>
            <span className="badge badge-green">JWT Bearer Validated</span>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <button
              onClick={() => testEndpoint('manager-only')}
              className="btn btn-primary btn-sm"
              disabled={testLoading}
            >
              Test Authorized Endpoint (/test/manager-only)
            </button>
            <button
              onClick={() => testEndpoint('investor-only')}
              className="btn btn-danger btn-sm"
              disabled={testLoading}
            >
              Test Unauthorized Endpoint (/test/investor-only)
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
                {testResult.success ? '✅ Status 200 OK — Role Authorized by Backend Middleware' : `🚫 Status ${testResult.status} — Access Denied as Expected`}
              </div>
              <pre style={{ overflowX: 'auto', background: '#090d16', padding: '0.75rem', borderRadius: '6px', fontSize: '0.8rem' }}>
                {JSON.stringify(testResult, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </main>
    </ProtectedRoute>
  );
}
