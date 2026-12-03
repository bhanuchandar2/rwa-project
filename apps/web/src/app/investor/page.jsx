'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import ProtectedRoute from '../../components/ProtectedRoute';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';

export default function InvestorDashboard() {
  const { user, accessToken, refreshProfile } = useAuth();
  const [testResult, setTestResult] = useState(null);
  const [testLoading, setTestLoading] = useState(false);

  // Wallet Linking State (Task 2.4)
  const [walletInput, setWalletInput] = useState('');
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletChallenge, setWalletChallenge] = useState(null);
  const [walletError, setWalletError] = useState('');
  const [walletSuccess, setWalletSuccess] = useState('');

  // KYC Record State
  const [kycData, setKycData] = useState(null);

  useEffect(() => {
    async function fetchKyc() {
      try {
        const res = await api.kyc.getMyRecord();
        if (res.data) setKycData(res.data);
      } catch (err) {
        console.warn('Could not load KYC record:', err);
      }
    }
    fetchKyc();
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

  // Wallet linking flows
  const handleRequestChallenge = async (e) => {
    e.preventDefault();
    setWalletError('');
    setWalletSuccess('');

    if (!walletInput || !/^0x[a-fA-F0-9]{40}$/.test(walletInput.trim())) {
      setWalletError('Please enter a valid 42-character Ethereum address (0x...).');
      return;
    }

    setWalletLoading(true);
    try {
      const res = await api.wallet.getChallenge(walletInput.trim());
      if (res.success && res.data) {
        setWalletChallenge(res.data);
      } else {
        setWalletError(res.message || 'Failed to generate challenge.');
      }
    } catch (err) {
      setWalletError(err.message || 'Challenge generation failed.');
    } finally {
      setWalletLoading(false);
    }
  };

  const handleSignAndLink = async () => {
    setWalletLoading(true);
    setWalletError('');
    try {
      // Simulating cryptographic personal_sign challenge
      const simulatedSignature = `0xsim_${Date.now()}_signed_by_${walletChallenge.walletAddress}`;
      const res = await api.wallet.verifyLink(walletChallenge.walletAddress, simulatedSignature);
      if (res.success && res.data) {
        setWalletSuccess('Wallet verified and linked to your investor identity successfully!');
        setWalletChallenge(null);
        setWalletInput('');
        await refreshProfile();
      } else {
        setWalletError(res.message || 'Failed to verify wallet signature.');
      }
    } catch (err) {
      setWalletError(err.message || 'Wallet linking failed.');
    } finally {
      setWalletLoading(false);
    }
  };

  const handleUnlinkWallet = async () => {
    if (!confirm('Are you sure you want to unlink your verified wallet address?')) return;
    setWalletLoading(true);
    setWalletError('');
    try {
      await api.wallet.unlink();
      setWalletSuccess('Wallet address unlinked.');
      await refreshProfile();
    } catch (err) {
      setWalletError(err.message || 'Failed to unlink wallet.');
    } finally {
      setWalletLoading(false);
    }
  };

  const kycStatus = kycData?.complianceReview?.status || user?.kycStatus || 'not_started';

  return (
    <ProtectedRoute allowedRoles={['investor']}>
      <main className="container" style={{ paddingTop: '2.5rem', paddingBottom: '4rem' }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
              <h1 style={{ fontSize: '2rem', fontWeight: 800 }}>Investor Portal</h1>
              <span className="badge badge-blue">Investor Access</span>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              Welcome back, <strong>{user?.fullName}</strong>. Explore tokenized real-world asset offerings and manage your portfolio.
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Account Status:</span>{' '}
            <span className="badge badge-green">{user?.accountStatus || 'active'}</span>
          </div>
        </div>

        {/* Milestone 2: KYC Verification Action Banner */}
        <div
          className="card"
          style={{
            marginBottom: '2rem',
            background:
              kycStatus === 'approved'
                ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(15, 23, 42, 0.6) 100%)'
                : 'linear-gradient(135deg, rgba(56, 189, 248, 0.1) 0%, rgba(15, 23, 42, 0.6) 100%)',
            borderColor: kycStatus === 'approved' ? 'var(--accent-green)' : 'var(--accent-blue)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
                <span style={{ fontSize: '1.25rem' }}>
                  {kycStatus === 'approved' ? '🛡️' : '📑'}
                </span>
                <strong style={{ fontSize: '1.05rem' }}>
                  {kycStatus === 'approved' && 'KYC Verification: Approved & Active'}
                  {kycStatus === 'pending_review' && 'KYC Verification: Pending Compliance Officer Review'}
                  {kycStatus === 'in_progress' && 'KYC Verification: Action Required / Under Revision'}
                  {kycStatus === 'rejected' && 'KYC Verification: Rejected'}
                  {kycStatus === 'not_started' && 'KYC Verification Required (Milestone 2)'}
                </strong>
                <span
                  className={`badge ${
                    kycStatus === 'approved'
                      ? 'badge-green'
                      : kycStatus === 'pending_review'
                      ? 'badge-amber'
                      : kycStatus === 'rejected'
                      ? 'badge-red'
                      : 'badge-blue'
                  }`}
                >
                  {kycStatus.replace('_', ' ').toUpperCase()}
                </span>
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                {kycStatus === 'approved' &&
                  `Investor Classification: ${user?.investorClassification || 'retail'}. You are eligible to subscribe to Reg D / Reg S token offerings.`}
                {kycStatus === 'pending_review' &&
                  'Your documents and simulated verification checks are in the queue for compliance review.'}
                {kycStatus === 'not_started' &&
                  'Complete your identity verification and classification to unlock commercial real estate offerings.'}
                {kycStatus === 'in_progress' &&
                  'The compliance team requested additional information. Please check your verification center.'}
              </p>
            </div>

            <div>
              <Link href="/investor/verification" className="btn btn-primary btn-sm">
                {kycStatus === 'approved' ? 'View Verification Details →' : 'Open Verification Center →'}
              </Link>
            </div>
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
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>KYC Status</span>
            <div style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: '0.35rem' }}>
              {kycStatus.replace('_', ' ').toUpperCase()}
            </div>
            <span
              style={{
                fontSize: '0.75rem',
                color: kycStatus === 'approved' ? 'var(--accent-green)' : 'var(--accent-amber)',
              }}
            >
              Class: {user?.investorClassification || 'unclassified'}
            </span>
          </div>

          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Linked EVM Wallet</span>
            <div style={{ fontSize: '1.1rem', fontWeight: 700, marginTop: '0.35rem', fontFamily: 'monospace' }}>
              {user?.walletAddress
                ? `${user.walletAddress.slice(0, 6)}...${user.walletAddress.slice(-4)}`
                : 'Not Linked'}
            </div>
            <span
              style={{
                fontSize: '0.75rem',
                color: user?.isWalletVerified ? 'var(--accent-green)' : 'var(--text-muted)',
              }}
            >
              {user?.isWalletVerified ? '✓ Verified on-chain' : 'Action Required'}
            </span>
          </div>

          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Active Offerings</span>
            <div style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: '0.35rem' }}>2 Available</div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-blue)' }}>Commercial Real Estate</span>
          </div>

          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Portfolio Value</span>
            <div style={{ fontSize: '1.25rem', fontWeight: 700, marginTop: '0.35rem' }}>$0.00 USD</div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>0 Tokenized Assets</span>
          </div>
        </div>

        {/* Task 2.4: Simulated Wallet Linking Component */}
        <div className="card" style={{ marginBottom: '2.5rem', borderColor: 'var(--accent-cyan)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                🔗 EVM Wallet Linking & Verification (Task 2.4)
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.2rem' }}>
                Link an Ethereum/Polygon wallet to hold compliant ERC-3643 securities.
              </p>
            </div>
            <div>
              {user?.isWalletVerified ? (
                <span className="badge badge-green">✓ Wallet Verified</span>
              ) : (
                <span className="badge badge-amber">Unlinked</span>
              )}
            </div>
          </div>

          {walletError && (
            <div className="alert alert-error">
              <span>⚠️</span>
              <div>{walletError}</div>
            </div>
          )}
          {walletSuccess && (
            <div className="alert alert-success">
              <span>✓</span>
              <div>{walletSuccess}</div>
            </div>
          )}

          {user?.isWalletVerified && user.walletAddress ? (
            <div
              style={{
                background: 'rgba(15, 23, 42, 0.6)',
                padding: '1.25rem',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '1rem',
              }}
            >
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>
                  Linked Verified Address:
                </span>
                <code style={{ fontSize: '1rem', color: 'var(--accent-cyan)', fontWeight: 600 }}>
                  {user.walletAddress}
                </code>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                  Verified At: {new Date(user.walletVerifiedAt || Date.now()).toLocaleString()}
                </div>
              </div>
              <button
                onClick={handleUnlinkWallet}
                className="btn btn-danger btn-sm"
                disabled={walletLoading}
              >
                Unlink Wallet
              </button>
            </div>
          ) : (
            <div>
              {!walletChallenge ? (
                <form onSubmit={handleRequestChallenge} style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Enter Ethereum Address (0x...)"
                    value={walletInput}
                    onChange={(e) => setWalletInput(e.target.value)}
                    style={{ flex: 1, minWidth: '300px' }}
                    required
                  />
                  <button type="submit" className="btn btn-primary" disabled={walletLoading}>
                    {walletLoading ? 'Generating...' : 'Generate Verification Challenge'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setWalletInput('0x71C8364437a9B35F1CECA38AC1c261234567890a')}
                  >
                    Quick Fill Sample
                  </button>
                </form>
              ) : (
                <div
                  style={{
                    background: 'rgba(15, 23, 42, 0.8)',
                    padding: '1.25rem',
                    borderRadius: '8px',
                    border: '1px solid var(--accent-cyan)',
                  }}
                >
                  <h4 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--accent-cyan)', marginBottom: '0.5rem' }}>
                    Simulated Cryptographic Challenge
                  </h4>
                  <pre
                    style={{
                      background: '#090d16',
                      padding: '0.75rem',
                      borderRadius: '6px',
                      fontSize: '0.8rem',
                      color: 'var(--text-muted)',
                      marginBottom: '1rem',
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    {walletChallenge.message}
                  </pre>
                  <div style={{ display: 'flex', gap: '0.75rem' }}>
                    <button
                      onClick={handleSignAndLink}
                      className="btn btn-primary"
                      disabled={walletLoading}
                    >
                      {walletLoading ? 'Verifying Proof...' : 'Sign Message & Link Wallet'}
                    </button>
                    <button
                      onClick={() => setWalletChallenge(null)}
                      className="btn btn-outline"
                      disabled={walletLoading}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Backend RBAC Verification Card */}
        <div className="card" style={{ marginBottom: '2.5rem', borderColor: 'var(--accent-blue)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                🔐 Live Backend RBAC Authorization Verification
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.2rem' }}>
                Verify that your JWT access token is validated by the Express RBAC middleware.
              </p>
            </div>
            <span className="badge badge-blue">JWT Bearer Validated</span>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <button
              onClick={() => testEndpoint('investor-only')}
              className="btn btn-primary btn-sm"
              disabled={testLoading}
            >
              Test Authorized Endpoint (/test/investor-only)
            </button>
            <button
              onClick={() => testEndpoint('admin-only')}
              className="btn btn-danger btn-sm"
              disabled={testLoading}
            >
              Test Unauthorized Endpoint (/test/admin-only)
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

        {/* Investor Feature Modules */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
          <div className="card" id="offerings">
            <h3 style={{ fontSize: '1.15rem', marginBottom: '0.5rem' }}>🏢 Live Offerings</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '1rem' }}>
              Compliant real estate security tokens with automated dividend distributions and legal SPV structuring.
            </p>
            <div style={{ background: '#0f172a', padding: '0.85rem', borderRadius: '8px', border: '1px solid var(--border-color)', marginBottom: '0.75rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                <strong>Austin Tech Park SPV</strong>
                <span className="badge badge-blue">Target: 8.5% APY</span>
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Class A Office • Delaware LLC • ERC-3643</div>
            </div>
          </div>

          <div className="card" id="holdings">
            <h3 style={{ fontSize: '1.15rem', marginBottom: '0.5rem' }}>📊 Portfolio & Yields</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', marginBottom: '1rem' }}>
              Tokenized assets held in your verified compliant wallet address.
            </p>
            <div style={{ background: '#0f172a', padding: '1.5rem', borderRadius: '8px', border: '1px solid var(--border-color)', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              {kycStatus === 'approved' && user?.isWalletVerified ? (
                <span>0 Security tokens currently subscribed. Ready to participate in open offerings.</span>
              ) : (
                <span>Complete KYC verification and link an Ethereum wallet to unlock subscription.</span>
              )}
            </div>
          </div>
        </div>
      </main>
    </ProtectedRoute>
  );
}
