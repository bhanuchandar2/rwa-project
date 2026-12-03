'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import ProtectedRoute from '../../../components/ProtectedRoute';
import { useAuth } from '../../../context/AuthContext';
import { api } from '../../../lib/api';

function TransferPreCheckContent() {
  const { user } = useAuth();
  const searchParams = useSearchParams();

  const [holdings, setHoldings] = useState([]);
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [recipientWallet, setRecipientWallet] = useState('');
  const [tokenQuantity, setTokenQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [precheckResult, setPrecheckResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadPortfolio() {
      try {
        const res = await api.offerings.getMyHoldings();
        if (res.data && res.data.holdings) {
          setHoldings(res.data.holdings);
          const initialHoldingId = searchParams.get('holdingId');
          if (initialHoldingId) {
            const match = res.data.holdings.find((h) => h._id === initialHoldingId);
            if (match && match.assetId?._id) {
              setSelectedAssetId(match.assetId._id);
            }
          } else if (res.data.holdings.length > 0) {
            setSelectedAssetId(res.data.holdings[0].assetId?._id || '');
          }
        }
      } catch (err) {
        setError(err.message || 'Failed to fetch holdings.');
      } finally {
        setLoading(false);
      }
    }
    loadPortfolio();
  }, [searchParams]);

  const selectedHolding = holdings.find((h) => h.assetId?._id === selectedAssetId);

  const handleRunPreCheck = async (e) => {
    e.preventDefault();
    if (!user?.walletAddress) {
      setError('You must have a verified wallet linked to your account to initiate a transfer.');
      return;
    }
    if (!recipientWallet) {
      setError('Please input a valid recipient Ethereum wallet address.');
      return;
    }

    setChecking(true);
    setError('');
    setPrecheckResult(null);

    try {
      const res = await api.transfers.precheck({
        fromWallet: user.walletAddress,
        toWallet: recipientWallet,
        assetId: selectedAssetId,
        tokenQuantity: Number(tokenQuantity),
      });

      if (res.data) {
        setPrecheckResult(res.data);
      }
    } catch (err) {
      setError(err.message || 'Failed to evaluate transfer rules.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <ProtectedRoute allowedRoles={['investor', 'asset_manager', 'compliance_officer', 'admin']}>
      <main className="container" style={{ padding: '2.5rem 1rem' }}>
        {/* Navigation Breadcrumb */}
        <div style={{ marginBottom: '1.5rem', fontSize: '0.85rem' }}>
          <Link href="/investor/holdings" style={{ color: 'var(--accent-blue)' }}>
            ← Back to My Portfolio
          </Link>
        </div>

        {/* Header */}
        <div style={{ marginBottom: '2rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <span className="badge badge-purple">Secondary P2P Transfers</span>
            <span className="badge badge-blue">Dual Compliance Engine (FR-7 & FR-8)</span>
          </div>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, letterSpacing: '-0.02em', marginBottom: '0.25rem' }}>
            Secondary Transfer Compliance Pre-Check
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
            Regulated security tokens require automated pre-clearance against identity, lock-up periods, and holder ceilings before on-chain execution.
          </p>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: '1.5rem' }}>
            <span>⚠️</span>
            <div>{error}</div>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '2rem' }}>
          {/* Transfer Form */}
          <div className="card">
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '1.25rem' }}>
              Transfer Request Parameters
            </h3>

            {loading ? (
              <p style={{ color: 'var(--text-muted)' }}>Loading holdings...</p>
            ) : holdings.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                <p style={{ marginBottom: '1rem' }}>You do not currently hold any security tokens to transfer.</p>
                <Link href="/investor/offerings" className="btn btn-primary btn-sm">
                  Explore Offerings
                </Link>
              </div>
            ) : (
              <form onSubmit={handleRunPreCheck}>
                <div className="form-group">
                  <label className="form-label">Select Asset to Transfer *</label>
                  <select
                    className="form-select"
                    value={selectedAssetId}
                    onChange={(e) => setSelectedAssetId(e.target.value)}
                    required
                  >
                    {holdings.map((h) => (
                      <option key={h._id} value={h.assetId?._id}>
                        {h.assetId?.assetName} ({h.assetId?.assetSymbol}) — Balance: {h.tokenBalance} Tokens
                      </option>
                    ))}
                  </select>
                  {selectedHolding && (
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.35rem' }}>
                      Available Balance: <strong>{selectedHolding.tokenBalance} Tokens</strong> • Lock-up:{' '}
                      {selectedHolding.lockedUntil && new Date(selectedHolding.lockedUntil) > new Date()
                        ? `Locked until ${new Date(selectedHolding.lockedUntil).toLocaleDateString()}`
                        : 'Cleared for Secondary Transfer'}
                    </span>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label">Sender Wallet (Your Verified Address)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={user?.walletAddress || 'No linked wallet'}
                    disabled
                    style={{ background: '#090d16', color: 'var(--text-muted)', fontSize: '0.85rem' }}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Recipient Ethereum Wallet Address (0x...) *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={recipientWallet}
                    onChange={(e) => setRecipientWallet(e.target.value)}
                    placeholder="0x70997970C51812dc3A010C7d01b50e0d17dc79C8"
                    required
                  />
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Recipient must be KYC-approved and identity claim registered.
                  </span>
                </div>

                <div className="form-group">
                  <label className="form-label">Token Quantity to Transfer *</label>
                  <input
                    type="number"
                    className="form-input"
                    value={tokenQuantity}
                    onChange={(e) => setTokenQuantity(Number(e.target.value))}
                    min={1}
                    max={selectedHolding?.tokenBalance || 100000}
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={checking}
                  style={{ width: '100%', padding: '0.75rem', fontWeight: 700 }}
                >
                  {checking ? 'Evaluating Compliance Rules...' : 'Run Compliance Pre-Check (Evaluate) →'}
                </button>
              </form>
            )}
          </div>

          {/* Compliance Rule Evaluation Output */}
          <div className="card">
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '1rem' }}>
              🛡️ Rule Engine Pre-Check Result
            </h3>

            {!precheckResult ? (
              <div
                style={{
                  padding: '3rem 1rem',
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                  border: '1px dashed var(--border-color)',
                  borderRadius: '8px',
                }}
              >
                <span style={{ fontSize: '2rem', display: 'block', marginBottom: '0.5rem' }}>⚖️</span>
                <p style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: '0.25rem' }}>Awaiting Pre-Check Evaluation</p>
                <p style={{ fontSize: '0.8rem' }}>
                  Input transfer details on the left and run evaluation to simulate on-chain transfer compliance.
                </p>
              </div>
            ) : precheckResult.allowed ? (
              <div
                style={{
                  background: 'rgba(16, 185, 129, 0.08)',
                  border: '1px solid var(--accent-green)',
                  borderRadius: '8px',
                  padding: '1.25rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                  <span style={{ fontSize: '1.25rem', color: 'var(--accent-green)' }}>✓</span>
                  <strong style={{ fontSize: '1rem', color: 'var(--accent-green)' }}>Transfer Permitted & Compliant</strong>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
                  {precheckResult.message}
                </p>

                <div style={{ background: '#0f172a', padding: '0.75rem', borderRadius: '6px', fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Recipient KYC Claim:</span>
                    <strong style={{ color: 'var(--accent-green)' }}>Verified & Active</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Regulatory Lock-Up:</span>
                    <strong style={{ color: 'var(--accent-green)' }}>Cleared</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Jurisdiction Check:</span>
                    <strong style={{ color: 'var(--accent-green)' }}>Permitted</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Holder Limit Ceiling:</span>
                    <strong style={{ color: 'var(--accent-green)' }}>Within Permitted Limit</strong>
                  </div>
                </div>
              </div>
            ) : (
              <div
                style={{
                  background: 'rgba(239, 68, 68, 0.08)',
                  border: '1px solid var(--accent-red)',
                  borderRadius: '8px',
                  padding: '1.25rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                  <span style={{ fontSize: '1.25rem', color: 'var(--accent-red)' }}>⚠️</span>
                  <strong style={{ fontSize: '1rem', color: 'var(--accent-red)' }}>Transfer Denied by Compliance</strong>
                </div>
                <div style={{ marginBottom: '0.75rem' }}>
                  <span className="badge badge-amber" style={{ fontSize: '0.75rem' }}>
                    Reason Code: {precheckResult.reasonCode}
                  </span>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                  {precheckResult.message}
                </p>
                {precheckResult.lockedUntil && (
                  <p style={{ fontSize: '0.75rem', color: 'var(--accent-amber)', marginTop: '0.5rem' }}>
                    Lock-up expires on: {new Date(precheckResult.lockedUntil).toLocaleDateString()}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </ProtectedRoute>
  );
}

export default function SecondaryTransferPreCheckPage() {
  return (
    <Suspense
      fallback={
        <div className="container" style={{ paddingTop: '4rem', textAlign: 'center' }}>
          Loading transfer pre-check console...
        </div>
      }
    >
      <TransferPreCheckContent />
    </Suspense>
  );
}
