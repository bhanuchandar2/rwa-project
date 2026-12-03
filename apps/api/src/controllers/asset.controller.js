const { AssetService } = require('../services/asset.service');
const { AuditService } = require('../services/audit.service');

class AssetController {
  /**
   * POST /api/v1/assets
   * Role: asset_manager, admin
   */
  static async create(req, res) {
    try {
      const managerId = req.user.id;
      const asset = await AssetService.createAsset(managerId, req.body);

      await AuditService.log({
        action: 'ASSET_CREATED',
        category: 'asset',
        actorId: managerId,
        actorRole: req.user.role,
        actorEmail: req.user.email,
        entityType: 'Asset',
        entityId: asset._id,
        assetId: asset._id,
        summary: `Onboarded asset ${asset.assetName} (${asset.assetSymbol})`,
        metadata: { assetSymbol: asset.assetSymbol, propertyType: asset.propertyType },
      });

      res.status(201).json({
        success: true,
        message: 'Asset successfully onboarded.',
        data: asset,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'ASSET_CREATE_FAILED',
          message: error.message || 'Failed to create asset.',
        },
      });
    }
  }

  /**
   * GET /api/v1/assets
   */
  static async list(req, res) {
    try {
      const { status, propertyType, managerId } = req.query;
      const assets = await AssetService.getAssets({ status, propertyType, managerId });
      res.status(200).json({
        success: true,
        count: assets.length,
        data: assets,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'ASSET_LIST_FAILED',
          message: error.message || 'Failed to list assets.',
        },
      });
    }
  }

  /**
   * GET /api/v1/assets/:id
   */
  static async getById(req, res) {
    try {
      const assetData = await AssetService.getAssetById(req.params.id);
      res.status(200).json({
        success: true,
        data: assetData,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'ASSET_FETCH_FAILED',
          message: error.message || 'Failed to fetch asset details.',
        },
      });
    }
  }

  /**
   * POST /api/v1/assets/:id/documents
   * Role: asset_manager, admin
   */
  static async uploadDoc(req, res) {
    try {
      const { id } = req.params;
      const { docType, title } = req.body;
      const file = req.file;

      if (!file) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'NO_FILE',
            message: 'No document file was uploaded.',
          },
        });
      }

      const doc = await AssetService.uploadDocument(id, req.user.id, file, docType, title);

      await AuditService.log({
        action: 'ASSET_DOCUMENT_UPLOADED',
        category: 'asset',
        actorId: req.user.id,
        actorRole: req.user.role,
        actorEmail: req.user.email,
        entityType: 'AssetDocument',
        entityId: doc._id,
        assetId: id,
        summary: `Uploaded ${docType || 'document'} "${doc.originalName}" (SHA-256 anchored)`,
        metadata: { docType: doc.docType, sha256Hash: doc.sha256Hash, fileSize: doc.fileSize },
      });

      res.status(200).json({
        success: true,
        message: 'Document uploaded and hashed with SHA-256.',
        data: doc,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'DOC_UPLOAD_FAILED',
          message: error.message || 'Failed to upload document.',
        },
      });
    }
  }

  /**
   * POST /api/v1/assets/:id/submit
   */
  static async submitReview(req, res) {
    try {
      const asset = await AssetService.submitForReview(req.params.id, req.user.id);
      res.status(200).json({
        success: true,
        message: 'Asset submitted for Legal Due Diligence review.',
        data: asset,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'SUBMIT_FAILED',
          message: error.message || 'Failed to submit asset for review.',
        },
      });
    }
  }

  /**
   * GET /api/v1/legal/reviews
   * Role: legal_officer, admin
   */
  static async getLegalReviews(req, res) {
    try {
      const assets = await AssetService.getAssets({ status: req.query.status || 'submitted' });
      res.status(200).json({
        success: true,
        count: assets.length,
        data: assets,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'LEGAL_QUEUE_FAILED',
          message: error.message || 'Failed to fetch legal queue.',
        },
      });
    }
  }

  /**
   * POST /api/v1/legal/reviews/:id/decision
   * Role: legal_officer, admin
   */
  static async legalDecision(req, res) {
    try {
      const { checklist, decision, notes } = req.body;
      const asset = await AssetService.legalReview(req.params.id, req.user.id, {
        checklist,
        decision,
        notes,
      });

      await AuditService.log({
        action: `LEGAL_REVIEW_${(decision || '').toUpperCase()}`,
        category: 'legal',
        actorId: req.user.id,
        actorRole: req.user.role,
        actorEmail: req.user.email,
        entityType: 'Asset',
        entityId: req.params.id,
        assetId: req.params.id,
        summary: `Legal officer marked asset ${asset.assetName} due diligence as ${decision}`,
        metadata: { decision, approvedForTokenization: asset.dueDiligence?.approvedForTokenization },
      });

      res.status(200).json({
        success: true,
        message: `Asset due diligence marked as ${decision}.`,
        data: asset,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'DECISION_FAILED',
          message: error.message || 'Failed to record legal review decision.',
        },
      });
    }
  }

  /**
   * POST /api/v1/assets/:id/valuations
   * Role: asset_manager, admin
   */
  static async submitValuation(req, res) {
    try {
      const valuation = await AssetService.submitValuation(req.params.id, req.user.id, req.body);
      res.status(201).json({
        success: true,
        message: 'Valuation submitted for approval.',
        data: valuation,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'VALUATION_SUBMIT_FAILED',
          message: error.message || 'Failed to submit valuation.',
        },
      });
    }
  }

  /**
   * POST /api/v1/assets/:id/valuations/:valId/approve
   * Role: asset_manager, compliance_officer, admin
   */
  static async approveValuation(req, res) {
    try {
      const { decision, notes } = req.body;
      const valuation = await AssetService.approveValuation(
        req.params.valId,
        req.user.id,
        { decision, notes }
      );

      await AuditService.log({
        action: `VALUATION_${(decision || '').toUpperCase()}`,
        category: 'valuation',
        actorId: req.user.id,
        actorRole: req.user.role,
        actorEmail: req.user.email,
        entityType: 'Valuation',
        entityId: req.params.valId,
        assetId: req.params.id,
        summary: `Second approver marked valuation ${req.params.valId} as ${decision}`,
        metadata: { decision, appraisedValueUsd: valuation.appraisedValueUsd },
      });

      res.status(200).json({
        success: true,
        message: `Valuation has been ${decision}.`,
        data: valuation,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'VALUATION_APPROVE_FAILED',
          message: error.message || 'Failed to approve valuation.',
        },
      });
    }
  }

  /**
   * GET /api/v1/assets/:id/valuations
   */
  static async getValuations(req, res) {
    try {
      const history = await AssetService.getValuations(req.params.id);
      res.status(200).json({
        success: true,
        data: history,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'VALUATION_LIST_FAILED',
          message: error.message || 'Failed to get valuations.',
        },
      });
    }
  }

  /**
   * POST /api/v1/assets/:id/tokenize
   * Role: asset_manager, admin
   */
  static async tokenize(req, res) {
    try {
      const result = await AssetService.tokenizeAsset(req.params.id, req.user.id, req.body);

      await AuditService.log({
        action: 'ASSET_TOKENIZED',
        category: 'tokenization',
        actorId: req.user.id,
        actorRole: req.user.role,
        actorEmail: req.user.email,
        entityType: 'Asset',
        entityId: req.params.id,
        assetId: req.params.id,
        summary: `Tokenized asset on-chain (${result.tokenAddress})`,
        metadata: {
          tokenAddress: result.tokenAddress,
          complianceAddress: result.complianceAddress,
          registryAddress: result.registryAddress,
          txHash: result.deployTxHash,
        },
      });

      res.status(200).json({
        success: true,
        message: 'Asset successfully tokenized on-chain.',
        data: result,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'TOKENIZE_FAILED',
          message: error.message || 'Failed to tokenize asset.',
        },
      });
    }
  }

  /**
   * GET /api/v1/assets/:id/token
   */
  static async getTokenDetails(req, res) {
    try {
      const details = await AssetService.getTokenDetails(req.params.id);
      res.status(200).json({
        success: true,
        data: details,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'TOKEN_DETAILS_FAILED',
          message: error.message || 'Failed to fetch token details.',
        },
      });
    }
  }

  /**
   * POST /api/v1/assets/:id/mint
   * Role: asset_manager, admin
   */
  static async mintTokens(req, res) {
    try {
      const result = await AssetService.mintTokens(req.params.id, req.user.id, req.body);

      await AuditService.log({
        action: 'TOKENS_MINTED',
        category: 'tokenization',
        actorId: req.user.id,
        actorRole: req.user.role,
        actorEmail: req.user.email,
        entityType: 'Asset',
        entityId: req.params.id,
        assetId: req.params.id,
        summary: `Minted ${req.body.amount} tokens to ${req.body.recipientWallet}`,
        metadata: { recipientWallet: req.body.recipientWallet, amount: req.body.amount, txHash: result.txHash },
      });

      res.status(200).json({
        success: true,
        message: 'Tokens minted successfully.',
        data: result,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'MINT_FAILED',
          message: error.message || 'Failed to mint tokens.',
        },
      });
    }
  }

  /**
   * POST /api/v1/assets/:id/register-identity
   * Role: compliance_officer, admin
   */
  static async registerIdentity(req, res) {
    try {
      const result = await AssetService.registerIdentity(req.params.id, req.user.id, req.body);

      await AuditService.log({
        action: 'ONCHAIN_IDENTITY_REGISTERED',
        category: 'tokenization',
        actorId: req.user.id,
        actorRole: req.user.role,
        actorEmail: req.user.email,
        entityType: 'Asset',
        entityId: req.params.id,
        assetId: req.params.id,
        summary: `Registered wallet ${req.body.walletAddress} in on-chain IdentityRegistry`,
        metadata: { walletAddress: req.body.walletAddress, countryCode: req.body.countryCode, txHash: result.txHash },
      });

      res.status(200).json({
        success: true,
        message: 'Investor identity verified on-chain in IdentityRegistry.',
        data: result,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'REGISTER_IDENTITY_FAILED',
          message: error.message || 'Failed to register identity on-chain.',
        },
      });
    }
  }
}

module.exports = { AssetController };
