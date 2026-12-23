// Thin HTTP handlers for authentication; business logic lives in auth.service.js.
const env = require('../config/env');
const { COOKIE_NAME } = require('../middleware/auth');
const authService = require('../services/auth.service');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

// Store JWT in an httpOnly cookie (inaccessible to client-side JS, protecting against XSS).
const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
  maxAge: 24 * 60 * 60 * 1000, // 24 hours
};

// POST /api/auth/register — create a diner account and start a session.
const register = asyncHandler(async (req, res) => {
  const { user, token } = await authService.registerDiner(req.body);
  res.cookie(COOKIE_NAME, token, cookieOptions);
  sendSuccess(res, { user, token }, 201);
});

// POST /api/auth/login — verify credentials and set the session cookie.
const login = asyncHandler(async (req, res) => {
  const { user, token } = await authService.login(req.body);
  res.cookie(COOKIE_NAME, token, cookieOptions);
  sendSuccess(res, { user, token });
});

// POST /api/auth/logout — clear the session cookie.
const logout = asyncHandler(async (req, res) => {
  res.clearCookie(COOKIE_NAME, cookieOptions);
  sendSuccess(res, { message: 'Logged out' });
});

// GET /api/auth/me — return the authenticated user attached by `auth` middleware.
const me = asyncHandler(async (req, res) => {
  sendSuccess(res, { user: req.user.toSafeObject() });
});

module.exports = { register, login, logout, me };