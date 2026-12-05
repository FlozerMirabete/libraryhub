const config = require('../config');
const { db } = require('../db/pool');
const users = require('../repositories/users.repo');
const passwords = require('./passwords');
const { signToken } = require('../middleware/auth');
const { badRequest, unauthorized } = require('../errors');
const { obj } = require('../rules');

async function login(body) {
  const b = obj(body);
  const errors = [];
  if (typeof b.username !== 'string' || !b.username.trim()) errors.push({ field: 'username', message: 'Enter your username.' });
  if (typeof b.password !== 'string' || !b.password) errors.push({ field: 'password', message: 'Enter your password.' });
  if (errors.length) throw badRequest('Enter your username and password.', errors);

  const user = await users.findByUsername(db, b.username.trim().toLowerCase());
  const ok = await passwords.compare(b.password, user ? user.password_hash : passwords.DUMMY_HASH);
  if (!user || !user.is_active || !ok) throw unauthorized('Incorrect username or password.');

  return {
    token: signToken({ id: user.id, username: user.username, role: user.role }),
    tokenType: 'Bearer',
    expiresIn: config.jwtExpiresIn,
    user: { id: user.id, username: user.username, fullName: user.full_name, role: user.role }
  };
}

module.exports = { login };
