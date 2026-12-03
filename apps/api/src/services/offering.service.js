const crypto = require('crypto');
const { Offering } = require('../models/Offering.model');
const { Subscription } = require('../models/Subscription.model');
const { Holding } = require('../models/Holding.model');
const { Asset } = require('../models/Asset.model');
const { User } = require('../models/User.model');
const { BlockchainService } = require('./blockchain.service');

class OfferingService {
  /**
   * Creates an investment offering for a tokenized asset (Task 4.1)
   */
  static async createOffering(managerId, data) {
    const asset = await Asset.findById(data.assetId);
    if (!asset) {
      const err = new Error('Asset not found.');
      err.statusCode = 404;
      throw err;
    }

    // Verify asset is tokenized
    const isTokenized = asset.tokenization?.isTokenized || asset.dueDiligence?.status === 'tokenized';
    if (!isTokenized) {
      const err = new Error('Asset must be tokenized on-chain before an offering can be launched.');
      err.statusCode = 400;
      throw err;
    }

    const tokenPriceUsd = Number(data.tokenPriceUsd);
    const totalTokensOffered = Number(data.totalTokensOffered);
    const targetRaiseUsd = tokenPriceUsd * totalTokensOffered;

    const code = (data.offeringCode || `OFF-${asset.assetSymbol}-${Date.now().toString().slice(-4)}`).toUpperCase();

    // Check duplicate code
    const existing = await Offering.findOne({ offeringCode: code });
    if (existing) {
      const err = new Error(`Offering with code '${code}' already exists.`);
      err.statusCode = 409;
      throw err;
    }

    const closesAt = data.closesAt ? new Date(data.closesAt) : new Date(Date.now() + 60 * 86400 * 1000); // 60 days default

    const offering = await Offering.create({
      offeringName: data.offeringName || `${asset.assetName} Primary Issuance`,
      offeringCode: code,
      assetId: asset._id,
      managerId,
      tokenPriceUsd,
      totalTokensOffered,
      targetRaiseUsd,
      minSubscriptionTokens: Number(data.minSubscriptionTokens) || 1,
      maxSubscriptionTokens: Number(data.maxSubscriptionTokens) || totalTokensOffered,
      subscriptionWindow: {
        opensAt: data.opensAt ? new Date(data.opensAt) : new Date(),
        closesAt,
      },
      investorEligibility: data.investorEligibility || 'accredited',
      lockupPeriodDays: Number(data.lockupPeriodDays) || 90,
      status: data.status || 'open',
      tokenAddress: asset.tokenization?.tokenAddress || null,
    });

    return offering;
  }

  /**
   * Lists offerings with optional filters
   */
  static async getOfferings(filters = {}) {
    const query = {};
    if (filters.status && filters.status !== 'all') {
      query.status = filters.status;
    }
    if (filters.assetId) {
      query.assetId = filters.assetId;
    }
    if (filters.managerId) {
      query.managerId = filters.managerId;
    }

    const offerings = await Offering.find(query)
      .populate('assetId')
      .populate('managerId', 'fullName email')
      .sort({ createdAt: -1 });

    return offerings;
  }

  /**
   * Retrieves single offering by ID
   */
  static async getOfferingById(offeringId) {
    const offering = await Offering.findById(offeringId)
      .populate({
        path: 'assetId',
        populate: [
          { path: 'managerId', select: 'fullName email' },
          { path: 'dueDiligence.legalOfficerId', select: 'fullName email' },
        ],
      })
      .populate('managerId', 'fullName email');

    if (!offering) {
      const err = new Error('Offering not found.');
      err.statusCode = 404;
      throw err;
    }

    return offering;
  }

  /**
   * Updates offering status (e.g. 'open', 'closed', 'cancelled')
   */
  static async updateOfferingStatus(offeringId, managerId, status) {
    const offering = await Offering.findById(offeringId);
    if (!offering) {
      const err = new Error('Offering not found.');
      err.statusCode = 404;
      throw err;
    }

    offering.status = status;
    await offering.save();
    return offering;
  }

