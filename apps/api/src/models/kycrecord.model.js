const mongoose = require('mongoose');
const {
  KYC_STATUSES,
  INVESTOR_CLASSIFICATIONS,
  KYC_DOCUMENT_TYPES,
  RISK_SCORES,
  KYC_REVIEW_DECISIONS,
} = require('@rwa/shared');

/**
 * KycRecord Schema (Milestone 2 - Task 2.2)
 * Stores applicant personal details, classification, uploaded documents with SHA-256 hashes,
 * automated simulated verification engine checks, and compliance officer review logs.
 */
const KycDocumentSchema = new mongoose.Schema(
  {
    docType: {
      type: String,
      required: true,
      enum: KYC_DOCUMENT_TYPES,
    },
    fileName: {
      type: String,
      required: true,
    },
    originalName: {
      type: String,
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    fileSize: {
      type: Number,
      required: true,
    },
    filePath: {
      type: String,
      required: true,
    },
    sha256Hash: {
      type: String,
      required: true,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const KycRecordSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID reference is required'],
      index: true,
    },
    // Step 1: Personal & Residence Information
    personalInfo: {
      legalFirstName: { type: String, required: true, trim: true },
      legalLastName: { type: String, required: true, trim: true },
      dateOfBirth: { type: Date, required: true },
      nationality: { type: String, required: true, trim: true },
      countryOfResidence: { type: String, required: true, trim: true },
      residentialAddress: {
        street: { type: String, required: true, trim: true },
        city: { type: String, required: true, trim: true },
        state: { type: String, trim: true, default: '' },
        postalCode: { type: String, required: true, trim: true },
        country: { type: String, required: true, trim: true },
      },
      taxId: { type: String, trim: true, default: '' },
    },
    // Step 2: Investor Classification & Suitability
    investorClassification: {
      type: String,
      required: true,
      enum: INVESTOR_CLASSIFICATIONS.filter((c) => c !== 'unclassified'),
      default: 'retail',
    },
    accreditationType: {
      type: String,
      enum: [
        'income_test',
        'net_worth_test',
        'professional_cert',
        'entity_assets',
        'none',
      ],
      default: 'none',
    },
    sourceOfFunds: {
      type: String,
      trim: true,
      default: 'salary',
    },
    estimatedAnnualInvestmentUsd: {
      type: Number,
      default: 10000,
    },
    // Step 3: Verified Documents
    documents: [KycDocumentSchema],

    // Automated Simulated Verification Engine (Task 2.2)
    verificationEngine: {
      isAgeValid: { type: Boolean, default: false }, // Must be >= 18
      calculatedAge: { type: Number, default: 0 },
      isSanctioned: { type: Boolean, default: false },
      sanctionReason: { type: String, default: '' },
      riskScore: {
        type: String,
        enum: RISK_SCORES,
        default: 'low',
      },
      riskFactors: [{ type: String }],
      automatedCheckCompleted: { type: Boolean, default: false },
      automatedCheckAt: { type: Date, default: null },
    },

    // Step 4 / Task 2.3: Compliance Officer Review
    complianceReview: {
      status: {
        type: String,
        enum: KYC_STATUSES,
        default: 'pending_review',
        index: true,
      },
      reviewedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      reviewedAt: { type: Date, default: null },
      decision: {
        type: String,
        enum: [...KYC_REVIEW_DECISIONS, null],
        default: null,
      },
      decisionNotes: { type: String, default: '' },
      reasonCodes: [{ type: String }],
      validUntil: { type: Date, default: null },
    },
  },
  {
    timestamps: true,
    versionKey: '__v',
  }
);

// Indexes for compliance searching and sorting
KycRecordSchema.index({ 'complianceReview.status': 1, createdAt: -1 });
KycRecordSchema.index({ 'verificationEngine.riskScore': 1 });

const KycRecord = mongoose.models.KycRecord || mongoose.model('KycRecord', KycRecordSchema);

module.exports = { KycRecord };
