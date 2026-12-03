'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '../../../components/ProtectedRoute';
import { useAuth } from '../../../context/AuthContext';
import { api } from '../../../lib/api';

export default function BlockchainComplianceConsole() {
  const { accessToken, user } = useAuth();

  // Network & Node Status State
  const [nodeStatus, setNodeStatus] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  // Tokenized Assets
  const [assets, setAssets] = useState([]);
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [customTokenAddress, setCustomTokenAddress] = useState('');

  // Events Feed State
  const [events, setEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [eventTypeFilter, setEventTypeFilter] = useState('all');

  // Freeze Form State
  const [freezeWalletAddress, setFreezeWalletAddress] = useState('');
  const [freezeAction, setFreezeAction] = useState('freeze');
  const [freezeSubmitting, setFreezeSubmitting] = useState(false);
  const [freezeFeedback, setFreezeFeedback] = useState(null);

  // Pause Form State
  const [pauseAction, setPauseAction] = useState('pause');
  const [pauseSubmitting, setPauseSubmitting] = useState(false);
  const [pauseFeedback, setPauseFeedback] = useState(null);

  // Forced Recovery Form State
  const [recoveryFromWallet, setRecoveryFromWallet] = useState('');
  const [recoveryToWallet, setRecoveryToWallet] = useState('');
  const [recoveryAmount, setRecoveryAmount] = useState('');
  const [recoveryLegalRef, setRecoveryLegalRef] = useState('');
  const [recoverySubmitting, setRecoverySubmitting] = useState(false);
  const [recoveryFeedback, setRecoveryFeedback] = useState(null);

  // Active Tab
  const [activeTab, setActiveTab] = useState('freeze');

  // Fetch Node Status
  const fetchStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const res = await api.blockchain.getStatus(accessToken);
      if (res && res.data) {
        setNodeStatus(res.data);
      }
    } catch (err) {
      console.warn('Failed to fetch node status:', err.message);
    } finally {
      setLoadingStatus(false);
    }
  }, [accessToken]);

  // Fetch Tokenized Assets
  const fetchAssets = useCallback(async () => {
    try {
      const res = await api.assets.list({}, accessToken);
      if (res && res.data) {
        const tokenized = res.data.filter(
          (a) => a.tokenization && a.tokenization.tokenAddress
        );
        setAssets(tokenized);
        if (tokenized.length > 0 && !selectedAssetId) {
          setSelectedAssetId(tokenized[0]._id);
          setCustomTokenAddress(tokenized[0].tokenization.tokenAddress);
        }
      }
    } catch (err) {
      console.warn('Failed to fetch assets:', err.message);
    }
  }, [accessToken, selectedAssetId]);

  // Fetch Events Feed
  const fetchEvents = useCallback(async () => {
    setLoadingEvents(true);
    try {
      const params = {};
      if (eventTypeFilter !== 'all') {
        params.eventType = eventTypeFilter;
      }
      const res = await api.blockchain.getEvents(params, accessToken);
      if (res && res.data) {
        setEvents(res.data);
      }
    } catch (err) {
      console.warn('Failed to fetch blockchain events:', err.message);
    } finally {
      setLoadingEvents(false);
    }
  }, [accessToken, eventTypeFilter]);

  useEffect(() => {
    fetchStatus();
    fetchAssets();
    fetchEvents();
  }, [fetchStatus, fetchAssets, fetchEvents]);

  // Handle Asset Dropdown Selection
  const handleAssetChange = (assetId) => {
    setSelectedAssetId(assetId);
    if (assetId === 'custom') {
      setCustomTokenAddress('');
    } else {
      const found = assets.find((a) => a._id === assetId);
      if (found && found.tokenization?.tokenAddress) {
        setCustomTokenAddress(found.tokenization.tokenAddress);
      }
    }
  };

  const getEffectiveTokenAddress = () => {
    return customTokenAddress ? customTokenAddress.trim() : '';
  };

  // Submit Freeze / Unfreeze
  const handleFreezeSubmit = async (e) => {
    e.preventDefault();
    const tokenAddress = getEffectiveTokenAddress();
    if (!tokenAddress) {
      setFreezeFeedback({ success: false, message: 'Please select or enter a token contract address.' });
      return;
    }
    if (!freezeWalletAddress.trim()) {
      setFreezeFeedback({ success: false, message: 'Please enter target wallet address.' });
      return;
    }

    setFreezeSubmitting(true);
    setFreezeFeedback(null);
    try {
      const isFreeze = freezeAction === 'freeze';
      const res = await api.blockchain.freeze(
        {
          tokenAddress,
          walletAddress: freezeWalletAddress.trim(),
          freezeStatus: isFreeze,
          assetId: selectedAssetId !== 'custom' ? selectedAssetId : undefined,
        },
        accessToken
      );

      if (res.success) {
        setFreezeFeedback({
          success: true,
          message: res.message,
          data: res.data,
        });
        setFreezeWalletAddress('');
        fetchEvents();
      } else {
        setFreezeFeedback({ success: false, message: res.message || 'Operation failed.' });
      }
    } catch (err) {
      setFreezeFeedback({ success: false, message: err.message || 'Freeze action failed.' });
    } finally {
      setFreezeSubmitting(false);
    }
  };

  // Submit Global Pause / Unpause
  const handlePauseSubmit = async (e) => {
    e.preventDefault();
    const tokenAddress = getEffectiveTokenAddress();
    if (!tokenAddress) {
      setPauseFeedback({ success: false, message: 'Please select or enter a token contract address.' });
      return;
    }

    setPauseSubmitting(true);
    setPauseFeedback(null);
    try {
      const isPause = pauseAction === 'pause';
      const res = await api.blockchain.pause(
        {
          tokenAddress,
          pauseStatus: isPause,
          assetId: selectedAssetId !== 'custom' ? selectedAssetId : undefined,
        },
        accessToken
      );

      if (res.success) {
        setPauseFeedback({
          success: true,
          message: res.message,
          data: res.data,
        });
        fetchEvents();
      } else {
        setPauseFeedback({ success: false, message: res.message || 'Pause operation failed.' });
      }
    } catch (err) {
      setPauseFeedback({ success: false, message: err.message || 'Circuit breaker action failed.' });
    } finally {
      setPauseSubmitting(false);
    }
  };

  // Submit Legal Forced Recovery
  const handleRecoverySubmit = async (e) => {
    e.preventDefault();
    const tokenAddress = getEffectiveTokenAddress();
    if (!tokenAddress) {
      setRecoveryFeedback({ success: false, message: 'Please select or enter a token contract address.' });
      return;
    }
    if (!recoveryFromWallet.trim() || !recoveryToWallet.trim()) {
      setRecoveryFeedback({ success: false, message: 'Both source and destination wallet addresses are required.' });
      return;
    }
    if (!recoveryAmount || Number(recoveryAmount) <= 0) {
      setRecoveryFeedback({ success: false, message: 'Please specify a positive token quantity.' });
      return;
    }
    if (!recoveryLegalRef.trim()) {
      setRecoveryFeedback({ success: false, message: 'Legal reference docket / court order id is required.' });
      return;
    }

    setRecoverySubmitting(true);
    setRecoveryFeedback(null);
    try {
      const res = await api.blockchain.forcedTransfer(
        {
          tokenAddress,
          fromWallet: recoveryFromWallet.trim(),
          toWallet: recoveryToWallet.trim(),
          amount: Number(recoveryAmount),
          legalReference: recoveryLegalRef.trim(),
          assetId: selectedAssetId !== 'custom' ? selectedAssetId : undefined,
        },
        accessToken
      );

      if (res.success) {
        setRecoveryFeedback({
          success: true,
          message: res.message,
          data: res.data,
        });
        setRecoveryFromWallet('');
        setRecoveryToWallet('');
        setRecoveryAmount('');
        setRecoveryLegalRef('');
        fetchEvents();
      } else {
        setRecoveryFeedback({ success: false, message: res.message || 'Forced recovery failed.' });
      }
    } catch (err) {
      setRecoveryFeedback({ success: false, message: err.message || 'Forced transfer failed.' });
    } finally {
      setRecoverySubmitting(false);
    }
  };

  return (
    <ProtectedRoute allowedRoles={['compliance_officer', 'legal_officer', 'admin']}>
      <div className="container" style={{ padding: '2.5rem 1rem', maxWidth: '1280px', margin: '0 auto' }}>
        {/* Header */}
        <div style={{ marginBottom: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
                <span
                  style={{
                    background: 'rgba(99, 102, 241, 0.15)',
                    color: '#818cf8',
                    padding: '0.25rem 0.75rem',
                    borderRadius: '20px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                  }}
                >
                  Regulated Securities Infrastructure
                </span>
                <span
                  style={{
                    background: nodeStatus?.isLive ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                    color: nodeStatus?.isLive ? '#34d399' : '#fbbf24',
                    padding: '0.25rem 0.75rem',
                    borderRadius: '20px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                  }}
                >
                  <span
                    style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      background: nodeStatus?.isLive ? '#10b981' : '#f59e0b',
                    }}
                  />
                  {nodeStatus?.isLive ? 'Live EVM Node Active' : 'Deterministic Simulation Mode'}
                </span>
              </div>
              <h1 style={{ fontSize: '2rem', fontWeight: 700, margin: '0 0 0.5rem 0' }}>
                On-Chain Regulatory & Compliance Console
              </h1>
              <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '0.95rem' }}>
                Execute on-chain compliance controls: freeze sanctioned wallets, trigger emergency circuit breakers, and enforce court-ordered legal token recoveries.
              </p>
            </div>

            <button
              onClick={() => {
                fetchStatus();
                fetchEvents();
              }}
              style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-primary)',
                padding: '0.5rem 1rem',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.85rem',
              }}
            >
              🔄 Refresh Status & Events
            </button>
          </div>
        </div>

        {/* Network & Provider Status Banner */}
        <div
          style={{
            background: 'rgba(18, 24, 38, 0.7)',
            border: '1px solid var(--border-color)',
            borderRadius: '12px',
            padding: '1.25rem 1.5rem',
            marginBottom: '2rem',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1.25rem',
          }}
        >
          <div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase', marginBottom: '0.25rem' }}>
              Execution Network
            </div>
            <div style={{ fontWeight: 600, fontSize: '1rem', color: '#f8fafc' }}>
              {loadingStatus ? 'Checking...' : nodeStatus?.networkName || 'EVM Testnet'}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Chain ID: {nodeStatus?.chainId || 31337}
            </div>
          </div>

          <div>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase', marginBottom: '0.25rem' }}>
              Authorized Signer / Deployer
            </div>
            <div
              style={{
                fontFamily: 'monospace',
                fontSize: '0.85rem',
                color: '#38bdf8',
                wordBreak: 'break-all',
              }}
            >
              {loadingStatus ? '...' : nodeStatus?.signerAddress || '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80'}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Hardhat Governance Admin
            </div>
          </div>

          <div style={{ gridColumn: 'span 2' }}>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase', marginBottom: '0.25rem' }}>
              Operational Notice
            </div>
            <div style={{ fontSize: '0.82rem', color: '#cbd5e1', lineHeight: 1.4 }}>
              {loadingStatus
                ? 'Validating JSON-RPC communication bridge...'
                : nodeStatus?.notice}
            </div>
          </div>
        </div>

        {/* Token / Asset Selector */}
        <div
          style={{
            background: 'rgba(18, 24, 38, 0.7)',
            border: '1px solid var(--border-color)',
            borderRadius: '12px',
            padding: '1.25rem 1.5rem',
            marginBottom: '2rem',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
            <div style={{ flex: '1', minWidth: '260px' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>
                Select Tokenized Asset:
              </label>
              <select
                value={selectedAssetId}
                onChange={(e) => handleAssetChange(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.6rem 0.8rem',
                  background: 'rgba(30, 41, 59, 0.8)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  color: 'white',
                  fontSize: '0.9rem',
                }}
              >
                {assets.map((asset) => (
                  <option key={asset._id} value={asset._id}>
                    {asset.assetName} ({asset.assetSymbol || 'PROP'}) - {asset.tokenization?.tokenAddress?.slice(0, 10)}...
                  </option>
                ))}
                <option value="custom">-- Custom Contract Address --</option>
              </select>
            </div>

            <div style={{ flex: '2', minWidth: '320px' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>
                ERC-20 Token Contract Address:
              </label>
              <input
                type="text"
                value={customTokenAddress}
                onChange={(e) => setCustomTokenAddress(e.target.value)}
                placeholder="0x..."
                disabled={selectedAssetId !== 'custom' && assets.length > 0}
                style={{
                  width: '100%',
                  padding: '0.6rem 0.8rem',
                  background: 'rgba(15, 23, 42, 0.7)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  color: '#38bdf8',
                  fontFamily: 'monospace',
                  fontSize: '0.85rem',
                }}
              />
            </div>
          </div>
        </div>

        {/* Action Tabs */}
        <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border-color)', marginBottom: '1.5rem' }}>
          <button
            onClick={() => setActiveTab('freeze')}
            style={{
              padding: '0.75rem 1.25rem',
              background: 'transparent',
              border: 'none',
              borderBottom: activeTab === 'freeze' ? '2px solid #38bdf8' : '2px solid transparent',
              color: activeTab === 'freeze' ? '#38bdf8' : 'var(--text-muted)',
              fontWeight: 600,
              cursor: 'pointer',
              fontSize: '0.95rem',
            }}
          >
            🛡️ Wallet Freeze & Sanctions
          </button>
          <button
            onClick={() => setActiveTab('pause')}
            style={{
              padding: '0.75rem 1.25rem',
              background: 'transparent',
              border: 'none',
              borderBottom: activeTab === 'pause' ? '2px solid #f87171' : '2px solid transparent',
              color: activeTab === 'pause' ? '#f87171' : 'var(--text-muted)',
              fontWeight: 600,
              cursor: 'pointer',
              fontSize: '0.95rem',
            }}
          >
            ⏸️ Emergency Circuit Breaker
          </button>
          <button
            onClick={() => setActiveTab('recovery')}
            style={{
              padding: '0.75rem 1.25rem',
              background: 'transparent',
              border: 'none',
              borderBottom: activeTab === 'recovery' ? '2px solid #fbbf24' : '2px solid transparent',
              color: activeTab === 'recovery' ? '#fbbf24' : 'var(--text-muted)',
              fontWeight: 600,
              cursor: 'pointer',
              fontSize: '0.95rem',
            }}
          >
            ⚖️ Legal Forced Recovery
          </button>
        </div>

        {/* Tab 1: Wallet Freeze / Sanctions */}
        {activeTab === 'freeze' && (
          <div
            style={{
              background: 'rgba(18, 24, 38, 0.7)',
              border: '1px solid var(--border-color)',
              borderRadius: '12px',
              padding: '1.5rem',
              marginBottom: '2.5rem',
            }}
          >
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, margin: '0 0 0.5rem 0' }}>
              Wallet Freeze / Sanctions Blacklist
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
              Freezes an investor wallet at the smart contract level. Frozen addresses cannot send or receive tokens until unfrozen by compliance or admin.
            </p>

            <form onSubmit={handleFreezeSubmit}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>
                    Target Investor Wallet Address:
                  </label>
                  <input
                    type="text"
                    value={freezeWalletAddress}
                    onChange={(e) => setFreezeWalletAddress(e.target.value)}
                    placeholder="0x..."
                    required
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.8rem',
                      background: 'rgba(30, 41, 59, 0.8)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      color: 'white',
                      fontFamily: 'monospace',
                      fontSize: '0.85rem',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>
                    Action to Execute:
                  </label>
                  <select
                    value={freezeAction}
                    onChange={(e) => setFreezeAction(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.8rem',
                      background: 'rgba(30, 41, 59, 0.8)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      color: 'white',
                      fontSize: '0.9rem',
                    }}
                  >
                    <option value="freeze">🔒 Freeze Wallet (Block all transfers)</option>
                    <option value="unfreeze">🔓 Unfreeze Wallet (Restore compliance)</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                <button
                  type="submit"
                  disabled={freezeSubmitting}
                  style={{
                    background: freezeAction === 'freeze' ? '#dc2626' : '#2563eb',
                    color: 'white',
                    border: 'none',
                    padding: '0.65rem 1.5rem',
                    borderRadius: '8px',
                    fontWeight: 600,
                    fontSize: '0.9rem',
                    cursor: freezeSubmitting ? 'not-allowed' : 'pointer',
                    opacity: freezeSubmitting ? 0.7 : 1,
                  }}
                >
                  {freezeSubmitting
                    ? 'Broadcasting to Chain...'
                    : freezeAction === 'freeze'
                    ? 'Execute Wallet Freeze'
                    : 'Execute Wallet Unfreeze'}
                </button>
              </div>
            </form>

            {freezeFeedback && (
              <div
                style={{
                  marginTop: '1.25rem',
                  padding: '1rem',
                  borderRadius: '8px',
                  background: freezeFeedback.success ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                  border: `1px solid ${freezeFeedback.success ? '#10b981' : '#ef4444'}`,
                }}
              >
                <div style={{ fontWeight: 600, color: freezeFeedback.success ? '#34d399' : '#f87171', marginBottom: '0.25rem' }}>
                  {freezeFeedback.success ? '✅ On-Chain State Transition Recorded' : '❌ Action Failed'}
                </div>
                <div style={{ fontSize: '0.85rem', color: '#e2e8f0' }}>{freezeFeedback.message}</div>
                {freezeFeedback.data?.txHash && (
                  <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', fontFamily: 'monospace', color: '#94a3b8' }}>
                    TxHash: <span style={{ color: '#38bdf8' }}>{freezeFeedback.data.txHash}</span> | Mode:{' '}
                    {freezeFeedback.data.isLiveOnChain ? 'Live EVM' : 'Simulated Fallback'}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Emergency Circuit Breaker */}
        {activeTab === 'pause' && (
          <div
            style={{
              background: 'rgba(18, 24, 38, 0.7)',
              border: '1px solid var(--border-color)',
              borderRadius: '12px',
              padding: '1.5rem',
              marginBottom: '2.5rem',
            }}
          >
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, margin: '0 0 0.5rem 0' }}>
              Emergency Global Circuit Breaker
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
              Immediately halts or resumes all token transfers globally on the selected smart contract. Used during smart contract security incidents, legal freezes, or market emergencies (OpenZeppelin Pausable).
            </p>

            <form onSubmit={handlePauseSubmit}>
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>
                  Circuit Breaker Action:
                </label>
                <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      background: pauseAction === 'pause' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(30, 41, 59, 0.6)',
                      border: `1px solid ${pauseAction === 'pause' ? '#ef4444' : 'var(--border-color)'}`,
                      padding: '0.75rem 1.25rem',
                      borderRadius: '8px',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="radio"
                      name="pauseAction"
                      value="pause"
                      checked={pauseAction === 'pause'}
                      onChange={(e) => setPauseAction(e.target.value)}
                    />
                    <div>
                      <div style={{ fontWeight: 600, color: '#f87171' }}>🚨 Halt All Transfers (PAUSE)</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Blocks secondary trading entirely</div>
                    </div>
                  </label>

                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      background: pauseAction === 'unpause' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(30, 41, 59, 0.6)',
                      border: `1px solid ${pauseAction === 'unpause' ? '#10b981' : 'var(--border-color)'}`,
                      padding: '0.75rem 1.25rem',
                      borderRadius: '8px',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="radio"
                      name="pauseAction"
                      value="unpause"
                      checked={pauseAction === 'unpause'}
                      onChange={(e) => setPauseAction(e.target.value)}
                    />
                    <div>
                      <div style={{ fontWeight: 600, color: '#34d399' }}>🟢 Resume Normal Trading (UNPAUSE)</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Restores transfer functionality</div>
                    </div>
                  </label>
                </div>
              </div>

              <button
                type="submit"
                disabled={pauseSubmitting}
                style={{
                  background: pauseAction === 'pause' ? '#b91c1c' : '#059669',
                  color: 'white',
                  border: 'none',
                  padding: '0.65rem 1.5rem',
                  borderRadius: '8px',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  cursor: pauseSubmitting ? 'not-allowed' : 'pointer',
                  opacity: pauseSubmitting ? 0.7 : 1,
                }}
              >
                {pauseSubmitting
                  ? 'Transmitting Circuit Breaker...'
                  : pauseAction === 'pause'
                  ? 'Confirm & Trigger Emergency Pause'
                  : 'Confirm & Resume Normal Trading'}
              </button>
            </form>

            {pauseFeedback && (
              <div
                style={{
                  marginTop: '1.25rem',
                  padding: '1rem',
                  borderRadius: '8px',
                  background: pauseFeedback.success ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                  border: `1px solid ${pauseFeedback.success ? '#10b981' : '#ef4444'}`,
                }}
              >
                <div style={{ fontWeight: 600, color: pauseFeedback.success ? '#34d399' : '#f87171', marginBottom: '0.25rem' }}>
                  {pauseFeedback.success ? '✅ Circuit Breaker Command Dispatched' : '❌ Action Failed'}
                </div>
                <div style={{ fontSize: '0.85rem', color: '#e2e8f0' }}>{pauseFeedback.message}</div>
                {pauseFeedback.data?.txHash && (
                  <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', fontFamily: 'monospace', color: '#94a3b8' }}>
                    TxHash: <span style={{ color: '#38bdf8' }}>{pauseFeedback.data.txHash}</span> | Circuit State:{' '}
                    {pauseFeedback.data.isPaused ? 'PAUSED' : 'ACTIVE'}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Legal Forced Recovery */}
        {activeTab === 'recovery' && (
          <div
            style={{
              background: 'rgba(18, 24, 38, 0.7)',
              border: '1px solid var(--border-color)',
              borderRadius: '12px',
              padding: '1.5rem',
              marginBottom: '2.5rem',
            }}
          >
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, margin: '0 0 0.5rem 0' }}>
              Court-Ordered Legal Forced Recovery
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
              Enforces legal court orders, sanctions seizure, or investor key-loss token recovery (PRD Section 14.5). Emits an immutable{' '}
              <code style={{ color: '#38bdf8' }}>TokensRecovered</code> event on-chain and synchronizes off-chain Cap Table holdings in lockstep.
            </p>

            <form onSubmit={handleRecoverySubmit}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>
                    Seized / Compromised Source Wallet (From):
                  </label>
                  <input
                    type="text"
                    value={recoveryFromWallet}
                    onChange={(e) => setRecoveryFromWallet(e.target.value)}
                    placeholder="0x..."
                    required
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.8rem',
                      background: 'rgba(30, 41, 59, 0.8)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      color: 'white',
                      fontFamily: 'monospace',
                      fontSize: '0.85rem',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>
                    Custodian / Re-issued Target Wallet (To):
                  </label>
                  <input
                    type="text"
                    value={recoveryToWallet}
                    onChange={(e) => setRecoveryToWallet(e.target.value)}
                    placeholder="0x..."
                    required
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.8rem',
                      background: 'rgba(30, 41, 59, 0.8)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      color: 'white',
                      fontFamily: 'monospace',
                      fontSize: '0.85rem',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>
                    Recovery Token Quantity:
                  </label>
                  <input
                    type="number"
                    min="0.001"
                    step="any"
                    value={recoveryAmount}
                    onChange={(e) => setRecoveryAmount(e.target.value)}
                    placeholder="e.g. 500"
                    required
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.8rem',
                      background: 'rgba(30, 41, 59, 0.8)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '8px',
                      color: 'white',
                      fontSize: '0.9rem',
                    }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.4rem' }}>
                  Legal Reference Docket / Court Order Reference ID:
                </label>
                <input
                  type="text"
                  value={recoveryLegalRef}
                  onChange={(e) => setRecoveryLegalRef(e.target.value)}
                  placeholder="e.g. NY-DIST-2026-CV-88219 or OFAC-SDN-ORDER-14024"
                  required
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.8rem',
                    background: 'rgba(30, 41, 59, 0.8)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    color: 'white',
                    fontSize: '0.9rem',
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={recoverySubmitting}
                style={{
                  background: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
                  color: 'white',
                  border: 'none',
                  padding: '0.65rem 1.5rem',
                  borderRadius: '8px',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  cursor: recoverySubmitting ? 'not-allowed' : 'pointer',
                  opacity: recoverySubmitting ? 0.7 : 1,
                }}
              >
                {recoverySubmitting ? 'Executing Court Order...' : '⚖️ Execute Legal Recovery Transfer'}
              </button>
            </form>

            {recoveryFeedback && (
              <div
                style={{
                  marginTop: '1.25rem',
                  padding: '1rem',
                  borderRadius: '8px',
                  background: recoveryFeedback.success ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                  border: `1px solid ${recoveryFeedback.success ? '#10b981' : '#ef4444'}`,
                }}
              >
                <div style={{ fontWeight: 600, color: recoveryFeedback.success ? '#34d399' : '#f87171', marginBottom: '0.25rem' }}>
                  {recoveryFeedback.success ? '✅ Legal Recovery Executed & Synced' : '❌ Recovery Failed'}
                </div>
                <div style={{ fontSize: '0.85rem', color: '#e2e8f0' }}>{recoveryFeedback.message}</div>
                {recoveryFeedback.data?.txHash && (
                  <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', fontFamily: 'monospace', color: '#94a3b8' }}>
                    TxHash: <span style={{ color: '#38bdf8' }}>{recoveryFeedback.data.txHash}</span> | Legal Ref:{' '}
                    <span style={{ color: '#fbbf24' }}>{recoveryFeedback.data.legalReference}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Live On-Chain Event & Audit Stream */}
        <div
          style={{
            background: 'rgba(18, 24, 38, 0.7)',
            border: '1px solid var(--border-color)',
            borderRadius: '12px',
            padding: '1.5rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 600, margin: '0 0 0.25rem 0' }}>
                On-Chain Compliance Audit Trail & Event Stream
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', margin: 0 }}>
                Immutable ledger events recorded from smart contract state changes
              </p>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <select
                value={eventTypeFilter}
                onChange={(e) => setEventTypeFilter(e.target.value)}
                style={{
                  padding: '0.45rem 0.75rem',
                  background: 'rgba(30, 41, 59, 0.8)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '6px',
                  color: 'white',
                  fontSize: '0.85rem',
                }}
              >
                <option value="all">All Event Types</option>
                <option value="TokensRecovered">TokensRecovered (Legal)</option>
                <option value="AddressFrozen">AddressFrozen (Sanctions)</option>
                <option value="Paused">Paused (Circuit Breaker)</option>
                <option value="Unpaused">Unpaused</option>
                <option value="Transfer">Transfer</option>
              </select>
            </div>
          </div>

          {loadingEvents ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              Loading event stream...
            </div>
          ) : events.length === 0 ? (
            <div
              style={{
                padding: '2.5rem',
                textAlign: 'center',
                color: 'var(--text-muted)',
                background: 'rgba(255, 255, 255, 0.02)',
                borderRadius: '8px',
              }}
            >
              No regulatory events recorded yet for this filter.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '0.75rem 0.5rem' }}>Event</th>
                    <th style={{ padding: '0.75rem 0.5rem' }}>Transaction Hash</th>
                    <th style={{ padding: '0.75rem 0.5rem' }}>Details / Reference</th>
                    <th style={{ padding: '0.75rem 0.5rem' }}>Mode</th>
                    <th style={{ padding: '0.75rem 0.5rem' }}>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((evt) => (
                    <tr
                      key={evt._id}
                      style={{
                        borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                        transition: 'background 0.2s',
                      }}
                    >
                      <td style={{ padding: '0.75rem 0.5rem' }}>
                        <span
                          style={{
                            padding: '0.2rem 0.5rem',
                            borderRadius: '4px',
                            fontWeight: 600,
                            fontSize: '0.75rem',
                            background:
                              evt.eventType === 'TokensRecovered'
                                ? 'rgba(245, 158, 11, 0.15)'
                                : evt.eventType === 'AddressFrozen'
                                ? 'rgba(239, 68, 68, 0.15)'
                                : evt.eventType === 'Paused'
                                ? 'rgba(220, 38, 38, 0.2)'
                                : 'rgba(56, 189, 248, 0.15)',
                            color:
                              evt.eventType === 'TokensRecovered'
                                ? '#fbbf24'
                                : evt.eventType === 'AddressFrozen'
                                ? '#f87171'
                                : evt.eventType === 'Paused'
                                ? '#fca5a5'
                                : '#38bdf8',
                          }}
                        >
                          {evt.eventType}
                        </span>
                      </td>
                      <td style={{ padding: '0.75rem 0.5rem', fontFamily: 'monospace', color: '#94a3b8' }}>
                        {evt.txHash ? `${evt.txHash.slice(0, 10)}...${evt.txHash.slice(-6)}` : 'N/A'}
                      </td>
                      <td style={{ padding: '0.75rem 0.5rem', color: '#cbd5e1' }}>
                        {evt.legalReference ? (
                          <div>
                            <span style={{ color: '#fbbf24' }}>Docket: {evt.legalReference}</span>
                            <span style={{ color: 'var(--text-muted)', marginLeft: '0.5rem' }}>
                              ({evt.amount} tokens)
                            </span>
                          </div>
                        ) : evt.frozenAddress ? (
                          <div>
                            Address: <span style={{ fontFamily: 'monospace' }}>{evt.frozenAddress.slice(0, 8)}...</span>{' '}
                            ({evt.isFrozen ? 'FROZEN' : 'ACTIVE'})
                          </div>
                        ) : evt.eventType === 'Paused' ? (
                          <span>All transfers halted</span>
                        ) : evt.eventType === 'Unpaused' ? (
                          <span>Transfers resumed</span>
                        ) : (
                          <span>{evt.amount ? `${evt.amount} tokens` : 'Contract event'}</span>
                        )}
                      </td>
                      <td style={{ padding: '0.75rem 0.5rem' }}>
                        <span
                          style={{
                            fontSize: '0.75rem',
                            color: evt.isLiveOnChain ? '#34d399' : '#fbbf24',
                          }}
                        >
                          {evt.isLiveOnChain ? 'Live EVM' : 'Simulated'}
                        </span>
                      </td>
                      <td style={{ padding: '0.75rem 0.5rem', color: 'var(--text-muted)' }}>
                        {new Date(evt.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </ProtectedRoute>
  );
}
