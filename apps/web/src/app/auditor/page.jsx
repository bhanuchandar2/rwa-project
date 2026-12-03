'use client';

import { Fragment, useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '../../components/ProtectedRoute';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';

async function computeFileSha256(file) {
  const arrayBuffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export default function AuditorDashboard() {
  const { user, accessToken } = useAuth();

  // Audit Logs State
  const [logs, setLogs] = useState([]);
  const [totalLogs, setTotalLogs] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [expandedLogId, setExpandedLogId] = useState(null);

  // Chain Verification State
  const [chainStatus, setChainStatus] = useState(null);
  const [verifyingChain, setVerifyingChain] = useState(false);

  // Document Vault & Hash Verifier State
  const [vaultDocs, setVaultDocs] = useState([]);
  const [loadingVault, setLoadingVault] = useState(true);
  const [dragActive, setDragActive] = useState(false);
  const [droppedFileName, setDroppedFileName] = useState('');
  const [manualHashInput, setManualHashInput] = useState('');
  const [hashVerifyResult, setHashVerifyResult] = useState(null);
  const [verifyingHash, setVerifyingHash] = useState(false);
  const [hashError, setHashError] = useState(null);

  // Evidence Pack Export State
  const [assets, setAssets] = useState([]);
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [exportingPack, setExportingPack] = useState(false);
  const [exportFeedback, setExportFeedback] = useState(null);

  // RBAC Verification Card State
  const [testResult, setTestResult] = useState(null);
  const [testLoading, setTestLoading] = useState(false);

  const fetchLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const params = { page, limit: 15 };
      if (categoryFilter !== 'all') params.category = categoryFilter;
      if (searchQuery.trim()) params.search = searchQuery.trim();
      const res = await api.audit.getLogs(params, accessToken);
      if (res?.data) {
        setLogs(res.data.logs || []);
        setTotalLogs(res.data.total || 0);
        setTotalPages(res.data.totalPages || 1);
      }
    } catch (err) {
      console.warn('Failed to fetch audit logs:', err.message);
    } finally {
      setLoadingLogs(false);
    }
  }, [accessToken, page, categoryFilter, searchQuery]);

  const handleVerifyChain = useCallback(async () => {
    setVerifyingChain(true);
    try {
      const res = await api.audit.verifyChain(accessToken);
      if (res?.data) {
        setChainStatus(res.data);
      }
    } catch (err) {
      console.warn('Failed to verify chain:', err.message);
    } finally {
      setVerifyingChain(false);
    }
  }, [accessToken]);

  const fetchVaultAndAssets = useCallback(async () => {
    setLoadingVault(true);
    try {
      const [docsRes, assetsRes] = await Promise.all([
        api.audit.getDocuments(accessToken),
        api.assets.list({}, accessToken),
      ]);
      if (docsRes?.data) {
        setVaultDocs(docsRes.data);
      }
      if (assetsRes?.data) {
        setAssets(assetsRes.data);
        if (assetsRes.data.length > 0) {
          setSelectedAssetId((prev) => prev || assetsRes.data[0]._id);
        }
      }
    } catch (err) {
      console.warn('Failed to load vault or assets:', err.message);
    } finally {
      setLoadingVault(false);
    }
  }, [accessToken]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  useEffect(() => {
    handleVerifyChain();
    fetchVaultAndAssets();
  }, [handleVerifyChain, fetchVaultAndAssets]);

  const verifyGivenHash = async (hash, fileName = '') => {
    setVerifyingHash(true);
    setHashError(null);
    setHashVerifyResult(null);
    if (fileName) setDroppedFileName(fileName);
    setManualHashInput(hash);
    try {
      const res = await api.audit.verifyHash(hash, accessToken);
      if (res?.data) {
        setHashVerifyResult(res.data);
      }
    } catch (err) {
      setHashError(err.message || 'Verification failed.');
    } finally {
      setVerifyingHash(false);
    }
  };

  const handleFileCheck = async (file) => {
    if (!file) return;
    try {
      setVerifyingHash(true);
      setHashError(null);
      setDroppedFileName(file.name);
      const hexHash = await computeFileSha256(file);
      await verifyGivenHash(hexHash, file.name);
    } catch (err) {
      setHashError(err.message || 'Failed to compute SHA-256 fingerprint.');
      setVerifyingHash(false);
    }
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      await handleFileCheck(file);
    }
  };

  const handleExportPack = async () => {
    if (!selectedAssetId) return;
    setExportingPack(true);
    setExportFeedback(null);
    try {
      const { blob, filename } = await api.reports.downloadAuditPack(selectedAssetId, accessToken);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      setExportFeedback({
        success: true,
        message: `Generated and downloaded ${filename} (${(blob.size / 1024).toFixed(1)} KB)`,
      });
      fetchLogs();
      handleVerifyChain();
    } catch (err) {
      setExportFeedback({
        success: false,
        message: err.message || 'Failed to export audit evidence pack.',
      });
    } finally {
      setExportingPack(false);
    }
  };

  const testEndpoint = async (endpointName) => {
    setTestLoading(true);
    setTestResult(null);
    try {
      const data = await api.auth.testRoleEndpoint(endpointName, accessToken);
      setTestResult({ success: true, data });
    } catch (err) {
      setTestResult({
        success: false,
        status: err.status,
        message: err.message,
        code: err.code,
      });
    } finally {
      setTestLoading(false);
    }
  };

  return (
    <ProtectedRoute allowedRoles={['auditor', 'admin']}>
      <main className="container" style={{ paddingTop: '2.5rem', paddingBottom: '4rem' }}>
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: '1rem',
            marginBottom: '2rem',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
              <h1 style={{ fontSize: '2rem', fontWeight: 800 }}>Auditor Workspace</h1>
              <span className="badge badge-blue">Tamper-Evident Explorer</span>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              Signed in as <strong>{user?.fullName}</strong>. Inspect SHA-256 hash-chained audit trails, verify legal documents, and export regulator-ready ZIP evidence packs.
            </p>
          </div>
          <button
            onClick={() => {
              fetchLogs();
              handleVerifyChain();
              fetchVaultAndAssets();
            }}
            className="btn btn-secondary btn-sm"
          >
            Refresh Workspace
          </button>
        </div>

        {/* Live Stats Grid */}
        <div className="responsive-grid-4" style={{ marginBottom: '2rem' }}>
          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Hash-Chained Audit Events</span>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, marginTop: '0.35rem' }}>{totalLogs}</div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-blue)' }}>Append-Only Ledger</span>
          </div>
          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Chain Integrity Status</span>
            <div
              style={{
                fontSize: '1.4rem',
                fontWeight: 700,
                marginTop: '0.35rem',
                color: chainStatus?.valid ? 'var(--accent-green)' : '#f87171',
              }}
            >
              {verifyingChain ? 'Verifying...' : chainStatus?.valid ? '100% Intact' : 'Tamper Alert'}
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {chainStatus ? `${chainStatus.totalChecked} sequences verified` : 'Pending check'}
            </span>
          </div>
          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Indexed Document Hashes</span>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, marginTop: '0.35rem' }}>{vaultDocs.length}</div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)' }}>SHA-256 Vault Registry</span>
          </div>
          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Auditable Assets</span>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, marginTop: '0.35rem' }}>{assets.length}</div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-blue)' }}>ZIP Evidence Export Ready</span>
          </div>
        </div>

        {/* Chain Integrity & Evidence Pack Row */}
        <div className="responsive-grid-2" style={{ marginBottom: '2rem' }}>
          {/* Hash Chain Verifier Card */}
          <div className="card" style={{ borderColor: chainStatus?.valid ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.5)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', gap: '0.5rem', flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Cryptographic Hash Chain Integrity</h2>
              <button
                onClick={handleVerifyChain}
                disabled={verifyingChain}
                className="btn btn-primary btn-sm"
              >
                {verifyingChain ? 'Verifying Chain...' : 'Verify Full Chain'}
              </button>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
              Each audit entry links to <code style={{ color: '#38bdf8' }}>prevHash</code> and seals with{' '}
              <code style={{ color: '#38bdf8' }}>SHA-256(entry + prevHash)</code>. Any database alteration breaks validation.
            </p>
            {chainStatus && (
              <div
                style={{
                  background: chainStatus.valid ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.1)',
                  border: `1px solid ${chainStatus.valid ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.4)'}`,
                  borderRadius: '8px',
                  padding: '0.9rem',
                  fontSize: '0.82rem',
                }}
              >
                <div style={{ fontWeight: 700, color: chainStatus.valid ? '#34d399' : '#f87171', marginBottom: '0.4rem' }}>
                  {chainStatus.valid
                    ? `Verified ${chainStatus.totalChecked} sequential blocks with zero tampering.`
                    : `Integrity Break Detected at Sequence #${chainStatus.brokenAtSequence} (${chainStatus.reason})`}
                </div>
                <div style={{ fontFamily: 'monospace', color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                  Latest Seq #{chainStatus.latestSequence}: {chainStatus.latestHash}
                </div>
              </div>
            )}
          </div>

          {/* Audit Evidence Pack Exporter Card */}
          <div className="card" id="vault">
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.5rem' }}>
              Exportable Audit Evidence Pack (ZIP)
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
              Compile asset SPV records, due diligence documents, SHA-256 registry, valuations, cap table, distributions, and hash-chained logs into a single ZIP archive.
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                aria-label="Select Asset for Evidence Pack"
                value={selectedAssetId}
                onChange={(e) => setSelectedAssetId(e.target.value)}
                className="form-select"
                style={{ flex: '1', minWidth: '210px' }}
              >
                {assets.length === 0 ? (
                  <option value="">No assets available</option>
                ) : (
                  assets.map((asset) => (
                    <option key={asset._id} value={asset._id}>
                      {asset.assetName} ({asset.assetSymbol})
                    </option>
                  ))
                )}
              </select>
              <button
                onClick={handleExportPack}
                disabled={exportingPack || !selectedAssetId}
                className="btn btn-primary"
              >
                {exportingPack ? 'Packaging ZIP...' : 'Download ZIP Evidence Pack'}
              </button>
            </div>
            {exportFeedback && (
              <div
                className={`alert ${exportFeedback.success ? 'alert-success' : 'alert-error'}`}
                style={{ marginTop: '1rem', marginBottom: 0 }}
              >
                {exportFeedback.message}
              </div>
            )}
          </div>
        </div>

        {/* Document Hash Verifier Tool */}
        <div className="card" id="verifier" style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: '0.4rem' }}>
            Cryptographic Document Hash Verifier
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
            Drop any legal PDF, deed, or appraisal report to compute its SHA-256 fingerprint locally in your browser and cross-check it against the immutable database registry.
          </p>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            style={{
              border: `2px dashed ${dragActive ? 'var(--accent-blue)' : 'var(--border-color)'}`,
              background: dragActive ? 'rgba(56, 189, 248, 0.08)' : '#0f172a',
              borderRadius: '10px',
              padding: '1.5rem',
              textAlign: 'center',
              marginBottom: '1rem',
            }}
          >
            <p style={{ fontSize: '0.9rem', marginBottom: '0.75rem' }}>
              {droppedFileName ? `Selected file: ${droppedFileName}` : 'Drag & drop any legal or appraisal document here'}
            </p>
            <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
              Choose File from Disk
              <input
                type="file"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileCheck(file);
                }}
              />
            </label>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (manualHashInput.trim()) {
                verifyGivenHash(manualHashInput.trim());
              }
            }}
            style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}
          >
            <input
              type="text"
              aria-label="SHA-256 Hash Input"
              value={manualHashInput}
              onChange={(e) => setManualHashInput(e.target.value)}
              placeholder="Or paste 64-character SHA-256 fingerprint..."
              className="form-input"
              style={{ flex: '1', minWidth: '240px', fontFamily: 'monospace', fontSize: '0.85rem' }}
            />
            <button type="submit" disabled={verifyingHash || !manualHashInput.trim()} className="btn btn-primary">
              {verifyingHash ? 'Checking...' : 'Verify SHA-256'}
            </button>
          </form>

          {hashError && (
            <div className="alert alert-error" style={{ marginTop: '1rem', marginBottom: 0 }}>
              {hashError}
            </div>
          )}

          {hashVerifyResult && (
            <div
              className={`alert ${hashVerifyResult.matched ? 'alert-success' : 'alert-error'}`}
              style={{ marginTop: '1rem', marginBottom: 0, flexDirection: 'column' }}
            >
              <div style={{ fontWeight: 700 }}>
                {hashVerifyResult.matched
                  ? `100% Cryptographic Match Found (${hashVerifyResult.matchCount} record${hashVerifyResult.matchCount > 1 ? 's' : ''})`
                  : 'No matching document fingerprint found in database registry'}
              </div>
              <div style={{ fontFamily: 'monospace', fontSize: '0.8rem', wordBreak: 'break-all' }}>
                SHA-256: {hashVerifyResult.hash}
              </div>
              {hashVerifyResult.matches?.map((m, idx) => (
                <div key={idx} style={{ fontSize: '0.82rem', marginTop: '0.25rem' }}>
                  • <strong>{m.source}</strong>: {m.assetName ? `${m.assetName} (${m.assetSymbol})` : m.investorName} —{' '}
                  {m.originalName} ({m.docType}) {m.isVerifiedByLegal ? '[Legal Verified]' : ''}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Searchable Audit Log Explorer */}
        <div className="card" id="explorer" style={{ marginBottom: '2rem' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '1rem',
              marginBottom: '1.25rem',
            }}
          >
            <div>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Audit Trail Explorer</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                Chronological tamper-evident log of platform compliance, legal, offering, distribution, and on-chain events.
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <input
                type="text"
                aria-label="Search audit logs"
                value={searchQuery}
                onChange={(e) => {
                  setPage(1);
                  setSearchQuery(e.target.value);
                }}
                placeholder="Search action, email, hash..."
                className="form-input"
                style={{ width: '220px', padding: '0.45rem 0.75rem', fontSize: '0.85rem' }}
              />
              <select
                aria-label="Filter audit logs by category"
                value={categoryFilter}
                onChange={(e) => {
                  setPage(1);
                  setCategoryFilter(e.target.value);
                }}
                className="form-select"
                style={{ width: '165px', padding: '0.45rem 0.75rem', fontSize: '0.85rem' }}
              >
                <option value="all">All Categories</option>
                <option value="kyc">KYC</option>
                <option value="wallet">Wallet</option>
                <option value="asset">Asset</option>
                <option value="legal">Legal</option>
                <option value="valuation">Valuation</option>
                <option value="tokenization">Tokenization</option>
                <option value="offering">Offering</option>
                <option value="transfer">Transfer</option>
                <option value="distribution">Distribution</option>
                <option value="blockchain">Blockchain</option>
                <option value="report">Report</option>
              </select>
            </div>
          </div>

          {loadingLogs ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>Loading audit logs...</div>
          ) : logs.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              No audit events match your current search or filter.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '0.65rem 0.5rem' }}>Seq</th>
                    <th style={{ padding: '0.65rem 0.5rem' }}>Action</th>
                    <th style={{ padding: '0.65rem 0.5rem' }}>Category</th>
                    <th style={{ padding: '0.65rem 0.5rem' }}>Summary</th>
                    <th style={{ padding: '0.65rem 0.5rem' }}>Actor</th>
                    <th style={{ padding: '0.65rem 0.5rem' }}>Current Hash</th>
                    <th style={{ padding: '0.65rem 0.5rem' }}>Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((entry) => (
                    <Fragment key={entry._id}>
                      <tr
                        onClick={() => setExpandedLogId(expandedLogId === entry._id ? null : entry._id)}
                        style={{
                          borderBottom: '1px solid rgba(255,255,255,0.05)',
                          cursor: 'pointer',
                        }}
                      >
                        <td style={{ padding: '0.65rem 0.5rem', fontFamily: 'monospace', color: 'var(--accent-blue)' }}>
                          #{entry.sequence}
                        </td>
                        <td style={{ padding: '0.65rem 0.5rem', fontWeight: 600 }}>{entry.action}</td>
                        <td style={{ padding: '0.65rem 0.5rem' }}>
                          <span className="badge badge-cyan">{entry.category}</span>
                        </td>
                        <td style={{ padding: '0.65rem 0.5rem' }}>{entry.summary}</td>
                        <td style={{ padding: '0.65rem 0.5rem', color: 'var(--text-muted)' }}>
                          {entry.actorEmail || entry.actorRole || 'system'}
                        </td>
                        <td style={{ padding: '0.65rem 0.5rem', fontFamily: 'monospace', color: '#34d399' }}>
                          {entry.currentHash ? `${entry.currentHash.slice(0, 12)}...` : ''}
                        </td>
                        <td style={{ padding: '0.65rem 0.5rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          {new Date(entry.timestampIso || entry.createdAt).toLocaleString()}
                        </td>
                      </tr>
                      {expandedLogId === entry._id && (
                        <tr style={{ background: '#0f172a' }}>
                          <td colSpan={7} style={{ padding: '0.85rem', fontSize: '0.8rem', fontFamily: 'monospace' }}>
                            <div>prevHash: {entry.prevHash}</div>
                            <div>currentHash: {entry.currentHash}</div>
                            <div style={{ marginTop: '0.35rem', color: 'var(--text-muted)' }}>
                              metadata: {JSON.stringify(entry.metadata || {})}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Page {page} of {totalPages} ({totalLogs} total records)
              </span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="btn btn-secondary btn-sm"
                >
                  Previous
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="btn btn-secondary btn-sm"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Registered Document Hash Vault */}
        <div className="card" style={{ marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.75rem' }}>
            Asset Document Hash Vault
          </h2>
          {loadingVault ? (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Loading document vault...</div>
          ) : vaultDocs.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              No asset documents indexed yet.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '0.55rem 0.5rem' }}>Asset</th>
                    <th style={{ padding: '0.55rem 0.5rem' }}>Document</th>
                    <th style={{ padding: '0.55rem 0.5rem' }}>SHA-256 Fingerprint</th>
                    <th style={{ padding: '0.55rem 0.5rem' }}>Legal Check</th>
                    <th style={{ padding: '0.55rem 0.5rem' }}>Verify</th>
                  </tr>
                </thead>
                <tbody>
                  {vaultDocs.slice(0, 15).map((doc) => (
                    <tr key={doc.documentId} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <td style={{ padding: '0.55rem 0.5rem' }}>
                        {doc.assetName} ({doc.assetSymbol})
                      </td>
                      <td style={{ padding: '0.55rem 0.5rem' }}>{doc.originalName}</td>
                      <td style={{ padding: '0.55rem 0.5rem', fontFamily: 'monospace', color: '#38bdf8' }}>
                        {doc.sha256Hash.slice(0, 18)}...
                      </td>
                      <td style={{ padding: '0.55rem 0.5rem' }}>
                        <span className={`badge ${doc.isVerifiedByLegal ? 'badge-green' : 'badge-amber'}`}>
                          {doc.isVerifiedByLegal ? 'Verified' : 'Pending'}
                        </span>
                      </td>
                      <td style={{ padding: '0.55rem 0.5rem' }}>
                        <button
                          onClick={() => verifyGivenHash(doc.sha256Hash, doc.originalName)}
                          className="btn btn-outline btn-sm"
                        >
                          Cross-Check
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Backend RBAC Verification Card */}
        <div className="card" style={{ borderColor: 'var(--accent-blue)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                Read-Only Auditor RBAC Verification
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                Confirm Auditor cannot execute Admin or Asset Manager mutations.
              </p>
            </div>
            <span className="badge badge-blue">JWT Bearer Validated</span>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
            <button onClick={() => testEndpoint('admin-only')} className="btn btn-danger btn-sm" disabled={testLoading}>
              Test /test/admin-only
            </button>
            <button onClick={() => testEndpoint('manager-only')} className="btn btn-danger btn-sm" disabled={testLoading}>
              Test /test/manager-only
            </button>
          </div>

          {testResult && (
            <div
              className={`alert ${testResult.success ? 'alert-success' : 'alert-error'}`}
              style={{ marginBottom: 0, flexDirection: 'column' }}
            >
              <div style={{ fontWeight: 600 }}>
                {testResult.success
                  ? 'Status 200 OK — Role Authorized'
                  : `Status ${testResult.status} — Access Denied as Expected (Read-Only Segregation)`}
              </div>
              <pre style={{ overflowX: 'auto', width: '100%', background: '#090d16', padding: '0.65rem', borderRadius: '6px', fontSize: '0.78rem' }}>
                {JSON.stringify(testResult, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </main>
    </ProtectedRoute>
  );
}
