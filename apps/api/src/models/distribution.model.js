const mongoose = require('mongoose');

/**
 * Payout Line Subdocument Schema - Individual Investor Dividend Line
 */
const PayoutLineSchema = new mongoose.Schema(
  {
    investorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    walletAddress: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    tokensHeld: {
      type: Number,
      required: true,
      min: 0,
    },
    entitlementUsd: {
      type: Number,
      required: true,
      min: 0,
    },
    withholdingTaxUsd: {
      type: Number,
      default: 0,
      min: 0,
    },
    netPayoutUsd: {
      type: Number,
      required: true,
      min: 0,
    },
    payoutStatus: {
      type: String,
      enum: ['pending', 'processed', 'failed'],
      default: 'pending',
    },
    paidAt: {
      type: Date,
      default: null,
    },
  },
  { _id: true }
);

/**
 * Distribution Schema - Rental Income Dividends & Servicing (Milestone 6)
 */
const DistributionSchema = new mongoose.Schema(
  {
    assetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asset',
      required: [true, 'Asset reference is required'],
      index: true,
    },
    offeringId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Offering',
      default: null,
    },
    title: {
      type: String,
      required: [true, 'Distribution title is required'],
      trim: true,
    },
    // Accounting Period
    period: {
      month: { type: Number, min: 1, max: 12 },
      year: { type: Number, default: () => new Date().getFullYear() },
      periodLabel: { type: String, default: '' },
    },
    // Financial Ingestion & Expense Calculator (FR-10.1, RE-4)
    financials: {
      grossRentalIncomeUsd: { type: Number, required: true, min: 0 },
      maintenanceExpensesUsd: { type: Number, default: 0, min: 0 },
      propertyManagementFeeUsd: { type: Number, default: 0, min: 0 },
      insuranceReserveUsd: { type: Number, default: 0, min: 0 },
      taxReserveUsd: { type: Number, default: 0, min: 0 },
      netDistributableIncomeUsd: { type: Number, required: true, min: 0 },
    },
    // Record-Date Snapshot Engine (FR-10.2, FR-10.3)
    snapshot: {
      recordDate: { type: Date, default: Date.now },
      totalEligibleTokens: { type: Number, required: true, min: 1 },
      perTokenDistributionUsd: { type: Number, required: true, min: 0 },
      holdersCount: { type: Number, default: 0 },
      payoutLines: [PayoutLineSchema],
    },
    // Dual-Approval Governance / Maker-Checker (FR-10.4, BR-5)
    makerChecker: {
      submittedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
      },
      submittedAt: {
        type: Date,
        default: Date.now,
      },
      approvedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      approvedAt: {
        type: Date,
        default: null,
      },
      approvalNotes: {
        type: String,
        default: '',
      },
      status: {
        type: String,
        enum: ['draft', 'pending_approval', 'approved', 'executed', 'rejected'],
        default: 'pending_approval',
        index: true,
      },
    },
  },
  {
    timestamps: true,
    versionKey: '__v',
  }
);

DistributionSchema.index({ assetId: 1, 'makerChecker.status': 1 });

const Distribution =
  mongoose.models.Distribution || mongoose.model('Distribution', DistributionSchema);

module.exports = { Distribution };
