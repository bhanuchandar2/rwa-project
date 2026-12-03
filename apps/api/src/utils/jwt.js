const jwt = require('jsonwebtoken');

function getJwtSecrets() {
  const secret = process.env.JWT_SECRET || 'rwa_platform_dev_access_secret_key_2026_super_secure!';
  const refreshSecret =
    process.env.JWT_REFRESH_SECRET || 'rwa_platform_dev_refresh_secret_key_2026_super_secure!';
  const expiresIn = process.env.JWT_EXPIRES_IN || '15m';
  const refreshExpiresIn = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

  return { secret, refreshSecret, expiresIn, refreshExpiresIn };
}

/**
 * Generates an Access Token and Refresh Token pair for an authenticated user.
 * @param {{ userId: string, email: string, role: string }} payload
 * @returns {{ accessToken: string, refreshToken: string, expiresIn: string }}
 */
function generateTokens(payload) {
  const { secret, refreshSecret, expiresIn, refreshExpiresIn } = getJwtSecrets();

  const accessToken = jwt.sign(payload, secret, { expiresIn });
  const refreshToken = jwt.sign(payload, refreshSecret, { expiresIn: refreshExpiresIn });

  return {
    accessToken,
    refreshToken,
    expiresIn,
  };
}

/**
 * Verifies a JWT access token and extracts the decoded payload.
 * @param {string} token
 * @returns {object}
 */
function verifyAccessToken(token) {
  const { secret } = getJwtSecrets();
  return jwt.verify(token, secret);
}

/**
 * Verifies a JWT refresh token and extracts the decoded payload.
 * @param {string} token
 * @returns {object}
 */
function verifyRefreshToken(token) {
  const { refreshSecret } = getJwtSecrets();
  return jwt.verify(token, refreshSecret);
}

module.exports = {
  generateTokens,
  verifyAccessToken,
  verifyRefreshToken,
};
