'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import ProtectedRoute from '../../../components/ProtectedRoute';
import { useAuth } from '../../../context/AuthContext';
import { api } from '../../../lib/api';

export default function IssuerDistributionsPage() {
  const { user } = useAuth();
  const [distributions, setDistributions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Checker Modal State (Task 6.3)
  const [selectedDist, setSelectedDist] = useState(null);
  const [checkerNotes, setCheckerNotes] = useState('');
  const [approving, setApproving] = useState(false);

  async function loadDistributions() {
    try {
      const res = await api.distributions.list();
      if (res.data) {
        setDistributions(res.data);
      }
    } catch (err) {
      setError(err.message || 'Failed to load distributions.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDistributions();
  }, []);

  const handleApproveChecker = async (decision) => {
    if (!selectedDist) return;
    setApproving(true);
    setError('');
    setSuccess('');

    try {
      const res = await api.distributions.approve(selectedDist._id, {
        decision,
        notes: checkerNotes || `Decision marked as ${decision} by authorized checker.`,
      });

      if (res.success) {
        setSuccess(`Distribution marked as ${decision}! Dividends processed to holders.`);
        setSelectedDist(null);
        setCheckerNotes('');
        await loadDistributions();
      }
    } catch (err) {
      setError(err.message || 'Failed to record checker decision.');
    } finally {
      setApproving(false);
    }
  };

  return (
    <ProtectedRoute allowedRoles={['asset_manager', 'compliance_officer', 'admin', 'auditor']}>
      <main className="container" style={{ padding: '2.5rem 1rem' }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <span className="badge badge-blue">Real Estate Servicing</span>
              <span className="badge badge-green">Rental Dividends (RE-4 & FR-10)</span>
            </div>
            <h1 style={{ fontSize: '2rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
              Rental Income Distributions & Servicing
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              Ingest monthly gross rent, deduct property expenses, snapshot on-chain holders, and execute maker-checker payouts.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            {['asset_manager', 'admin'].includes(user?.role) && (
              <Link href="/issuer/distributions/new" className="btn btn-primary">
                + Calculate & Create Distribution
              </Link>
            )}
            <Link href="/issuer/offerings" className="btn btn-outline">
              Offerings & Cap Table
            </Link>
          </div>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: '1.5rem' }}>
            <span>⚠️</span>
            <div>{error}</div>
          </div>
        )}
        {success && (
          <div className="alert alert-success" style={{ marginBottom: '1.5rem' }}>
            <span>✓</span>
            <div>{success}</div>
          </div>
        )}

        {/* Distributions Table Card */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Distribution Records</h3>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              {distributions.length} Distributions Total
            </span>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--text-muted)' }}>
              Loading rental distributions...
            </div>
          ) : distributions.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
              <span style={{ fontSize: '2.5rem', display: 'block', marginBottom: '0.5rem' }}>💰</span>
              <p style={{ fontWeight: 600, marginBottom: '0.5rem' }}>No Rental Distributions Recorded Yet</p>
              <p style={{ fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                Calculate monthly net rental income and snapshot token holders to issue yield dividends.
              </p>
              {['asset_manager', 'admin'].includes(user?.role) && (
                <Link href="/issuer/distributions/new" className="btn btn-primary btn-sm">
                  + Calculate Distribution
                </Link>
              )}
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                    <th style={{ padding: '0.75rem' }}>Distribution Title</th>
                    <th style={{ padding: '0.75rem' }}>Property Asset</th>
                    <th style={{ padding: '0.75rem', textAlign: 'right' }}>Gross Rent</th>
                    <th style={{ padding: '0.75rem', textAlign: 'right' }}>Net Distributable</th>
                    <th style={{ padding: '0.75rem', textAlign: 'right' }}>Per-Token Payout</th>
                    <th style={{ padding: '0.75rem' }}>Status</th>
                    <th style={{ padding: '0.75rem', textAlign: 'right' }}>Maker / Checker Action</th>
                  </tr>
                </thead>
                <tbody>
                  {distributions.map((d) => {
                    const status = d.makerChecker?.status || 'pending_approval';
                    const isPending = status === 'pending_approval';
                    const isMaker = d.makerChecker?.submittedBy?._id === user?.id;

                    return (
                      <tr key={d._id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                        <td style={{ padding: '0.75rem' }}>
                          <div>
                            <strong>{d.title}</strong>
                            <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              Period: {d.period?.periodLabel || `${d.period?.month}/${d.period?.year}`}
                            </span>
                          </div>
                        </td>
                        <td style={{ padding: '0.75rem' }}>
                          <span className="badge badge-blue">{d.assetId?.assetSymbol || 'PROP'}</span>{' '}
                          <span>{d.assetId?.assetName}</span>
                        </td>
                        <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                          ${Number(d.financials?.grossRentalIncomeUsd || 0).toLocaleString()}
                        </td>
                        <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: 700, color: 'var(--accent-green)' }}>
                          ${Number(d.financials?.netDistributableIncomeUsd || 0).toLocaleString()}
                        </td>
                        <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: 600 }}>
                          ${d.snapshot?.perTokenDistributionUsd?.toFixed(4)} / token
                        </td>
                        <td style={{ padding: '0.75rem' }}>
                          <span
                            className={`badge ${
                              status === 'executed'
                                ? 'badge-green'
                                : status === 'pending_approval'
                                ? 'badge-amber'
                                : 'badge-red'
                            }`}
                          >
                            {status.toUpperCase()}
                          </span>
                        </td>
                        <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                          {isPending && !isMaker ? (
                            <button
                              onClick={() => setSelectedDist(d)}
                              className="btn btn-primary btn-sm"
                            >
                              Review & Approve (Checker)
                            </button>
                          ) : isPending && isMaker ? (
                            <span style={{ fontSize: '0.75rem', color: 'var(--accent-amber)' }}>
                              Awaiting 2nd Approver
                            </span>
                          ) : (
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              Approved by {d.makerChecker?.approvedBy?.fullName || 'Compliance/Manager'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Checker Review Modal (Maker-Checker Dual Approval - Task 6.3) */}
        {selectedDist && (
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0,0,0,0.8)',
              backdropFilter: 'blur(5px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 100,
              padding: '1rem',
            }}
          >
            <div className="card" style={{ maxWidth: '600px', width: '100%', padding: '2rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 800 }}>
                  Checker Approval: {selectedDist.title}
                </h3>
                <button
                  onClick={() => setSelectedDist(null)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1.2rem' }}
                >
                  ✕
                </button>
              </div>

              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
                Dual-approval enforcement: Verify rental financials and holder snapshot before approving distribution execution.
              </p>

              {/* Financial Breakdown Card */}
              <div style={{ background: '#0f172a', padding: '1rem', borderRadius: '8px', marginBottom: '1.25rem', fontSize: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Gross Rent Collected:</span>
                  <strong>${Number(selectedDist.financials?.grossRentalIncomeUsd).toLocaleString()} USD</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Property Expenses & Reserves:</span>
                  <span style={{ color: 'var(--accent-red)' }}>
                    -${Number(selectedDist.financials?.totalExpenses || 0).toLocaleString()} USD
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '0.5rem', borderTop: '1px solid var(--border-color)' }}>
                  <span style={{ fontWeight: 700 }}>Net Distributable Dividends:</span>
                  <strong style={{ fontSize: '1.05rem', color: 'var(--accent-green)' }}>
                    ${Number(selectedDist.financials?.netDistributableIncomeUsd).toLocaleString()} USD
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Eligible Tokens / Per-Token:</span>
                  <span>
                    {selectedDist.snapshot?.totalEligibleTokens?.toLocaleString()} Tokens @ ${selectedDist.snapshot?.perTokenDistributionUsd?.toFixed(4)}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Submitted By (Maker):</span>
                  <span>{selectedDist.makerChecker?.submittedBy?.fullName || 'Asset Manager'}</span>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Checker Approval Notes / Audit Comments</label>
                <textarea
                  className="form-input"
                  rows={2}
                  value={checkerNotes}
                  onChange={(e) => setCheckerNotes(e.target.value)}
                  placeholder="Verified operating statement against bank receipts..."
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => handleApproveChecker('rejected')}
                  className="btn btn-outline"
                  disabled={approving}
                  style={{ borderColor: 'var(--accent-red)', color: 'var(--accent-red)' }}
                >
                  {approving ? 'Processing...' : 'Reject Distribution'}
                </button>
                <button
                  type="button"
                  onClick={() => handleApproveChecker('approved')}
                  className="btn btn-primary"
                  disabled={approving}
                >
                  {approving ? 'Executing Payouts...' : 'Approve & Execute Payouts →'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </ProtectedRoute>
  );
}
