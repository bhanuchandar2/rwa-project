const express = require('express');
const { AuditController } = require('../controllers/audit.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/rbac.middleware');

const reportsRouter = express.Router();
const REPORT_ROLES = ['auditor', 'compliance_officer', 'legal_officer', 'admin'];

reportsRouter.get(
  '/audit-pack/:assetId',
  authenticate,
  authorizeRoles(...REPORT_ROLES),
  AuditController.exportAuditPack
);

module.exports = { reportsRouter };
