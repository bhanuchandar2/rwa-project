'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '../../components/ProtectedRoute';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';

export default function LegalDashboard() {
  const { user, accessToken } = useAuth();

  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedAsset, setSelectedAsset] = useState(null);

  // Review Form State
  const [checklist, setChecklist] = useState({
    titleDeedVerified: false,
    spvStructureVerified: false,
    valuationReportReviewed: false,
    insurancePolicyActive: false,
    environmentalClearance: false,
  });
  const [decision, setDecision] = useState('approved');
  const [legalNotes, setLegalNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // RBAC test state
  const [testResult, setTestResult] = useState(null);
  const [testLoading, setTestLoading] = useState(false);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.legal.getReviews({ status: 'submitted' });
      if (res.data) setReviews(res.data);
    } catch (err) {
      console.warn('Could not load legal review queue:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const handleOpenReview = (asset) => {
    setSelectedAsset(asset);
    const existing = asset.dueDiligence?.checklist || {};
    setChecklist({
      titleDeedVerified: existing.titleDeedVerified || false,
      spvStructureVerified: existing.spvStructureVerified || false,
      valuationReportReviewed: existing.valuationReportReviewed || false,
      insurancePolicyActive: existing.insurancePolicyActive || false,
      environmentalClearance: existing.environmentalClearance || false,
    });
    setDecision('approved');
    setLegalNotes(asset.dueDiligence?.legalNotes || '');
    setFeedback(null);
  };

  const handleChecklistChange = (field) => {
    setChecklist((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const handleDecisionSubmit = async (e) => {
    e.preventDefault();
    if (!selectedAsset) return;

    if (decision === 'approved' && (!checklist.titleDeedVerified || !checklist.spvStructureVerified)) {
      setFeedback({
        success: false,
        message: 'Cannot approve: Title Deed and SPV Structure must be verified before approving asset.',
      });
      return;
    }

    if (decision === 'rejected' && !legalNotes.trim()) {
      setFeedback({
        success: false,
        message: 'Detailed legal notes are required when rejecting asset due diligence.',
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await api.legal.decision(selectedAsset._id, {
        checklist,
        decision,
        notes: legalNotes.trim(),
      });

      if (res.success) {
        setFeedback({
          success: true,
          message: `Asset due diligence marked as ${decision.toUpperCase()}!`,
        });
        setSelectedAsset(res.data);
        await fetchReviews();
      }
    } catch (err) {
      setFeedback({ success: false, message: err.message || 'Error recording decision.' });
    } finally {
      setSubmitting(false);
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
    <ProtectedRoute allowedRoles={['legal_officer', 'admin']}>
      <main className="container" style={{ paddingTop: '2.5rem', paddingBottom: '4rem' }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
              <h1 style={{ fontSize: '2rem', fontWeight: 800 }}>Legal Officer Workspace</h1>
              <span className="badge badge-cyan">Legal Access</span>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              Logged in as <strong>{user?.fullName}</strong>. Verify property deeds, SPV entity formation, and enforce maker-checker due diligence checklists.
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Role:</span>{' '}
            <span className="badge badge-cyan">{user?.role}</span>
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1.25rem',
            marginBottom: '2rem',
          }}
        >
          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Pending Legal Reviews</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.35rem' }}>
              {reviews.length} Assets
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-amber)' }}>Due Diligence Queue</span>
          </div>
          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Active SPV Structuring</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.35rem' }}>Delaware LLCs</div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)' }}>Bankruptcy-remote</span>
          </div>
          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Document Hashing</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.35rem' }}>SHA-256</div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-green)' }}>Tamper-proof Anchors</span>
          </div>
          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Maker-Checker Rule</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.35rem' }}>Enforced</div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-blue)' }}>Legal clearance mandatory</span>
          </div>
        </div>

        {/* Legal Review Queue (Task 3.3) */}
        <div className="card" style={{ marginBottom: '2.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                ⚖️ Asset Due Diligence Review Queue (Task 3.3)
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                Assets submitted by sponsors requiring statutory legal validation prior to tokenization.
              </p>
            </div>
            <button onClick={fetchReviews} className="btn btn-outline btn-sm">
              Refresh Queue
            </button>
          </div>

          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              Loading submitted assets...
            </div>
          ) : reviews.length === 0 ? (
            <div style={{ padding: '2.5rem', textAlign: 'center', background: '#0f172a', borderRadius: '8px', border: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
              No commercial real estate assets currently pending legal review.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                    <th style={{ padding: '0.75rem 1rem' }}>Property & Symbol</th>
                    <th style={{ padding: '0.75rem 1rem' }}>SPV Legal Entity</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Valuation</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Documents</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Status</th>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {reviews.map((asset) => (
                    <tr key={asset._id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.75rem 1rem' }}>
                        <strong>{asset.assetName}</strong> ({asset.assetSymbol})
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          {asset.location?.city}, {asset.location?.country}
                        </div>
                      </td>
                      <td style={{ padding: '0.75rem 1rem' }}>
                        <span style={{ color: 'var(--accent-cyan)' }}>{asset.spvDetails?.spvLegalName}</span>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          {asset.spvDetails?.jurisdiction} • #{asset.spvDetails?.registrationNumber}
                        </div>
                      </td>
                      <td style={{ padding: '0.75rem 1rem' }}>
                        ${Number(asset.financials?.currentValuationUsd || 0).toLocaleString()}
                      </td>
                      <td style={{ padding: '0.75rem 1rem' }}>
                        <span className="badge badge-blue">
                          {asset.documents?.length || 0} Files
                        </span>
                      </td>
                      <td style={{ padding: '0.75rem 1rem' }}>
                        <span className="badge badge-amber">
                          {asset.dueDiligence?.status?.toUpperCase()}
                        </span>
                      </td>
                      <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>
                        <button
                          onClick={() => handleOpenReview(asset)}
                          className="btn btn-primary btn-sm"
                        >
                          Review & Verify
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Modal for Due Diligence Review */}
        {selectedAsset && (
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
              padding: '1.5rem',
            }}
          >
            <div
              className="card"
              style={{
                maxWidth: '850px',
                width: '100%',
                maxHeight: '90vh',
                overflowY: 'auto',
                padding: '2rem',
                position: 'relative',
              }}
            >
              <button
                onClick={() => setSelectedAsset(null)}
                style={{
                  position: 'absolute',
                  top: '1.25rem',
                  right: '1.25rem',
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-muted)',
                  fontSize: '1.5rem',
                  cursor: 'pointer',
                }}
              >
                ✕
              </button>

              <h2 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: '0.25rem' }}>
                Legal Review: {selectedAsset.assetName} ({selectedAsset.assetSymbol})
              </h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                SPV Entity: <strong>{selectedAsset.spvDetails?.spvLegalName}</strong> ({selectedAsset.spvDetails?.jurisdiction})
              </p>

              {feedback && (
                <div className={`alert ${feedback.success ? 'alert-success' : 'alert-error'}`}>
                  <span>{feedback.success ? '✓' : '⚠️'}</span>
                  <div>{feedback.message}</div>
                </div>
              )}

              {/* Uploaded Documents with SHA-256 Hashes */}
              <div style={{ marginBottom: '1.5rem' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '0.5rem' }}>
                  Submitted Documents & Cryptographic Fingerprints
                </h4>
                {selectedAsset.documents?.length === 0 ? (
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    No documents uploaded by sponsor.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {selectedAsset.documents.map((doc, idx) => (
                      <div
                        key={idx}
                        style={{
                          background: '#090d16',
                          padding: '0.75rem',
                          borderRadius: '6px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: '0.8rem',
                        }}
                      >
                        <div>
                          <strong>{doc.title}</strong> ({doc.docType})
                          <div style={{ color: 'var(--accent-cyan)', fontFamily: 'monospace', fontSize: '0.75rem', marginTop: '0.2rem' }}>
                            SHA-256: {doc.sha256Hash}
                          </div>
                        </div>
                        <span className="badge badge-green">✓ Fingerprinted</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Task 3.3: Legal Due Diligence Checklist */}
              <form onSubmit={handleDecisionSubmit}>
                <h4 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.75rem' }}>
                  Legal Due Diligence Checklist (PRD Section 11)
                </h4>
                <div
                  style={{
                    background: '#0f172a',
                    padding: '1rem',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.75rem',
                    marginBottom: '1.5rem',
                  }}
                >
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={checklist.titleDeedVerified}
                      onChange={() => handleChecklistChange('titleDeedVerified')}
                    />
                    <span>
                      <strong>1. Property Title Deed Verified</strong> (Ownership verified clear of unauthorized liens) *
                    </span>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={checklist.spvStructureVerified}
                      onChange={() => handleChecklistChange('spvStructureVerified')}
                    />
                    <span>
                      <strong>2. Delaware SPV Structure & Good Standing Verified</strong> (Articles of Organization) *
                    </span>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={checklist.valuationReportReviewed}
                      onChange={() => handleChecklistChange('valuationReportReviewed')}
                    />
                    <span>
                      <strong>3. Independent Appraisal Valuation Reviewed</strong> (Qualified Appraiser)
                    </span>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={checklist.insurancePolicyActive}
                      onChange={() => handleChecklistChange('insurancePolicyActive')}
                    />
                    <span>
                      <strong>4. Commercial Property Insurance Confirmed Active</strong>
                    </span>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={checklist.environmentalClearance}
                      onChange={() => handleChecklistChange('environmentalClearance')}
                    />
                    <span>
                      <strong>5. Phase I Environmental Assessment Cleared</strong>
                    </span>
                  </label>
                </div>

                {/* Decision Selector */}
                <div style={{ display: 'flex', gap: '1.25rem', marginBottom: '1rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="decision"
                      value="approved"
                      checked={decision === 'approved'}
                      onChange={() => setDecision('approved')}
                    />
                    <strong style={{ color: 'var(--accent-green)' }}>
                      Approve for Tokenization
                    </strong>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="decision"
                      value="rejected"
                      checked={decision === 'rejected'}
                      onChange={() => setDecision('rejected')}
                    />
                    <strong style={{ color: '#f87171' }}>Reject Asset</strong>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="decision"
                      value="action_required"
                      checked={decision === 'action_required'}
                      onChange={() => setDecision('action_required')}
                    />
                    <strong style={{ color: 'var(--accent-amber)' }}>Request More Documents</strong>
                  </label>
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Legal Notes & Due Diligence Opinion {decision === 'rejected' && '* (Required)'}
                  </label>
                  <textarea
                    className="form-input"
                    rows={2}
                    value={legalNotes}
                    onChange={(e) => setLegalNotes(e.target.value)}
                    placeholder="Title deed confirmed recorded with Travis County Clerk. SPV in good standing..."
                    required={decision === 'rejected'}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                  <button
                    type="button"
                    onClick={() => setSelectedAsset(null)}
                    className="btn btn-outline"
                    disabled={submitting}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={decision === 'approved' ? 'btn btn-primary' : 'btn btn-danger'}
                    disabled={submitting}
                  >
                    {submitting ? 'Recording...' : `Submit Legal ${decision.toUpperCase()}`}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Backend RBAC Verification Card */}
        <div className="card" style={{ marginBottom: '2.5rem', borderColor: 'var(--accent-cyan)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                🔐 Live Backend RBAC Authorization Verification
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.2rem' }}>
                Verify Legal Officer token authorization with Node.js Express backend.
              </p>
            </div>
            <span className="badge badge-cyan">JWT Bearer Validated</span>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <button
              onClick={() => testEndpoint('admin-only')}
              className="btn btn-danger btn-sm"
              disabled={testLoading}
            >
              Test Unauthorized Endpoint (/test/admin-only)
            </button>
          </div>

          {testLoading && (
            <div style={{ fontSize: '0.85rem', color: 'var(--accent-blue)' }}>Testing API endpoint...</div>
          )}

          {testResult && (
            <div
              style={{
                background: testResult.success ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                border: `1px solid ${testResult.success ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                borderRadius: '8px',
                padding: '1rem',
                fontSize: '0.85rem',
              }}
            >
              <div style={{ fontWeight: 600, marginBottom: '0.4rem', color: testResult.success ? 'var(--accent-green)' : '#f87171' }}>
                {testResult.success ? '✅ Status 200 OK' : `🚫 Status ${testResult.status} — Access Denied as Expected (Strict Role Segregation)`}
              </div>
              <pre style={{ overflowX: 'auto', background: '#090d16', padding: '0.75rem', borderRadius: '6px', fontSize: '0.8rem' }}>
                {JSON.stringify(testResult, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </main>
    </ProtectedRoute>
  );
}
