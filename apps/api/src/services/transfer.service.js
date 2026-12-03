const { Holding } = require('../models/holding.model');
const { Asset } = require('../models/asset.model');
const { User } = require('../models/user.model');
const { COMPLIANCE_REASON_CODES } = require('@rwa/shared');

class TransferService {
  /**
   * Evaluates compliance rules for secondary P2P transfers (Tasks 5.1 & 5.2)
   */
  static async precheckTransfer({ fromWallet, toWallet, assetId, tokenQuantity }) {
    if (!fromWallet || !toWallet) {
      return {
        allowed: false,
        reasonCode: 'INVALID_WALLET',
        message: 'Both sender and recipient wallet addresses are required.',
      };
    }

    const from = fromWallet.toLowerCase();
    const to = toWallet.toLowerCase();
    const quantity = Number(tokenQuantity);

    if (from === to) {
      return {
        allowed: false,
        reasonCode: 'SELF_TRANSFER',
        message: 'Sender and recipient wallet addresses cannot be identical.',
      };
    }

    const asset = await Asset.findById(assetId);
    if (!asset) {
      return {
        allowed: false,
        reasonCode: 'ASSET_NOT_FOUND',
        message: 'Asset not found.',
      };
    }

    // 1. Recipient KYC & Identity Registry Check (PRD FR-1.5, FR-8.1)
    const recipientUser = await User.findOne({ walletAddress: to });
    if (!recipientUser || recipientUser.kycStatus !== 'approved') {
      return {
        allowed: false,
        reasonCode: 'RECIPIENT_NOT_ELIGIBLE',
        message: COMPLIANCE_REASON_CODES.RECIPIENT_NOT_ELIGIBLE || 'Recipient lacks required verified KYC claims.',
      };
    }

    // 2. Sanctioned Country Scan
    const sanctionedCountries = ['IRN', 'PRK', 'SYR', 'CUB', 'RUS'];
    if (sanctionedCountries.includes((recipientUser.country || '').toUpperCase())) {
      return {
        allowed: false,
        reasonCode: 'COUNTRY_RESTRICTED',
        message: COMPLIANCE_REASON_CODES.COUNTRY_RESTRICTED || 'Jurisdiction not allowed for this offering.',
      };
    }

    // 3. Sender Balance & Lock-Up Evaluation (PRD FR-7.3, FR-8.4)
    const senderHolding = await Holding.findOne({ walletAddress: from, assetId });
    if (!senderHolding || senderHolding.tokenBalance < quantity) {
      return {
        allowed: false,
        reasonCode: 'INSUFFICIENT_BALANCE',
        message: `Sender holds ${senderHolding ? senderHolding.tokenBalance : 0} tokens, which is less than requested transfer of ${quantity}.`,
      };
    }

    if (senderHolding.lockedUntil && new Date(senderHolding.lockedUntil) > new Date()) {
      return {
        allowed: false,
        reasonCode: 'LOCKUP_ACTIVE',
        message: COMPLIANCE_REASON_CODES.LOCKUP_ACTIVE || 'Tokens are within active regulatory lock-up period.',
        lockedUntil: senderHolding.lockedUntil,
      };
    }

    // 4. Maximum Holder Ceiling Check (PRD FR-8.5)
    const maxHolders = asset.tokenization?.maxHolders || 2000;
    const recipientHolding = await Holding.findOne({ walletAddress: to, assetId });
    if (!recipientHolding || recipientHolding.tokenBalance === 0) {
      const currentHoldersCount = await Holding.countDocuments({ assetId, tokenBalance: { $gt: 0 } });
      if (currentHoldersCount >= maxHolders) {
        return {
          allowed: false,
          reasonCode: 'HOLDER_LIMIT_REACHED',
          message: COMPLIANCE_REASON_CODES.HOLDER_LIMIT_REACHED || 'Maximum number of permitted holders would be exceeded.',
        };
      }
    }

    // Transfer is Compliant!
    return {
      allowed: true,
      reasonCode: 'COMPLIANT',
      message: 'Transfer satisfies all compliance and regulatory transfer rules.',
      details: {
        fromWallet: from,
        toWallet: to,
        tokenQuantity: quantity,
        assetSymbol: asset.assetSymbol,
        complianceRuleCheckPassed: true,
      },
    };
  }
}

module.exports = { TransferService };
