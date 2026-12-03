const mongoose = require('mongoose');

/**
 * BlockchainEvent Schema - Immutable On-Chain Audit Feed & Event Synchronization
 */
const BlockchainEventSchema = new mongoose.Schema(
  {
    eventType: {
      type: String,
      required: true,
      enum: ['Transfer', 'TokensRecovered', 'AddressFrozen', 'Paused', 'Unpaused', 'TokenDeployed'],
      index: true,
    },
    assetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asset',
      default: null,
      index: true,
    },
    tokenAddress: {
      type: String,
      lowercase: true,
      trim: true,
      index: true,
    },
    txHash: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    blockNumber: {
      type: Number,
      default: 1,
    },
    from: {
      type: String,
      lowercase: true,
      trim: true,
      default: null,
    },
    to: {
      type: String,
      lowercase: true,
      trim: true,
      default: null,
    },
    amount: {
      type: Number,
      default: 0,
    },
    legalReference: {
      type: String,
      default: null,
      trim: true,
    },
    frozenAddress: {
      type: String,
      lowercase: true,
      trim: true,
      default: null,
    },
    isFrozen: {
      type: Boolean,
      default: null,
    },
    isPaused: {
      type: Boolean,
      default: null,
    },
    isLiveOnChain: {
      type: Boolean,
      default: false,
    },
    operator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    versionKey: '__v',
  }
);

BlockchainEventSchema.index({ createdAt: -1 });

const BlockchainEvent =
  mongoose.models.BlockchainEvent || mongoose.model('BlockchainEvent', BlockchainEventSchema);

module.exports = { BlockchainEvent };
