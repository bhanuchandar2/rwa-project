const express = require('express');
const { KycController } = require('../controllers/kyc.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/rbac.middleware');
const { upload } = require('../utils/fileUpload');

const kycRouter = express.Router();
const complianceRouter = express.Router();

// Investor KYC Submission & Status Routes
kycRouter.get('/my-record', authenticate, KycController.getMyRecord);

kycRouter.post(
  '/submit',
  authenticate,
  upload.any(), // accepts document uploads (e.g. passport, proofOfAddress, accreditation)
  KycController.submit
);

// Compliance Console Routes (Task 2.3)
complianceRouter.get(
  '/kyc-queue',
  authenticate,
  authorizeRoles('compliance_officer', 'admin'),
  KycController.getQueue
);

complianceRouter.post(
  '/kyc-review/:id',
  authenticate,
  authorizeRoles('compliance_officer', 'admin'),
  KycController.review
);

module.exports = {
  kycRouter,
  complianceRouter,
};
