const { Asset } = require('../models/Asset.model');
const { Valuation } = require('../models/Valuation.model');
const { calculateFileHash } = require('../utils/fileUpload');
const { BlockchainService } = require('./blockchain.service');

class AssetService {
  /**
   * Onboards a new real estate asset in draft or submitted status (Task 3.1)
   */
  static async createAsset(managerId, data) {
    const symbol = (data.assetSymbol || '').toUpperCase().trim();

    const existing = await Asset.findOne({ assetSymbol: symbol });
    if (existing) {
      const err = new Error(`Asset with ticker symbol '${symbol}' already exists.`);
      err.statusCode = 409;
      throw err;
    }

    const asset = await Asset.create({
      assetName: data.assetName,
      assetSymbol: symbol,
      assetClass: data.assetClass || 'real_estate',
      propertyType: data.propertyType || 'commercial_office',
      description: data.description,
      managerId,
      location: data.location || {},
      specifications: data.specifications || {},
      spvDetails: data.spvDetails || {},
      financials: data.financials || { currentValuationUsd: 0 },
      dueDiligence: {
        status: data.submitNow ? 'submitted' : 'draft',
      },
    });

    return asset;
  }

  /**
   * Retrieves assets with optional filtering
   */
  static async getAssets(filters = {}) {
    const query = {};
    if (filters.status && filters.status !== 'all') {
      query['dueDiligence.status'] = filters.status;
    }
    if (filters.propertyType && filters.propertyType !== 'all') {
      query.propertyType = filters.propertyType;
    }
    if (filters.managerId) {
      query.managerId = filters.managerId;
    }

    const assets = await Asset.find(query)
      .populate('managerId', 'fullName email')
      .populate('dueDiligence.legalOfficerId', 'fullName email')
      .sort({ createdAt: -1 });

    return assets;
  }

  /**
   * Retrieves single asset detail by ID
   */
  static async getAssetById(assetId) {
    const asset = await Asset.findById(assetId)
      .populate('managerId', 'fullName email')
      .populate('dueDiligence.legalOfficerId', 'fullName email')
      .populate('documents.uploadedBy', 'fullName email');

    if (!asset) {
      const err = new Error('Asset not found.');
      err.statusCode = 404;
      throw err;
    }

    // Attach latest approved valuation if exists
    const latestValuation = await Valuation.findOne({
      assetId,
      status: 'approved',
    })
      .sort({ valuationDate: -1 })
      .populate('submittedBy', 'fullName email')
      .populate('approvedBy', 'fullName email');

    return {
      asset,
      latestApprovedValuation: latestValuation,
    };
  }

  /**
   * Uploads and cryptographically hashes an asset due diligence document (Task 3.2)
   */
  static async uploadDocument(assetId, userId, file, docType, title) {
    const asset = await Asset.findById(assetId);
    if (!asset) {
      const err = new Error('Asset not found.');
      err.statusCode = 404;
      throw err;
    }

    const sha256Hash = calculateFileHash(file.path);

    const docObj = {
      docType,
      title: title || file.originalname,
      fileName: file.filename,
      originalName: file.originalname,
      mimeType: file.mimetype,
      fileSize: file.size,
      filePath: file.path,
      sha256Hash,
      uploadedBy: userId,
      uploadedAt: new Date(),
      isVerifiedByLegal: false,
    };

    asset.documents.push(docObj);
    await asset.save();

    return docObj;
  }

  /**
   * Submits asset to legal review queue
   */
  static async submitForReview(assetId, managerId) {
    const asset = await Asset.findOne({ _id: assetId, managerId });
    if (!asset) {
      const err = new Error('Asset not found or not owned by requesting manager.');
      err.statusCode = 404;
      throw err;
    }

    asset.dueDiligence.status = 'submitted';
    await asset.save();
    return asset;
  }

