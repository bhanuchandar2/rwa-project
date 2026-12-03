const mongoose = require('mongoose');
const { VALUATION_METHODS } = require('@rwa/shared');

/**
 * Valuation Schema (Milestone 3 - Task 3.4 Maker-Checker Valuation)
 */
const ValuationSchema = new mongoose.Schema(
  {
    assetId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asset',
      required: true,
      index: true,
    },
    appraisedValueUsd: {
      type: Number,
      required: [true, 'Appraised value in USD is required'],
      min: 0,
    },
    valuationDate: {
      type: Date,
      required: [true, 'Valuation effective date is required'],
      default: Date.now,
    },
    valuationMethod: {
      type: String,
      required: true,
      enum: VALUATION_METHODS,
      default: 'income_capitalization',
    },
    appraiserFirm: {
      type: String,
      required: [true, 'Appraisal firm name is required (e.g. CBRE / JLL)'],
      trim: true,
    },
    appraiserLicense: {
      type: String,
      trim: true,
      default: '',
    },
    reportFileName: {
      type: String,
      default: '',
    },
    reportSha256: {
      type: String,
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    // Maker-Checker Fields (Task 3.4)
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['pending_approval', 'approved', 'rejected'],
      default: 'pending_approval',
      index: true,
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
  },
  {
    timestamps: true,
    versionKey: '__v',
  }
);

ValuationSchema.index({ assetId: 1, status: 1, valuationDate: -1 });

const Valuation = mongoose.models.Valuation || mongoose.model('Valuation', ValuationSchema);

module.exports = { Valuation };
