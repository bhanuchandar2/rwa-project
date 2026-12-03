const mongoose = require('mongoose');

/**
 * Holding Schema - Off-Chain Cap Table & Investor Portfolio Mirror
 */
const HoldingSchema = new mongoose.Schema(
  {
    investorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    assetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asset',
      required: true,
      index: true,
    },
    offeringId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Offering',
      default: null,
    },
    tokenAddress: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    walletAddress: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    tokenBalance: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    averagePurchasePrice: {
      type: Number,
      default: 0,
    },
    totalInvestedUsd: {
      type: Number,
      default: 0,
    },
    lockedUntil: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: '__v',
  }
);

// Unique compound index: One holding record per investor per asset
HoldingSchema.index({ investorId: 1, assetId: 1 }, { unique: true });
HoldingSchema.index({ assetId: 1, tokenBalance: -1 });

const Holding = mongoose.models.Holding || mongoose.model('Holding', HoldingSchema);

module.exports = { Holding };
