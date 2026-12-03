const mongoose = require('mongoose');

/**
 * AuditLog Schema — Append-Only, SHA-256 Hash-Chained Audit Ledger
 * PRD Section 12.5 (NFR-AU1, NFR-AU2), Section 15.5
 */
const AuditLogSchema = new mongoose.Schema(
  {
    sequence: {
      type: Number,
      required: true,
      unique: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    category: {
      type: String,
      required: true,
      enum: [
        'auth',
        'kyc',
        'wallet',
        'asset',
        'legal',
        'valuation',
        'tokenization',
        'offering',
        'transfer',
        'distribution',
        'blockchain',
        'report',
      ],
      index: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    actorRole: {
      type: String,
      default: 'system',
    },
    actorEmail: {
      type: String,
      default: '',
    },
    entityType: {
      type: String,
      default: '',
      index: true,
    },
    entityId: {
      type: String,
      default: '',
      index: true,
    },
    assetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asset',
      default: null,
      index: true,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    timestampIso: {
      type: String,
      required: true,
    },
    prevHash: {
      type: String,
      required: true,
    },
    currentHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: '__v',
  }
);

AuditLogSchema.index({ createdAt: -1 });

// Enforce append-only semantics via Mongoose ODM middleware
function blockMutation(next) {
  const err = new Error('AuditLog records are strictly append-only and immutable.');
  err.statusCode = 403;
  err.code = 'AUDIT_LOG_APPEND_ONLY';
  next(err);
}

AuditLogSchema.pre('updateOne', blockMutation);
AuditLogSchema.pre('updateMany', blockMutation);
AuditLogSchema.pre('findOneAndUpdate', blockMutation);
AuditLogSchema.pre('replaceOne', blockMutation);
AuditLogSchema.pre('findOneAndReplace', blockMutation);

const AuditLog = mongoose.models.AuditLog || mongoose.model('AuditLog', AuditLogSchema);

module.exports = { AuditLog };
