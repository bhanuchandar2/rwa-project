const express = require('express');
const { AssetController } = require('../controllers/asset.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/rbac.middleware');
const { upload } = require('../utils/fileUpload');

const assetRouter = express.Router();
const legalRouter = express.Router();

// Asset Management Routes
assetRouter.get('/', AssetController.list);
assetRouter.get('/:id', AssetController.getById);

assetRouter.post(
  '/',
  authenticate,
  authorizeRoles('asset_manager', 'admin'),
  AssetController.create
);

assetRouter.post(
  '/:id/documents',
  authenticate,
  authorizeRoles('asset_manager', 'admin'),
  upload.single('document'),
  AssetController.uploadDoc
);

assetRouter.post(
  '/:id/submit',
  authenticate,
  authorizeRoles('asset_manager', 'admin'),
  AssetController.submitReview
);

// Maker-Checker Valuation Endpoints (Task 3.4)
assetRouter.post(
  '/:id/valuations',
  authenticate,
  authorizeRoles('asset_manager', 'admin'),
  AssetController.submitValuation
);

assetRouter.post(
  '/:id/valuations/:valId/approve',
  authenticate,
  authorizeRoles('asset_manager', 'compliance_officer', 'admin'),
  AssetController.approveValuation
);

assetRouter.get('/:id/valuations', AssetController.getValuations);

// Blockchain & Tokenization Endpoints (Milestone 4)
assetRouter.post(
  '/:id/tokenize',
  authenticate,
  authorizeRoles('asset_manager', 'admin'),
  AssetController.tokenize
);

assetRouter.get('/:id/token', AssetController.getTokenDetails);

assetRouter.post(
  '/:id/mint',
  authenticate,
  authorizeRoles('asset_manager', 'admin'),
  AssetController.mintTokens
);

assetRouter.post(
  '/:id/register-identity',
  authenticate,
  authorizeRoles('compliance_officer', 'admin'),
  AssetController.registerIdentity
);

// Legal Review Routes (Task 3.3)
legalRouter.get(
  '/reviews',
  authenticate,
  authorizeRoles('legal_officer', 'admin'),
  AssetController.getLegalReviews
);

legalRouter.post(
  '/reviews/:id/decision',
  authenticate,
  authorizeRoles('legal_officer', 'admin'),
  AssetController.legalDecision
);

module.exports = {
  assetRouter,
  legalRouter,
};
