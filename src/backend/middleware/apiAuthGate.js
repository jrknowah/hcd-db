// middleware/apiAuthGate.js
// Sign-in for every /api route, mounted once in server.cjs ahead of the
// client-data routers, so a router can no longer be added without it.
//
// Open without a token: the health checks and the sign-in endpoints. Routes
// that already run authMiddleware at their own mount (admin, clients,
// authorization, section5, ...) are not verified twice: authMiddleware skips a
// request that already has req.user.

// Paths relative to the '/api' mount
const PUBLIC_PATHS = [
  /^\/health\/?$/,
  /^\/test\/?$/,
  /^\/auth\//,
];

const isPublicPath = (path) => PUBLIC_PATHS.some((re) => re.test(path));

const createApiAuthGate = (authMiddleware) => function apiAuthGate(req, res, next) {
  if (req.method === 'OPTIONS' || isPublicPath(req.path)) return next();
  if (req.user) return next();
  return authMiddleware(req, res, next);
};

module.exports = { createApiAuthGate, isPublicPath, PUBLIC_PATHS };
