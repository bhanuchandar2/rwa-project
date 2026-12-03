const express = require('express');
const { BlockchainController } = require('../controllers/blockchain.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/rbac.middleware');

const blockchainRouter = express.Router();

// Public node status / network connectivity info
blockchainRouter.get('/status', authenticate, BlockchainController.getStatus);

// On-chain audit trail / event stream
blockchainRouter.get('/events', authenticate, BlockchainController.getEvents);

// Regulatory wallet freeze / unfreeze
blockchainRouter.post(
  '/freeze',
  authenticate,
  authorizeRoles('compliance_officer', 'admin'),
  BlockchainController.freezeWallet
);

// Emergency circuit breaker pause / unpause
blockchainRouter.post(
  '/pause',
  authenticate,
  authorizeRoles('compliance_officer', 'admin'),
  BlockchainController.setTokenPaused
);

// Legal recovery / court order forced transfer
blockchainRouter.post(
  '/forced-transfer',
  authenticate,
  authorizeRoles('compliance_officer', 'legal_officer', 'admin'),
  BlockchainController.forcedTransfer
);

module.exports = { blockchainRouter };
