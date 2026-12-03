const { User } = require('../models/user.model');
const { hashPassword, comparePassword } = require('../utils/password');
const { generateTokens, verifyRefreshToken } = require('../utils/jwt');

function toSafeProfile(userDoc) {
  return {
    id: userDoc._id.toString(),
    fullName: userDoc.fullName,
    email: userDoc.email,
    phone: userDoc.phone,
    role: userDoc.role,
    isEmailVerified: userDoc.isEmailVerified,
    accountStatus: userDoc.accountStatus,
    kycStatus: userDoc.kycStatus || 'not_started',
    kycExpiryDate: userDoc.kycExpiryDate || null,
    investorClassification: userDoc.investorClassification || 'unclassified',
    walletAddress: userDoc.walletAddress || '',
    isWalletVerified: userDoc.isWalletVerified || false,
    walletVerifiedAt: userDoc.walletVerifiedAt || null,
    createdAt: userDoc.createdAt,
    updatedAt: userDoc.updatedAt,
  };
}

class AuthService {
  /**
   * Registers a new user with hashed password and initial tokens.
   */
  static async register(data) {
    const existing = await User.findOne({ email: data.email });
    if (existing) {
      const err = new Error('An account with this email address already exists.');
      err.statusCode = 409;
      err.code = 'EMAIL_ALREADY_EXISTS';
      throw err;
    }

    const hashedPassword = await hashPassword(data.password);

    const user = await User.create({
      fullName: data.fullName,
      email: data.email,
      password: hashedPassword,
      phone: data.phone || '',
      role: data.role,
      isEmailVerified: false,
      accountStatus: 'pending',
    });

    const userProfile = toSafeProfile(user);

    const tokens = generateTokens({
      userId: userProfile.id,
      email: userProfile.email,
      role: userProfile.role,
    });

    return {
      user: userProfile,
      tokens,
    };
  }

  /**
   * Authenticates user by email and password, returning profile and tokens.
   */
  static async login(data) {
    const user = await User.findOne({ email: data.email });
    if (!user || !user.password) {
      const err = new Error('Invalid email or password.');
      err.statusCode = 401;
      err.code = 'INVALID_CREDENTIALS';
      throw err;
    }

    const isMatch = await comparePassword(data.password, user.password);
    if (!isMatch) {
      const err = new Error('Invalid email or password.');
      err.statusCode = 401;
      err.code = 'INVALID_CREDENTIALS';
      throw err;
    }

    if (user.accountStatus === 'suspended') {
      const err = new Error('Your account has been suspended.');
      err.statusCode = 403;
      err.code = 'ACCOUNT_SUSPENDED';
      throw err;
    }

    const userProfile = toSafeProfile(user);

    const tokens = generateTokens({
      userId: userProfile.id,
      email: userProfile.email,
      role: userProfile.role,
    });

    return {
      user: userProfile,
      tokens,
    };
  }

  /**
   * Refreshes an access token using a valid refresh token.
   */
  static async refresh(refreshToken) {
    try {
      const decoded = verifyRefreshToken(refreshToken);
      const user = await User.findById(decoded.userId);

      if (!user || user.accountStatus === 'suspended') {
        const err = new Error('Invalid refresh token.');
        err.statusCode = 401;
        err.code = 'TOKEN_INVALID';
        throw err;
      }

      return generateTokens({
        userId: user._id.toString(),
        email: user.email,
        role: user.role,
      });
    } catch (error) {
      const err = new Error('Invalid or expired refresh token.');
      err.statusCode = 401;
      err.code = 'REFRESH_TOKEN_INVALID';
      throw err;
    }
  }

  /**
   * Retrieves profile of an authenticated user.
   */
  static async getProfile(userId) {
    const user = await User.findById(userId).select('-password');
    if (!user) {
      const err = new Error('User not found.');
      err.statusCode = 404;
      err.code = 'USER_NOT_FOUND';
      throw err;
    }

    return toSafeProfile(user);
  }
}

module.exports = { AuthService };
