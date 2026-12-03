const express = require('express');
const { AuthController } = require('../controllers/auth.controller');
const { validateRegister, validateLogin } = require('../middleware/validate.middleware');
const { authenticate } = require('../middleware/auth.middleware');
const { authorizeRoles } = require('../middleware/rbac.middleware');

const authRouter = express.Router();

// Public Authentication Endpoints
authRouter.post('/register', validateRegister, AuthController.register);
authRouter.post('/login', validateLogin, AuthController.login);
authRouter.post('/refresh', AuthController.refresh);

// Protected Identity Endpoint
authRouter.get('/me', authenticate, AuthController.getMe);

// Role-Protected Verification Endpoints (Used for testing and role segregation)
authRouter.get('/test/investor-only', authenticate, authorizeRoles('investor'), (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Access granted: Investor-only endpoint.',
    data: {
      accessedBy: req.user.email,
      role: req.user.role,
    },
  });
});

authRouter.get('/test/manager-only', authenticate, authorizeRoles('asset_manager'), (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Access granted: Asset Manager-only endpoint.',
    data: {
      accessedBy: req.user.email,
      role: req.user.role,
    },
  });
});

authRouter.get(
  '/test/compliance-only',
  authenticate,
  authorizeRoles('compliance_officer'),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: 'Access granted: Compliance Officer-only endpoint.',
      data: {
        accessedBy: req.user.email,
        role: req.user.role,
      },
    });
  }
);

authRouter.get('/test/admin-only', authenticate, authorizeRoles('admin'), (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Access granted: Platform Admin-only endpoint.',
    data: {
      accessedBy: req.user.email,
      role: req.user.role,
    },
  });
});

module.exports = { authRouter };
