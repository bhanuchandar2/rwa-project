const { AuditService } = require('../services/audit.service');
const { ReportsService } = require('../services/reports.service');

class AuditController {
  /**
   * GET /api/v1/audit/logs
   * Roles: auditor, compliance_officer, legal_officer, admin
   */
  static async getLogs(req, res) {
    try {
      const { category, action, assetId, entityType, search, limit, page } = req.query;
      const result = await AuditService.getLogs({
        category,
        action,
        assetId,
        entityType,
        search,
        limit,
        page,
      });

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'AUDIT_LOGS_FETCH_FAILED',
          message: error.message || 'Failed to fetch audit logs.',
        },
      });
    }
  }

  /**
   * GET /api/v1/audit/verify
   * Roles: auditor, compliance_officer, legal_officer, admin
   */
  static async verifyChain(_req, res) {
    try {
      const result = await AuditService.verifyChain();
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'AUDIT_VERIFY_FAILED',
          message: error.message || 'Failed to verify audit log chain integrity.',
        },
      });
    }
  }

  /**
   * GET /api/v1/audit/documents
   * Lists hashed documents across Asset Vault
   */
  static async getDocumentVault(_req, res) {
    try {
      const docs = await AuditService.getDocumentVault();
      return res.status(200).json({
        success: true,
        count: docs.length,
        data: docs,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'DOCUMENT_VAULT_FETCH_FAILED',
          message: error.message || 'Failed to fetch document vault.',
        },
      });
    }
  }

  /**
   * GET /api/v1/audit/verify-hash/:hash
   * Verifies a SHA-256 fingerprint against stored Asset & KYC documents
   */
  static async verifyHash(req, res) {
    try {
      const result = await AuditService.verifyDocumentHash(req.params.hash);
      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'HASH_VERIFY_FAILED',
          message: error.message || 'Failed to verify document hash.',
        },
      });
    }
  }

  /**
   * GET /api/v1/reports/audit-pack/:assetId
   * Downloads a compiled ZIP Audit Evidence Pack for an asset
   */
  static async exportAuditPack(req, res) {
    try {
      const { assetId } = req.params;
      const { filename, buffer } = await ReportsService.generateAssetAuditPack(assetId);

      await AuditService.log({
        action: 'AUDIT_EVIDENCE_PACK_EXPORTED',
        category: 'report',
        actorId: req.user?.id,
        actorRole: req.user?.role,
        actorEmail: req.user?.email,
        entityType: 'Asset',
        entityId: assetId,
        assetId,
        summary: `Exported ZIP audit evidence pack (${filename})`,
        metadata: { filename, sizeBytes: buffer.length },
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', buffer.length);
      return res.status(200).send(buffer);
    } catch (error) {
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'AUDIT_PACK_EXPORT_FAILED',
          message: error.message || 'Failed to generate audit evidence pack.',
        },
      });
    }
  }
}

module.exports = { AuditController };
