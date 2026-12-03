const { AuthService } = require('../services/auth.service');

class AuthController {
  /**
   * POST /api/v1/auth/register
   */
  static async register(req, res) {
    try {
      const result = await AuthService.register(req.body);
      res.status(201).json({
        success: true,
        message: 'User registered successfully.',
        data: result,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'REGISTRATION_FAILED',
          message: error.message || 'An unexpected error occurred during registration.',
        },
      });
    }
  }

  /**
   * POST /api/v1/auth/login
   */
  static async login(req, res) {
    try {
      const result = await AuthService.login(req.body);
      res.status(200).json({
        success: true,
        message: 'Authentication successful.',
        data: result,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'LOGIN_FAILED',
          message: error.message || 'An unexpected error occurred during login.',
        },
      });
    }
  }

  /**
   * POST /api/v1/auth/refresh
   */
  static async refresh(req, res) {
    const { refreshToken } = req.body;

    if (!refreshToken || typeof refreshToken !== 'string') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Refresh token is required in request body.',
        },
      });
    }

    try {
      const tokens = await AuthService.refresh(refreshToken);
      res.status(200).json({
        success: true,
        message: 'Tokens refreshed successfully.',
        data: tokens,
      });
    } catch (error) {
      const statusCode = error.statusCode || 401;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'TOKEN_REFRESH_FAILED',
          message: error.message || 'Failed to refresh token.',
        },
      });
    }
  }

  /**
   * GET /api/v1/auth/me
   */
  static async getMe(req, res) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required.',
          },
        });
      }

      const profile = await AuthService.getProfile(req.user.id);
      res.status(200).json({
        success: true,
        message: 'User profile retrieved.',
        data: profile,
      });
    } catch (error) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: {
          code: error.code || 'PROFILE_FETCH_FAILED',
          message: error.message || 'Failed to retrieve profile.',
        },
      });
    }
  }
}

module.exports = { AuthController };
