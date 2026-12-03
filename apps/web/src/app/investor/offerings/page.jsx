'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import ProtectedRoute from '../../../components/ProtectedRoute';
import { useAuth } from '../../../context/AuthContext';
import { api } from '../../../lib/api';

export default function InvestorOfferingsMarketplace() {
  const { user } = useAuth();
  const [offerings, setOfferings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterClass, setFilterClass] = useState('all');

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

  const isKycApproved = user?.kycStatus === 'approved';
  const isWalletLinked = user?.isWalletVerified && user?.walletAddress;
  const isAccredited = ['accredited', 'institutional'].includes(user?.classification);

  const filteredOfferings = offerings.filter((o) => {
    if (filterClass === 'all') return true;
    return o.assetId?.propertyType === filterClass;
  });

  return (
    <ProtectedRoute allowedRoles={['investor', 'asset_manager', 'admin']}>
      <main className="container" style={{ padding: '2.5rem 1rem' }}>
        {/* Marketplace Header */}
        <div style={{ marginBottom: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
                <span className="badge badge-blue">Primary Issuance Market</span>
                <span className="badge badge-purple">Reg D 506(c) & Reg S</span>
              </div>
              <h1 style={{ fontSize: '2rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
                Institutional Real Estate Offerings
              </h1>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
                Discover vetted commercial real estate offerings tokenized into fractional, yield-bearing security tokens.
              </p>
            </div>

            {/* Investor Eligibility Banner */}
            <div
              style={{
                background: '#0f172a',
                padding: '0.85rem 1.25rem',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                display: 'flex',
                alignItems: 'center',
                gap: '1rem',
              }}
            >
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>
                  Investor Eligibility Status
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.2rem' }}>
                  {isKycApproved && isWalletLinked ? (
                    <span className="badge badge-green">✓ Eligible to Invest</span>
                  ) : !isKycApproved ? (
                    <Link href="/investor/verification" className="badge badge-amber">
                      ⚠️ Complete KYC Required →
                    </Link>
                  ) : (
                    <Link href="/investor" className="badge badge-amber">
                      ⚠️ Link Web3 Wallet →
                    </Link>
                  )}
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    ({user?.classification || 'retail'})
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: '1.5rem' }}>
            <span>⚠️</span>
            <div>{error}</div>
          </div>
        )}

        {/* Filters */}
        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
          <button
            onClick={() => setFilterClass('all')}
            className={`btn btn-sm ${filterClass === 'all' ? 'btn-primary' : 'btn-outline'}`}
          >
            All Offerings
          </button>
          <button
            onClick={() => setFilterClass('commercial_office')}
            className={`btn btn-sm ${filterClass === 'commercial_office' ? 'btn-primary' : 'btn-outline'}`}
          >
            Commercial Office
          </button>
          <button
            onClick={() => setFilterClass('industrial_logistics')}
            className={`btn btn-sm ${filterClass === 'industrial_logistics' ? 'btn-primary' : 'btn-outline'}`}
          >
            Industrial & Logistics
          </button>
          <button
            onClick={() => setFilterClass('multifamily_residential')}
            className={`btn btn-sm ${filterClass === 'multifamily_residential' ? 'btn-primary' : 'btn-outline'}`}
          >
            Multifamily Residential
          </button>
        </div>

        {/* Offerings Grid */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '4rem 0', color: 'var(--text-muted)' }}>
            Loading offerings marketplace...
          </div>
        ) : filteredOfferings.length === 0 ? (
          <div
            className="card"
            style={{ textAlign: 'center', padding: '3.5rem 1rem', border: '1px dashed var(--border-color)' }}
          >
            <span style={{ fontSize: '2.5rem', display: 'block', marginBottom: '0.75rem' }}>🏢</span>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.5rem' }}>
              No Open Offerings Found
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', maxWidth: '450px', margin: '0 auto 1.5rem' }}>
              Asset managers are currently preparing new commercial real estate offerings for primary subscription.
            </p>
            {['asset_manager', 'admin'].includes(user?.role) && (
              <Link href="/issuer/offerings/new" className="btn btn-primary">
                + Launch New Offering
              </Link>
            )}
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: '1.5rem',
            }}
          >
            {filteredOfferings.map((offering) => {
              const asset = offering.assetId || {};
              const pctFunded =
                offering.totalTokensOffered > 0
                  ? Math.min(
                      100,
                      Math.round((offering.totalTokensSubscribed / offering.totalTokensOffered) * 100)
                    )
                  : 0;

              return (
                <div
                  key={offering._id}
                  className="card"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    transition: 'transform 0.2s, border-color 0.2s',
                  }}
                >
                  <div>
                    {/* Header: Symbol & Status */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                      <span className="badge badge-blue">{asset.assetSymbol || 'PROP'}</span>
                      <span
                        className={`badge ${
                          offering.status === 'open'
                            ? 'badge-green'
                            : offering.status === 'settled'
                            ? 'badge-purple'
                            : 'badge-amber'
                        }`}
                      >
                        {offering.status.toUpperCase()}
                      </span>
                    </div>

                    <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.35rem' }}>
                      {offering.offeringName}
                    </h3>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
                      {asset.location?.city}, {asset.location?.country || 'USA'} • {asset.propertyType?.replace('_', ' ')}
                    </p>

                    {/* Financial Terms Grid */}
                    <div
                      style={{
                        background: '#0f172a',
                        padding: '1rem',
                        borderRadius: '8px',
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '0.75rem',
                        fontSize: '0.85rem',
                        marginBottom: '1rem',
                      }}
                    >
                      <div>
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', display: 'block' }}>Token Price</span>
                        <strong style={{ fontSize: '1.05rem', color: 'var(--text-main)' }}>
                          ${offering.tokenPriceUsd}
                        </strong>
                      </div>
                      <div>
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', display: 'block' }}>Expected Net Yield</span>
                        <strong style={{ fontSize: '1.05rem', color: 'var(--accent-green)' }}>
                          {asset.financials?.expectedNetYield || 8.0}% APY
                        </strong>
                      </div>
                      <div>
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', display: 'block' }}>Target Raise</span>
                        <strong>${Number(offering.targetRaiseUsd).toLocaleString()}</strong>
                      </div>
                      <div>
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', display: 'block' }}>Min Subscription</span>
                        <strong>{offering.minSubscriptionTokens} Tokens (${offering.minSubscriptionTokens * offering.tokenPriceUsd})</strong>
                      </div>
                    </div>

                    {/* Funding Progress Bar */}
                    <div style={{ marginBottom: '1.25rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '0.35rem' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Fundraising Progress</span>
                        <strong>{pctFunded}% Funded</strong>
                      </div>
                      <div
                        style={{
                          height: '8px',
                          background: '#1e293b',
                          borderRadius: '4px',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            height: '100%',
                            width: `${pctFunded}%`,
                            background: 'linear-gradient(90deg, #38bdf8 0%, #10b981 100%)',
                            borderRadius: '4px',
                          }}
                        />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                        <span>{offering.totalTokensSubscribed.toLocaleString()} Tokens Subscribed</span>
                        <span>{offering.totalTokensOffered.toLocaleString()} Total</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', gap: '0.75rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                    <Link
                      href={`/investor/offerings/${offering._id}`}
                      className="btn btn-primary"
                      style={{ flex: 1, textAlign: 'center', justifyContent: 'center' }}
                    >
                      Invest & Subscribe →
                    </Link>
                    {asset._id && (
                      <Link
                        href={`/issuer/assets/${asset._id}`}
                        className="btn btn-outline"
                        title="Inspect Data Room"
                      >
                        Data Room
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </ProtectedRoute>
  );
}
