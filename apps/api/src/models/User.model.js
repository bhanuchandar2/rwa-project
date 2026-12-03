const mongoose = require('mongoose');
const { USER_ROLES, ACCOUNT_STATUSES, KYC_STATUSES, INVESTOR_CLASSIFICATIONS } = require('@rwa/shared');

/**
 * User Mongoose Schema (Standard JavaScript)
 * Supports authentication, role segregation, KYC lifecycle, and verified wallet linking
 */
const UserSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      maxlength: [100, 'Full name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters long'],
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    role: {
      type: String,
      required: [true, 'Role is required'],
      enum: {
        values: USER_ROLES,
        message: '{VALUE} is not a valid user role',
      },
      index: true,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    accountStatus: {
      type: String,
      enum: {
        values: ACCOUNT_STATUSES,
        message: '{VALUE} is not a valid account status',
      },
      default: 'pending',
      index: true,
    },
    // Milestone 2: Investor KYC Status & Classification (PRD Section 15.4)
    kycStatus: {
      type: String,
      enum: {
        values: KYC_STATUSES,
        message: '{VALUE} is not a valid KYC status',
      },
      default: 'not_started',
      index: true,
    },
    kycExpiryDate: {
      type: Date,
      default: null,
    },
    investorClassification: {
      type: String,
      enum: {
        values: INVESTOR_CLASSIFICATIONS,
        message: '{VALUE} is not a valid investor classification',
      },
      default: 'unclassified',
    },
    // Milestone 2: Linked & Verified EVM Wallet Address (PRD FR-1.7, FR-9.1)
    walletAddress: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
      match: [/^$|^0x[a-fA-F0-9]{40}$/, 'Invalid Ethereum wallet address format'],
    },
    isWalletVerified: {
      type: Boolean,
      default: false,
    },
    walletVerifiedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: '__v',
  }
);

// Compound indexes for querying and compliance filtering
UserSchema.index({ role: 1, accountStatus: 1 });
UserSchema.index({ role: 1, kycStatus: 1 });
UserSchema.index({ walletAddress: 1 }, { sparse: true });

const User = mongoose.models.User || mongoose.model('User', UserSchema);

module.exports = { User };
