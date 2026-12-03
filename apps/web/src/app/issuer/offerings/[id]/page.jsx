'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import ProtectedRoute from '../../../../components/ProtectedRoute';
import { useAuth } from '../../../../context/AuthContext';
import { api } from '../../../../lib/api';

export default function IssuerOfferingManagementPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const [offering, setOffering] = useState(null);
  const [subscriptions, setSubscriptions] = useState([]);
  const [capTable, setCapTable] = useState({ capTable: [], totalHolders: 0, totalTokensHeld: 0 });
  const [activeTab, setActiveTab] = useState('reconcile'); // 'reconcile' | 'captable'
  const [loading, setLoading] = useState(true);
  const [reconcilingId, setReconcilingId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const offRes = await api.offerings.getById(id);
      if (offRes.data) {
        setOffering(offRes.data);
        const assetId = offRes.data.assetId?._id;

        // Load subscriptions
        const subRes = await api.offerings.getSubscriptions(id);
        if (subRes.data) {
          setSubscriptions(subRes.data);
        }

        // Load cap table if assetId is present
        if (assetId) {
          const capRes = await api.offerings.getCapTable(assetId);
          if (capRes.data) {
            setCapTable(capRes.data);
          }
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to load offering workspace.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) loadData();
  }, [id, loadData]);

  const handleReconcilePayment = async (subId) => {
    setReconcilingId(subId);
    setError('');
    setSuccess('');
    try {
      const res = await api.offerings.reconcilePayment(subId, {
        paymentMethod: 'wire_transfer',
        bankTransactionId: `WIRE-${Date.now().toString().slice(-6)}`,
        notes: 'Confirmed by asset manager. Wire funds reconciled.',
      });

      if (res.success) {
        setSuccess('Funds confirmed! Security tokens successfully minted on-chain to investor wallet.');
        await loadData();
      }
    } catch (err) {
      setError(err.message || 'Failed to reconcile payment and mint tokens.');
    } finally {
      setReconcilingId(null);
    }
  };

  if (loading) {
    return (
      <ProtectedRoute allowedRoles={['asset_manager', 'admin', 'compliance_officer', 'auditor']}>
        <div className="container" style={{ paddingTop: '4rem', textAlign: 'center' }}>
          Loading offering workspace...
        </div>
      </ProtectedRoute>
    );
  }

  if (!offering) {
    return (
      <ProtectedRoute allowedRoles={['asset_manager', 'admin', 'compliance_officer', 'auditor']}>
        <div className="container" style={{ paddingTop: '4rem', textAlign: 'center' }}>
          Offering not found.
        </div>
      </ProtectedRoute>
    );
  }

  const asset = offering.assetId || {};
  const pctFunded =
    offering.totalTokensOffered > 0
      ? Math.min(
          100,
          Math.round((offering.totalTokensSubscribed / offering.totalTokensOffered) * 100)
        )
      : 0;

  return (
    <ProtectedRoute allowedRoles={['asset_manager', 'admin', 'compliance_officer', 'auditor']}>
      <main className="container" style={{ padding: '2.5rem 1rem' }}>
        {/* Navigation Breadcrumb */}
        <div style={{ marginBottom: '1.5rem', fontSize: '0.85rem' }}>
          <Link href="/issuer/offerings" style={{ color: 'var(--accent-blue)' }}>
            ← Back to Offerings
          </Link>
        </div>

        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }}>
          <div>
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <span className="badge badge-blue">{asset.assetSymbol || 'PROP'}</span>
              <span className="badge badge-purple">{offering.offeringCode}</span>
              <span className={`badge ${offering.status === 'open' ? 'badge-green' : 'badge-amber'}`}>
                {offering.status.toUpperCase()}
              </span>
            </div>
            <h1 style={{ fontSize: '2.25rem', fontWeight: 800, letterSpacing: '-0.02em', marginBottom: '0.25rem' }}>
              {offering.offeringName}
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              Issuance Management, Bank Wire Matching & Real-Time Cap Table
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            {asset._id && (
              <Link href={`/issuer/assets/${asset._id}`} className="btn btn-outline">
                Asset Data Room ↗
              </Link>
            )}
            <Link href={`/investor/offerings/${offering._id}`} className="btn btn-primary">
              Public Marketplace View ↗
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

        {/* Fundraising Progress Banner */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '1.25rem',
            marginBottom: '2rem',
          }}
        >
          <div className="card">
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Target Primary Raise</span>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '0.2rem', color: 'var(--text-main)' }}>
              ${Number(offering.targetRaiseUsd).toLocaleString()}
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {offering.totalTokensOffered.toLocaleString()} tokens @ ${offering.tokenPriceUsd}
            </span>
          </div>

          <div className="card">
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Raised to Date</span>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '0.2rem', color: 'var(--accent-green)' }}>
              ${Number(offering.totalRaisedUsd || 0).toLocaleString()}
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {pctFunded}% of target reached
            </span>
          </div>

          <div className="card">
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Pending Reconciliations</span>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '0.2rem', color: 'var(--accent-amber)' }}>
              {subscriptions.filter((s) => s.status === 'pending_funds').length}
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Awaiting bank wire match</span>
          </div>

          <div className="card">
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Token Contract (EVM)</span>
            <div style={{ fontSize: '0.85rem', fontWeight: 700, marginTop: '0.4rem', wordBreak: 'break-all' }}>
              <code style={{ color: 'var(--accent-blue)' }}>
                {offering.tokenAddress || 'Not deployed'}
              </code>
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-green)' }}>Permissioned ERC-20</span>
          </div>
        </div>

        {/* Tab Switcher */}
        <div style={{ display: 'flex', gap: '1rem', borderBottom: '1px solid var(--border-color)', marginBottom: '1.5rem' }}>
          <button
            onClick={() => setActiveTab('reconcile')}
            style={{
              padding: '0.75rem 1.25rem',
              background: 'none',
              border: 'none',
              borderBottom: activeTab === 'reconcile' ? '2px solid var(--accent-blue)' : '2px solid transparent',
              color: activeTab === 'reconcile' ? 'var(--text-main)' : 'var(--text-muted)',
              fontWeight: activeTab === 'reconcile' ? 700 : 500,
              cursor: 'pointer',
              fontSize: '0.95rem',
            }}
          >
            💳 Payment Reconciliation & Minting Queue ({subscriptions.length})
          </button>
          <button
            onClick={() => setActiveTab('captable')}
            style={{
              padding: '0.75rem 1.25rem',
              background: 'none',
              border: 'none',
              borderBottom: activeTab === 'captable' ? '2px solid var(--accent-blue)' : '2px solid transparent',
              color: activeTab === 'captable' ? 'var(--text-main)' : 'var(--text-muted)',
              fontWeight: activeTab === 'captable' ? 700 : 500,
              cursor: 'pointer',
              fontSize: '0.95rem',
            }}
          >
            👥 Live Shareholder Cap Table ({capTable.totalHolders || 0} Holders)
          </button>
        </div>

        {/* TAB 1: Payment Reconciliation Queue */}
        {activeTab === 'reconcile' && (
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                  Subscription Orders & Bank Wire Reconciliation
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  Match incoming investor bank wires against payment references to trigger automated on-chain token minting.
                </p>
              </div>
              <span className="badge badge-blue">{subscriptions.length} Total Orders</span>
            </div>

            {subscriptions.length === 0 ? (
              <div style={{ padding: '3rem 1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                No subscription orders placed yet.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                      <th style={{ padding: '0.75rem' }}>Payment Ref</th>
                      <th style={{ padding: '0.75rem' }}>Investor</th>
                      <th style={{ padding: '0.75rem', textAlign: 'right' }}>Tokens</th>
                      <th style={{ padding: '0.75rem', textAlign: 'right' }}>Amount Due</th>
                      <th style={{ padding: '0.75rem' }}>Recipient Wallet</th>
                      <th style={{ padding: '0.75rem' }}>Status</th>
                      <th style={{ padding: '0.75rem', textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subscriptions.map((sub) => {
                      const isPending = sub.status === 'pending_funds';
                      const isMinted = sub.status === 'minted';

                      return (
                        <tr key={sub._id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                          <td style={{ padding: '0.75rem' }}>
                            <strong style={{ color: 'var(--accent-blue)' }}>{sub.paymentReference}</strong>
                          </td>
                          <td style={{ padding: '0.75rem' }}>
                            <div>
                              <span>{sub.investorId?.fullName || 'Investor'}</span>
                              <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                {sub.investorId?.email}
                              </span>
                            </div>
                          </td>
                          <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: 600 }}>
                            {sub.tokenQuantity.toLocaleString()}
                          </td>
                          <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: 700, color: 'var(--accent-green)' }}>
                            ${sub.totalAmountUsd?.toLocaleString()}
                          </td>
                          <td style={{ padding: '0.75rem' }}>
                            <code style={{ fontSize: '0.75rem' }}>
                              {sub.investorWallet?.slice(0, 8)}...{sub.investorWallet?.slice(-6)}
                            </code>
                          </td>
                          <td style={{ padding: '0.75rem' }}>
                            <span
                              className={`badge ${
                                isMinted
                                  ? 'badge-green'
                                  : isPending
                                  ? 'badge-amber'
                                  : 'badge-blue'
                              }`}
                            >
                              {sub.status.toUpperCase()}
                            </span>
                          </td>
                          <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                            {isPending ? (
                              <button
                                onClick={() => handleReconcilePayment(sub._id)}
                                disabled={reconcilingId === sub._id}
                                className="btn btn-primary btn-sm"
                              >
                                {reconcilingId === sub._id ? 'Minting...' : 'Confirm & Mint'}
                              </button>
                            ) : isMinted ? (
                              <span style={{ fontSize: '0.75rem', color: 'var(--accent-green)' }}>
                                ✓ Minted ({sub.mintDetails?.mintTxHash?.slice(0, 10)}...)
                              </span>
                            ) : (
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                Settled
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
        )}

        {/* TAB 2: Live Cap Table */}
        {activeTab === 'captable' && (
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                  Real-Time Shareholder Cap Table Register
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  Live register of all security token holders, verified wallet addresses, and equity ownership percentages.
                </p>
              </div>
              <span className="badge badge-green">{capTable.totalTokensHeld?.toLocaleString()} Tokens Issued</span>
            </div>

            {!capTable.capTable || capTable.capTable.length === 0 ? (
              <div style={{ padding: '3rem 1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                No tokens have been issued or minted to holders yet. Reconcile pending subscriptions above to issue tokens.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                      <th style={{ padding: '0.75rem' }}>Shareholder Name</th>
                      <th style={{ padding: '0.75rem' }}>Classification</th>
                      <th style={{ padding: '0.75rem' }}>Linked Ethereum Wallet</th>
                      <th style={{ padding: '0.75rem', textAlign: 'right' }}>Tokens Owned</th>
                      <th style={{ padding: '0.75rem', textAlign: 'right' }}>Total Invested</th>
                      <th style={{ padding: '0.75rem', textAlign: 'right' }}>Ownership %</th>
                      <th style={{ padding: '0.75rem' }}>Lock-Up Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {capTable.capTable.map((holder, idx) => {
                      const isLocked = holder.lockedUntil && new Date(holder.lockedUntil) > new Date();
                      return (
                        <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                          <td style={{ padding: '0.75rem' }}>
                            <div>
                              <strong>{holder.investorName}</strong>
                              <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                {holder.investorEmail}
                              </span>
                            </div>
                          </td>
                          <td style={{ padding: '0.75rem' }}>
                            <span className="badge badge-blue">
                              {holder.classification?.toUpperCase()}
                            </span>
                          </td>
                          <td style={{ padding: '0.75rem' }}>
                            <code style={{ fontSize: '0.8rem', color: 'var(--accent-blue)' }}>
                              {holder.walletAddress}
                            </code>
                          </td>
                          <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: 700 }}>
                            {holder.tokenBalance.toLocaleString()}
                          </td>
                          <td style={{ padding: '0.75rem', textAlign: 'right', color: 'var(--accent-green)', fontWeight: 600 }}>
                            ${holder.totalInvestedUsd?.toLocaleString()}
                          </td>
                          <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: 800 }}>
                            {holder.ownershipPercentage}%
                          </td>
                          <td style={{ padding: '0.75rem' }}>
                            {isLocked ? (
                              <span className="badge badge-amber" style={{ fontSize: '0.75rem' }}>
                                🔒 Locked ({new Date(holder.lockedUntil).toLocaleDateString()})
                              </span>
                            ) : (
                              <span className="badge badge-green" style={{ fontSize: '0.75rem' }}>
                                ✓ Cleared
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
        )}
      </main>
    </ProtectedRoute>
  );
}