  /**
   * Legal Officer Due Diligence Checklist Review (Task 3.3)
   */
  static async legalReview(assetId, legalOfficerId, { checklist = {}, decision, notes }) {
    const asset = await Asset.findById(assetId);
    if (!asset) {
      const err = new Error('Asset not found.');
      err.statusCode = 404;
      throw err;
    }

    // Update checklist flags
    asset.dueDiligence.checklist = {
      ...asset.dueDiligence.checklist,
      ...checklist,
    };

    asset.dueDiligence.legalOfficerId = legalOfficerId;
    asset.dueDiligence.reviewedAt = new Date();
    asset.dueDiligence.legalNotes = notes || '';

    if (decision === 'approved') {
      // Mandatory checks check: Title deed and SPV must be verified to approve
      const cl = asset.dueDiligence.checklist;
      if (!cl.titleDeedVerified || !cl.spvStructureVerified) {
        const err = new Error('Cannot approve asset: Mandatory Title Deed and SPV Structure checklist items must be verified first.');
        err.statusCode = 400;
        throw err;
      }

      asset.dueDiligence.status = 'approved';
      asset.dueDiligence.approvedForTokenization = true;

      // Mark all uploaded documents as verified by legal
      asset.documents.forEach((d) => {
        d.isVerifiedByLegal = true;
        d.verifiedAt = new Date();
      });
    } else if (decision === 'rejected') {
      if (!notes) {
        const err = new Error('Detailed reason notes are mandatory when rejecting due diligence.');
        err.statusCode = 400;
        throw err;
      }
      asset.dueDiligence.status = 'rejected';
      asset.dueDiligence.approvedForTokenization = false;
    } else if (decision === 'action_required') {
      asset.dueDiligence.status = 'in_due_diligence';
      asset.dueDiligence.approvedForTokenization = false;
    } else {
      const err = new Error("Decision must be 'approved', 'rejected', or 'action_required'.");
      err.statusCode = 400;
      throw err;
    }

    await asset.save();
    return asset;
  }

  /**
   * Submits property valuation appraisal (Task 3.4 Maker-Checker)
   */
  static async submitValuation(assetId, userId, data) {
    const asset = await Asset.findById(assetId);
    if (!asset) {
      const err = new Error('Asset not found.');
      err.statusCode = 404;
      throw err;
    }

    const valuation = await Valuation.create({
      assetId,
      appraisedValueUsd: data.appraisedValueUsd,
      valuationDate: data.valuationDate || new Date(),
      valuationMethod: data.valuationMethod || 'income_capitalization',
      appraiserFirm: data.appraiserFirm,
      appraiserLicense: data.appraiserLicense || '',
      reportFileName: data.reportFileName || '',
      reportSha256: data.reportSha256 || '',
      notes: data.notes || '',
      submittedBy: userId,
      status: 'pending_approval',
    });

    return valuation;
  }

  /**
   * Approves property valuation (Second Approver / Checker step)
   */
  static async approveValuation(valuationId, approverId, { decision, notes }) {
    const valuation = await Valuation.findById(valuationId);
    if (!valuation) {
      const err = new Error('Valuation record not found.');
      err.statusCode = 404;
      throw err;
    }

    // Strict Maker-Checker constraint: Approver must be different user from submitter
    if (valuation.submittedBy.toString() === approverId.toString()) {
      const err = new Error('Maker-Checker Violation: The approver cannot be the same user who submitted the appraisal.');
      err.statusCode = 403;
      throw err;
    }

    valuation.approvedBy = approverId;
    valuation.approvedAt = new Date();
    valuation.approvalNotes = notes || '';
    valuation.status = decision === 'approved' ? 'approved' : 'rejected';

    await valuation.save();

    // If approved, update Asset's official currentValuationUsd
    if (decision === 'approved') {
      await Asset.findByIdAndUpdate(valuation.assetId, {
        'financials.currentValuationUsd': valuation.appraisedValueUsd,
      });
    }

    return valuation;
  }

  /**
   * Retrieves valuation history for an asset
   */
  static async getValuations(assetId) {
    return Valuation.find({ assetId })
      .populate('submittedBy', 'fullName email')
      .populate('approvedBy', 'fullName email')
      .sort({ valuationDate: -1 });
  }

