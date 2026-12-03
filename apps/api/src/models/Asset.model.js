const mongoose = require('mongoose');
const {
  ASSET_CLASSES,
  ASSET_STATUSES,
  PROPERTY_TYPES,
  LEGAL_DOCUMENT_TYPES,
} = require('@rwa/shared');

/**
 * Embedded Document Schema for Asset Due Diligence Files with Cryptographic SHA-256 Fingerprint
 */
const AssetDocumentSchema = new mongoose.Schema(
  {
    docType: {
      type: String,
      required: true,
      enum: LEGAL_DOCUMENT_TYPES,
    },
    title: {
      type: String,
      required: true,
      trim: true,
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
      required: [true, 'SHA-256 cryptographic hash is required for document immutability'],
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isVerifiedByLegal: {
      type: Boolean,
      default: false,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: true, timestamps: true }
);

/**
 * Tenant Leases Subdocument Schema
 */
const TenantSchema = new mongoose.Schema(
  {
    tenantName: { type: String, required: true, trim: true },
    industry: { type: String, trim: true, default: 'General Commercial' },
    sqftOccupied: { type: Number, default: 0 },
    annualRentUsd: { type: Number, default: 0 },
    leaseStartDate: { type: Date },
    leaseEndDate: { type: Date },
  },
  { _id: true }
);

/**
 * Real Estate Asset Schema (Milestone 3 - Task 3.1)
 */
const AssetSchema = new mongoose.Schema(
  {
    assetName: {
      type: String,
      required: [true, 'Property / Asset Name is required'],
      trim: true,
      maxlength: 150,
    },
    assetSymbol: {
      type: String,
      required: [true, 'Asset ticker symbol is required (e.g. ATPK)'],
      trim: true,
      uppercase: true,
      maxlength: 10,
    },
    assetClass: {
      type: String,
      enum: ASSET_CLASSES,
      default: 'real_estate',
    },
    propertyType: {
      type: String,
      enum: PROPERTY_TYPES,
      default: 'commercial_office',
    },
    description: {
      type: String,
      required: [true, 'Asset description is required'],
      trim: true,
    },
    managerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    // Location & Physical Details (Step 1)
    location: {
      street: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      state: { type: String, trim: true, default: '' },
      postalCode: { type: String, required: true, trim: true },
      country: { type: String, required: true, trim: true },
    },
    specifications: {
      squareFootage: { type: Number, required: true, min: 0 },
      yearBuilt: { type: Number, default: 2020 },
      occupancyRate: { type: Number, default: 100, min: 0, max: 100 },
      tenants: [TenantSchema],
    },
    // Legal SPV Structuring Details (Step 2)
    spvDetails: {
      spvLegalName: { type: String, required: true, trim: true },
      jurisdiction: { type: String, default: 'Delaware, USA', trim: true },
      registrationNumber: { type: String, required: true, trim: true },
      formationDate: { type: Date, default: Date.now },
      managerEntity: { type: String, trim: true, default: '' },
    },
    // Financial & Valuation Summary (Step 3)
    financials: {
      currentValuationUsd: { type: Number, required: true, min: 0 },
      expectedNetYield: { type: Number, default: 8.0, min: 0 },
      targetRaiseUsd: { type: Number, default: 0, min: 0 },
      rentalCadence: {
        type: String,
        enum: ['monthly', 'quarterly', 'annually'],
        default: 'monthly',
      },
    },
    // Due Diligence Documents (Task 3.2)
    documents: [AssetDocumentSchema],

    // Legal Review & Due Diligence Checklist (Task 3.3)
    dueDiligence: {
      status: {
        type: String,
        enum: ASSET_STATUSES,
        default: 'draft',
        index: true,
      },
      checklist: {
        titleDeedVerified: { type: Boolean, default: false },
        spvStructureVerified: { type: Boolean, default: false },
        valuationReportReviewed: { type: Boolean, default: false },
        insurancePolicyActive: { type: Boolean, default: false },
        environmentalClearance: { type: Boolean, default: false },
      },
      legalOfficerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      reviewedAt: { type: Date, default: null },
      legalNotes: { type: String, default: '' },
      approvedForTokenization: { type: Boolean, default: false },
    },

    // Tokenization & Smart Contract Integration (Milestone 4)
    tokenization: {
      isTokenized: { type: Boolean, default: false },
      tokenName: { type: String, default: '' },
      tokenSymbol: { type: String, default: '' },
      tokenAddress: { type: String, default: null },
      complianceAddress: { type: String, default: null },
      registryAddress: { type: String, default: null },
      factoryAddress: { type: String, default: null },
      deploymentTxHash: { type: String, default: null },
      chainId: { type: Number, default: 31337 },
      networkName: { type: String, default: 'Hardhat Local / EVM Testnet' },
      initialSupply: { type: Number, default: 0 },
      maxHolders: { type: Number, default: 2000 },
      lockupPeriodSeconds: { type: Number, default: 0 },
      tokenizedAt: { type: Date, default: null },
    },
  },
  {
    timestamps: true,
    versionKey: '__v',
  }
);

// Indexes for asset search and filtering
AssetSchema.index({ 'dueDiligence.status': 1, createdAt: -1 });
AssetSchema.index({ propertyType: 1 });
AssetSchema.index({ assetSymbol: 1 }, { unique: true });

const Asset = mongoose.models.Asset || mongoose.model('Asset', AssetSchema);

module.exports = { Asset };
