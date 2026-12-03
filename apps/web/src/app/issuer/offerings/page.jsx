'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import ProtectedRoute from '../../../components/ProtectedRoute';
import { useAuth } from '../../../context/AuthContext';
import { api } from '../../../lib/api';

export default function IssuerOfferingsDashboard() {
  const { user } = useAuth();
  const [offerings, setOfferings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadOfferings() {
      try {
        const res = await api.offerings.list();
        if (res.data) {
          setOfferings(res.data);
        }
      } catch (err) {
        setError(err.message || 'Failed to load offerings.');
      } finally {
        setLoading(false);
      }
    }
    loadOfferings();
  }, []);

  return (
    <ProtectedRoute allowedRoles={['asset_manager', 'admin', 'compliance_officer', 'auditor']}>
      <main className="container" style={{ padding: '2.5rem 1rem' }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <span className="badge badge-blue">Asset Management Portal</span>
              <span className="badge badge-purple">Primary Offerings & Cap Table</span>
            </div>
            <h1 style={{ fontSize: '2rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
              Primary Offerings & Shareholder Registers
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              Manage investment offerings, reconcile bank wires, mint security tokens, and view real-time cap tables.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <Link href="/issuer/offerings/new" className="btn btn-primary">
              + Launch New Offering
            </Link>
            <Link href="/issuer/assets/new" className="btn btn-outline">
              Onboard Property
            </Link>
          </div>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: '1.5rem' }}>
            <span>⚠️</span>
            <div>{error}</div>
          </div>
        )}

        {/* Offerings Table Card */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Active & Closed Offerings</h3>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              {offerings.length} Total Offerings
            </span>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--text-muted)' }}>
              Loading offerings...
            </div>
          ) : offerings.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
              <span style={{ fontSize: '2.5rem', display: 'block', marginBottom: '0.5rem' }}>📊</span>
              <p style={{ fontWeight: 600, marginBottom: '0.5rem' }}>No Investment Offerings Configured</p>
              <p style={{ fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                Create an offering for an approved and tokenized commercial property to start raising capital.
              </p>
              <Link href="/issuer/offerings/new" className="btn btn-primary btn-sm">
                + Launch New Offering
              </Link>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                    <th style={{ padding: '0.75rem' }}>Offering Name</th>
                    <th style={{ padding: '0.75rem' }}>Property Asset</th>
                    <th style={{ padding: '0.75rem', textAlign: 'right' }}>Token Price</th>
                    <th style={{ padding: '0.75rem', textAlign: 'right' }}>Target Raise</th>
                    <th style={{ padding: '0.75rem', textAlign: 'right' }}>Funded (%)</th>
                    <th style={{ padding: '0.75rem' }}>Status</th>
                    <th style={{ padding: '0.75rem', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {offerings.map((o) => {
                    const pctFunded =
                      o.totalTokensOffered > 0
                        ? Math.min(
                            100,
                            Math.round((o.totalTokensSubscribed / o.totalTokensOffered) * 100)
                          )
                        : 0;
                    return (
                      <tr key={o._id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                        <td style={{ padding: '0.75rem' }}>
                          <div>
                            <strong>{o.offeringName}</strong>
                            <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              Code: {o.offeringCode}
                            </span>
                          </div>
                        </td>
                        <td style={{ padding: '0.75rem' }}>
                          <span className="badge badge-blue">{o.assetId?.assetSymbol || 'PROP'}</span>{' '}
                          <span>{o.assetId?.assetName}</span>
                        </td>
                        <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                          ${o.tokenPriceUsd}
                        </td>
                        <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: 600 }}>
                          ${Number(o.targetRaiseUsd).toLocaleString()}
                        </td>
                        <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.5rem' }}>
                            <span>{pctFunded}%</span>
                            <div
                              style={{
                                width: '45px',
                                height: '6px',
                                background: '#1e293b',
                                borderRadius: '3px',
                                overflow: 'hidden',
                              }}
                            >
                              <div
                                style={{
                                  width: `${pctFunded}%`,
                                  height: '100%',
                                  background: 'var(--accent-green)',
                                }}
                              />
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: '0.75rem' }}>
                          <span
                            className={`badge ${
                              o.status === 'open'
                                ? 'badge-green'
                                : o.status === 'settled'
                                ? 'badge-purple'
                                : 'badge-amber'
                            }`}
                          >
                            {o.status.toUpperCase()}
                          </span>
                        </td>
                        <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                          <Link
                            href={`/issuer/offerings/${o._id}`}
                            className="btn btn-outline btn-sm"
                          >
                            Manage & Reconcile →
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
