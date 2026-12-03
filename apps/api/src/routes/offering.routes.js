const express = require('express');
const { OfferingController } = require('../controllers/offering.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/rbac.middleware');

const offeringRouter = express.Router();

// Public & Investor Offering Discovery
offeringRouter.get('/', OfferingController.list);
offeringRouter.get('/investor/my-holdings', authenticate, OfferingController.getMyHoldings);
offeringRouter.get('/investor/my-subscriptions', authenticate, OfferingController.getMySubscriptions);
offeringRouter.get('/assets/:assetId/cap-table', authenticate, OfferingController.getCapTable);
offeringRouter.get('/:id', OfferingController.getById);

// Asset Manager Operations
offeringRouter.post(
  '/',
  authenticate,
  authorizeRoles('asset_manager', 'admin'),
  OfferingController.create
);

offeringRouter.patch(
  '/:id/status',
  authenticate,
  authorizeRoles('asset_manager', 'admin'),
  OfferingController.updateStatus
);

offeringRouter.get(
  '/:id/subscriptions',
  authenticate,
  authorizeRoles('asset_manager', 'compliance_officer', 'admin'),
  OfferingController.getSubscriptions
);

offeringRouter.post(
  '/subscriptions/:subId/reconcile',
  authenticate,
  authorizeRoles('asset_manager', 'admin'),
  OfferingController.reconcilePayment
);

// Investor Subscription Flow
offeringRouter.post(
  '/:id/subscribe',
  authenticate,
  authorizeRoles('investor', 'admin'),
  OfferingController.subscribe
);

module.exports = { offeringRouter };
