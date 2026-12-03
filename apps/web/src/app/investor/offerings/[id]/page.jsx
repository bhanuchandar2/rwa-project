'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import ProtectedRoute from '../../../../components/ProtectedRoute';
import { useAuth } from '../../../../context/AuthContext';
import { api } from '../../../../lib/api';

export default function OfferingDetailsPage() {
  const { id } = useParams();
  const router = useRouter();
  const { user } = useAuth();

  const [offering, setOffering] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Subscription Wizard Modal State
  const [showModal, setShowModal] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [tokenQty, setTokenQty] = useState(10);
  const [signerName, setSignerName] = useState(user?.fullName || '');
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdSubscription, setCreatedSubscription] = useState(null);

  const fetchOffering = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.offerings.getById(id);
      if (res.data) {
        setOffering(res.data);
        if (res.data.minSubscriptionTokens) {
          setTokenQty(res.data.minSubscriptionTokens);
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to fetch offering details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) fetchOffering();
  }, [id, fetchOffering]);

  const isKycApproved = user?.kycStatus === 'approved';
  const isWalletLinked = user?.isWalletVerified && user?.walletAddress;
  const isAccredited = ['accredited', 'institutional'].includes(user?.classification);

  const handleStartSubscription = () => {
    if (!isKycApproved) {
      setError('You must complete KYC verification before subscribing.');
      return;
    }
    if (!isWalletLinked) {
      setError('You must link a verified Ethereum wallet to receive security tokens.');
      return;
    }
    setWizardStep(1);
    setShowModal(true);
    setError('');
    setSuccess('');
  };

  const handleNextStep = (e) => {
    e.preventDefault();
    if (wizardStep === 1) {
      if (tokenQty < (offering?.minSubscriptionTokens || 1)) {
        setError(`Minimum subscription is ${offering?.minSubscriptionTokens} tokens.`);
        return;
      }
      setError('');
      setWizardStep(2);
    } else if (wizardStep === 2) {
      setWizardStep(3);
    }
  };

  const handleConfirmSubscription = async (e) => {
    e.preventDefault();
    if (!agreedTerms) {
      setError('You must accept the terms of the subscription agreement.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await api.offerings.subscribe(id, {
        tokenQuantity: Number(tokenQty),
        signerName,
        agreed: true,
      });
      if (res.success) {
        setCreatedSubscription(res.data);
        setWizardStep(4);
        await fetchOffering();
      }
    } catch (err) {
      setError(err.message || 'Failed to submit investment subscription.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <ProtectedRoute allowedRoles={['investor', 'asset_manager', 'admin']}>
        <div className="container" style={{ paddingTop: '4rem', textAlign: 'center' }}>
          Loading offering details...
        </div>
      </ProtectedRoute>
    );
  }

  if (!offering) {
    return (
      <ProtectedRoute allowedRoles={['investor', 'asset_manager', 'admin']}>
        <div className="container" style={{ paddingTop: '4rem', textAlign: 'center' }}>
          Offering not found.
        </div>
      </ProtectedRoute>
    );
  }

  const asset = offering.assetId || {};
  const totalCostUsd = tokenQty * offering.tokenPriceUsd;
  const pctFunded =
    offering.totalTokensOffered > 0
      ? Math.min(
          100,
          Math.round((offering.totalTokensSubscribed / offering.totalTokensOffered) * 100)
        )
      : 0;

  return (
    <ProtectedRoute allowedRoles={['investor', 'asset_manager', 'admin']}>
      <main className="container" style={{ padding: '2.5rem 1rem' }}>
        {/* Navigation Breadcrumb */}
        <div style={{ marginBottom: '1.5rem', fontSize: '0.85rem' }}>
          <Link href="/investor/offerings" style={{ color: 'var(--accent-blue)' }}>
            ← Back to Marketplace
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
              {asset.assetName} • {asset.location?.city}, {asset.location?.country}
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            {asset._id && (
              <Link href={`/issuer/assets/${asset._id}`} className="btn btn-outline">
                Inspect Legal Data Room ↗
              </Link>
            )}
            {offering.status === 'open' && (
              <button onClick={handleStartSubscription} className="btn btn-primary" style={{ fontWeight: 700 }}>
                Invest & Subscribe Now →
              </button>
            )}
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

        {/* Offering Key Metrics Banner */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '1.25rem',
            marginBottom: '2rem',
          }}
        >
          <div className="card">
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Token Price</span>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '0.2rem', color: 'var(--text-main)' }}>
              ${offering.tokenPriceUsd}
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Per Security Token</span>
          </div>

          <div className="card">
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Target Primary Raise</span>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '0.2rem', color: 'var(--accent-blue)' }}>
              ${Number(offering.targetRaiseUsd).toLocaleString()}
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {offering.totalTokensOffered.toLocaleString()} total tokens
            </span>
          </div>

          <div className="card">
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Expected Net Yield</span>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '0.2rem', color: 'var(--accent-green)' }}>
              {asset.financials?.expectedNetYield || 8.0}% APY
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-green)' }}>Distributed monthly</span>
          </div>

          <div className="card">
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Fundraising Progress</span>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, marginTop: '0.2rem' }}>
              {pctFunded}%
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              ${Number(offering.totalRaisedUsd).toLocaleString()} Raised
            </span>
          </div>
        </div>

        {/* Detailed Sections: Description & Compliance Terms */}
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.5rem', marginBottom: '2rem' }}>
          <div className="card">
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.75rem' }}>
              Commercial Property Profile
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: 1.6, marginBottom: '1.25rem' }}>
              {asset.description}
            </p>

            <div style={{ background: '#0f172a', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Square Footage:</span>
                <strong>{Number(asset.specifications?.squareFootage || 0).toLocaleString()} sqft</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Current Occupancy:</span>
                <strong style={{ color: 'var(--accent-green)' }}>{asset.specifications?.occupancyRate || 100}%</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Independent Valuation:</span>
                <strong>${Number(asset.financials?.currentValuationUsd || 0).toLocaleString()}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>SPV Entity:</span>
                <code>{asset.spvDetails?.spvLegalName} ({asset.spvDetails?.jurisdiction})</code>
              </div>
            </div>
          </div>

          <div className="card">
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.75rem' }}>
              📜 Regulatory Offering Terms
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.85rem' }}>
              <div>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', display: 'block' }}>Eligibility:</span>
                <strong style={{ color: 'var(--accent-blue)' }}>
                  {offering.investorEligibility === 'accredited' ? 'Accredited Investors (Reg D 506c)' : 'Qualified Investors'}
                </strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', display: 'block' }}>Minimum Subscription:</span>
                <span>{offering.minSubscriptionTokens} Tokens (${offering.minSubscriptionTokens * offering.tokenPriceUsd})</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', display: 'block' }}>Maximum Subscription:</span>
                <span>{offering.maxSubscriptionTokens} Tokens (${offering.maxSubscriptionTokens * offering.tokenPriceUsd})</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', display: 'block' }}>Lock-Up Period:</span>
                <span>{offering.lockupPeriodDays} Days (Secondary transfers restricted)</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem', display: 'block' }}>Token Smart Contract:</span>
                <code style={{ fontSize: '0.75rem', color: 'var(--accent-amber)' }}>
                  {offering.tokenAddress || 'Deploys on settlement'}
                </code>
              </div>
            </div>
          </div>
        </div>

        {/* 4-Step Subscription Wizard Modal (Task 4.4) */}
        {showModal && (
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
            <div className="card" style={{ maxWidth: '580px', width: '100%', padding: '2rem' }}>
              {/* Wizard Progress Indicator */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--accent-blue)', fontWeight: 700 }}>
                  STEP {wizardStep} OF 4
                </span>
                <button
                  onClick={() => setShowModal(false)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1.25rem' }}
                >
                  ✕
                </button>
              </div>

              {/* STEP 1: Quantity Selection & Price Calculation */}
              {wizardStep === 1 && (
                <div>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '0.5rem' }}>
                    Select Subscription Quantity
                  </h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                    Enter the number of fractional security tokens you wish to subscribe for.
                  </p>

                  <div className="form-group">
                    <label className="form-label">Token Quantity *</label>
                    <input
                      type="number"
                      className="form-input"
                      value={tokenQty}
                      onChange={(e) => setTokenQty(Number(e.target.value))}
                      min={offering.minSubscriptionTokens || 1}
                      max={offering.maxSubscriptionTokens}
                      required
                    />
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      Min: {offering.minSubscriptionTokens} • Max: {offering.maxSubscriptionTokens} tokens
                    </span>
                  </div>

                  <div style={{ background: '#0f172a', padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem', fontSize: '0.85rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Token Unit Price:</span>
                      <strong>${offering.tokenPriceUsd}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Tokens Requested:</span>
                      <strong>{tokenQty} Tokens</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: '0.5rem', borderTop: '1px solid var(--border-color)' }}>
                      <span style={{ fontWeight: 700 }}>Total Investment Amount:</span>
                      <strong style={{ fontSize: '1.1rem', color: 'var(--accent-green)' }}>
                        ${totalCostUsd.toLocaleString()} USD
                      </strong>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                    <button type="button" onClick={() => setShowModal(false)} className="btn btn-outline">
                      Cancel
                    </button>
                    <button type="button" onClick={handleNextStep} className="btn btn-primary">
                      Next: Compliance Check →
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 2: Compliance Pre-Check Verification */}
              {wizardStep === 2 && (
                <div>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '0.5rem' }}>
                    Compliance & Accreditation Verification
                  </h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                    The system verifies your identity and eligibility against the offering's regulatory rules.
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem', background: '#0f172a', borderRadius: '6px' }}>
                      <span style={{ fontSize: '0.85rem' }}>Investor KYC Identity</span>
                      <span className="badge badge-green">✓ Approved</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem', background: '#0f172a', borderRadius: '6px' }}>
                      <span style={{ fontSize: '0.85rem' }}>Accreditation Classification</span>
                      <span className="badge badge-green">✓ {user?.classification?.toUpperCase()}</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem', background: '#0f172a', borderRadius: '6px' }}>
                      <span style={{ fontSize: '0.85rem' }}>Verified Web3 Wallet</span>
                      <code style={{ fontSize: '0.75rem', color: 'var(--accent-blue)' }}>
                        {user?.walletAddress?.slice(0, 10)}...{user?.walletAddress?.slice(-6)}
                      </code>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem', background: '#0f172a', borderRadius: '6px' }}>
                      <span style={{ fontSize: '0.85rem' }}>Secondary Lock-Up Period</span>
                      <span style={{ fontSize: '0.85rem' }}>{offering.lockupPeriodDays} Days from Issuance</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <button type="button" onClick={() => setWizardStep(1)} className="btn btn-outline">
                      ← Back
                    </button>
                    <button type="button" onClick={handleNextStep} className="btn btn-primary">
                      Next: Review Agreement →
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: Review Subscription Agreement & E-Sign */}
              {wizardStep === 3 && (
                <form onSubmit={handleConfirmSubscription}>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '0.5rem' }}>
                    Review & Sign Subscription Agreement
                  </h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
                    Please review the legal subscription agreement and execute with your digital e-signature.
                  </p>

                  <div
                    style={{
                      maxHeight: '140px',
                      overflowY: 'auto',
                      padding: '0.75rem',
                      background: '#090d16',
                      borderRadius: '6px',
                      fontSize: '0.75rem',
                      color: 'var(--text-muted)',
                      border: '1px solid var(--border-color)',
                      marginBottom: '1rem',
                      lineHeight: 1.5,
                    }}
                  >
                    <strong>SUBSCRIPTION AGREEMENT & REPRESENTATIONS</strong>
                    <br />
                    1. The undersigned Investor hereby subscribes to purchase {tokenQty} tokens of {offering.offeringName} at ${offering.tokenPriceUsd} per token for a total aggregate purchase price of ${totalCostUsd.toLocaleString()} USD.
                    <br />
                    2. The Investor certifies that they are an Accredited Investor as defined in Rule 501 of Regulation D.
                    <br />
                    3. The Investor understands that the tokens are restricted securities subject to a {offering.lockupPeriodDays}-day lock-up period and cannot be freely transferred on secondary markets without compliance approval.
                  </div>

                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: '0.8rem' }}>Type Full Legal Name as E-Signature *</label>
                    <input
                      type="text"
                      className="form-input"
                      value={signerName}
                      onChange={(e) => setSignerName(e.target.value)}
                      placeholder="e.g. John Doe"
                      required
                    />
                  </div>

                  <div style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <input
                      type="checkbox"
                      id="agreeTerms"
                      checked={agreedTerms}
                      onChange={(e) => setAgreedTerms(e.target.checked)}
                      required
                    />
                    <label htmlFor="agreeTerms" style={{ fontSize: '0.8rem', cursor: 'pointer' }}>
                      I agree to the terms of the Subscription Agreement and confirm my accredited status.
                    </label>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <button type="button" onClick={() => setWizardStep(2)} className="btn btn-outline" disabled={submitting}>
                      ← Back
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                      {submitting ? 'Submitting Order...' : 'Sign & Submit Subscription'}
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 4: Submission Confirmation & Wire Payment Reference */}
              {wizardStep === 4 && createdSubscription && (
                <div>
                  <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                    <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>🎉</div>
                    <h3 style={{ fontSize: '1.3rem', fontWeight: 800 }}>Subscription Successfully Placed!</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                      Your order has been recorded in <span className="badge badge-amber">PENDING FUNDS</span> status.
                    </p>
                  </div>

                  <div style={{ background: '#0f172a', padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem', fontSize: '0.85rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Payment Reference:</span>
                      <strong style={{ color: 'var(--accent-blue)', fontSize: '1rem' }}>
                        {createdSubscription.paymentReference}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Amount Due:</span>
                      <strong style={{ color: 'var(--accent-green)' }}>
                        ${createdSubscription.totalAmountUsd?.toLocaleString()} USD
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Tokens Reserved:</span>
                      <strong>{createdSubscription.tokenQuantity} Tokens</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Agreement Hash:</span>
                      <code style={{ fontSize: '0.7rem' }}>
                        {createdSubscription.eSignature?.documentHash?.slice(0, 16)}...
                      </code>
                    </div>
                  </div>

                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1.5rem', lineHeight: 1.5 }}>
                    💡 <em>Wire Instructions:</em> Wire funds mentioning reference <strong>{createdSubscription.paymentReference}</strong>. Once reconciled by the Asset Manager, tokens will be minted on-chain to your linked wallet automatically.
                  </p>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                    <Link href="/investor/holdings" className="btn btn-outline">
                      View My Portfolio
                    </Link>
                    <button type="button" onClick={() => setShowModal(false)} className="btn btn-primary">
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </ProtectedRoute>
  );
}
