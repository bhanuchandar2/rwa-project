const { BlockchainEvent } = require('../models/blockchainevent.model');
const { Holding } = require('../models/holding.model');
const { User } = require('../models/user.model');
const { Asset } = require('../models/asset.model');

class BlockchainListenerService {
  /**
   * Records an on-chain or contract regulatory event
   */
  static async recordEvent(eventData) {
    try {
      const event = new BlockchainEvent({
        eventType: eventData.eventType,
        assetId: eventData.assetId || null,
        tokenAddress: eventData.tokenAddress ? eventData.tokenAddress.toLowerCase() : null,
        txHash: eventData.txHash ? eventData.txHash.toLowerCase() : `0x${Date.now()}`,
        blockNumber: eventData.blockNumber || 1,
        from: eventData.from ? eventData.from.toLowerCase() : null,
        to: eventData.to ? eventData.to.toLowerCase() : null,
        amount: Number(eventData.amount) || 0,
        legalReference: eventData.legalReference || null,
        frozenAddress: eventData.frozenAddress ? eventData.frozenAddress.toLowerCase() : null,
        isFrozen: typeof eventData.isFrozen === 'boolean' ? eventData.isFrozen : null,
        isPaused: typeof eventData.isPaused === 'boolean' ? eventData.isPaused : null,
        isLiveOnChain: Boolean(eventData.isLiveOnChain),
        operator: eventData.operator || null,
        details: eventData.details || {},
      });

      return await event.save();
    } catch (err) {
      console.error('[BlockchainListener] Error recording blockchain event:', err.message);
      return null;
    }
  }

  /**
   * Retrieves events with optional filtering
   */
  static async getEvents(filter = {}) {
    const query = {};
    if (filter.assetId) query.assetId = filter.assetId;
    if (filter.tokenAddress) query.tokenAddress = filter.tokenAddress.toLowerCase();
    if (filter.eventType) query.eventType = filter.eventType;

    const limit = Math.min(Number(filter.limit) || 50, 200);
    return await BlockchainEvent.find(query)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('operator', 'fullName email role')
      .populate('assetId', 'assetName assetSymbol');
  }

  /**
   * Synchronizes off-chain MongoDB Holding balances upon an on-chain transfer or forced recovery
   */
  static async syncHoldingBalances({ assetId, tokenAddress, fromWallet, toWallet, tokenAmount }) {
    const amount = Number(tokenAmount);
    if (!amount || amount <= 0) {
      return { synced: false, message: 'Invalid token amount for holding sync' };
    }

    const from = fromWallet ? fromWallet.toLowerCase() : null;
    const to = toWallet ? toWallet.toLowerCase() : null;
    let resolvedAsset = null;

    if (assetId) {
      resolvedAsset = await Asset.findById(assetId);
    } else if (tokenAddress) {
      resolvedAsset = await Asset.findOne({
        'tokenization.tokenAddress': new RegExp(`^${tokenAddress}$`, 'i'),
      });
    }

    const currentAssetId = resolvedAsset ? resolvedAsset._id : assetId;
    const currentTokenAddress = (tokenAddress || (resolvedAsset?.tokenization?.tokenAddress) || '').toLowerCase();

    let senderHolding = null;
    let recipientHolding = null;

    // 1. Deduct from sender holding (if from is not zero address)
    if (from && from !== '0x0000000000000000000000000000000000000000') {
      const query = { walletAddress: from };
      if (currentAssetId) query.assetId = currentAssetId;
      else if (currentTokenAddress) query.tokenAddress = currentTokenAddress;

      senderHolding = await Holding.findOne(query);
      if (senderHolding) {
        senderHolding.tokenBalance = Math.max(0, senderHolding.tokenBalance - amount);
        await senderHolding.save();
      }
    }

    // 2. Credit to recipient holding (if to is not zero address)
    if (to && to !== '0x0000000000000000000000000000000000000000') {
      const recipientUser = await User.findOne({ walletAddress: to });
      if (recipientUser && currentAssetId) {
        recipientHolding = await Holding.findOne({
          investorId: recipientUser._id,
          assetId: currentAssetId,
        });

        if (recipientHolding) {
          recipientHolding.tokenBalance += amount;
          await recipientHolding.save();
        } else {
          recipientHolding = await Holding.create({
            investorId: recipientUser._id,
            assetId: currentAssetId,
            tokenAddress: currentTokenAddress || '0x0000000000000000000000000000000000000000',
            walletAddress: to,
            tokenBalance: amount,
            averagePurchasePrice: resolvedAsset?.tokenization?.tokenPriceUsd || 100,
            totalInvestedUsd: amount * (resolvedAsset?.tokenization?.tokenPriceUsd || 100),
          });
        }
      }
    }

    return {
      synced: true,
      amount,
      fromBalance: senderHolding ? senderHolding.tokenBalance : null,
      toBalance: recipientHolding ? recipientHolding.tokenBalance : null,
    };
  }
}

module.exports = { BlockchainListenerService };
