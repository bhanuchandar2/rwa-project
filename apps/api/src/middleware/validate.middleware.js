const { USER_ROLES } = require('@rwa/shared');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates and sanitizes registration input payloads.
 */
function validateRegister(req, res, next) {
  const { fullName, email, password, role, phone } = req.body;
  const errors = [];

  if (!fullName || typeof fullName !== 'string' || fullName.trim().length === 0) {
    errors.push({ field: 'fullName', issue: 'Full name is required and must be non-empty.' });
  } else if (fullName.trim().length > 100) {
    errors.push({ field: 'fullName', issue: 'Full name cannot exceed 100 characters.' });
  }

  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    errors.push({ field: 'email', issue: 'A valid email address is required.' });
  }

  if (!password || typeof password !== 'string') {
    errors.push({ field: 'password', issue: 'Password is required.' });
  } else if (password.length < 6) {
    errors.push({ field: 'password', issue: 'Password must be at least 6 characters long.' });
  }

  if (!role || !USER_ROLES.includes(role)) {
    errors.push({
      field: 'role',
      issue: `Role is required and must be one of: ${USER_ROLES.join(', ')}`,
    });
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid registration input.',
        details: errors,
      },
    });
  }

  // Sanitize inputs
  req.body.fullName = fullName.trim();
  req.body.email = email.trim().toLowerCase();
  req.body.phone = typeof phone === 'string' ? phone.trim() : '';

  next();
}

/**
 * Validates and sanitizes login input payloads.
 */
function validateLogin(req, res, next) {
  const { email, password } = req.body;
  const errors = [];

  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    errors.push({ field: 'email', issue: 'A valid email address is required.' });
  }

  if (!password || typeof password !== 'string' || password.length === 0) {
    errors.push({ field: 'password', issue: 'Password is required.' });
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid login credentials supplied.',
        details: errors,
      },
    });
  }

  req.body.email = email.trim().toLowerCase();
  next();
}

module.exports = {
  validateRegister,
  validateLogin,
};
