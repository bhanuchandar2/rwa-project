'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import ProtectedRoute from '../../../components/ProtectedRoute';
import { useAuth } from '../../../context/AuthContext';
import { api } from '../../../lib/api';

export default function InvestorHoldingsPage() {
  const { user } = useAuth();
  const [portfolio, setPortfolio] = useState({ holdings: [], totalPortfolioValueUsd: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadHoldings() {
      try {
        const res = await api.offerings.getMyHoldings();
        if (res.data) {
          setPortfolio(res.data);
        }
      } catch (err) {
        setError(err.message || 'Failed to load portfolio holdings.');
      } finally {
        setLoading(false);
      }
    }
    loadHoldings();
  }, []);

  const totalTokens = (portfolio.holdings || []).reduce((sum, h) => sum + h.tokenBalance, 0);

  return (
    <ProtectedRoute allowedRoles={['investor', 'asset_manager', 'admin']}>
      <main className="container" style={{ padding: '2.5rem 1rem' }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <span className="badge badge-blue">Investor Portfolio</span>
              <span className="badge badge-green">On-Chain Mirror</span>
            </div>
            <h1 style={{ fontSize: '2rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
              My Security Token Holdings
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              Real-time portfolio holdings, valuations, and regulatory lock-up schedules.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <Link href="/investor/offerings" className="btn btn-primary">
              + Discover New Offerings
            </Link>
            <Link href="/investor/transfers" className="btn btn-outline">
              Secondary Transfer Pre-Check →
            </Link>
          </div>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: '1.5rem' }}>
            <span>⚠️</span>
            <div>{error}</div>
          </div>
        )}

        {/* Portfolio Summary Metrics Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1.25rem',
            marginBottom: '2rem',
          }}
        >
          <div className="card">
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Portfolio Value</span>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, marginTop: '0.25rem', color: 'var(--accent-green)' }}>
              ${Number(portfolio.totalPortfolioValueUsd || 0).toLocaleString()}
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>USD Cost-Basis Value</span>
          </div>

          <div className="card">
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Active Holdings</span>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, marginTop: '0.25rem', color: 'var(--accent-blue)' }}>
              {portfolio.holdings?.length || 0}
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Properties Tokenized</span>
          </div>

          <div className="card">
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Security Tokens</span>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, marginTop: '0.25rem' }}>
              {totalTokens.toLocaleString()}
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Permissioned ERC-20 Units</span>
          </div>

          <div className="card">
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Verified Wallet Address</span>
            <div style={{ fontSize: '0.9rem', fontWeight: 700, marginTop: '0.5rem', wordBreak: 'break-all' }}>
              <code style={{ color: 'var(--accent-blue)' }}>
                {user?.walletAddress || 'No wallet linked'}
              </code>
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-green)' }}>
              {user?.isWalletVerified ? '✓ Identity Registry Linked' : ''}
            </span>
          </div>
        </div>

        {/* Holdings Table */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
              Holdings Breakdown
            </h3>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {portfolio.holdings?.length || 0} Assets
            </span>
          </div>

          {loading ? (
            <div style={{ padding: '3rem 0', textAlign: 'center', color: 'var(--text-muted)' }}>
              Loading portfolio holdings...
            </div>
          ) : !portfolio.holdings || portfolio.holdings.length === 0 ? (
            <div style={{ padding: '3rem 1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              <span style={{ fontSize: '2.5rem', display: 'block', marginBottom: '0.5rem' }}>💼</span>
              <p style={{ fontWeight: 600, marginBottom: '0.5rem' }}>No Security Tokens in Portfolio Yet</p>
              <p style={{ fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                Browse open offerings in the marketplace to subscribe to fractional commercial real estate.
              </p>
              <Link href="/investor/offerings" className="btn btn-primary btn-sm">
                Explore Marketplace →
              </Link>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                    <th style={{ padding: '0.75rem' }}>Asset</th>
                    <th style={{ padding: '0.75rem' }}>Type</th>
                    <th style={{ padding: '0.75rem', textAlign: 'right' }}>Tokens Owned</th>
                    <th style={{ padding: '0.75rem', textAlign: 'right' }}>Avg Price</th>
                    <th style={{ padding: '0.75rem', textAlign: 'right' }}>Total Value</th>
                    <th style={{ padding: '0.75rem' }}>Lock-Up Status</th>
                    <th style={{ padding: '0.75rem', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {portfolio.holdings.map((h) => {
                    const asset = h.assetId || {};
                    const isLocked = h.lockedUntil && new Date(h.lockedUntil) > new Date();

                    return (
                      <tr key={h._id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                        <td style={{ padding: '0.75rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span className="badge badge-blue">{asset.assetSymbol || 'PROP'}</span>
                            <strong>{asset.assetName || 'Commercial Real Estate'}</strong>
                          </div>
                        </td>
                        <td style={{ padding: '0.75rem', color: 'var(--text-muted)' }}>
                          {asset.propertyType?.replace('_', ' ')}
                        </td>
                        <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: 700 }}>
                          {h.tokenBalance.toLocaleString()}
                        </td>
                        <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                          ${h.averagePurchasePrice?.toFixed(2) || '100.00'}
                        </td>
                        <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: 700, color: 'var(--accent-green)' }}>
                          ${(h.tokenBalance * (h.averagePurchasePrice || 100)).toLocaleString()}
                        </td>
                        <td style={{ padding: '0.75rem' }}>
                          {isLocked ? (
                            <span className="badge badge-amber" style={{ fontSize: '0.75rem' }}>
                              🔒 Locked until {new Date(h.lockedUntil).toLocaleDateString()}
                            </span>
                          ) : (
                            <span className="badge badge-green" style={{ fontSize: '0.75rem' }}>
                              ✓ Transferable
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                          <Link
                            href={`/investor/transfers?holdingId=${h._id}`}
                            className="btn btn-outline btn-sm"
                          >
                            Transfer →
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </ProtectedRoute>
  );
}