  /**
   * Tokenizes an approved asset by deploying smart contracts on-chain (Milestone 4)
   */
  static async tokenizeAsset(assetId, managerId, options = {}) {
    const asset = await Asset.findById(assetId);
    if (!asset) {
      const err = new Error('Asset not found.');
      err.statusCode = 404;
      throw err;
    }

    // Verify Asset has passed legal due diligence approval
    const isApproved =
      asset.dueDiligence?.status === 'approved' ||
      asset.dueDiligence?.approvedForTokenization === true;

    if (!isApproved) {
      const err = new Error(
        'Asset cannot be tokenized: Legal Due Diligence must be approved before deploying smart contracts.'
      );
      err.statusCode = 400;
      throw err;
    }

    if (asset.tokenization?.isTokenized) {
      const err = new Error(
        `Asset is already tokenized at contract address: ${asset.tokenization.tokenAddress}`
      );
      err.statusCode = 409;
      throw err;
    }

    // Deploy Smart Contract Suite via Blockchain Service
    const deployment = await BlockchainService.deployAssetTokenSuite(asset, options);

    // Update Asset State in MongoDB
    asset.dueDiligence.status = 'tokenized';
    asset.tokenization = {
      isTokenized: true,
      tokenName: deployment.tokenName,
      tokenSymbol: deployment.tokenSymbol,
      tokenAddress: deployment.tokenAddress,
      complianceAddress: deployment.complianceAddress,
      registryAddress: deployment.registryAddress,
      factoryAddress: deployment.factoryAddress,
      deploymentTxHash: deployment.deploymentTxHash,
      chainId: deployment.chainId,
      networkName: deployment.networkName,
      initialSupply: deployment.initialSupply,
      maxHolders: deployment.maxHolders,
      lockupPeriodSeconds: deployment.lockupPeriodSeconds,
      tokenizedAt: new Date(),
    };

    await asset.save();

    return {
      asset,
      deployment,
    };
  }

  /**
   * Retrieves on-chain and database token details for an asset
   */
  static async getTokenDetails(assetId) {
    const asset = await Asset.findById(assetId);
    if (!asset) {
      const err = new Error('Asset not found.');
      err.statusCode = 404;
      throw err;
    }

    if (!asset.tokenization?.isTokenized) {
      return {
        isTokenized: false,
        message: 'Asset has not been tokenized yet.',
      };
    }

    const onChain = await BlockchainService.getTokenDetails(asset.tokenization.tokenAddress);

    return {
      isTokenized: true,
      tokenization: asset.tokenization,
      onChain,
    };
  }

  /**
   * Mints tokens to an investor's verified wallet address
   */
  static async mintTokens(assetId, managerId, { recipientWallet, amount }) {
    const asset = await Asset.findById(assetId);
    if (!asset) {
      const err = new Error('Asset not found.');
      err.statusCode = 404;
      throw err;
    }

    if (!asset.tokenization?.isTokenized || !asset.tokenization.tokenAddress) {
      const err = new Error('Asset is not tokenized yet.');
      err.statusCode = 400;
      throw err;
    }

    if (!recipientWallet || !amount || Number(amount) <= 0) {
      const err = new Error('Recipient wallet address and positive amount are required.');
      err.statusCode = 400;
      throw err;
    }

    const mintResult = await BlockchainService.mintTokens(
      asset.tokenization.tokenAddress,
      recipientWallet,
      amount
    );

    return mintResult;
  }

  /**
   * Registers investor identity claim in asset's Identity Registry
   */
  static async registerIdentity(assetId, officerId, { walletAddress, countryCode, classification }) {
    const asset = await Asset.findById(assetId);
    if (!asset) {
      const err = new Error('Asset not found.');
      err.statusCode = 404;
      throw err;
    }

    if (!asset.tokenization?.isTokenized || !asset.tokenization.registryAddress) {
      const err = new Error('Asset token suite (IdentityRegistry) is not deployed yet.');
      err.statusCode = 400;
      throw err;
    }

    const result = await BlockchainService.registerInvestorIdentity(
      asset.tokenization.registryAddress,
      walletAddress,
      countryCode || 840,
      classification || 2
    );

    return result;
  }
}

module.exports = { AssetService };
