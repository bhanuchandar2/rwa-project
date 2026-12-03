const mongoose = require('mongoose');
const { SUBSCRIPTION_STATUSES } = require('@rwa/shared');

/**
 * Subscription Order Schema - Primary Investment Order with E-Signature and Payment Match
 */
const SubscriptionSchema = new mongoose.Schema(
  {
    offeringId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Offering',
      required: true,
      index: true,
    },
    assetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asset',
      required: true,
      index: true,
    },
    investorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    investorWallet: {
      type: String,
      required: [true, 'Verified recipient Ethereum wallet address is required'],
      trim: true,
      lowercase: true,
    },
    tokenQuantity: {
      type: Number,
      required: [true, 'Token quantity is required'],
      min: [1, 'Must subscribe to at least 1 token'],
    },
    tokenPriceUsd: {
      type: Number,
      required: true,
    },
    totalAmountUsd: {
      type: Number,
      required: true,
    },
    // Unique Payment Reference for Bank Wire / Gateway Reconciliation
    paymentReference: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    status: {
      type: String,
      enum: SUBSCRIPTION_STATUSES,
      default: 'pending_funds',
      index: true,
    },
    // Digital E-Signature Record (FR-3.4 & BR-11)
    eSignature: {
      signerName: { type: String, required: true },
      signedAt: { type: Date, default: Date.now },
      ipAddress: { type: String, default: '127.0.0.1' },
      userAgent: { type: String, default: '' },
      documentHash: { type: String, default: '' },
      agreed: { type: Boolean, required: true, default: true },
    },
    // Payment Settlement & Reconciliation (FR-6.3)
    paymentDetails: {
      confirmedAt: { type: Date, default: null },
      confirmedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      paymentMethod: { type: String, default: 'wire_transfer' },
      bankTransactionId: { type: String, default: '' },
      notes: { type: String, default: '' },
    },
    // On-Chain Minting Receipt (FR-6.4)
    mintDetails: {
      mintedAt: { type: Date, default: null },
      mintTxHash: { type: String, default: null },
      tokenAddress: { type: String, default: null },
    },
  },
  {
    timestamps: true,
    versionKey: '__v',
  }
);

SubscriptionSchema.index({ investorId: 1, offeringId: 1 });

const Subscription =
  mongoose.models.Subscription || mongoose.model('Subscription', SubscriptionSchema);

module.exports = { Subscription };
