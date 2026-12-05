// Creates the first accounts from environment variables (passwords are never in the repository).
// The database starts empty: no sample students, books, damages or penalties are inserted.
const config = require('../config');
const { db, close } = require('./pool');
const users = require('../repositories/users.repo');
const passwords = require('../services/passwords');

async function seedUsers() {
  const created = [];
  for (const acct of [config.seed.admin, config.seed.librarian, config.seed.service]) {
    if (!acct.username || !acct.password) continue;
    if (acct.password.length < 8) { console.warn(`Seed: password for ${acct.username} is shorter than 8 characters, skipped.`); continue; }
    const username = acct.username.trim().toLowerCase();
    if (await users.findByUsername(db, username)) continue;
    await users.insert(db, { username, passwordHash: await passwords.hash(acct.password), fullName: acct.fullName, role: acct.role });
    created.push(`${username} (${acct.role})`);
  }
  return created;
}

async function seed() {
  const created = await seedUsers();
  if (created.length) console.log(`Seeded accounts: ${created.join(', ')}`);
}

module.exports = { seed, seedUsers };

if (require.main === module) {
  config.validate();
  seed().then(() => close()).catch((e) => { console.error(e.message); process.exit(1); });
}
