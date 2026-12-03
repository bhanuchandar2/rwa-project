const express = require('express');
const { DistributionController } = require('../controllers/distribution.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/rbac.middleware');

const distributionRouter = express.Router();

// Investor Dividends History
distributionRouter.get(
  '/investor/my-dividends',
  authenticate,
  DistributionController.getMyDividends
);

// Calculation Preview (Maker Step)
distributionRouter.post(
  '/preview',
  authenticate,
  authorizeRoles('asset_manager', 'admin'),
  DistributionController.preview
);

// Create Distribution (Maker Step)
distributionRouter.post(
  '/',
  authenticate,
  authorizeRoles('asset_manager', 'admin'),
  DistributionController.create
);

// Second-Approver Check (Checker Step)
distributionRouter.post(
  '/:id/approve',
  authenticate,
  authorizeRoles('asset_manager', 'compliance_officer', 'admin'),
  DistributionController.approve
);

// List and Detail
distributionRouter.get('/', authenticate, DistributionController.list);
distributionRouter.get('/:id', authenticate, DistributionController.getById);

module.exports = { distributionRouter };
