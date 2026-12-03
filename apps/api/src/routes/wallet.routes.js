const express = require('express');
const { WalletController } = require('../controllers/wallet.controller');
const { authenticate } = require('../middleware/auth.middleware');

const walletRouter = express.Router();

walletRouter.post('/challenge', authenticate, WalletController.getChallenge);
walletRouter.post('/verify-link', authenticate, WalletController.verifyLink);
walletRouter.delete('/unlink', authenticate, WalletController.unlink);

module.exports = { walletRouter };
