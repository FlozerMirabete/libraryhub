const fs = require('fs');
const path = require('path');
const { db, close } = require('./pool');

async function migrate() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await db.query(sql);
}

module.exports = { migrate };

if (require.main === module) {
  require('../config').validate();
  migrate().then(() => { console.log('Database schema is up to date.'); return close(); })
    .catch((e) => { console.error(e.message); process.exit(1); });
}
