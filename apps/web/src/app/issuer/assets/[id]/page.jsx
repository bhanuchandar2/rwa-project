'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import ProtectedRoute from '../../../../components/ProtectedRoute';
import { useAuth } from '../../../../context/AuthContext';
import { api } from '../../../../lib/api';

export default function AssetDataRoomPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const [assetData, setAssetData] = useState(null);
  const [valuations, setValuations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Valuation modal state (Task 3.4)
  const [showValuationModal, setShowValuationModal] = useState(false);
  const [valAmount, setValAmount] = useState(13000000);
  const [valMethod, setValMethod] = useState('income_capitalization');
  const [valFirm, setValFirm] = useState('CBRE Valuation & Advisory');
  const [valNotes, setValNotes] = useState('');
  const [valSubmitting, setValSubmitting] = useState(false);

  // Tokenization State (Milestone 4)
  const [tokenizing, setTokenizing] = useState(false);
  const [tokenName, setTokenName] = useState('');
  const [tokenSymbol, setTokenSymbol] = useState('');
  const [maxHolders, setMaxHolders] = useState(2000);
  const [lockupPeriod, setLockupPeriod] = useState(0);

  // Minting State (Milestone 4)
  const [mintWallet, setMintWallet] = useState('');
  const [mintAmount, setMintAmount] = useState(10000);
  const [minting, setMinting] = useState(false);
  const [copiedField, setCopiedField] = useState('');

  const fetchAsset = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.assets.getById(id);
      if (res.data) {
        setAssetData(res.data.asset);
      }
      const valRes = await api.assets.getValuations(id);
      if (valRes.data) {
        setValuations(valRes.data);
      }
    } catch (err) {
      setError(err.message || 'Failed to fetch asset details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) fetchAsset();
  }, [id, fetchAsset]);

  useEffect(() => {
    if (assetData) {
      if (!tokenName) setTokenName(`${assetData.assetName} Token`);
      if (!tokenSymbol) setTokenSymbol(assetData.assetSymbol || 'PROP');
    }
  }, [assetData, tokenName, tokenSymbol]);

  const handleDeployToken = async (e) => {
    e.preventDefault();
    setTokenizing(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.assets.tokenize(id, {
        tokenName: tokenName || `${assetData.assetName} Token`,
        tokenSymbol: tokenSymbol || assetData.assetSymbol,
        maxHolders: Number(maxHolders),
        lockupPeriodSeconds: Number(lockupPeriod),
      });
      if (res.success) {
        setSuccess('Smart contract suite successfully deployed on blockchain!');
        await fetchAsset();
      }
    } catch (err) {
      setError(err.message || 'Failed to deploy token smart contract.');
    } finally {
      setTokenizing(false);
    }
  };

  const handleMintTokens = async (e) => {
    e.preventDefault();
    if (!mintWallet) {
      setError('Please provide a valid recipient wallet address.');
      return;
    }
    setMinting(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.assets.mintTokens(id, {
        recipientWallet: mintWallet,
        amount: Number(mintAmount),
      });
      if (res.success) {
        setSuccess(`Successfully minted ${Number(mintAmount).toLocaleString()} tokens to ${mintWallet}!`);
        setMintWallet('');
        await fetchAsset();
      }
    } catch (err) {
      setError(err.message || 'Failed to mint tokens.');
    } finally {
      setMinting(false);
    }
  };

  const copyToClipboard = (text, fieldName) => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedField(fieldName);
      setTimeout(() => setCopiedField(''), 2000);
    }
  };

  const handleSubmitValuation = async (e) => {
    e.preventDefault();
    setValSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.assets.submitValuation(id, {
        appraisedValueUsd: Number(valAmount),
        valuationMethod: valMethod,
        appraiserFirm: valFirm,
        notes: valNotes,
      });
      if (res.success) {
        setSuccess('New valuation submitted for Maker-Checker second approval!');
        setShowValuationModal(false);
        await fetchAsset();
      }
    } catch (err) {
      setError(err.message || 'Failed to submit valuation.');
    } finally {
      setValSubmitting(false);
    }
  };

  const handleApproveValuation = async (valId) => {
    setError('');
    setSuccess('');
    try {
      const res = await api.assets.approveValuation(id, valId, {
        decision: 'approved',
        notes: 'Approved by authorized manager/compliance checker.',
      });
      if (res.success) {
        setSuccess('Valuation approved! Asset valuation updated.');
        await fetchAsset();
      }
    } catch (err) {
      setError(err.message || 'Failed to approve valuation.');
    }
  };

  if (loading) {
    return (
      <ProtectedRoute allowedRoles={['asset_manager', 'legal_officer', 'compliance_officer', 'auditor', 'admin', 'investor']}>
        <div className="container" style={{ paddingTop: '4rem', textAlign: 'center' }}>
          Loading asset data room...
        </div>
      </ProtectedRoute>
    );
  }

  if (error || !assetData) {
    return (
      <ProtectedRoute allowedRoles={['asset_manager', 'legal_officer', 'compliance_officer', 'auditor', 'admin', 'investor']}>
        <div className="container" style={{ paddingTop: '4rem', maxWidth: '600px' }}>
          <div className="alert alert-error">
            <span>⚠️</span>
            <div>{error || 'Asset not found.'}</div>
          </div>
          <Link href="/issuer" className="btn btn-outline">
            ← Return to Issuer Workspace
          </Link>
        </div>
      </ProtectedRoute>
    );
  }

  const status = assetData.dueDiligence?.status || 'draft';

  return (
    <ProtectedRoute allowedRoles={['asset_manager', 'legal_officer', 'compliance_officer', 'auditor', 'admin', 'investor']}>
      <main className="container" style={{ paddingTop: '2.5rem', paddingBottom: '4rem' }}>
        {/* Breadcrumb */}
        <div style={{ marginBottom: '1.5rem', fontSize: '0.85rem' }}>
          <Link href="/issuer" style={{ color: 'var(--accent-blue)', textDecoration: 'none' }}>
            ← Back to Issuer Workspace
          </Link>
        </div>

        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.35rem' }}>
              <h1 style={{ fontSize: '2.25rem', fontWeight: 800 }}>{assetData.assetName}</h1>
              <span className="badge badge-blue">{assetData.assetSymbol}</span>
              <span
                className={`badge ${
                  status === 'approved'
                    ? 'badge-green'
                    : status === 'submitted'
                    ? 'badge-amber'
                    : status === 'tokenized'
                    ? 'badge-purple'
                    : 'badge-blue'
                }`}
              >
                {status.toUpperCase()}
              </span>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              {assetData.location?.street}, {assetData.location?.city}, {assetData.location?.state}{' '}
              {assetData.location?.postalCode}, {assetData.location?.country}
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            {(user?.role === 'asset_manager' || user?.role === 'admin') && (
              <button onClick={() => setShowValuationModal(true)} className="btn btn-secondary btn-sm">
                + Submit New Valuation
              </button>
            )}
            {user?.role === 'legal_officer' && (
              <Link href="/legal" className="btn btn-primary btn-sm">
                Open Legal Review Console →
              </Link>
            )}
          </div>
        </div>

        {/* Feedback Alert */}
        {success && (
          <div className="alert alert-success">
            <span>✓</span>
            <div>{success}</div>
          </div>
        )}
        {error && (
          <div className="alert alert-error">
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
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Appraisal Valuation</span>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: '0.25rem', color: 'var(--accent-green)' }}>
              ${Number(assetData.financials?.currentValuationUsd || 0).toLocaleString()}
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>USD Independent Appraisal</span>
          </div>

          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Expected Net Yield</span>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: '0.25rem', color: 'var(--accent-blue)' }}>
              {assetData.financials?.expectedNetYield || 0}% APY
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {assetData.financials?.rentalCadence || 'monthly'} yield distribution
            </span>
          </div>

          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Occupancy Rate</span>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: '0.25rem' }}>
              {assetData.specifications?.occupancyRate || 100}%
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-green)' }}>Credit-grade enterprise tenants</span>
          </div>

          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Total Square Footage</span>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: '0.25rem' }}>
              {Number(assetData.specifications?.squareFootage || 0).toLocaleString()} sqft
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Built in {assetData.specifications?.yearBuilt || 2021}</span>
          </div>
        </div>

        {/* Data Room Section 1: Property Description & Legal SPV Structuring */}
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.5rem', marginBottom: '2rem' }}>
          <div className="card">
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.75rem' }}>
              Property Overview & Description
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: 1.6, marginBottom: '1.25rem' }}>
              {assetData.description}
            </p>
            <div style={{ background: '#0f172a', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Property Type:</span>
                <strong>{assetData.propertyType?.replace('_', ' ').toUpperCase()}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Sponsor / Asset Manager:</span>
                <strong>{assetData.managerId?.fullName || 'Asset Sponsor'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Target Primary Raise:</span>
                <strong>${Number(assetData.financials?.targetRaiseUsd || 0).toLocaleString()}</strong>
              </div>
            </div>
          </div>

          {/* SPV Legal Details */}
          <div className="card">
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.75rem' }}>
              🏛️ SPV Legal Structuring
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.85rem' }}>
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.75rem' }}>Legal Entity:</span>
                <strong style={{ color: 'var(--accent-blue)' }}>{assetData.spvDetails?.spvLegalName}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.75rem' }}>Jurisdiction:</span>
                <span>{assetData.spvDetails?.jurisdiction}</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.75rem' }}>Registration Number:</span>
                <code>{assetData.spvDetails?.registrationNumber}</code>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.75rem' }}>Manager Entity:</span>
                <span>{assetData.spvDetails?.managerEntity || 'Appointed Manager'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Milestone 4: Smart Contract Suite & Offering Tokenization */}
        {assetData.tokenization?.isTokenized ? (
          <div
            className="card"
            style={{
              marginBottom: '2rem',
              border: '1px solid rgba(16, 185, 129, 0.4)',
              background: 'linear-gradient(180deg, rgba(16, 185, 129, 0.05) 0%, rgba(15, 23, 42, 0.6) 100%)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span>⚡</span> On-Chain Tokenization Suite (Active)
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  Permissioned ERC-20 security token with integrated identity and compliance rule engine deployed on EVM.
                </p>
              </div>
              <span className="badge badge-green" style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}>
                ✓ Tokenized & Verified
              </span>
            </div>

            {/* Smart Contract Addresses Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: '1rem',
                marginBottom: '1.5rem',
              }}
            >
              <div style={{ background: '#0f172a', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>
                  Security Token Address (ERC-20)
                </span>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <code style={{ fontSize: '0.8rem', color: 'var(--accent-blue)', wordBreak: 'break-all' }}>
                    {assetData.tokenization.tokenAddress}
                  </code>
                  <button
                    onClick={() => copyToClipboard(assetData.tokenization.tokenAddress, 'tokenAddress')}
                    className="btn btn-outline btn-sm"
                    style={{ marginLeft: '0.5rem', padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
                  >
                    {copiedField === 'tokenAddress' ? '✓ Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div style={{ background: '#0f172a', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>
                  Compliance Rule Engine Address
                </span>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <code style={{ fontSize: '0.8rem', color: 'var(--accent-amber)', wordBreak: 'break-all' }}>
                    {assetData.tokenization.complianceAddress}
                  </code>
                  <button
                    onClick={() => copyToClipboard(assetData.tokenization.complianceAddress, 'complianceAddress')}
                    className="btn btn-outline btn-sm"
                    style={{ marginLeft: '0.5rem', padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
                  >
                    {copiedField === 'complianceAddress' ? '✓ Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div style={{ background: '#0f172a', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>
                  Identity Registry Address
                </span>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <code style={{ fontSize: '0.8rem', color: 'var(--text-main)', wordBreak: 'break-all' }}>
                    {assetData.tokenization.registryAddress}
                  </code>
                  <button
                    onClick={() => copyToClipboard(assetData.tokenization.registryAddress, 'registryAddress')}
                    className="btn btn-outline btn-sm"
                    style={{ marginLeft: '0.5rem', padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
                  >
                    {copiedField === 'registryAddress' ? '✓ Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div style={{ background: '#0f172a', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem' }}>
                  Deployment Transaction Hash
                </span>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <code style={{ fontSize: '0.8rem', color: 'var(--accent-green)', wordBreak: 'break-all' }}>
                    {assetData.tokenization.deploymentTxHash?.slice(0, 20)}...
                  </code>
                  <button
                    onClick={() => copyToClipboard(assetData.tokenization.deploymentTxHash, 'txHash')}
                    className="btn btn-outline btn-sm"
                    style={{ marginLeft: '0.5rem', padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
                  >
                    {copiedField === 'txHash' ? '✓ Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            </div>

            {/* Token Deployment Specifications */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '0.75rem',
                fontSize: '0.85rem',
                padding: '0.75rem 1rem',
                background: '#090d16',
                borderRadius: '6px',
                marginBottom: '1.5rem',
              }}
            >
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Token Name:</span>{' '}
                <strong>{assetData.tokenization.tokenName}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Symbol:</span>{' '}
                <strong style={{ color: 'var(--accent-blue)' }}>{assetData.tokenization.tokenSymbol}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Network:</span>{' '}
                <span>{assetData.tokenization.networkName || 'EVM Testnet'} (Chain: {assetData.tokenization.chainId})</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Max Holders:</span>{' '}
                <span>{assetData.tokenization.maxHolders || 2000}</span>
              </div>
            </div>

            {/* Manager Token Minting Action */}
            {['asset_manager', 'admin'].includes(user?.role) && (
              <div
                style={{
                  borderTop: '1px solid var(--border-color)',
                  paddingTop: '1.25rem',
                }}
              >
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '0.5rem' }}>
                  🪙 Mint Security Tokens (Offering Distribution)
                </h4>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: '1rem' }}>
                  Mint tokens directly to an investor's verified on-chain wallet address.
                </p>
                <form
                  onSubmit={handleMintTokens}
                  style={{ display: 'grid', gridTemplateColumns: '2fr 1fr auto', gap: '0.75rem', alignItems: 'end' }}
                >
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Investor Wallet Address (0x...)</label>
                    <input
                      type="text"
                      className="form-input"
                      style={{ fontSize: '0.85rem' }}
                      value={mintWallet}
                      onChange={(e) => setMintWallet(e.target.value)}
                      placeholder="0x70997970C51812dc3A010C7d01b50e0d17dc79C8"
                      required
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Token Amount</label>
                    <input
                      type="number"
                      className="form-input"
                      style={{ fontSize: '0.85rem' }}
                      value={mintAmount}
                      onChange={(e) => setMintAmount(e.target.value)}
                      min={1}
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={minting} style={{ height: '42px' }}>
                    {minting ? 'Minting On-Chain...' : 'Mint Tokens'}
                  </button>
                </form>
              </div>
            )}
          </div>
        ) : assetData.dueDiligence?.status === 'approved' || assetData.dueDiligence?.approvedForTokenization ? (
          <div
            className="card"
            style={{
              marginBottom: '2rem',
              border: '1px solid rgba(245, 158, 11, 0.4)',
              background: 'linear-gradient(180deg, rgba(245, 158, 11, 0.05) 0%, rgba(15, 23, 42, 0.6) 100%)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--accent-amber)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span>🚀</span> Legal Approved — Ready for On-Chain Tokenization (Milestone 4)
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.25rem' }}>
                  Legal officer has verified the Title Deed and SPV structure. Deploy the permissioned ERC-20 smart contract suite to EVM testnet.
                </p>
              </div>
              <span className="badge badge-amber">Ready to Tokenize</span>
            </div>

            {['asset_manager', 'admin'].includes(user?.role) ? (
              <form onSubmit={handleDeployToken}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                    gap: '1rem',
                    marginBottom: '1.25rem',
                  }}
                >
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.8rem' }}>Token Name *</label>
                    <input
                      type="text"
                      className="form-input"
                      value={tokenName}
                      onChange={(e) => setTokenName(e.target.value)}
                      placeholder="e.g. Austin Tech Park Token"
                      required
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.8rem' }}>Ticker Symbol *</label>
                    <input
                      type="text"
                      className="form-input"
                      value={tokenSymbol}
                      onChange={(e) => setTokenSymbol(e.target.value)}
                      placeholder="e.g. ATPK"
                      required
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.8rem' }}>Max Token Holders</label>
                    <input
                      type="number"
                      className="form-input"
                      value={maxHolders}
                      onChange={(e) => setMaxHolders(e.target.value)}
                      min={10}
                      max={10000}
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.8rem' }}>Lock-Up Period (Seconds)</label>
                    <input
                      type="number"
                      className="form-input"
                      value={lockupPeriod}
                      onChange={(e) => setLockupPeriod(e.target.value)}
                      min={0}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Will deploy IdentityRegistry, Compliance, and RWARealEstateToken.
                  </span>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={tokenizing}
                    style={{ padding: '0.6rem 1.5rem', fontWeight: 700 }}
                  >
                    {tokenizing ? 'Deploying to EVM Testnet...' : 'Deploy Smart Contract Suite'}
                  </button>
                </div>
              </form>
            ) : (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                Only appointed Asset Managers or Administrators can trigger smart contract deployment.
              </p>
            )}
          </div>
        ) : (
          <div
            style={{
              padding: '1rem',
              background: '#0f172a',
              borderRadius: '8px',
              border: '1px dashed var(--border-color)',
              marginBottom: '2rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
            }}
          >
            <span style={{ fontSize: '1.25rem' }}>🔒</span>
            <div style={{ fontSize: '0.85rem' }}>
              <strong>Blockchain Tokenization Locked:</strong> Property is currently in{' '}
              <span style={{ color: 'var(--accent-amber)', textTransform: 'capitalize' }}>
                {assetData.dueDiligence?.status?.replace('_', ' ')}
              </span>{' '}
              status. Legal officer approval of Title Deed and SPV Structure is required before tokenization.
            </div>
          </div>
        )}

        {/* Data Room Section 2: Cryptographic Document Vault (Task 3.2 & 3.5) */}
        <div className="card" style={{ marginBottom: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                📜 Cryptographic Due Diligence Document Vault (Task 3.2)
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                Every deed and appraisal file is hashed using SHA-256 for tamper-proof verification.
              </p>
            </div>
            <span className="badge badge-green">SHA-256 Verified</span>
          </div>

          {assetData.documents?.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              No due diligence documents uploaded yet.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                    <th style={{ padding: '0.75rem' }}>Document Title</th>
                    <th style={{ padding: '0.75rem' }}>Document Type</th>
                    <th style={{ padding: '0.75rem' }}>File Size</th>
                    <th style={{ padding: '0.75rem' }}>SHA-256 Fingerprint</th>
                    <th style={{ padding: '0.75rem', textAlign: 'right' }}>Legal Status</th>
                  </tr>
                </thead>
                <tbody>
                  {assetData.documents.map((doc, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.75rem' }}>
                        <strong>{doc.title}</strong>
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>{doc.originalName}</div>
                      </td>
                      <td style={{ padding: '0.75rem' }}>
                        <span className="badge badge-blue">
                          {doc.docType?.replace('_', ' ').toUpperCase()}
                        </span>
                      </td>
                      <td style={{ padding: '0.75rem', color: 'var(--text-muted)' }}>
                        {(doc.fileSize / 1024).toFixed(1)} KB
                      </td>
                      <td style={{ padding: '0.75rem' }}>
                        <code style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)' }}>
                          {doc.sha256Hash}
                        </code>
                      </td>
                      <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                        {doc.isVerifiedByLegal ? (
                          <span className="badge badge-green">✓ Verified</span>
                        ) : (
                          <span className="badge badge-amber">Pending Legal</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Data Room Section 3: Maker-Checker Valuations History (Task 3.4) */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                📊 Appraisal Valuation History & Maker-Checker Verification (Task 3.4)
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                Independent appraisal reports must be approved by a second approver before publication.
              </p>
            </div>
          </div>

          {valuations.length === 0 ? (
            <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              No appraisal valuations recorded yet.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                    <th style={{ padding: '0.75rem' }}>Appraised Value</th>
                    <th style={{ padding: '0.75rem' }}>Methodology</th>
                    <th style={{ padding: '0.75rem' }}>Appraisal Firm</th>
                    <th style={{ padding: '0.75rem' }}>Submitted By</th>
                    <th style={{ padding: '0.75rem' }}>Status</th>
                    <th style={{ padding: '0.75rem', textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {valuations.map((v) => (
                    <tr key={v._id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.75rem' }}>
                        <strong style={{ color: 'var(--accent-green)', fontSize: '0.95rem' }}>
                          ${Number(v.appraisedValueUsd).toLocaleString()}
                        </strong>
                      </td>
                      <td style={{ padding: '0.75rem' }}>
                        <span className="badge badge-blue">{v.valuationMethod}</span>
                      </td>
                      <td style={{ padding: '0.75rem' }}>{v.appraiserFirm}</td>
                      <td style={{ padding: '0.75rem', color: 'var(--text-muted)' }}>
                        {v.submittedBy?.fullName || 'Manager'}
                      </td>
                      <td style={{ padding: '0.75rem' }}>
                        <span
                          className={`badge ${
                            v.status === 'approved'
                              ? 'badge-green'
                              : v.status === 'rejected'
                              ? 'badge-red'
                              : 'badge-amber'
                          }`}
                        >
                          {v.status?.toUpperCase()}
                        </span>
                      </td>
                      <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                        {v.status === 'pending_approval' && v.submittedBy?._id !== user?.id ? (
                          <button
                            onClick={() => handleApproveValuation(v._id)}
                            className="btn btn-primary btn-sm"
                          >
                            Approve (Checker)
                          </button>
                        ) : v.status === 'pending_approval' ? (
                          <span style={{ fontSize: '0.75rem', color: 'var(--accent-amber)' }}>
                            Awaiting 2nd Approver
                          </span>
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            Approved by {v.approvedBy?.fullName || 'Manager'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Modal for Submitting New Valuation */}
        {showValuationModal && (
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0,0,0,0.75)',
              backdropFilter: 'blur(4px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 100,
              padding: '1rem',
            }}
          >
            <div className="card" style={{ maxWidth: '520px', width: '100%', padding: '2rem' }}>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.5rem' }}>
                Submit Appraisal Valuation (Task 3.4)
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                Maker step: Submit property valuation for independent review.
              </p>

              <form onSubmit={handleSubmitValuation}>
                <div className="form-group">
                  <label className="form-label">Appraised Property Value (USD) *</label>
                  <input
                    type="number"
                    className="form-input"
                    value={valAmount}
                    onChange={(e) => setValAmount(e.target.value)}
                    min={100000}
                    step={50000}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Valuation Methodology *</label>
                  <select
                    className="form-select"
                    value={valMethod}
                    onChange={(e) => setValMethod(e.target.value)}
                  >
                    <option value="income_capitalization">Income Capitalization Approach</option>
                    <option value="discounted_cash_flow">Discounted Cash Flow (DCF)</option>
                    <option value="comparable_sales">Comparable Sales Methodology</option>
                    <option value="cost_approach">Replacement Cost Approach</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Independent Appraisal Firm *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={valFirm}
                    onChange={(e) => setValFirm(e.target.value)}
                    placeholder="e.g. CBRE / JLL / Cushman & Wakefield"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Appraisal Notes / Assumptions</label>
                  <textarea
                    className="form-input"
                    rows={2}
                    value={valNotes}
                    onChange={(e) => setValNotes(e.target.value)}
                    placeholder="Cap rate 6.5%, market vacancy 5%..."
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                  <button
                    type="button"
                    onClick={() => setShowValuationModal(false)}
                    className="btn btn-outline"
                    disabled={valSubmitting}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={valSubmitting}>
                    {valSubmitting ? 'Submitting...' : 'Submit for Second Approval'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </ProtectedRoute>
  );
}
