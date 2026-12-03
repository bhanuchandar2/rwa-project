const { KycService } = require('../services/kyc.service');
const { AuditService } = require('../services/audit.service');

class KycController {
  /**
   * POST /api/v1/kyc/submit
   */
  static async submit(req, res) {
    try {
      const userId = req.user.id;
      const files = req.files || [];
      const record = await KycService.submitKyc(userId, req.body, files);

      await AuditService.log({
        action: 'KYC_SUBMITTED',
        category: 'kyc',
        actorId: userId,
        actorRole: req.user.role,
        actorEmail: req.user.email,
        entityType: 'KycRecord',
        entityId: record._id,
        summary: `Investor submitted KYC verification (${record.status}, risk: ${record.riskScore})`,
        metadata: { status: record.status, riskScore: record.riskScore, docCount: files.length },
      });

      res.status(200).json({
        success: true,
        message: 'KYC submission received and automated verification performed.',
        data: record,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'KYC_SUBMIT_FAILED',
          message: error.message || 'Failed to process KYC submission.',
        },
      });
    }
  }

  /**
   * GET /api/v1/kyc/my-record
   */
  static async getMyRecord(req, res) {
    try {
      const userId = req.user.id;
      const record = await KycService.getMyKycRecord(userId);

      res.status(200).json({
        success: true,
        data: record,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'KYC_FETCH_FAILED',
          message: error.message || 'Failed to fetch KYC record.',
        },
      });
    }
  }

  /**
   * GET /api/v1/compliance/kyc-queue
   * Role: compliance_officer, admin
   */
  static async getQueue(req, res) {
    try {
      const { status, riskScore } = req.query;
      const records = await KycService.getComplianceQueue({ status, riskScore });

      res.status(200).json({
        success: true,
        count: records.length,
        data: records,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'QUEUE_FETCH_FAILED',
          message: error.message || 'Failed to fetch compliance queue.',
        },
      });
    }
  }

  /**
   * POST /api/v1/compliance/kyc-review/:id
   * Role: compliance_officer, admin
   */
  static async review(req, res) {
    try {
      const reviewerId = req.user.id;
      const kycId = req.params.id;
      const { decision, decisionNotes, reasonCodes } = req.body;

      const record = await KycService.reviewKyc(kycId, reviewerId, {
        decision,
        decisionNotes,
        reasonCodes,
      });

      await AuditService.log({
        action: `KYC_${(decision || '').toUpperCase()}`,
        category: 'kyc',
        actorId: reviewerId,
        actorRole: req.user.role,
        actorEmail: req.user.email,
        entityType: 'KycRecord',
        entityId: kycId,
        summary: `Compliance officer marked KYC application ${kycId} as ${decision}`,
        metadata: { decision, decisionNotes: decisionNotes || '' },
      });

      res.status(200).json({
        success: true,
        message: `KYC application marked as ${decision}.`,
        data: record,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'REVIEW_FAILED',
          message: error.message || 'Failed to submit review decision.',
        },
      });
    }
  }
}

module.exports = { KycController };
