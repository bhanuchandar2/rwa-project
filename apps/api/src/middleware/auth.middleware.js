const { verifyAccessToken } = require('../utils/jwt');
const { User } = require('../models/User.model');

/**
 * Authentication Middleware:
 * 1. Verifies Bearer token in Authorization header.
 * 2. Checks token validity and expiration.
 * 3. Verifies user exists in MongoDB and is not suspended.
 * 4. Injects sanitized user profile into req.user.
 */
async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication token missing or improperly formatted (Expected: Bearer <token>).',
      },
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = verifyAccessToken(token);

    const user = await User.findById(decoded.userId).select('-password');
    if (!user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'The account associated with this token no longer exists.',
        },
      });
    }

    if (user.accountStatus === 'suspended') {
      return res.status(403).json({
        success: false,
        error: {
          code: 'ACCOUNT_SUSPENDED',
          message: 'Your account has been suspended by compliance or platform administration.',
        },
      });
    }

    req.user = {
      id: user._id.toString(),
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      accountStatus: user.accountStatus,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };

    next();
  } catch (error) {
    const message =
      error.name === 'TokenExpiredError'
        ? 'Access token has expired. Please use your refresh token to renew session.'
        : 'Invalid or forged authentication token.';

    return res.status(401).json({
      success: false,
      error: {
        code: 'TOKEN_INVALID',
        message,
      },
    });
  }
}

module.exports = { authenticate };
