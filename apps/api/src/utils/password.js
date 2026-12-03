const bcrypt = require('bcryptjs');

const SALT_ROUNDS = 12;

/**
 * Hashes a plaintext password using bcrypt with 12 salt rounds.
 * Strictly guarantees that plain-text passwords are never persisted.
 * @param {string} plainText
 * @returns {Promise<string>}
 */
async function hashPassword(plainText) {
  return bcrypt.hash(plainText, SALT_ROUNDS);
}

/**
 * Compares a candidate plaintext password with a bcrypt hash.
 * @param {string} candidate
 * @param {string} hash
 * @returns {Promise<boolean>}
 */
async function comparePassword(candidate, hash) {
  return bcrypt.compare(candidate, hash);
}

module.exports = {
  hashPassword,
  comparePassword,
};
