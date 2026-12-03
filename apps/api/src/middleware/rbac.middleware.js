/**
 * Role-Based Access Control (RBAC) Middleware Factory:
 * Evaluates whether req.user.role matches one of the authorized roles.
 * @param  {...string} allowedRoles
 */
function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication is required before accessing this role-restricted resource.',
        },
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'INSUFFICIENT_PERMISSIONS',
          message: `Access denied. Role '${req.user.role}' is not authorized to access this resource. Required roles: [${allowedRoles.join(', ')}].`,
        },
      });
    }

    next();
  };
}

module.exports = { authorizeRoles };
