const jwt = require('jsonwebtoken');
const config = require('../config');
const { unauthorized, forbidden } = require('../errors');

const ISSUER = 'library-module';

function signToken(user) {
  return jwt.sign({ username: user.username, role: user.role }, config.jwtSecret, {
    algorithm: 'HS256', expiresIn: config.jwtExpiresIn, issuer: ISSUER, subject: String(user.id)
  });
}

// Reads "Authorization: Bearer <token>", verifies signature + expiry, and puts the user on req.user.
function authenticate(req, res, next) {
  const m = /^Bearer (.+)$/i.exec(req.get('authorization') || '');
  if (!m) return next(unauthorized('Please sign in first. No bearer token was sent.'));
  try {
    const p = jwt.verify(m[1], config.jwtSecret, { algorithms: ['HS256'], issuer: ISSUER });
    req.user = { id: Number(p.sub), username: p.username, role: p.role };
    return next();
  } catch {
    return next(unauthorized('Your session is invalid or has expired. Please sign in again.'));
  }
}

const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : next(forbidden(`Your role (${req.user.role}) is not allowed to do this.`));

module.exports = { signToken, authenticate, requireRole };