  /**
   * Subscribes an investor to an offering with digital E-Sign (Task 4.4)
   */
  static async subscribeToOffering(offeringId, investorId, data, reqContext = {}) {
    const offering = await Offering.findById(offeringId);
    if (!offering) {
      const err = new Error('Offering not found.');
      err.statusCode = 404;
      throw err;
    }

    if (offering.status !== 'open') {
      const err = new Error(`Offering is currently '${offering.status}'. Subscriptions are only accepted for 'open' offerings.`);
      err.statusCode = 400;
      throw err;
    }

    // Investor KYC & Wallet Eligibility Checks (PRD FR-1.5, FR-6.2, BR-11)
    const investor = await User.findById(investorId);
    if (!investor) {
      const err = new Error('Investor record not found.');
      err.statusCode = 404;
      throw err;
    }

    if (investor.kycStatus !== 'approved') {
      const err = new Error('Investor identity verification (KYC) must be approved before subscribing to offerings.');
      err.statusCode = 403;
      throw err;
    }

    if (!investor.isWalletVerified || !investor.walletAddress) {
      const err = new Error('Investor must have a verified Web3 Ethereum wallet linked to their profile.');
      err.statusCode = 400;
      throw err;
    }

    // Check investor classification eligibility
    if (offering.investorEligibility === 'accredited' && investor.classification === 'retail') {
      const err = new Error('This offering is restricted to Accredited or Institutional investors under Regulation D 506(c).');
      err.statusCode = 403;
      throw err;
    }

    const tokenQuantity = Number(data.tokenQuantity);
    if (!tokenQuantity || tokenQuantity <= 0) {
      const err = new Error('Valid token quantity is required.');
      err.statusCode = 400;
      throw err;
    }

    if (tokenQuantity < offering.minSubscriptionTokens) {
      const err = new Error(`Minimum subscription is ${offering.minSubscriptionTokens} tokens.`);
      err.statusCode = 400;
      throw err;
    }

    if (tokenQuantity > offering.maxSubscriptionTokens) {
      const err = new Error(`Maximum subscription per investor is ${offering.maxSubscriptionTokens} tokens.`);
      err.statusCode = 400;
      throw err;
    }

    const remainingTokens = offering.totalTokensOffered - offering.totalTokensSubscribed;
    if (tokenQuantity > remainingTokens) {
      const err = new Error(`Only ${remainingTokens} tokens remain available in this offering.`);
      err.statusCode = 400;
      throw err;
    }

    if (!data.agreed) {
      const err = new Error('You must accept and agree to the Subscription Agreement terms.');
      err.statusCode = 400;
      throw err;
    }

    const totalAmountUsd = tokenQuantity * offering.tokenPriceUsd;

    // Generate unique payment reference
    const paymentReference = `REF-${offering.offeringCode}-${Math.floor(100000 + Math.random() * 900000)}`;

    // Generate SHA-256 fingerprint of the e-signed agreement
    const agreementPayload = `${investor.id}-${offering.id}-${tokenQuantity}-${totalAmountUsd}-${Date.now()}`;
    const documentHash = crypto.createHash('sha256').update(agreementPayload).digest('hex');

    const subscription = await Subscription.create({
      offeringId: offering._id,
      assetId: offering.assetId,
      investorId: investor._id,
      investorWallet: investor.walletAddress.toLowerCase(),
      tokenQuantity,
      tokenPriceUsd: offering.tokenPriceUsd,
      totalAmountUsd,
      paymentReference,
      status: 'pending_funds',
      eSignature: {
        signerName: data.signerName || investor.fullName,
        signedAt: new Date(),
        ipAddress: reqContext.ip || '127.0.0.1',
        userAgent: reqContext.userAgent || 'WebBrowser',
        documentHash,
        agreed: true,
      },
    });

    // Update offering progress metrics
    offering.totalTokensSubscribed += tokenQuantity;
    offering.totalRaisedUsd += totalAmountUsd;
    await offering.save();

    return subscription;
  }

