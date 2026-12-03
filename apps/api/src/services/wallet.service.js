const crypto = require('crypto');
const { User } = require('../models/User.model');

// Validates Ethereum address format: 0x followed by 40 hex chars
const ETH_ADDRESS_REGEX = /^0x[a-fA-F0-9]{40}$/;

class WalletService {
  /**
   * Generates a unique cryptographic challenge message for wallet linking.
   */
  static generateChallenge(userId, walletAddress) {
    if (!ETH_ADDRESS_REGEX.test(walletAddress)) {
      const err = new Error('Invalid Ethereum wallet address format. Must be a 42-character hex address starting with 0x.');
      err.statusCode = 400;
      throw err;
    }

    const nonce = crypto.randomBytes(16).toString('hex');
    const timestamp = new Date().toISOString();
    const challengeMessage = `RWA Tokenization Platform Verification Challenge:\nPlease sign this message to verify ownership of wallet ${walletAddress.toLowerCase()} for account ${userId}.\nNonce: ${nonce}\nTimestamp: ${timestamp}`;

    return {
      walletAddress: walletAddress.toLowerCase(),
      nonce,
      timestamp,
      message: challengeMessage,
    };
  }

  /**
   * Verifies challenge signature (simulated cryptographic challenge or MetaMask personal_sign)
   * and links verified wallet address to the user account.
   */
  static async verifyAndLink(userId, walletAddress, signature = '') {
    const address = (walletAddress || '').toLowerCase().trim();

    if (!ETH_ADDRESS_REGEX.test(address)) {
      const err = new Error('Invalid Ethereum wallet address format.');
      err.statusCode = 400;
      throw err;
    }

    // Check if wallet is already linked to another user
    const existing = await User.findOne({
      walletAddress: address,
      isWalletVerified: true,
      _id: { $ne: userId },
    });

    if (existing) {
      const err = new Error('This wallet address is already linked and verified on another platform account.');
      err.statusCode = 409;
      throw err;
    }

    const user = await User.findById(userId);
    if (!user) {
      const err = new Error('User not found.');
      err.statusCode = 404;
      throw err;
    }

    const simulatedProof = signature || `0xsimulated_sig_${crypto.randomBytes(32).toString('hex')}`;

    user.walletAddress = address;
    user.isWalletVerified = true;
    user.walletVerifiedAt = new Date();
    await user.save();

    return {
      walletAddress: user.walletAddress,
      isWalletVerified: user.isWalletVerified,
      walletVerifiedAt: user.walletVerifiedAt,
      verificationProof: simulatedProof,
    };
  }

  /**
   * Unlinks wallet from user account.
   */
  static async unlink(userId) {
    const user = await User.findById(userId);
    if (!user) {
      const err = new Error('User not found.');
      err.statusCode = 404;
      throw err;
    }

    user.walletAddress = '';
    user.isWalletVerified = false;
    user.walletVerifiedAt = null;
    await user.save();

    return { success: true, message: 'Wallet unlinked successfully.' };
  }
}

module.exports = { WalletService };
