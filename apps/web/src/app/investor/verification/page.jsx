'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import ProtectedRoute from '../../../components/ProtectedRoute';
import { useAuth } from '../../../context/AuthContext';
import { api } from '../../../lib/api';

const COUNTRIES = [
  'United States',
  'United Kingdom',
  'Canada',
  'Germany',
  'France',
  'Singapore',
  'Switzerland',
  'Australia',
  'United Arab Emirates',
  'Japan',
  'India',
  'Brazil',
];

export default function InvestorVerificationPage() {
  const { user, refreshProfile } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [existingRecord, setExistingRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Form State
  const [personalInfo, setPersonalInfo] = useState({
    legalFirstName: '',
    legalLastName: '',
    dateOfBirth: '',
    nationality: 'United States',
    countryOfResidence: 'United States',
    street: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'United States',
    taxId: '',
  });

  const [classification, setClassification] = useState('retail');
  const [accreditationType, setAccreditationType] = useState('none');
  const [sourceOfFunds, setSourceOfFunds] = useState('salary');
  const [estimatedInvestment, setEstimatedInvestment] = useState(25000);

  // Files
  const [idDocument, setIdDocument] = useState(null);
  const [addressDocument, setAddressDocument] = useState(null);
  const [accreditationDoc, setAccreditationDoc] = useState(null);

  // Load existing KYC record if any
  useEffect(() => {
    async function loadRecord() {
      try {
        const res = await api.kyc.getMyRecord();
        if (res.data) {
          setExistingRecord(res.data);
          const p = res.data.personalInfo || {};
          const addr = p.residentialAddress || {};
          setPersonalInfo({
            legalFirstName: p.legalFirstName || '',
            legalLastName: p.legalLastName || '',
            dateOfBirth: p.dateOfBirth ? p.dateOfBirth.split('T')[0] : '',
            nationality: p.nationality || 'United States',
            countryOfResidence: p.countryOfResidence || 'United States',
            street: addr.street || '',
            city: addr.city || '',
            state: addr.state || '',
            postalCode: addr.postalCode || '',
            country: addr.country || 'United States',
            taxId: p.taxId || '',
          });
          if (res.data.investorClassification) {
            setClassification(res.data.investorClassification);
          }
          if (res.data.accreditationType) {
            setAccreditationType(res.data.accreditationType);
          }
          if (res.data.estimatedAnnualInvestmentUsd) {
            setEstimatedInvestment(res.data.estimatedAnnualInvestmentUsd);
          }
        }
      } catch (err) {
        console.warn('Could not load existing KYC record:', err);
      } finally {
        setLoading(false);
      }
    }
    loadRecord();
  }, []);

  const handlePersonalChange = (e) => {
    const { name, value } = e.target;
    setPersonalInfo((prev) => ({ ...prev, [name]: value }));
  };

  const handleNextStep = (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (currentStep === 1) {
      if (!personalInfo.legalFirstName || !personalInfo.legalLastName || !personalInfo.dateOfBirth) {
        setErrorMessage('Please fill in your legal first name, last name, and date of birth.');
        return;
      }
      if (!personalInfo.street || !personalInfo.city || !personalInfo.postalCode) {
        setErrorMessage('Please complete your residential street, city, and postal code.');
        return;
      }
      setCurrentStep(2);
    } else if (currentStep === 2) {
      setCurrentStep(3);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append(
        'personalInfo',
        JSON.stringify({
          legalFirstName: personalInfo.legalFirstName.trim(),
          legalLastName: personalInfo.legalLastName.trim(),
          dateOfBirth: personalInfo.dateOfBirth,
          nationality: personalInfo.nationality,
          countryOfResidence: personalInfo.countryOfResidence,
          residentialAddress: {
            street: personalInfo.street.trim(),
            city: personalInfo.city.trim(),
            state: personalInfo.state.trim(),
            postalCode: personalInfo.postalCode.trim(),
            country: personalInfo.country,
          },
          taxId: personalInfo.taxId.trim(),
        })
      );

      formData.append('investorClassification', classification);
      formData.append('accreditationType', accreditationType);
      formData.append('sourceOfFunds', sourceOfFunds);
      formData.append('estimatedAnnualInvestmentUsd', estimatedInvestment);

      if (idDocument) {
        formData.append('idProof', idDocument);
      }
      if (addressDocument) {
        formData.append('proofOfAddress', addressDocument);
      }
      if (accreditationDoc) {
        formData.append('accreditation', accreditationDoc);
      }

      const res = await api.kyc.submit(formData);
      if (res.success && res.data) {
        setExistingRecord(res.data);
        setSuccessMessage('KYC Verification Submitted! Automated pre-check completed.');
        await refreshProfile();
      } else {
        setErrorMessage(res.message || 'Submission failed.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'An error occurred while submitting your verification.');
    } finally {
      setSubmitting(false);
    }
  };

  const kycStatus = existingRecord?.complianceReview?.status || user?.kycStatus || 'not_started';

  return (
    <ProtectedRoute allowedRoles={['investor']}>
      <main className="container" style={{ paddingTop: '2.5rem', paddingBottom: '4rem', maxWidth: '850px' }}>
        {/* Navigation Breadcrumb */}
        <div style={{ marginBottom: '1.5rem', fontSize: '0.85rem' }}>
          <Link href="/investor" style={{ color: 'var(--accent-blue)', textDecoration: 'none' }}>
            ← Back to Investor Dashboard
          </Link>
        </div>

        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
          <div>
            <h1 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '0.35rem' }}>
              Investor Verification Center
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Compliant KYC/AML onboarding for Real-World Asset securities (Reg D & Reg S).
            </p>
          </div>
          <div>
            <span
              className={`badge ${
                kycStatus === 'approved'
                  ? 'badge-green'
                  : kycStatus === 'pending_review'
                  ? 'badge-amber'
                  : kycStatus === 'rejected'
                  ? 'badge-red'
                  : 'badge-blue'
              }`}
              style={{ fontSize: '0.85rem', padding: '0.4rem 0.8rem' }}
            >
              Status: {kycStatus.replace('_', ' ').toUpperCase()}
            </span>
          </div>
        </div>

        {/* Status Callout if already submitted */}
        {existingRecord && (
          <div
            className="card"
            style={{
              marginBottom: '2rem',
              borderLeft:
                kycStatus === 'approved'
                  ? '4px solid var(--accent-green)'
                  : kycStatus === 'pending_review'
                  ? '4px solid var(--accent-amber)'
                  : '4px solid var(--accent-blue)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h4 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.25rem' }}>
                  {kycStatus === 'approved' && '✅ Verification Approved'}
                  {kycStatus === 'pending_review' && '⏳ Application In Compliance Review'}
                  {kycStatus === 'rejected' && '❌ Verification Rejected'}
                  {kycStatus === 'in_progress' && '⚠️ Additional Information Requested'}
                </h4>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  {kycStatus === 'approved' &&
                    `Valid until ${new Date(existingRecord.complianceReview.validUntil).toLocaleDateString()}. You have full access to subscribe to security tokens.`}
                  {kycStatus === 'pending_review' &&
                    'Your documents and simulated verification checks are pending final review by a Compliance Officer.'}
                  {kycStatus === 'rejected' &&
                    `Reason: ${existingRecord.complianceReview.decisionNotes || 'Criteria not met.'}`}
                  {kycStatus === 'in_progress' &&
                    `Compliance Note: ${existingRecord.complianceReview.decisionNotes || 'Please update your details and resubmit.'}`}
                </p>
              </div>

              {existingRecord.verificationEngine && (
                <div style={{ textAlign: 'right', fontSize: '0.8rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Simulated Risk Score:</span>{' '}
                  <span
                    className={`badge ${
                      existingRecord.verificationEngine.riskScore === 'low'
                        ? 'badge-green'
                        : existingRecord.verificationEngine.riskScore === 'medium'
                        ? 'badge-amber'
                        : 'badge-red'
                    }`}
                  >
                    {existingRecord.verificationEngine.riskScore}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Step Progress Bar */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr',
            gap: '1rem',
            marginBottom: '2rem',
          }}
        >
          <div
            onClick={() => setCurrentStep(1)}
            style={{
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              background: currentStep === 1 ? 'rgba(56, 189, 248, 0.15)' : 'var(--bg-card)',
              border: currentStep === 1 ? '1px solid var(--accent-blue)' : '1px solid var(--border-color)',
              cursor: 'pointer',
            }}
          >
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Step 1</div>
            <strong style={{ fontSize: '0.9rem' }}>Personal Information</strong>
          </div>

          <div
            onClick={() => setCurrentStep(2)}
            style={{
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              background: currentStep === 2 ? 'rgba(56, 189, 248, 0.15)' : 'var(--bg-card)',
              border: currentStep === 2 ? '1px solid var(--accent-blue)' : '1px solid var(--border-color)',
              cursor: 'pointer',
            }}
          >
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Step 2</div>
            <strong style={{ fontSize: '0.9rem' }}>Investor Classification</strong>
          </div>

          <div
            onClick={() => setCurrentStep(3)}
            style={{
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              background: currentStep === 3 ? 'rgba(56, 189, 248, 0.15)' : 'var(--bg-card)',
              border: currentStep === 3 ? '1px solid var(--accent-blue)' : '1px solid var(--border-color)',
              cursor: 'pointer',
            }}
          >
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Step 3</div>
            <strong style={{ fontSize: '0.9rem' }}>Document Uploads</strong>
          </div>
        </div>

        {/* Alert Messages */}
        {errorMessage && (
          <div className="alert alert-error">
            <span>⚠️</span>
            <div>{errorMessage}</div>
          </div>
        )}
        {successMessage && (
          <div className="alert alert-success">
            <span>✓</span>
            <div>{successMessage}</div>
          </div>
        )}

        {/* Multi-Step Form */}
        <div className="card" style={{ padding: '2rem' }}>
          {/* STEP 1: Personal Information */}
          {currentStep === 1 && (
            <form onSubmit={handleNextStep}>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '1.25rem', fontWeight: 700 }}>
                1. Legal Identity & Residence
              </h3>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="legalFirstName">
                    Legal First Name *
                  </label>
                  <input
                    id="legalFirstName"
                    name="legalFirstName"
                    type="text"
                    className="form-input"
                    value={personalInfo.legalFirstName}
                    onChange={handlePersonalChange}
                    placeholder="e.g. Alice"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="legalLastName">
                    Legal Last Name *
                  </label>
                  <input
                    id="legalLastName"
                    name="legalLastName"
                    type="text"
                    className="form-input"
                    value={personalInfo.legalLastName}
                    onChange={handlePersonalChange}
                    placeholder="e.g. Chen"
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="dateOfBirth">
                    Date of Birth * (Must be 18+)
                  </label>
                  <input
                    id="dateOfBirth"
                    name="dateOfBirth"
                    type="date"
                    className="form-input"
                    value={personalInfo.dateOfBirth}
                    onChange={handlePersonalChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="taxId">
                    Tax ID / SSN / National ID (Optional)
                  </label>
                  <input
                    id="taxId"
                    name="taxId"
                    type="text"
                    className="form-input"
                    value={personalInfo.taxId}
                    onChange={handlePersonalChange}
                    placeholder="XXX-XX-XXXX"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="nationality">
                    Nationality *
                  </label>
                  <select
                    id="nationality"
                    name="nationality"
                    className="form-select"
                    value={personalInfo.nationality}
                    onChange={handlePersonalChange}
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="countryOfResidence">
                    Country of Residence *
                  </label>
                  <select
                    id="countryOfResidence"
                    name="countryOfResidence"
                    className="form-select"
                    value={personalInfo.countryOfResidence}
                    onChange={handlePersonalChange}
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="street">
                  Residential Street Address *
                </label>
                <input
                  id="street"
                  name="street"
                  type="text"
                  className="form-input"
                  value={personalInfo.street}
                  onChange={handlePersonalChange}
                  placeholder="e.g. 100 Financial Way, Suite 400"
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="city">
                    City *
                  </label>
                  <input
                    id="city"
                    name="city"
                    type="text"
                    className="form-input"
                    value={personalInfo.city}
                    onChange={handlePersonalChange}
                    placeholder="New York"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="state">
                    State / Province
                  </label>
                  <input
                    id="state"
                    name="state"
                    type="text"
                    className="form-input"
                    value={personalInfo.state}
                    onChange={handlePersonalChange}
                    placeholder="NY"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="postalCode">
                    Postal Code *
                  </label>
                  <input
                    id="postalCode"
                    name="postalCode"
                    type="text"
                    className="form-input"
                    value={personalInfo.postalCode}
                    onChange={handlePersonalChange}
                    placeholder="10001"
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                <button type="submit" className="btn btn-primary">
                  Continue to Classification →
                </button>
              </div>
            </form>
          )}

          {/* STEP 2: Investor Classification */}
          {currentStep === 2 && (
            <form onSubmit={handleNextStep}>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem', fontWeight: 700 }}>
                2. Investor Classification & Suitability
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                Select your investor status under SEC Regulation D (Rule 506(c)) and international guidelines.
              </p>

              {/* Classification Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                <div
                  onClick={() => {
                    setClassification('retail');
                    setAccreditationType('none');
                  }}
                  style={{
                    padding: '1.25rem',
                    borderRadius: '8px',
                    border:
                      classification === 'retail'
                        ? '2px solid var(--accent-blue)'
                        : '1px solid var(--border-color)',
                    background:
                      classification === 'retail'
                        ? 'rgba(56, 189, 248, 0.08)'
                        : 'rgba(15, 23, 42, 0.4)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                    <strong>Retail Investor</strong>
                    <span className="badge badge-blue">Standard Limits</span>
                  </div>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    Individual investors participating under Reg S or retail allotment programs. Standard statutory holding caps apply.
                  </p>
                </div>

                <div
                  onClick={() => {
                    setClassification('accredited');
                    setAccreditationType('income_test');
                  }}
                  style={{
                    padding: '1.25rem',
                    borderRadius: '8px',
                    border:
                      classification === 'accredited'
                        ? '2px solid var(--accent-green)'
                        : '1px solid var(--border-color)',
                    background:
                      classification === 'accredited'
                        ? 'rgba(16, 185, 129, 0.08)'
                        : 'rgba(15, 23, 42, 0.4)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                    <strong>Accredited Investor (US Reg D 506c)</strong>
                    <span className="badge badge-green">Accredited Tier</span>
                  </div>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    Meets US SEC criteria: Annual income exceeding $200k ($300k joint) for last 2 years, or net worth exceeding $1M (excluding primary residence).
                  </p>
                </div>

                <div
                  onClick={() => {
                    setClassification('institutional');
                    setAccreditationType('entity_assets');
                  }}
                  style={{
                    padding: '1.25rem',
                    borderRadius: '8px',
                    border:
                      classification === 'institutional'
                        ? '2px solid var(--accent-purple)'
                        : '1px solid var(--border-color)',
                    background:
                      classification === 'institutional'
                        ? 'rgba(168, 85, 247, 0.08)'
                        : 'rgba(15, 23, 42, 0.4)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                    <strong>Institutional / Entity Investor</strong>
                    <span className="badge badge-purple">Enterprise</span>
                  </div>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    Corporations, trusts, family offices, or venture funds with total assets in excess of $5,000,000.
                  </p>
                </div>
              </div>

              {/* Accreditation Type Dropdown if Accredited */}
              {classification === 'accredited' && (
                <div className="form-group">
                  <label className="form-label" htmlFor="accreditationType">
                    Accreditation Verification Basis *
                  </label>
                  <select
                    id="accreditationType"
                    className="form-select"
                    value={accreditationType}
                    onChange={(e) => setAccreditationType(e.target.value)}
                  >
                    <option value="income_test">Individual Income Test ($200k+ single / $300k+ joint)</option>
                    <option value="net_worth_test">Net Worth Test ($1,000,000+ excluding primary residence)</option>
                    <option value="professional_cert">FINRA Certification (Series 7, Series 65, Series 82)</option>
                    <option value="entity_assets">Entity Assets ($5M+)</option>
                  </select>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="sourceOfFunds">
                    Source of Investment Funds
                  </label>
                  <select
                    id="sourceOfFunds"
                    className="form-select"
                    value={sourceOfFunds}
                    onChange={(e) => setSourceOfFunds(e.target.value)}
                  >
                    <option value="salary">Employment / Salary</option>
                    <option value="business_profits">Business Operating Profits</option>
                    <option value="investment_proceeds">Capital Gains / Investments</option>
                    <option value="inheritance">Inheritance / Trust</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="estimatedInvestment">
                    Estimated Annual Investment (USD)
                  </label>
                  <input
                    id="estimatedInvestment"
                    type="number"
                    className="form-input"
                    value={estimatedInvestment}
                    onChange={(e) => setEstimatedInvestment(e.target.value)}
                    min={1000}
                    step={5000}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1.5rem' }}>
                <button type="button" onClick={() => setCurrentStep(1)} className="btn btn-outline">
                  ← Back
                </button>
                <button type="submit" className="btn btn-primary">
                  Continue to Documents →
                </button>
              </div>
            </form>
          )}

          {/* STEP 3: Document Uploads & Simulated Verification */}
          {currentStep === 3 && (
            <form onSubmit={handleSubmit}>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem', fontWeight: 700 }}>
                3. Identity & Verification Documents
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                Upload official identity documents. Files are stored securely and fingerprinted using cryptographic SHA-256 hashes.
              </p>

              {/* ID Document */}
              <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                <label className="form-label">
                  Government-Issued Photo ID (Passport / Driver&apos;s License) *
                </label>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  className="form-input"
                  onChange={(e) => setIdDocument(e.target.files[0] || null)}
                />
                <span className="form-hint">Accepted: PDF, PNG, JPG (Max 10MB)</span>
              </div>

              {/* Proof of Address */}
              <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                <label className="form-label">
                  Proof of Residence (Utility Bill / Bank Statement &lt; 90 days) *
                </label>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  className="form-input"
                  onChange={(e) => setAddressDocument(e.target.files[0] || null)}
                />
                <span className="form-hint">Must match your residential street address</span>
              </div>

              {/* Accreditation Letter if accredited */}
              {classification === 'accredited' && (
                <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                  <label className="form-label">
                    Accreditation Verification Letter (CPA / Attorney / Broker Verification)
                  </label>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    className="form-input"
                    onChange={(e) => setAccreditationDoc(e.target.files[0] || null)}
                  />
                  <span className="form-hint">Third-party verification letter dated within last 90 days</span>
                </div>
              )}

              {/* Notice regarding Simulated Verification Engine */}
              <div
                style={{
                  background: 'rgba(56, 189, 248, 0.08)',
                  border: '1px solid rgba(56, 189, 248, 0.25)',
                  borderRadius: '8px',
                  padding: '1rem',
                  fontSize: '0.85rem',
                  marginBottom: '1.5rem',
                }}
              >
                <strong style={{ color: 'var(--accent-blue)', display: 'block', marginBottom: '0.25rem' }}>
                  ⚡ Automated Simulated KYC Engine (PRD Section 9.3)
                </strong>
                Submitting this form triggers automatic pre-checks (age validation ≥ 18, OFAC sanction scanning, and risk scoring). It will then enter the Compliance Officer Review Queue for formal approval.
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1.5rem' }}>
                <button type="button" onClick={() => setCurrentStep(2)} className="btn btn-outline">
                  ← Back
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting}
                  style={{ padding: '0.75rem 1.5rem' }}
                >
                  {submitting ? 'Running Simulated Verification...' : 'Submit Verification Application'}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </ProtectedRoute>
  );
}
