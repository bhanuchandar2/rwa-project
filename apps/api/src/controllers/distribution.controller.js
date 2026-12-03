const { DistributionService } = require('../services/distribution.service');
const { AuditService } = require('../services/audit.service');

class DistributionController {
  /**
   * POST /api/v1/distributions/preview
   * Role: asset_manager, admin
   */
  static async preview(req, res) {
    try {
      const { assetId, ...data } = req.body;
      const previewData = await DistributionService.previewCalculation(assetId, data);
      res.status(200).json({
        success: true,
        message: 'Distribution calculation preview generated.',
        data: previewData,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'PREVIEW_CALCULATION_FAILED',
          message: error.message || 'Failed to preview dividend calculation.',
        },
      });
    }
  }

  /**
   * POST /api/v1/distributions
   * Role: asset_manager, admin
   */
  static async create(req, res) {
    try {
      const { assetId, ...data } = req.body;
      const distribution = await DistributionService.createDistribution(req.user.id, assetId, data);

      await AuditService.log({
        action: 'DISTRIBUTION_CREATED',
        category: 'distribution',
        actorId: req.user.id,
        actorRole: req.user.role,
        actorEmail: req.user.email,
        entityType: 'Distribution',
        entityId: distribution._id,
        assetId,
        summary: `Created distribution for ${distribution.periodLabel || 'period'} ($${distribution.netDistributableIncomeUsd})`,
        metadata: {
          netDistributableIncomeUsd: distribution.netDistributableIncomeUsd,
          totalHolders: distribution.totalHoldersCount,
        },
      });

      res.status(201).json({
        success: true,
        message: 'Distribution created and submitted for second-approver check.',
        data: distribution,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'DISTRIBUTION_CREATE_FAILED',
          message: error.message || 'Failed to create distribution.',
        },
      });
    }
  }

  /**
   * GET /api/v1/distributions
   */
  static async list(req, res) {
    try {
      const distributions = await DistributionService.getDistributions(req.query);
      res.status(200).json({
        success: true,
        count: distributions.length,
        data: distributions,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'DISTRIBUTION_LIST_FAILED',
          message: error.message || 'Failed to list distributions.',
        },
      });
    }
  }

  /**
   * GET /api/v1/distributions/:id
   */
  static async getById(req, res) {
    try {
      const distribution = await DistributionService.getDistributionById(req.params.id);
      res.status(200).json({
        success: true,
        data: distribution,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'DISTRIBUTION_FETCH_FAILED',
          message: error.message || 'Failed to fetch distribution details.',
        },
      });
    }
  }

  /**
   * POST /api/v1/distributions/:id/approve
   * Role: asset_manager, compliance_officer, admin (Maker-Checker)
   */
  static async approve(req, res) {
    try {
      const { decision, notes } = req.body;
      const distribution = await DistributionService.approveDistribution(
        req.params.id,
        req.user.id,
        { decision, notes }
      );

      await AuditService.log({
        action: `DISTRIBUTION_${(decision || 'APPROVED').toUpperCase()}`,
        category: 'distribution',
        actorId: req.user.id,
        actorRole: req.user.role,
        actorEmail: req.user.email,
        entityType: 'Distribution',
        entityId: req.params.id,
        assetId: distribution.assetId?._id || distribution.assetId || null,
        summary: `Second approver marked distribution ${req.params.id} as ${decision}`,
        metadata: { decision, status: distribution.status },
      });

      res.status(200).json({
        success: true,
        message: `Distribution has been ${decision} and processed.`,
        data: distribution,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'DISTRIBUTION_APPROVE_FAILED',
          message: error.message || 'Failed to approve distribution.',
        },
      });
    }
  }

  /**
   * GET /api/v1/distributions/investor/my-dividends
   * Role: investor, admin
   */
  static async getMyDividends(req, res) {
    try {
      const dividendData = await DistributionService.getInvestorDividends(req.user.id);
      res.status(200).json({
        success: true,
        data: dividendData,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'DIVIDENDS_FETCH_FAILED',
          message: error.message || 'Failed to fetch investor dividends.',
        },
      });
    }
  }
}

module.exports = { DistributionController };
