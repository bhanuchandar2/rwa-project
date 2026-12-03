'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import ProtectedRoute from '../../../components/ProtectedRoute';
import { useAuth } from '../../../context/AuthContext';
import { api } from '../../../lib/api';

export default function InvestorDividendsPage() {
  const { user } = useAuth();
  const [data, setData] = useState({ totalDividendsReceivedUsd: 0, totalPayoutsCount: 0, payouts: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadDividends() {
      try {
        const res = await api.distributions.getMyDividends();
        if (res.data) {
          setData(res.data);
        }
      } catch (err) {
        setError(err.message || 'Failed to load dividends history.');
      } finally {
        setLoading(false);
      }
    }
    loadDividends();
  }, []);

  const handleDownloadStatement = () => {
    const statement = {
      investorName: user?.fullName,
      email: user?.email,
      walletAddress: user?.walletAddress,
      generatedAt: new Date().toISOString(),
      taxYear: new Date().getFullYear(),
      totalDividendsReceivedUsd: data.totalDividendsReceivedUsd,
      totalPayoutsCount: data.totalPayoutsCount,
      payouts: data.payouts,
    };

    const blob = new Blob([JSON.stringify(statement, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `RWA-Rental-Distribution-Statement-${user?.fullName?.replace(/\s+/g, '_')}-${new Date().getFullYear()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ProtectedRoute allowedRoles={['investor', 'asset_manager', 'admin']}>
      <main className="container" style={{ padding: '2.5rem 1rem' }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <span className="badge badge-green">Yield Servicing</span>
              <span className="badge badge-blue">Passive Rental Income (FR-10.6)</span>
            </div>
            <h1 style={{ fontSize: '2rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
              Rental Income Dividends & Statements
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              Track rental income distributions credited to your linked wallet and download tax audit statements.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            {data.payouts?.length > 0 && (
              <button onClick={handleDownloadStatement} className="btn btn-outline">
                📄 Download Dividend Statement (JSON)
              </button>
            )}
            <Link href="/investor/holdings" className="btn btn-primary">
              View Portfolio Holdings →
            </Link>
          </div>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: '1.5rem' }}>
            <span>⚠️</span>
            <div>{error}</div>
          </div>
        )}

        {/* Metric Cards Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1.25rem',
            marginBottom: '2rem',
          }}
        >
          <div className="card">
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Rental Dividends Received</span>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, marginTop: '0.25rem', color: 'var(--accent-green)' }}>
              ${Number(data.totalDividendsReceivedUsd || 0).toLocaleString()}
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-green)' }}>Cumulative Net Payouts</span>
          </div>

          <div className="card">
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Dividends Paid</span>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, marginTop: '0.25rem', color: 'var(--accent-blue)' }}>
              {data.totalPayoutsCount || 0}
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Monthly distributions processed</span>
          </div>

          <div className="card">
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Credited Ethereum Wallet</span>
            <div style={{ fontSize: '0.85rem', fontWeight: 700, marginTop: '0.5rem', wordBreak: 'break-all' }}>
              <code style={{ color: 'var(--accent-blue)' }}>
                {user?.walletAddress || 'No linked wallet'}
              </code>
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Automatic smart contract routing</span>
          </div>
        </div>

        {/* Payouts Table */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Rental Distribution History</h3>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              {data.payouts?.length || 0} Payouts Recorded
            </span>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--text-muted)' }}>
              Loading dividend history...
            </div>
          ) : !data.payouts || data.payouts.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
              <span style={{ fontSize: '2.5rem', display: 'block', marginBottom: '0.5rem' }}>🏢</span>
              <p style={{ fontWeight: 600, marginBottom: '0.5rem' }}>No Rental Dividends Received Yet</p>
              <p style={{ fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                Rental income is distributed monthly by asset managers based on token holdings on the record date.
              </p>
              <Link href="/investor/offerings" className="btn btn-primary btn-sm">
                Explore Yield Offerings →
              </Link>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                    <th style={{ padding: '0.75rem' }}>Distribution Title</th>
                    <th style={{ padding: '0.75rem' }}>Property Asset</th>
                    <th style={{ padding: '0.75rem' }}>Period</th>
                    <th style={{ padding: '0.75rem', textAlign: 'right' }}>Tokens Held</th>
                    <th style={{ padding: '0.75rem', textAlign: 'right' }}>Per-Token Rate</th>
                    <th style={{ padding: '0.75rem', textAlign: 'right' }}>Net Dividend Paid</th>
                    <th style={{ padding: '0.75rem' }}>Paid Date</th>
                  </tr>
                </thead>
                <tbody>
                  {data.payouts.map((p, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.75rem' }}>
                        <strong>{p.distributionTitle}</strong>
                      </td>
                      <td style={{ padding: '0.75rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <span className="badge badge-blue">{p.assetSymbol}</span>
                          <span>{p.assetName}</span>
                        </div>
                      </td>
                      <td style={{ padding: '0.75rem', color: 'var(--text-muted)' }}>
                        {p.periodLabel}
                      </td>
                      <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: 600 }}>
                        {p.tokensHeld?.toLocaleString()}
                      </td>
                      <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                        ${p.perTokenDistributionUsd?.toFixed(4)}
                      </td>
                      <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: 700, color: 'var(--accent-green)' }}>
                        ${p.netPayoutUsd?.toFixed(2)} USD
                      </td>
                      <td style={{ padding: '0.75rem', color: 'var(--text-muted)' }}>
                        {p.paidAt ? new Date(p.paidAt).toLocaleDateString() : 'Processed'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </ProtectedRoute>
  );
}
