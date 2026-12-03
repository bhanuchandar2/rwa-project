const { BlockchainService } = require('../services/blockchain.service');
const { BlockchainListenerService } = require('../services/blockchainListener.service');
const { AuditService } = require('../services/audit.service');

class BlockchainController {
  /**
   * Returns current node connectivity, network id, and operational mode
   */
  static async getStatus(_req, res) {
    try {
      const status = await BlockchainService.getStatus();
      return res.status(200).json({
        success: true,
        data: status,
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        message: err.message,
      });
    }
  }

  /**
   * Retrieves on-chain audit events and regulatory actions
   */
  static async getEvents(req, res) {
    try {
      const { assetId, tokenAddress, eventType, limit } = req.query;
      const events = await BlockchainListenerService.getEvents({
        assetId,
        tokenAddress,
        eventType,
        limit,
      });

      return res.status(200).json({
        success: true,
        count: events.length,
        data: events,
      });
    } catch (err) {
      return res.status(500).json({
        success: false,
        message: err.message,
      });
    }
  }

  /**
   * Freezes or unfreezes a wallet address on-chain
   */
  static async freezeWallet(req, res) {
    try {
      const { tokenAddress, walletAddress, freezeStatus, assetId } = req.body;

      if (!walletAddress) {
        return res.status(400).json({
          success: false,
          message: 'walletAddress is required.',
        });
      }

      const result = await BlockchainService.freezeWallet(
        tokenAddress,
        walletAddress,
        typeof freezeStatus === 'boolean' ? freezeStatus : true,
        {
          assetId,
          operatorId: req.user?.id || req.user?._id,
        }
      );

      await AuditService.log({
        action: result.isFrozen ? 'WALLET_FROZEN' : 'WALLET_UNFROZEN',
        category: 'blockchain',
        actorId: req.user?.id || req.user?._id,
        actorRole: req.user?.role,
        actorEmail: req.user?.email,
        entityType: 'Wallet',
        entityId: walletAddress,
        assetId: assetId || null,
        summary: `${result.isFrozen ? 'Froze' : 'Unfroze'} wallet ${walletAddress} on token ${tokenAddress || 'contract'}`,
        metadata: { txHash: result.txHash, isLiveOnChain: result.isLiveOnChain },
      });

      return res.status(200).json({
        success: true,
        message: result.isFrozen ? 'Wallet address frozen successfully' : 'Wallet address unfrozen successfully',
        data: result,
      });
    } catch (err) {
      return res.status(400).json({
        success: false,
        message: err.message,
      });
    }
  }

  /**
   * Global emergency pause / unpause circuit breaker
   */
  static async setTokenPaused(req, res) {
    try {
      const { tokenAddress, pauseStatus, assetId } = req.body;

      if (!tokenAddress) {
        return res.status(400).json({
          success: false,
          message: 'tokenAddress is required.',
        });
      }

      const isPaused = typeof pauseStatus === 'boolean' ? pauseStatus : true;
      const result = await BlockchainService.setTokenPaused(tokenAddress, isPaused, {
        assetId,
        operatorId: req.user?.id || req.user?._id,
      });

      await AuditService.log({
        action: result.isPaused ? 'TOKEN_PAUSED' : 'TOKEN_UNPAUSED',
        category: 'blockchain',
        actorId: req.user?.id || req.user?._id,
        actorRole: req.user?.role,
        actorEmail: req.user?.email,
        entityType: 'Token',
        entityId: tokenAddress,
        assetId: assetId || null,
        summary: `${result.isPaused ? 'Activated emergency pause' : 'Resumed transfers'} for token ${tokenAddress}`,
        metadata: { txHash: result.txHash, isLiveOnChain: result.isLiveOnChain },
      });

      return res.status(200).json({
        success: true,
        message: result.isPaused
          ? 'Emergency circuit breaker activated: Token transfers paused'
          : 'Emergency circuit breaker deactivated: Token transfers resumed',
        data: result,
      });
    } catch (err) {
      return res.status(400).json({
        success: false,
        message: err.message,
      });
    }
  }

  /**
   * Executes legal forced recovery pursuant to court order / sanctions seizure
   */
  static async forcedTransfer(req, res) {
    try {
      const { tokenAddress, fromWallet, toWallet, amount, legalReference, assetId } = req.body;

      if (!fromWallet || !toWallet) {
        return res.status(400).json({
          success: false,
          message: 'Both fromWallet and toWallet are required.',
        });
      }

      if (!amount || Number(amount) <= 0) {
        return res.status(400).json({
          success: false,
          message: 'A positive token recovery amount is required.',
        });
      }

      if (!legalReference || !legalReference.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Legal docket / court order reference is required.',
        });
      }

      const result = await BlockchainService.forcedTransfer(
        tokenAddress,
        fromWallet,
        toWallet,
        amount,
        legalReference.trim(),
        {
          assetId,
          operatorId: req.user?.id || req.user?._id,
        }
      );

      await AuditService.log({
        action: 'FORCED_TRANSFER_EXECUTED',
        category: 'blockchain',
        actorId: req.user?.id || req.user?._id,
        actorRole: req.user?.role,
        actorEmail: req.user?.email,
        entityType: 'Token',
        entityId: tokenAddress || fromWallet,
        assetId: assetId || null,
        summary: `Executed legal forced transfer of ${amount} tokens (Docket: ${legalReference.trim()})`,
        metadata: {
          fromWallet,
          toWallet,
          amount,
          legalReference: legalReference.trim(),
          txHash: result.txHash,
        },
      });

      return res.status(200).json({
        success: true,
        message: 'Tokens recovered and transferred pursuant to legal reference docket',
        data: result,
      });
    } catch (err) {
      return res.status(400).json({
        success: false,
        message: err.message,
      });
    }
  }
}

module.exports = { BlockchainController };
