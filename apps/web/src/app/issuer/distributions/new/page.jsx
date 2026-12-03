'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ProtectedRoute from '../../../../components/ProtectedRoute';
import { useAuth } from '../../../../context/AuthContext';
import { api } from '../../../../lib/api';

export default function NewDistributionWizardPage() {
  const router = useRouter();
  const { user } = useAuth();

  const [assets, setAssets] = useState([]);
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [title, setTitle] = useState('');
  const [periodMonth, setPeriodMonth] = useState(new Date().getMonth() + 1);
  const [periodYear, setPeriodYear] = useState(new Date().getFullYear());

  // Financial Ingestion Fields (Task 6.1)
  const [grossRent, setGrossRent] = useState(120000);
  const [maintenance, setMaintenance] = useState(8000);
  const [managementFee, setManagementFee] = useState(6000);
  const [insuranceReserve, setInsuranceReserve] = useState(3000);
  const [taxReserve, setTaxReserve] = useState(5000);

  const [previewData, setPreviewData] = useState(null);
  const [loadingAssets, setLoadingAssets] = useState(true);
  const [previewing, setPreviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadAssets() {
      try {
        const res = await api.assets.list();
        if (res.data) {
          const tokenized = res.data.filter(
            (a) => a.tokenization?.isTokenized || a.dueDiligence?.status === 'tokenized'
          );
          setAssets(tokenized);
          if (tokenized.length > 0) {
            setSelectedAssetId(tokenized[0]._id);
            setTitle(`${tokenized[0].assetName} - ${new Date().toLocaleString('default', { month: 'short' })} ${new Date().getFullYear()} Dividend`);
          }
        }
      } catch (err) {
        setError(err.message || 'Failed to load assets.');
      } finally {
        setLoadingAssets(false);
      }
    }
    loadAssets();
  }, []);

  const totalExpenses = Number(maintenance) + Number(managementFee) + Number(insuranceReserve) + Number(taxReserve);
  const netDistributable = Math.max(0, Number(grossRent) - totalExpenses);

  const handlePreviewCalculation = async (e) => {
    e.preventDefault();
    if (!selectedAssetId) {
      setError('Please select an asset.');
      return;
    }
    setPreviewing(true);
    setError('');

    try {
      const res = await api.distributions.preview({
        assetId: selectedAssetId,
        grossRentalIncomeUsd: Number(grossRent),
        maintenanceExpensesUsd: Number(maintenance),
        propertyManagementFeeUsd: Number(managementFee),
        insuranceReserveUsd: Number(insuranceReserve),
        taxReserveUsd: Number(taxReserve),
      });

      if (res.data) {
        setPreviewData(res.data);
      }
    } catch (err) {
      setError(err.message || 'Failed to calculate distribution preview.');
    } finally {
      setPreviewing(false);
    }
  };

  const handleCreateDistribution = async () => {
    if (!previewData) return;
    setSubmitting(true);
    setError('');

    try {
      const res = await api.distributions.create({
        assetId: selectedAssetId,
        title,
        periodMonth: Number(periodMonth),
        periodYear: Number(periodYear),
        grossRentalIncomeUsd: Number(grossRent),
        maintenanceExpensesUsd: Number(maintenance),
        propertyManagementFeeUsd: Number(managementFee),
        insuranceReserveUsd: Number(insuranceReserve),
        taxReserveUsd: Number(taxReserve),
      });

      if (res.success) {
        router.push('/issuer/distributions');
      }
    } catch (err) {
      setError(err.message || 'Failed to create distribution.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ProtectedRoute allowedRoles={['asset_manager', 'admin']}>
      <main className="container" style={{ padding: '2.5rem 1rem', maxWidth: '850px' }}>
        {/* Navigation Breadcrumb */}
        <div style={{ marginBottom: '1.5rem', fontSize: '0.85rem' }}>
          <Link href="/issuer/distributions" style={{ color: 'var(--accent-blue)' }}>
            ← Back to Distributions
          </Link>
        </div>

        {/* Header */}
        <div style={{ marginBottom: '2rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <span className="badge badge-blue">Servicing & Ingestion</span>
            <span className="badge badge-purple">Maker Step (Dual Approval)</span>
          </div>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, letterSpacing: '-0.02em', marginBottom: '0.25rem' }}>
            Calculate Rental Income Distribution
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
            Ingest collected gross rents, allocate property reserves, and snapshot token holders to compute dividend entitlements.
          </p>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: '1.5rem' }}>
            <span>⚠️</span>
            <div>{error}</div>
          </div>
        )}

        <div className="card" style={{ marginBottom: '2rem' }}>
          {loadingAssets ? (
            <p style={{ color: 'var(--text-muted)' }}>Loading assets...</p>
          ) : assets.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem' }}>
              <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>
                You have no tokenized properties available for rental distributions.
              </p>
              <Link href="/issuer/assets/new" className="btn btn-primary btn-sm">
                + Onboard Asset
              </Link>
            </div>
          ) : (
            <form onSubmit={handlePreviewCalculation}>
              <div className="form-group">
                <label className="form-label">Select Tokenized Commercial Asset *</label>
                <select
                  className="form-select"
                  value={selectedAssetId}
                  onChange={(e) => {
                    setSelectedAssetId(e.target.value);
                    const a = assets.find((x) => x._id === e.target.value);
                    if (a) {
                      setTitle(`${a.assetName} - ${new Date().toLocaleString('default', { month: 'short' })} ${periodYear} Dividend`);
                    }
                  }}
                  required
                >
                  {assets.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.assetName} ({a.assetSymbol}) — {a.location?.city}, {a.location?.country}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">Distribution Title *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Period Month</label>
                  <select
                    className="form-select"
                    value={periodMonth}
                    onChange={(e) => setPeriodMonth(Number(e.target.value))}
                  >
                    {[...Array(12)].map((_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {new Date(2026, i).toLocaleString('default', { month: 'long' })}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Period Year</label>
                  <input
                    type="number"
                    className="form-input"
                    value={periodYear}
                    onChange={(e) => setPeriodYear(Number(e.target.value))}
                    min={2020}
                    max={2030}
                  />
                </div>
              </div>

              {/* Financial Expenses Grid */}
              <h4 style={{ fontSize: '1rem', fontWeight: 700, marginTop: '1.25rem', marginBottom: '0.75rem' }}>
                📊 Rental Ingestion & Property Operating Expenses (RE-4)
              </h4>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">Gross Rental Income Collected (USD) *</label>
                  <input
                    type="number"
                    className="form-input"
                    value={grossRent}
                    onChange={(e) => setGrossRent(Number(e.target.value))}
                    min={100}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Maintenance & Repairs Expense (USD)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={maintenance}
                    onChange={(e) => setMaintenance(Number(e.target.value))}
                    min={0}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">Property Management Fee ($)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={managementFee}
                    onChange={(e) => setManagementFee(Number(e.target.value))}
                    min={0}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Insurance Reserve ($)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={insuranceReserve}
                    onChange={(e) => setInsuranceReserve(Number(e.target.value))}
                    min={0}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Property Tax Reserve ($)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={taxReserve}
                    onChange={(e) => setTaxReserve(Number(e.target.value))}
                    min={0}
                  />
                </div>
              </div>

              {/* Real-Time Net Distributable Banner */}
              <div
                style={{
                  background: '#0f172a',
                  padding: '1rem',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '1.5rem',
                }}
              >
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Net Distributable Income:</span>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--accent-green)' }}>
                    ${netDistributable.toLocaleString()} USD
                  </div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Total Deductions: ${totalExpenses.toLocaleString()} USD
                  </span>
                </div>
                <button type="submit" className="btn btn-primary" disabled={previewing}>
                  {previewing ? 'Computing...' : 'Calculate Snapshot & Preview →'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Snapshot Preview Card (Task 6.2) */}
        {previewData && (
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 800 }}>
                  📸 Holder Snapshot & Dividend Entitlement Lines
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  Per-Token Yield: <strong>${previewData.snapshot?.perTokenDistributionUsd?.toFixed(4)} USD / token</strong> across{' '}
                  <strong>{previewData.snapshot?.totalEligibleTokens?.toLocaleString()} eligible tokens</strong>.
                </p>
              </div>
              <span className="badge badge-green">
                {previewData.snapshot?.holdersCount} Eligible Holders
              </span>
            </div>

            <div style={{ overflowX: 'auto', marginBottom: '1.5rem' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                    <th style={{ padding: '0.75rem' }}>Shareholder Name</th>
                    <th style={{ padding: '0.75rem' }}>Linked Wallet</th>
                    <th style={{ padding: '0.75rem', textAlign: 'right' }}>Tokens Held</th>
                    <th style={{ padding: '0.75rem', textAlign: 'right' }}>Gross Entitlement</th>
                    <th style={{ padding: '0.75rem', textAlign: 'right' }}>Net Dividend Payout</th>
                  </tr>
                </thead>
                <tbody>
                  {previewData.snapshot?.payoutLines?.map((line, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.75rem' }}>
                        <div>
                          <strong>{line.investorName}</strong>
                          <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {line.investorEmail}
                          </span>
                        </div>
                      </td>
                      <td style={{ padding: '0.75rem' }}>
                        <code style={{ fontSize: '0.8rem', color: 'var(--accent-blue)' }}>
                          {line.walletAddress?.slice(0, 10)}...{line.walletAddress?.slice(-6)}
                        </code>
                      </td>
                      <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: 700 }}>
                        {line.tokensHeld.toLocaleString()}
                      </td>
                      <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                        ${line.entitlementUsd?.toFixed(2)}
                      </td>
                      <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: 700, color: 'var(--accent-green)' }}>
                        ${line.netPayoutUsd?.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', borderTop: '1px solid var(--border-color)', paddingTop: '1.25rem' }}>
              <button
                type="button"
                onClick={() => setPreviewData(null)}
                className="btn btn-outline"
                disabled={submitting}
              >
                Reset Calculation
              </button>
              <button
                type="button"
                onClick={handleCreateDistribution}
                className="btn btn-primary"
                disabled={submitting}
                style={{ fontWeight: 700 }}
              >
                {submitting ? 'Submitting to Checker...' : 'Submit for Second Approval (Maker Step) →'}
              </button>
            </div>
          </div>
        )}
      </main>
    </ProtectedRoute>
  );
}
