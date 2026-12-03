/**
 * Shared Constants and Definitions for RWA Tokenization Platform
 * Standard JavaScript (CommonJS)
 */

// User Roles (PRD Section 6 & Task 1.2)
const USER_ROLES = [
  'investor',
  'asset_manager',
  'compliance_officer',
  'legal_officer',
  'auditor',
  'admin',
];

// Account Statuses
const ACCOUNT_STATUSES = ['pending', 'active', 'suspended'];

// Investor KYC Statuses (PRD Section 15.4)
const KYC_STATUSES = [
  'not_started',
  'in_progress',
  'pending_review',
  'approved',
  'rejected',
  'expired',
  'suspended',
];

// Supported RWA Asset Classes
const ASSET_CLASSES = ['real_estate', 'private_fund', 'carbon_credit'];

// Asset Lifecycle Statuses
const ASSET_STATUSES = [
  'draft',
  'submitted',
  'in_due_diligence',
  'approved',
  'rejected',
  'tokenized',
  'closed',
];

// Offering Statuses
const OFFERING_STATUSES = ['draft', 'ready', 'open', 'closed', 'settled', 'cancelled'];

// Subscription Statuses
const SUBSCRIPTION_STATUSES = [
  'requested',
  'pending_funds',
  'funded',
  'minted',
  'refund_pending',
  'refunded',
  'cancelled',
];

// Secondary Transfer Statuses
const TRANSFER_STATUSES = [
  'requested',
  'pre_checked',
  'awaiting_funds',
  'submitted',
  'confirmed',
  'failed',
  'cancelled',
];

// Compliance Decision Reason Codes (PRD Appendix E)
const COMPLIANCE_REASON_CODES = {
  RECIPIENT_NOT_ELIGIBLE: 'Recipient lacks required claims or eligibility',
  SENDER_NOT_ELIGIBLE: 'Sender identity expired or suspended',
  LOCKUP_ACTIVE: 'Tokens are within lock-up period',
  COUNTRY_RESTRICTED: 'Jurisdiction not allowed for this offering',
  HOLDER_LIMIT_REACHED: 'Maximum number of holders would be exceeded',
  HOLDING_LIMIT_EXCEEDED: 'Recipient would exceed maximum holding',
  WALLET_FROZEN: 'Wallet restricted by compliance',
  OFFERING_PAUSED: 'Emergency pause active',
  OUTSIDE_WINDOW: 'Transfer outside permitted window',
  VALUATION_STALE: 'Dependent valuation too old',
};

// Investor Classifications (PRD FR-1.5)
const INVESTOR_CLASSIFICATIONS = ['retail', 'accredited', 'institutional', 'unclassified'];

// KYC Document Types
const KYC_DOCUMENT_TYPES = [
  'passport',
  'national_id',
  'drivers_license',
  'proof_of_address',
  'accreditation_letter',
];

// KYC Risk Scores
const RISK_SCORES = ['low', 'medium', 'high'];

// KYC Review Decisions
const KYC_REVIEW_DECISIONS = ['approved', 'rejected', 'action_required'];

// Commercial Real Estate Property Types (Milestone 3 - Task 3.1)
const PROPERTY_TYPES = [
  'commercial_office',
  'industrial_logistics',
  'retail_center',
  'multifamily_residential',
  'hospitality',
];

// Legal & Due Diligence Document Types (Milestone 3 - Task 3.2)
const LEGAL_DOCUMENT_TYPES = [
  'title_deed',
  'spv_certificate',
  'operating_agreement',
  'valuation_report',
  'insurance_policy',
  'environmental_report',
  'rent_roll',
];

// Valuation Methodologies (Milestone 3 - Task 3.4)
const VALUATION_METHODS = [
  'discounted_cash_flow',
  'comparable_sales',
  'income_capitalization',
  'cost_approach',
];

module.exports = {
  USER_ROLES,
  ACCOUNT_STATUSES,
  KYC_STATUSES,
  INVESTOR_CLASSIFICATIONS,
  KYC_DOCUMENT_TYPES,
  RISK_SCORES,
  KYC_REVIEW_DECISIONS,
  PROPERTY_TYPES,
  LEGAL_DOCUMENT_TYPES,
  VALUATION_METHODS,
  ASSET_CLASSES,
  ASSET_STATUSES,
  OFFERING_STATUSES,
  SUBSCRIPTION_STATUSES,
  TRANSFER_STATUSES,
  COMPLIANCE_REASON_CODES,
};
