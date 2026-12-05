const bcrypt = require('bcryptjs');
// bcrypt: a slow, salted one-way hash. Passwords are never stored or logged in plain text.
const COST = 10;
module.exports = {
  hash: (plain) => bcrypt.hash(plain, COST),
  compare: (plain, hash) => bcrypt.compare(plain, hash),
  DUMMY_HASH: bcrypt.hashSync('not-a-real-password', COST) // compared when the username is unknown, so timing does not reveal valid usernames
};
