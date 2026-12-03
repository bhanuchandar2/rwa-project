const { WalletService } = require('../services/wallet.service');
const { AuditService } = require('../services/audit.service');

class WalletController {
  /**
   * POST /api/v1/wallet/challenge
   */
  static async getChallenge(req, res) {
    try {
      const { walletAddress } = req.body;
      const challenge = WalletService.generateChallenge(req.user.id, walletAddress);

      res.status(200).json({
        success: true,
        data: challenge,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'CHALLENGE_FAILED',
          message: error.message || 'Failed to generate verification challenge.',
        },
      });
    }
  }

  /**
   * POST /api/v1/wallet/verify-link
   */
  static async verifyLink(req, res) {
    try {
      const { walletAddress, signature } = req.body;
      const result = await WalletService.verifyAndLink(req.user.id, walletAddress, signature);

      await AuditService.log({
        action: 'WALLET_LINKED',
        category: 'wallet',
        actorId: req.user.id,
        actorRole: req.user.role,
        actorEmail: req.user.email,
        entityType: 'User',
        entityId: req.user.id,
        summary: `Verified and linked EVM wallet ${walletAddress}`,
        metadata: { walletAddress },
      });

      res.status(200).json({
        success: true,
        message: 'Wallet address successfully verified and linked.',
        data: result,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'WALLET_LINK_FAILED',
          message: error.message || 'Failed to verify and link wallet address.',
        },
      });
    }
  }

  /**
   * DELETE /api/v1/wallet/unlink
   */
  static async unlink(req, res) {
    try {
      const result = await WalletService.unlink(req.user.id);
      res.status(200).json(result);
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'UNLINK_FAILED',
          message: error.message || 'Failed to unlink wallet.',
        },
      });
    }
  }
}

module.exports = { WalletController };
