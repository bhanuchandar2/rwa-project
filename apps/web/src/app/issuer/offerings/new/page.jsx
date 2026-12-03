'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ProtectedRoute from '../../../../components/ProtectedRoute';
import { useAuth } from '../../../../context/AuthContext';
import { api } from '../../../../lib/api';

export default function NewOfferingWizardPage() {
  const router = useRouter();
  const { user } = useAuth();

  const [assets, setAssets] = useState([]);
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [offeringName, setOfferingName] = useState('');
  const [offeringCode, setOfferingCode] = useState('');
  const [tokenPriceUsd, setTokenPriceUsd] = useState(100);
  const [totalTokensOffered, setTotalTokensOffered] = useState(20000);
  const [minTokens, setMinTokens] = useState(5);
  const [maxTokens, setMaxTokens] = useState(2000);
  const [closesAt, setClosesAt] = useState('');
  const [eligibility, setEligibility] = useState('accredited');
  const [lockupDays, setLockupDays] = useState(90);
  const [loadingAssets, setLoadingAssets] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadTokenizedAssets() {
      try {
        const res = await api.assets.list();
        if (res.data) {
          // Filter to approved or tokenized assets
          const eligible = res.data.filter(
            (a) => a.tokenization?.isTokenized || a.dueDiligence?.status === 'tokenized' || a.dueDiligence?.status === 'approved'
          );
          setAssets(eligible);
          if (eligible.length > 0) {
            setSelectedAssetId(eligible[0]._id);
            setOfferingName(`${eligible[0].assetName} Primary Issuance`);
            setOfferingCode(`OFF-${eligible[0].assetSymbol}-01`);
          }
        }
      } catch (err) {
        setError(err.message || 'Failed to load assets.');
      } finally {
        setLoadingAssets(false);
      }
    }
    loadTokenizedAssets();
  }, []);

  const handleAssetChange = (assetId) => {
    setSelectedAssetId(assetId);
    const asset = assets.find((a) => a._id === assetId);
    if (asset) {
      setOfferingName(`${asset.assetName} Primary Issuance`);
      setOfferingCode(`OFF-${asset.assetSymbol}-01`);
    }
  };

  const targetRaise = tokenPriceUsd * totalTokensOffered;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedAssetId) {
      setError('Please select a tokenized asset.');
      return;
    }
    setSubmitting(true);
    setError('');

    try {
      const res = await api.offerings.create({
        assetId: selectedAssetId,
        offeringName,
        offeringCode,
        tokenPriceUsd: Number(tokenPriceUsd),
        totalTokensOffered: Number(totalTokensOffered),
        minSubscriptionTokens: Number(minTokens),
        maxSubscriptionTokens: Number(maxTokens),
        closesAt: closesAt ? new Date(closesAt) : new Date(Date.now() + 60 * 86400 * 1000),
        investorEligibility: eligibility,
        lockupPeriodDays: Number(lockupDays),
        status: 'open',
      });

      if (res.success) {
        router.push(`/issuer/offerings/${res.data._id}`);
      }
    } catch (err) {
      setError(err.message || 'Failed to create offering.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ProtectedRoute allowedRoles={['asset_manager', 'admin']}>
      <main className="container" style={{ padding: '2.5rem 1rem', maxWidth: '750px' }}>
        <div style={{ marginBottom: '1.5rem', fontSize: '0.85rem' }}>
          <Link href="/issuer/offerings" style={{ color: 'var(--accent-blue)' }}>
            ← Back to Offerings
          </Link>
        </div>

        <div style={{ marginBottom: '2rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <span className="badge badge-blue">Issuance Wizard</span>
            <span className="badge badge-purple">Reg D 506(c)</span>
          </div>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, letterSpacing: '-0.02em', marginBottom: '0.25rem' }}>
            Launch Investment Offering
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
            Configure terms, token price, and investor eligibility to open an offering for primary subscription.
          </p>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: '1.5rem' }}>
            <span>⚠️</span>
            <div>{error}</div>
          </div>
        )}

        <div className="card">
          {loadingAssets ? (
            <p style={{ color: 'var(--text-muted)' }}>Loading assets...</p>
          ) : assets.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem' }}>
              <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>
                You have no approved or tokenized assets ready for an offering.
              </p>
              <Link href="/issuer/assets/new" className="btn btn-primary btn-sm">
                + Onboard New Asset
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Select Tokenized Real Estate Asset *</label>
                <select
                  className="form-select"
                  value={selectedAssetId}
                  onChange={(e) => handleAssetChange(e.target.value)}
                  required
                >
                  {assets.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.assetName} ({a.assetSymbol}) — {a.tokenization?.isTokenized ? 'Tokenized' : 'Legal Approved'}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">Offering Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={offeringName}
                    onChange={(e) => setOfferingName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Offering Code / Identifier *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={offeringCode}
                    onChange={(e) => setOfferingCode(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">Token Unit Price (USD) *</label>
                  <input
                    type="number"
                    className="form-input"
                    value={tokenPriceUsd}
                    onChange={(e) => setTokenPriceUsd(Number(e.target.value))}
                    min={1}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Total Tokens Offered *</label>
                  <input
                    type="number"
                    className="form-input"
                    value={totalTokensOffered}
                    onChange={(e) => setTotalTokensOffered(Number(e.target.value))}
                    min={10}
                    required
                  />
                </div>
              </div>

              {/* Real-Time Target Raise Banner */}
              <div
                style={{
                  background: '#0f172a',
                  padding: '1rem',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  marginBottom: '1.25rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Target Primary Raise:</span>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--accent-green)' }}>
                    ${targetRaise.toLocaleString()} USD
                  </div>
                </div>
                <span className="badge badge-green">100% Asset Equity</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">Minimum Subscription (Tokens)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={minTokens}
                    onChange={(e) => setMinTokens(Number(e.target.value))}
                    min={1}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Maximum Subscription (Tokens)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={maxTokens}
                    onChange={(e) => setMaxTokens(Number(e.target.value))}
                    min={minTokens}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">Investor Eligibility</label>
                  <select
                    className="form-select"
                    value={eligibility}
                    onChange={(e) => setEligibility(e.target.value)}
                  >
                    <option value="accredited">Accredited Investors Only (Reg D 506c)</option>
                    <option value="institutional">Institutional Only</option>
                    <option value="all">Qualified Retail & Accredited (Reg A+ / Reg S)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Lock-Up Duration (Days)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={lockupDays}
                    onChange={(e) => setLockupDays(Number(e.target.value))}
                    min={0}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1.5rem' }}>
                <Link href="/issuer/offerings" className="btn btn-outline">
                  Cancel
                </Link>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Creating Offering...' : 'Launch Investment Offering →'}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </ProtectedRoute>
  );
}
