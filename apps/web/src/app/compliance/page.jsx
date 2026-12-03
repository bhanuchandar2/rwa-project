'use client';

import { useState, useEffect, useCallback } from 'react';
import ProtectedRoute from '../../components/ProtectedRoute';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';

export default function ComplianceDashboard() {
  const { user, accessToken } = useAuth();

  // Queue state
  const [queue, setQueue] = useState([]);
  const [loadingQueue, setLoadingQueue] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [riskFilter, setRiskFilter] = useState('all');
  const [selectedRecord, setSelectedRecord] = useState(null);

  // Decision form state
  const [decisionNotes, setDecisionNotes] = useState('');
  const [decisionAction, setDecisionAction] = useState('approved');
  const [decisionSubmitting, setDecisionSubmitting] = useState(false);
  const [actionFeedback, setActionFeedback] = useState(null);

  // RBAC test state
  const [testResult, setTestResult] = useState(null);
  const [testLoading, setTestLoading] = useState(false);

  const fetchQueue = useCallback(async () => {
    setLoadingQueue(true);
    try {
      const params = {};
      if (statusFilter !== 'all') params.status = statusFilter;
      if (riskFilter !== 'all') params.riskScore = riskFilter;
      const res = await api.compliance.getQueue(params);
      if (res.data) {
        setQueue(res.data);
      }
    } catch (err) {
      console.warn('Failed to load compliance queue:', err);
    } finally {
      setLoadingQueue(false);
    }
  }, [statusFilter, riskFilter]);

  useEffect(() => {
    fetchQueue();
  }, [fetchQueue]);

  const handleOpenReview = (record) => {
    setSelectedRecord(record);
    setDecisionNotes('');
    setDecisionAction('approved');
    setActionFeedback(null);
  };

  const handleDecisionSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRecord) return;

    if (decisionAction === 'rejected' && !decisionNotes.trim()) {
      setActionFeedback({ success: false, message: 'Please provide decision notes explaining why this application was rejected.' });
      return;
    }

    setDecisionSubmitting(true);
    setActionFeedback(null);

    try {
      const res = await api.compliance.review(selectedRecord._id, {
        decision: decisionAction,
        decisionNotes: decisionNotes.trim(),
      });

      if (res.success) {
        setActionFeedback({
          success: true,
          message: `Decision recorded: Marked as ${decisionAction.toUpperCase()}`,
        });
        // Update selected record in modal
        setSelectedRecord(res.data);
        // Refresh queue
        await fetchQueue();
      } else {
        setActionFeedback({ success: false, message: res.message || 'Decision failed.' });
      }
    } catch (err) {
      setActionFeedback({ success: false, message: err.message || 'Error recording decision.' });
    } finally {
      setDecisionSubmitting(false);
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

  // Stats calculation
  const pendingCount = queue.filter((r) => r.complianceReview?.status === 'pending_review').length;
  const approvedCount = queue.filter((r) => r.complianceReview?.status === 'approved').length;
  const highRiskCount = queue.filter((r) => r.verificationEngine?.riskScore === 'high').length;

  return (
    <ProtectedRoute allowedRoles={['compliance_officer', 'admin']}>
      <main className="container" style={{ paddingTop: '2.5rem', paddingBottom: '4rem' }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
              <h1 style={{ fontSize: '2rem', fontWeight: 800 }}>Compliance Console</h1>
              <span className="badge badge-amber">Compliance Access</span>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              Logged in as <strong>{user?.fullName}</strong>. Review investor KYC submissions, verify accreditation, and evaluate automated risk scores.
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Role:</span>{' '}
            <span className="badge badge-amber">{user?.role}</span>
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
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Pending Reviews</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.35rem' }}>
              {pendingCount} Queued
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-amber)' }}>Requires compliance decision</span>
          </div>
          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Approved Investors</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.35rem' }}>
              {approvedCount} Active
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-green)' }}>12-Month validity window</span>
          </div>
          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>High-Risk Flags</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.35rem' }}>
              {highRiskCount} Flagged
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-amber)' }}>Sanctions or Underage</span>
          </div>
          <div className="card">
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Total Queue Records</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: '0.35rem' }}>
              {queue.length} Total
            </div>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-blue)' }}>Live MongoDB Atlas collection</span>
          </div>
        </div>

        {/* Task 2.3: Live KYC Review Queue Section */}
        <div className="card" style={{ marginBottom: '2.5rem' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '1.25rem',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            <div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                📋 Investor KYC Review Queue (Task 2.3)
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                Review applicant identities, evaluate automated risk checks, and approve or reject subscriptions.
              </p>
            </div>

            {/* Filter controls */}
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
              <select
                className="form-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{ fontSize: '0.85rem', padding: '0.4rem 0.75rem' }}
              >
                <option value="all">All Statuses</option>
                <option value="pending_review">Pending Review</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="in_progress">Action Required</option>
              </select>

              <select
                className="form-select"
                value={riskFilter}
                onChange={(e) => setRiskFilter(e.target.value)}
                style={{ fontSize: '0.85rem', padding: '0.4rem 0.75rem' }}
              >
                <option value="all">All Risk Levels</option>
                <option value="low">Low Risk</option>
                <option value="medium">Medium Risk</option>
                <option value="high">High Risk</option>
              </select>

              <button onClick={fetchQueue} className="btn btn-outline btn-sm">
                Refresh
              </button>
            </div>
          </div>

          {/* Table */}
          {loadingQueue ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              Loading compliance queue...
            </div>
          ) : queue.length === 0 ? (
            <div
              style={{
                padding: '2.5rem',
                textAlign: 'center',
                background: '#0f172a',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                color: 'var(--text-muted)',
              }}
            >
              No KYC applications matching the selected filters.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                    <th style={{ padding: '0.75rem 1rem' }}>Applicant</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Classification</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Submitted</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Risk Score</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Sanctions Scan</th>
                    <th style={{ padding: '0.75rem 1rem' }}>Status</th>
                    <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {queue.map((item) => {
                    const status = item.complianceReview?.status || 'pending_review';
                    const risk = item.verificationEngine?.riskScore || 'low';
                    const sanctioned = item.verificationEngine?.isSanctioned;
                    return (
                      <tr
                        key={item._id}
                        style={{
                          borderBottom: '1px solid var(--border-color)',
                          background:
                            selectedRecord?._id === item._id
                              ? 'rgba(56, 189, 248, 0.08)'
                              : 'transparent',
                        }}
                      >
                        <td style={{ padding: '0.75rem 1rem' }}>
                          <strong style={{ display: 'block' }}>
                            {item.personalInfo?.legalFirstName} {item.personalInfo?.legalLastName}
                          </strong>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {item.userId?.email || 'N/A'}
                          </span>
                        </td>
                        <td style={{ padding: '0.75rem 1rem' }}>
                          <span className="badge badge-blue">
                            {item.investorClassification}
                          </span>
                        </td>
                        <td style={{ padding: '0.75rem 1rem', color: 'var(--text-muted)' }}>
                          {new Date(item.createdAt).toLocaleDateString()}
                        </td>
                        <td style={{ padding: '0.75rem 1rem' }}>
                          <span
                            className={`badge ${
                              risk === 'low'
                                ? 'badge-green'
                                : risk === 'medium'
                                ? 'badge-amber'
                                : 'badge-red'
                            }`}
                          >
                            {risk.toUpperCase()}
                          </span>
                        </td>
                        <td style={{ padding: '0.75rem 1rem' }}>
                          {sanctioned ? (
                            <span className="badge badge-red">FLAGGED</span>
                          ) : (
                            <span className="badge badge-green">CLEAN</span>
                          )}
                        </td>
                        <td style={{ padding: '0.75rem 1rem' }}>
                          <span
                            className={`badge ${
                              status === 'approved'
                                ? 'badge-green'
                                : status === 'pending_review'
                                ? 'badge-amber'
                                : status === 'rejected'
                                ? 'badge-red'
                                : 'badge-blue'
                            }`}
                          >
                            {status.replace('_', ' ').toUpperCase()}
                          </span>
                        </td>
                        <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>
                          <button
                            onClick={() => handleOpenReview(item)}
                            className="btn btn-primary btn-sm"
                          >
                            Review
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Modal / Drawer for Reviewing Application */}
        {selectedRecord && (
          <div
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0, 0, 0, 0.75)',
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
                maxWidth: '800px',
                width: '100%',
                maxHeight: '90vh',
                overflowY: 'auto',
                padding: '2rem',
                position: 'relative',
              }}
            >
              {/* Close Button */}
              <button
                onClick={() => setSelectedRecord(null)}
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
                Review Application: {selectedRecord.personalInfo?.legalFirstName}{' '}
                {selectedRecord.personalInfo?.legalLastName}
              </h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                Investor ID: <code>{selectedRecord.userId?._id || selectedRecord.userId}</code> • Account:{' '}
                {selectedRecord.userId?.email}
              </p>

              {actionFeedback && (
                <div
                  className={`alert ${
                    actionFeedback.success ? 'alert-success' : 'alert-error'
                  }`}
                >
                  <span>{actionFeedback.success ? '✓' : '⚠️'}</span>
                  <div>{actionFeedback.message}</div>
                </div>
              )}

              {/* Two Column Layout: Applicant Details & Automated Checks */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '1.25rem',
                  marginBottom: '1.5rem',
                }}
              >
                {/* Personal Information Card */}
                <div
                  style={{
                    background: '#0f172a',
                    padding: '1rem',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    fontSize: '0.85rem',
                  }}
                >
                  <h4 style={{ fontWeight: 600, color: 'var(--accent-blue)', marginBottom: '0.5rem' }}>
                    Personal Details
                  </h4>
                  <div style={{ marginBottom: '0.35rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Date of Birth:</span>{' '}
                    {new Date(selectedRecord.personalInfo?.dateOfBirth).toLocaleDateString()} (Age{' '}
                    {selectedRecord.verificationEngine?.calculatedAge})
                  </div>
                  <div style={{ marginBottom: '0.35rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Nationality:</span>{' '}
                    {selectedRecord.personalInfo?.nationality}
                  </div>
                  <div style={{ marginBottom: '0.35rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Country of Residence:</span>{' '}
                    {selectedRecord.personalInfo?.countryOfResidence}
                  </div>
                  <div style={{ marginBottom: '0.35rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Address:</span>{' '}
                    {selectedRecord.personalInfo?.residentialAddress?.street},{' '}
                    {selectedRecord.personalInfo?.residentialAddress?.city},{' '}
                    {selectedRecord.personalInfo?.residentialAddress?.postalCode}
                  </div>
                  <div style={{ marginBottom: '0.35rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Tax ID:</span>{' '}
                    {selectedRecord.personalInfo?.taxId || 'Not provided'}
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)' }}>Classification:</span>{' '}
                    <strong style={{ textTransform: 'capitalize' }}>
                      {selectedRecord.investorClassification}
                    </strong>{' '}
                    ({selectedRecord.accreditationType})
                  </div>
                </div>

                {/* Automated Simulated Checks Card */}
                <div
                  style={{
                    background: '#0f172a',
                    padding: '1rem',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    fontSize: '0.85rem',
                  }}
                >
                  <h4 style={{ fontWeight: 600, color: 'var(--accent-amber)', marginBottom: '0.5rem' }}>
                    Automated Simulated Checks
                  </h4>
                  <div style={{ marginBottom: '0.35rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Age Check (≥ 18):</span>{' '}
                    {selectedRecord.verificationEngine?.isAgeValid ? (
                      <span className="badge badge-green">Valid (18+)</span>
                    ) : (
                      <span className="badge badge-red">Underage</span>
                    )}
                  </div>
                  <div style={{ marginBottom: '0.35rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>OFAC Sanction Scan:</span>{' '}
                    {selectedRecord.verificationEngine?.isSanctioned ? (
                      <span className="badge badge-red">SANCTION MATCH</span>
                    ) : (
                      <span className="badge badge-green">Passed (Clean)</span>
                    )}
                  </div>
                  <div style={{ marginBottom: '0.35rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Risk Assessment:</span>{' '}
                    <span
                      className={`badge ${
                        selectedRecord.verificationEngine?.riskScore === 'low'
                          ? 'badge-green'
                          : selectedRecord.verificationEngine?.riskScore === 'medium'
                          ? 'badge-amber'
                          : 'badge-red'
                      }`}
                    >
                      {selectedRecord.verificationEngine?.riskScore?.toUpperCase()} RISK
                    </span>
                  </div>
                  {selectedRecord.verificationEngine?.riskFactors?.length > 0 && (
                    <div style={{ marginTop: '0.5rem', color: '#f87171', fontSize: '0.8rem' }}>
                      <strong>Risk Factors:</strong>
                      <ul style={{ paddingLeft: '1.2rem', marginTop: '0.2rem' }}>
                        {selectedRecord.verificationEngine.riskFactors.map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>

              {/* Uploaded Documents List */}
              <div style={{ marginBottom: '1.5rem' }}>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '0.5rem' }}>
                  Uploaded Documents & SHA-256 Fingerprints
                </h4>
                {selectedRecord.documents?.length === 0 ? (
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    No files attached.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {selectedRecord.documents?.map((doc, idx) => (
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
                          <strong>{doc.docType.replace('_', ' ').toUpperCase()}</strong>: {doc.originalName} (
                          {(doc.fileSize / 1024).toFixed(1)} KB)
                          <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: '0.2rem' }}>
                            SHA-256: <code>{doc.sha256Hash}</code>
                          </div>
                        </div>
                        <span className="badge badge-green">Anchored</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Compliance Decision Actions */}
              <form
                onSubmit={handleDecisionSubmit}
                style={{
                  borderTop: '1px solid var(--border-color)',
                  paddingTop: '1.25rem',
                }}
              >
                <h4 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.75rem' }}>
                  Compliance Officer Decision
                </h4>

                <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="decisionAction"
                      value="approved"
                      checked={decisionAction === 'approved'}
                      onChange={() => setDecisionAction('approved')}
                    />
                    <strong style={{ color: 'var(--accent-green)' }}>Approve (12-Month Validity)</strong>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="decisionAction"
                      value="rejected"
                      checked={decisionAction === 'rejected'}
                      onChange={() => setDecisionAction('rejected')}
                    />
                    <strong style={{ color: '#f87171' }}>Reject Application</strong>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="decisionAction"
                      value="action_required"
                      checked={decisionAction === 'action_required'}
                      onChange={() => setDecisionAction('action_required')}
                    />
                    <strong style={{ color: 'var(--accent-amber)' }}>Request More Info</strong>
                  </label>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="decisionNotes">
                    Decision Notes & Reasoning {decisionAction === 'rejected' && '* (Required)'}
                  </label>
                  <textarea
                    id="decisionNotes"
                    className="form-input"
                    rows={3}
                    placeholder="Enter compliance decision rationale, specific flags, or instructions for the applicant..."
                    value={decisionNotes}
                    onChange={(e) => setDecisionNotes(e.target.value)}
                    required={decisionAction === 'rejected'}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                  <button
                    type="button"
                    onClick={() => setSelectedRecord(null)}
                    className="btn btn-outline"
                    disabled={decisionSubmitting}
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    className={
                      decisionAction === 'approved'
                        ? 'btn btn-primary'
                        : decisionAction === 'rejected'
                        ? 'btn btn-danger'
                        : 'btn btn-secondary'
                    }
                    disabled={decisionSubmitting}
                  >
                    {decisionSubmitting ? 'Recording Decision...' : `Submit ${decisionAction.toUpperCase()}`}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Backend RBAC Verification Card */}
        <div className="card" style={{ marginBottom: '2.5rem', borderColor: 'var(--accent-amber)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                🔐 Live Backend RBAC Authorization Verification
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.2rem' }}>
                Verify Compliance Officer authorization with Express RBAC middleware.
              </p>
            </div>
            <span className="badge badge-amber">JWT Bearer Validated</span>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <button
              onClick={() => testEndpoint('compliance-only')}
              className="btn btn-primary btn-sm"
              disabled={testLoading}
            >
              Test Authorized Endpoint (/test/compliance-only)
            </button>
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
                {testResult.success ? '✅ Status 200 OK — Role Authorized by Backend Middleware' : `🚫 Status ${testResult.status} — Access Denied as Expected`}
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
