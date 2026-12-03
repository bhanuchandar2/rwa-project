const { OfferingService } = require('../services/offering.service');
const { AuditService } = require('../services/audit.service');

class OfferingController {
  /**
   * POST /api/v1/offerings
   * Role: asset_manager, admin
   */
  static async create(req, res) {
    try {
      const offering = await OfferingService.createOffering(req.user.id, req.body);

      await AuditService.log({
        action: 'OFFERING_CREATED',
        category: 'offering',
        actorId: req.user.id,
        actorRole: req.user.role,
        actorEmail: req.user.email,
        entityType: 'Offering',
        entityId: offering._id,
        assetId: offering.assetId,
        summary: `Created offering "${offering.offeringTitle || offering._id}"`,
        metadata: { targetRaiseUsd: offering.targetRaiseUsd, tokenPriceUsd: offering.tokenPriceUsd },
      });

      res.status(201).json({
        success: true,
        message: 'Offering created successfully.',
        data: offering,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'OFFERING_CREATE_FAILED',
          message: error.message || 'Failed to create offering.',
        },
      });
    }
  }

  /**
   * GET /api/v1/offerings
   */
  static async list(req, res) {
    try {
      const offerings = await OfferingService.getOfferings(req.query);
      res.status(200).json({
        success: true,
        count: offerings.length,
        data: offerings,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'OFFERING_LIST_FAILED',
          message: error.message || 'Failed to list offerings.',
        },
      });
    }
  }

  /**
   * GET /api/v1/offerings/:id
   */
  static async getById(req, res) {
    try {
      const offering = await OfferingService.getOfferingById(req.params.id);
      res.status(200).json({
        success: true,
        data: offering,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'OFFERING_FETCH_FAILED',
          message: error.message || 'Failed to fetch offering details.',
        },
      });
    }
  }

  /**
   * PATCH /api/v1/offerings/:id/status
   * Role: asset_manager, admin
   */
  static async updateStatus(req, res) {
    try {
      const offering = await OfferingService.updateOfferingStatus(
        req.params.id,
        req.user.id,
        req.body.status
      );
      res.status(200).json({
        success: true,
        message: `Offering status updated to '${req.body.status}'.`,
        data: offering,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'OFFERING_UPDATE_FAILED',
          message: error.message || 'Failed to update offering status.',
        },
      });
    }
  }

  /**
   * POST /api/v1/offerings/:id/subscribe
   * Role: investor, admin
   */
  static async subscribe(req, res) {
    try {
      const reqContext = {
        ip: req.ip || req.headers['x-forwarded-for'] || '127.0.0.1',
        userAgent: req.headers['user-agent'] || '',
      };
      const subscription = await OfferingService.subscribeToOffering(
        req.params.id,
        req.user.id,
        req.body,
        reqContext
      );

      await AuditService.log({
        action: 'SUBSCRIPTION_SUBMITTED',
        category: 'offering',
        actorId: req.user.id,
        actorRole: req.user.role,
        actorEmail: req.user.email,
        entityType: 'Subscription',
        entityId: subscription._id,
        assetId: subscription.assetId,
        summary: `Investor subscribed for ${subscription.tokenQuantity} tokens ($${subscription.totalAmountUsd})`,
        metadata: { paymentReference: subscription.paymentReference, tokenQuantity: subscription.tokenQuantity },
      });

      res.status(201).json({
        success: true,
        message: 'Subscription created. Awaiting funds settlement.',
        data: subscription,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'SUBSCRIPTION_FAILED',
          message: error.message || 'Failed to submit investment subscription.',
        },
      });
    }
  }

  /**
   * GET /api/v1/offerings/:id/subscriptions
   * Role: asset_manager, compliance_officer, admin
   */
  static async getSubscriptions(req, res) {
    try {
      const subscriptions = await OfferingService.getSubscriptions({
        offeringId: req.params.id,
        status: req.query.status,
      });
      res.status(200).json({
        success: true,
        count: subscriptions.length,
        data: subscriptions,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'SUBSCRIPTIONS_FETCH_FAILED',
          message: error.message || 'Failed to fetch subscriptions.',
        },
      });
    }
  }

  /**
   * POST /api/v1/offerings/subscriptions/:subId/reconcile
   * Role: asset_manager, admin
   */
  static async reconcilePayment(req, res) {
    try {
      const result = await OfferingService.reconcilePayment(
        req.params.subId,
        req.user.id,
        req.body
      );

      await AuditService.log({
        action: 'PAYMENT_RECONCILED_AND_MINTED',
        category: 'offering',
        actorId: req.user.id,
        actorRole: req.user.role,
        actorEmail: req.user.email,
        entityType: 'Subscription',
        entityId: req.params.subId,
        assetId: result.subscription?.assetId || null,
        summary: `Reconciled payment and minted tokens for subscription ${req.params.subId}`,
        metadata: { txHash: result.mintTxHash || result.subscription?.mintTxHash },
      });

      res.status(200).json({
        success: true,
        message: 'Payment confirmed and tokens minted on-chain successfully.',
        data: result,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'RECONCILIATION_FAILED',
          message: error.message || 'Failed to reconcile payment and mint tokens.',
        },
      });
    }
  }

  /**
   * GET /api/v1/offerings/assets/:assetId/cap-table
   */
  static async getCapTable(req, res) {
    try {
      const capTableData = await OfferingService.getCapTable(req.params.assetId);
      res.status(200).json({
        success: true,
        data: capTableData,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'CAP_TABLE_FETCH_FAILED',
          message: error.message || 'Failed to fetch cap table.',
        },
      });
    }
  }

  /**
   * GET /api/v1/offerings/investor/my-holdings
   * Role: investor, admin
   */
  static async getMyHoldings(req, res) {
    try {
      const holdingsData = await OfferingService.getInvestorHoldings(req.user.id);
      res.status(200).json({
        success: true,
        data: holdingsData,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'HOLDINGS_FETCH_FAILED',
          message: error.message || 'Failed to fetch investor portfolio.',
        },
      });
    }
  }

  /**
   * GET /api/v1/offerings/investor/my-subscriptions
   * Role: investor, admin
   */
  static async getMySubscriptions(req, res) {
    try {
      const subscriptions = await OfferingService.getSubscriptions({
        investorId: req.user.id,
      });
      res.status(200).json({
        success: true,
        count: subscriptions.length,
        data: subscriptions,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'MY_SUBSCRIPTIONS_FETCH_FAILED',
          message: error.message || 'Failed to fetch user subscriptions.',
        },
      });
    }
  }
}

module.exports = { OfferingController };
