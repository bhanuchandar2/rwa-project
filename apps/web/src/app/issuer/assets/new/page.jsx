'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import ProtectedRoute from '../../../../components/ProtectedRoute';
import { useAuth } from '../../../../context/AuthContext';
import { api } from '../../../../lib/api';

const PROPERTY_TYPES = [
  { id: 'commercial_office', label: 'Commercial Office (Class A/B)' },
  { id: 'industrial_logistics', label: 'Industrial Logistics & Warehouse' },
  { id: 'retail_center', label: 'Retail Center & Shopping Plaza' },
  { id: 'multifamily_residential', label: 'Multifamily Residential (Apartments)' },
  { id: 'hospitality', label: 'Hospitality & Hotels' },
];

export default function NewAssetPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [createdAssetId, setCreatedAssetId] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    // Step 1: Property
    assetName: '',
    assetSymbol: '',
    propertyType: 'commercial_office',
    description: '',
    street: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'United States',
    squareFootage: 45000,
    yearBuilt: 2021,
    occupancyRate: 98,

    // Step 2: SPV
    spvLegalName: '',
    jurisdiction: 'Delaware, USA',
    registrationNumber: '',
    managerEntity: 'Apex Asset Management LLC',

    // Step 3: Financials
    currentValuationUsd: 12500000,
    expectedNetYield: 8.5,
    targetRaiseUsd: 5000000,
    rentalCadence: 'monthly',
  });

  // Step 4: Documents to upload
  const [titleDeedFile, setTitleDeedFile] = useState(null);
  const [spvCertFile, setSpvCertFile] = useState(null);
  const [valuationReportFile, setValuationReportFile] = useState(null);
  const [uploadedDocs, setUploadedDocs] = useState([]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleNext = (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (currentStep === 1) {
      if (!formData.assetName || !formData.assetSymbol || !formData.street || !formData.city) {
        setErrorMessage('Please fill in Property Name, Ticker Symbol, and Location details.');
        return;
      }
      setCurrentStep(2);
    } else if (currentStep === 2) {
      if (!formData.spvLegalName || !formData.registrationNumber) {
        setErrorMessage('Please specify the SPV Legal Name and Entity Registration Number.');
        return;
      }
      setCurrentStep(3);
    } else if (currentStep === 3) {
      if (!formData.currentValuationUsd || formData.currentValuationUsd <= 0) {
        setErrorMessage('Please provide a valid property valuation amount.');
        return;
      }
      handleCreateInitialAsset();
    }
  };

  const handleCreateInitialAsset = async () => {
    setSubmitting(true);
    setErrorMessage('');
    try {
      const payload = {
        assetName: formData.assetName.trim(),
        assetSymbol: formData.assetSymbol.trim().toUpperCase(),
        propertyType: formData.propertyType,
        description: formData.description.trim() || `${formData.assetName} commercial property`,
        location: {
          street: formData.street.trim(),
          city: formData.city.trim(),
          state: formData.state.trim(),
          postalCode: formData.postalCode.trim(),
          country: formData.country,
        },
        specifications: {
          squareFootage: Number(formData.squareFootage),
          yearBuilt: Number(formData.yearBuilt),
          occupancyRate: Number(formData.occupancyRate),
        },
        spvDetails: {
          spvLegalName: formData.spvLegalName.trim(),
          jurisdiction: formData.jurisdiction,
          registrationNumber: formData.registrationNumber.trim(),
          managerEntity: formData.managerEntity.trim(),
        },
        financials: {
          currentValuationUsd: Number(formData.currentValuationUsd),
          expectedNetYield: Number(formData.expectedNetYield),
          targetRaiseUsd: Number(formData.targetRaiseUsd),
          rentalCadence: formData.rentalCadence,
        },
      };

      const res = await api.assets.create(payload);
      if (res.success && res.data) {
        setCreatedAssetId(res.data._id);
        setCurrentStep(4);
        setSuccessMessage('Asset created in Draft status! You can now upload due diligence files.');
      } else {
        setErrorMessage(res.message || 'Failed to create asset record.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Error onboarding asset.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadDoc = async (file, docType, title) => {
    if (!file || !createdAssetId) return;
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append('document', file);
      form.append('docType', docType);
      form.append('title', title);

      const res = await api.assets.uploadDocument(createdAssetId, form);
      if (res.success && res.data) {
        setUploadedDocs((prev) => [...prev, res.data]);
        setSuccessMessage(`Uploaded & Hashed: ${title} (SHA-256: ${res.data.sha256Hash.slice(0, 16)}...)`);
      }
    } catch (err) {
      setErrorMessage(`Failed to upload ${title}: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitForLegalReview = async () => {
    if (!createdAssetId) return;
    setSubmitting(true);
    try {
      await api.assets.submit(createdAssetId);
      setSuccessMessage('Asset submitted to Legal Due Diligence Review queue!');
      setTimeout(() => {
        router.push('/issuer');
      }, 1500);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to submit for legal review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ProtectedRoute allowedRoles={['asset_manager', 'admin']}>
      <main className="container" style={{ paddingTop: '2.5rem', paddingBottom: '4rem', maxWidth: '850px' }}>
        {/* Navigation Breadcrumb */}
        <div style={{ marginBottom: '1.5rem', fontSize: '0.85rem' }}>
          <Link href="/issuer" style={{ color: 'var(--accent-blue)', textDecoration: 'none' }}>
            ← Back to Asset Manager Workspace
          </Link>
        </div>

        {/* Header */}
        <div style={{ marginBottom: '2rem' }}>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '0.35rem' }}>
            Commercial Real Estate Onboarding Wizard
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Tokenize commercial real estate with Delaware Series LLC legal structuring and cryptographic due diligence hashing.
          </p>
        </div>

        {/* Step Progress Indicators */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '0.75rem',
            marginBottom: '2rem',
          }}
        >
          <div
            style={{
              padding: '0.75rem',
              borderRadius: '8px',
              background: currentStep === 1 ? 'rgba(56, 189, 248, 0.15)' : 'var(--bg-card)',
              border: currentStep === 1 ? '1px solid var(--accent-blue)' : '1px solid var(--border-color)',
            }}
          >
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Step 1</div>
            <strong style={{ fontSize: '0.85rem' }}>Property Info</strong>
          </div>

          <div
            style={{
              padding: '0.75rem',
              borderRadius: '8px',
              background: currentStep === 2 ? 'rgba(56, 189, 248, 0.15)' : 'var(--bg-card)',
              border: currentStep === 2 ? '1px solid var(--accent-blue)' : '1px solid var(--border-color)',
            }}
          >
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Step 2</div>
            <strong style={{ fontSize: '0.85rem' }}>SPV Legal</strong>
          </div>

          <div
            style={{
              padding: '0.75rem',
              borderRadius: '8px',
              background: currentStep === 3 ? 'rgba(56, 189, 248, 0.15)' : 'var(--bg-card)',
              border: currentStep === 3 ? '1px solid var(--accent-blue)' : '1px solid var(--border-color)',
            }}
          >
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Step 3</div>
            <strong style={{ fontSize: '0.85rem' }}>Financials</strong>
          </div>

          <div
            style={{
              padding: '0.75rem',
              borderRadius: '8px',
              background: currentStep === 4 ? 'rgba(56, 189, 248, 0.15)' : 'var(--bg-card)',
              border: currentStep === 4 ? '1px solid var(--accent-blue)' : '1px solid var(--border-color)',
            }}
          >
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Step 4</div>
            <strong style={{ fontSize: '0.85rem' }}>Due Diligence</strong>
          </div>
        </div>

        {/* Alerts */}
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

        <div className="card" style={{ padding: '2rem' }}>
          {/* STEP 1: Property Info */}
          {currentStep === 1 && (
            <form onSubmit={handleNext}>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '1.25rem', fontWeight: 700 }}>
                1. Basic Property Information (Task 3.1)
              </h3>

              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="assetName">
                    Commercial Property Name *
                  </label>
                  <input
                    id="assetName"
                    name="assetName"
                    type="text"
                    className="form-input"
                    value={formData.assetName}
                    onChange={handleChange}
                    placeholder="e.g. Austin Innovation Tech Park"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="assetSymbol">
                    Ticker Symbol * (e.g. ATPK)
                  </label>
                  <input
                    id="assetSymbol"
                    name="assetSymbol"
                    type="text"
                    className="form-input"
                    value={formData.assetSymbol}
                    onChange={handleChange}
                    placeholder="ATPK"
                    maxLength={10}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="propertyType">
                  Commercial Property Type *
                </label>
                <select
                  id="propertyType"
                  name="propertyType"
                  className="form-select"
                  value={formData.propertyType}
                  onChange={handleChange}
                >
                  {PROPERTY_TYPES.map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="description">
                  Property Description & Executive Summary *
                </label>
                <textarea
                  id="description"
                  name="description"
                  className="form-input"
                  rows={3}
                  value={formData.description}
                  onChange={handleChange}
                  placeholder="Class A commercial office campus leased to credit-grade enterprise technology tenants with 7-year weighted average lease expiry (WALE)..."
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="street">
                  Street Address *
                </label>
                <input
                  id="street"
                  name="street"
                  type="text"
                  className="form-input"
                  value={formData.street}
                  onChange={handleChange}
                  placeholder="400 Congress Avenue"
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
                    value={formData.city}
                    onChange={handleChange}
                    placeholder="Austin"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="state">
                    State / Region
                  </label>
                  <input
                    id="state"
                    name="state"
                    type="text"
                    className="form-input"
                    value={formData.state}
                    onChange={handleChange}
                    placeholder="TX"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="postalCode">
                    Postal Code
                  </label>
                  <input
                    id="postalCode"
                    name="postalCode"
                    type="text"
                    className="form-input"
                    value={formData.postalCode}
                    onChange={handleChange}
                    placeholder="78701"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="squareFootage">
                    Total Sq. Footage
                  </label>
                  <input
                    id="squareFootage"
                    name="squareFootage"
                    type="number"
                    className="form-input"
                    value={formData.squareFootage}
                    onChange={handleChange}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="yearBuilt">
                    Year Built
                  </label>
                  <input
                    id="yearBuilt"
                    name="yearBuilt"
                    type="number"
                    className="form-input"
                    value={formData.yearBuilt}
                    onChange={handleChange}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="occupancyRate">
                    Occupancy Rate (%)
                  </label>
                  <input
                    id="occupancyRate"
                    name="occupancyRate"
                    type="number"
                    className="form-input"
                    value={formData.occupancyRate}
                    onChange={handleChange}
                    min={0}
                    max={100}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                <button type="submit" className="btn btn-primary">
                  Continue to SPV Legal Structuring →
                </button>
              </div>
            </form>
          )}

          {/* STEP 2: SPV Details */}
          {currentStep === 2 && (
            <form onSubmit={handleNext}>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem', fontWeight: 700 }}>
                2. Special Purpose Vehicle (SPV) Legal Structuring
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                Each real estate asset is held bankruptcy-remote inside a dedicated legal SPV entity (PRD Section 11).
              </p>

              <div className="form-group">
                <label className="form-label" htmlFor="spvLegalName">
                  SPV Legal Entity Name *
                </label>
                <input
                  id="spvLegalName"
                  name="spvLegalName"
                  type="text"
                  className="form-input"
                  value={formData.spvLegalName}
                  onChange={handleChange}
                  placeholder="e.g. Austin Tech Real Estate LLC"
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="jurisdiction">
                    Incorporation Jurisdiction *
                  </label>
                  <select
                    id="jurisdiction"
                    name="jurisdiction"
                    className="form-select"
                    value={formData.jurisdiction}
                    onChange={handleChange}
                  >
                    <option value="Delaware, USA">Delaware Series LLC (USA)</option>
                    <option value="Wyoming, USA">Wyoming LLC (USA)</option>
                    <option value="Singapore">Singapore Pte Ltd (VCC)</option>
                    <option value="United Kingdom">UK Limited Company (LLP)</option>
                    <option value="Cayman Islands">Cayman Islands SPC</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="registrationNumber">
                    Entity Registration / Secretary of State # *
                  </label>
                  <input
                    id="registrationNumber"
                    name="registrationNumber"
                    type="text"
                    className="form-input"
                    value={formData.registrationNumber}
                    onChange={handleChange}
                    placeholder="SR-2024-81923"
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="managerEntity">
                  Appointed Asset Manager / Sponsor Entity
                </label>
                <input
                  id="managerEntity"
                  name="managerEntity"
                  type="text"
                  className="form-input"
                  value={formData.managerEntity}
                  onChange={handleChange}
                  placeholder="Apex Asset Management LLC"
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1.5rem' }}>
                <button type="button" onClick={() => setCurrentStep(1)} className="btn btn-outline">
                  ← Back
                </button>
                <button type="submit" className="btn btn-primary">
                  Continue to Financials & Valuation →
                </button>
              </div>
            </form>
          )}

          {/* STEP 3: Financials */}
          {currentStep === 3 && (
            <form onSubmit={handleNext}>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem', fontWeight: 700 }}>
                3. Property Valuation & Tokenization Economics
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                Establish initial property valuation and expected dividend yield metrics.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="currentValuationUsd">
                    Current Independent Appraisal Valuation (USD) *
                  </label>
                  <input
                    id="currentValuationUsd"
                    name="currentValuationUsd"
                    type="number"
                    className="form-input"
                    value={formData.currentValuationUsd}
                    onChange={handleChange}
                    min={100000}
                    step={50000}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="targetRaiseUsd">
                    Target Primary Offering Raise (USD) *
                  </label>
                  <input
                    id="targetRaiseUsd"
                    name="targetRaiseUsd"
                    type="number"
                    className="form-input"
                    value={formData.targetRaiseUsd}
                    onChange={handleChange}
                    min={50000}
                    step={25000}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="expectedNetYield">
                    Expected Net Rental Yield (% APY)
                  </label>
                  <input
                    id="expectedNetYield"
                    name="expectedNetYield"
                    type="number"
                    className="form-input"
                    value={formData.expectedNetYield}
                    onChange={handleChange}
                    step={0.1}
                    min={0}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="rentalCadence">
                    Yield Distribution Cadence
                  </label>
                  <select
                    id="rentalCadence"
                    name="rentalCadence"
                    className="form-select"
                    value={formData.rentalCadence}
                    onChange={handleChange}
                  >
                    <option value="monthly">Monthly Distribution (USDC)</option>
                    <option value="quarterly">Quarterly Distribution</option>
                    <option value="annually">Annual Distribution</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1.5rem' }}>
                <button type="button" onClick={() => setCurrentStep(2)} className="btn btn-outline">
                  ← Back
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Creating Asset...' : 'Save Asset & Proceed to Due Diligence →'}
                </button>
              </div>
            </form>
          )}

          {/* STEP 4: Due Diligence Documents & Cryptographic Hashing */}
          {currentStep === 4 && (
            <div>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem', fontWeight: 700 }}>
                4. Cryptographic Due Diligence Document Vault (Task 3.2)
              </h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                Upload official property legal documentation. Every file is hashed using SHA-256 for audit immutability.
              </p>

              {/* Upload Item: Title Deed */}
              <div
                style={{
                  background: '#0f172a',
                  padding: '1.25rem',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  marginBottom: '1rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <strong>1. Property Title Deed / Grant Deed *</strong>
                  <span className="badge badge-amber">Mandatory for Legal Approval</span>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg"
                    className="form-input"
                    onChange={(e) => setTitleDeedFile(e.target.files[0] || null)}
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={!titleDeedFile || submitting}
                    onClick={() => handleUploadDoc(titleDeedFile, 'title_deed', 'Official Property Title Deed')}
                  >
                    Upload & Hash
                  </button>
                </div>
              </div>

              {/* Upload Item: SPV Certificate */}
              <div
                style={{
                  background: '#0f172a',
                  padding: '1.25rem',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  marginBottom: '1rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <strong>2. SPV Certificate of Good Standing / Formation Articles *</strong>
                  <span className="badge badge-amber">Mandatory for Legal Approval</span>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg"
                    className="form-input"
                    onChange={(e) => setSpvCertFile(e.target.files[0] || null)}
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={!spvCertFile || submitting}
                    onClick={() => handleUploadDoc(spvCertFile, 'spv_certificate', 'SPV Delaware Formation Certificate')}
                  >
                    Upload & Hash
                  </button>
                </div>
              </div>

              {/* Upload Item: Appraisal Report */}
              <div
                style={{
                  background: '#0f172a',
                  padding: '1.25rem',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  marginBottom: '1.5rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <strong>3. Independent Valuation / Appraisal Report</strong>
                  <span className="badge badge-blue">CBRE / JLL Appraisal</span>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg"
                    className="form-input"
                    onChange={(e) => setValuationReportFile(e.target.files[0] || null)}
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={!valuationReportFile || submitting}
                    onClick={() => handleUploadDoc(valuationReportFile, 'valuation_report', 'Commercial Property Valuation Report')}
                  >
                    Upload & Hash
                  </button>
                </div>
              </div>

              {/* Uploaded Files Table */}
              {uploadedDocs.length > 0 && (
                <div style={{ marginBottom: '1.5rem' }}>
                  <h4 style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '0.5rem' }}>
                    Uploaded & Cryptographically Hashed Files
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {uploadedDocs.map((d, i) => (
                      <div
                        key={i}
                        style={{
                          background: '#090d16',
                          padding: '0.75rem 1rem',
                          borderRadius: '6px',
                          border: '1px solid var(--border-color)',
                          fontSize: '0.8rem',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <div>
                          <strong>{d.title}</strong> ({d.originalName})
                          <div style={{ color: 'var(--accent-blue)', fontFamily: 'monospace', fontSize: '0.75rem', marginTop: '0.2rem' }}>
                            SHA-256: {d.sha256Hash}
                          </div>
                        </div>
                        <span className="badge badge-green">✓ Fingerprinted</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1.5rem' }}>
                <Link href="/issuer" className="btn btn-outline">
                  Save as Draft & Exit
                </Link>
                <button
                  type="button"
                  onClick={handleSubmitForLegalReview}
                  className="btn btn-primary"
                  disabled={submitting}
                >
                  {submitting ? 'Submitting...' : 'Submit Asset to Legal Review Queue →'}
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </ProtectedRoute>
  );
}
