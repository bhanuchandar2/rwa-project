const express = require('express');
const { AuditController } = require('../controllers/audit.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/rbac.middleware');

const auditRouter = express.Router();
const AUDIT_ROLES = ['auditor', 'compliance_officer', 'legal_officer', 'admin'];

auditRouter.get('/logs', authenticate, authorizeRoles(...AUDIT_ROLES), AuditController.getLogs);
auditRouter.get('/verify', authenticate, authorizeRoles(...AUDIT_ROLES), AuditController.verifyChain);
auditRouter.get('/documents', authenticate, authorizeRoles(...AUDIT_ROLES), AuditController.getDocumentVault);
auditRouter.get('/verify-hash/:hash', authenticate, authorizeRoles(...AUDIT_ROLES), AuditController.verifyHash);

module.exports = { auditRouter };
