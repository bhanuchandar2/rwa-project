const express = require('express');
const { TransferService } = require('../services/transfer.service');
const { AuditService } = require('../services/audit.service');
const { authenticate } = require('../middleware/auth.middleware');

const transferRouter = express.Router();

/**
 * POST /api/v1/transfers/precheck
 * Compliance Transfer Rule Pre-Check Engine (Tasks 5.1 & 5.2)
 */
transferRouter.post('/precheck', authenticate, async (req, res) => {
  try {
    const result = await TransferService.precheckTransfer(req.body);

    await AuditService.log({
      action: result.allowed ? 'TRANSFER_PRECHECK_PASSED' : 'TRANSFER_PRECHECK_BLOCKED',
      category: 'transfer',
      actorId: req.user?.id,
      actorRole: req.user?.role,
      actorEmail: req.user?.email,
      entityType: 'Asset',
      entityId: req.body?.assetId,
      assetId: req.body?.assetId || null,
      summary: `Transfer pre-check evaluated (${result.reasonCode})`,
      metadata: {
        allowed: result.allowed,
        reasonCode: result.reasonCode,
        fromWallet: req.body?.fromWallet,
        toWallet: req.body?.toWallet,
        tokenQuantity: req.body?.tokenQuantity,
      },
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({
      success: false,
      error: {
        code: error.code || 'PRECHECK_FAILED',
        message: error.message || 'Failed to evaluate transfer compliance rules.',
      },
    });
  }
});

module.exports = { transferRouter };
