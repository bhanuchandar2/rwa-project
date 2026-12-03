const mongoose = require('mongoose');
const { OFFERING_STATUSES } = require('@rwa/shared');

/**
 * Offering Schema - Primary Market Issuance linked to an Approved & Tokenized Asset
 */
const OfferingSchema = new mongoose.Schema(
  {
    offeringName: {
      type: String,
      required: [true, 'Offering name is required'],
      trim: true,
      maxlength: 150,
    },
    offeringCode: {
      type: String,
      required: [true, 'Offering code is required (e.g. OFF-ATPK-01)'],
      trim: true,
      uppercase: true,
      unique: true,
    },
    assetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asset',
      required: [true, 'Linked Asset ID is required'],
      index: true,
    },
    managerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Appointed Asset Manager ID is required'],
      index: true,
    },
    // Financial Terms
    tokenPriceUsd: {
      type: Number,
      required: [true, 'Token price in USD is required'],
      min: [0.01, 'Token price must be at least $0.01'],
    },
    totalTokensOffered: {
      type: Number,
      required: [true, 'Total tokens offered is required'],
      min: [1, 'Must offer at least 1 token'],
    },
    targetRaiseUsd: {
      type: Number,
      required: [true, 'Target raise amount in USD is required'],
      min: [1, 'Target raise must be positive'],
    },
    minSubscriptionTokens: {
      type: Number,
      default: 1,
      min: 1,
    },
    maxSubscriptionTokens: {
      type: Number,
      default: 100000,
    },
    // Offering Timeline
    subscriptionWindow: {
      opensAt: {
        type: Date,
        default: Date.now,
      },
      closesAt: {
        type: Date,
        required: true,
      },
    },
    // Compliance & Eligibility Criteria
    investorEligibility: {
      type: String,
      enum: ['accredited', 'institutional', 'all'],
      default: 'accredited',
    },
    lockupPeriodDays: {
      type: Number,
      default: 90,
      min: 0,
    },
    // Offering Status Lifecycle
    status: {
      type: String,
      enum: OFFERING_STATUSES,
      default: 'ready',
      index: true,
    },
    // Real-Time Progress Metrics
    totalTokensSubscribed: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalRaisedUsd: {
      type: Number,
      default: 0,
      min: 0,
    },
    // Smart Contract Token Reference
    tokenAddress: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: '__v',
  }
);

OfferingSchema.index({ status: 1, 'subscriptionWindow.closesAt': 1 });

const Offering = mongoose.models.Offering || mongoose.model('Offering', OfferingSchema);

module.exports = { Offering };