  /**
   * Reconciles incoming payment and triggers on-chain token minting (Task 4.5)
   */
  static async reconcilePayment(subscriptionId, approverId, paymentData = {}) {
    const subscription = await Subscription.findById(subscriptionId).populate('offeringId');
    if (!subscription) {
      const err = new Error('Subscription order not found.');
      err.statusCode = 404;
      throw err;
    }

    if (subscription.status !== 'pending_funds') {
      const err = new Error(`Subscription is already in '${subscription.status}' status.`);
      err.statusCode = 400;
      throw err;
    }

    const offering = subscription.offeringId;
    if (!offering.tokenAddress) {
      const err = new Error('Offering token address is missing. Cannot mint tokens on-chain.');
      err.statusCode = 400;
      throw err;
    }

    // 1. Confirm payment
    subscription.status = 'funded';
    subscription.paymentDetails = {
      confirmedAt: new Date(),
      confirmedBy: approverId,
      paymentMethod: paymentData.paymentMethod || 'wire_transfer',
      bankTransactionId: paymentData.bankTransactionId || `WIRE-${Date.now().toString().slice(-6)}`,
      notes: paymentData.notes || 'Payment confirmed and matched against bank wire.',
    };
    await subscription.save();

    // 2. Trigger on-chain token minting (PRD BR-3)
    const mintResult = await BlockchainService.mintTokens(
      offering.tokenAddress,
      subscription.investorWallet,
      subscription.tokenQuantity
    );

    // 3. Mark subscription as minted
    subscription.status = 'minted';
    subscription.mintDetails = {
      mintedAt: new Date(),
      mintTxHash: mintResult.txHash,
      tokenAddress: offering.tokenAddress,
    };
    await subscription.save();

    // 4. Update or create Investor Holding in MongoDB (Cap Table Mirror)
    const lockupPeriodMs = (offering.lockupPeriodDays || 90) * 86400 * 1000;
    const lockedUntil = new Date(Date.now() + lockupPeriodMs);

    let holding = await Holding.findOne({
      investorId: subscription.investorId,
      assetId: subscription.assetId,
    });

    if (holding) {
      const oldTotal = holding.totalInvestedUsd;
      const newTotal = oldTotal + subscription.totalAmountUsd;
      const oldTokens = holding.tokenBalance;
      const newTokens = oldTokens + subscription.tokenQuantity;

      holding.tokenBalance = newTokens;
      holding.totalInvestedUsd = newTotal;
      holding.averagePurchasePrice = newTokens > 0 ? newTotal / newTokens : subscription.tokenPriceUsd;
      if (holding.lockedUntil < lockedUntil) {
        holding.lockedUntil = lockedUntil;
      }
      await holding.save();
    } else {
      holding = await Holding.create({
        investorId: subscription.investorId,
        assetId: subscription.assetId,
        offeringId: offering._id,
        tokenAddress: offering.tokenAddress,
        walletAddress: subscription.investorWallet,
        tokenBalance: subscription.tokenQuantity,
        averagePurchasePrice: subscription.tokenPriceUsd,
        totalInvestedUsd: subscription.totalAmountUsd,
        lockedUntil,
      });
    }

    // If all tokens are subscribed and minted, settle offering
    if (offering.totalTokensSubscribed >= offering.totalTokensOffered) {
      offering.status = 'settled';
      await offering.save();
    }

    return {
      subscription,
      holding,
      mintResult,
    };
  }

  /**
   * Retrieves subscriptions for an offering or investor
   */
  static async getSubscriptions(filters = {}) {
    const query = {};
    if (filters.offeringId) query.offeringId = filters.offeringId;
    if (filters.investorId) query.investorId = filters.investorId;
    if (filters.status) query.status = filters.status;

    return Subscription.find(query)
      .populate('offeringId')
      .populate('assetId')
      .populate('investorId', 'fullName email kycStatus classification walletAddress')
      .sort({ createdAt: -1 });
  }

  /**
   * Retrieves real-time Cap Table for an asset/offering (Task 4.6)
   */
  static async getCapTable(assetId) {
    const holdings = await Holding.find({ assetId, tokenBalance: { $gt: 0 } })
      .populate('investorId', 'fullName email classification country')
      .sort({ tokenBalance: -1 });

    const totalTokensHeld = holdings.reduce((sum, h) => sum + h.tokenBalance, 0);

    const capTable = holdings.map((h) => ({
      holdingId: h._id,
      investorName: h.investorId?.fullName || 'Investor',
      investorEmail: h.investorId?.email || '',
      classification: h.investorId?.classification || 'accredited',
      walletAddress: h.walletAddress,
      tokenBalance: h.tokenBalance,
      totalInvestedUsd: h.totalInvestedUsd,
      averagePurchasePrice: h.averagePurchasePrice,
      lockedUntil: h.lockedUntil,
      ownershipPercentage: totalTokensHeld > 0 ? Number(((h.tokenBalance / totalTokensHeld) * 100).toFixed(2)) : 0,
    }));

    return {
      assetId,
      totalHolders: holdings.length,
      totalTokensHeld,
      capTable,
    };
  }

  /**
   * Retrieves investor portfolio holdings
   */
  static async getInvestorHoldings(investorId) {
    const holdings = await Holding.find({ investorId, tokenBalance: { $gt: 0 } })
      .populate({
        path: 'assetId',
        select: 'assetName assetSymbol propertyType location financials dueDiligence tokenization',
      })
      .populate('offeringId', 'offeringName tokenPriceUsd')
      .sort({ createdAt: -1 });

    const totalPortfolioValueUsd = holdings.reduce(
      (sum, h) => sum + h.tokenBalance * (h.averagePurchasePrice || 100),
      0
    );

    return {
      investorId,
      totalHoldingsCount: holdings.length,
      totalPortfolioValueUsd,
      holdings,
    };
  }
}

module.exports = { OfferingService };
