// Data access only: SQL in, plain objects out. No business rules here.
const map = (r) => r && ({ id: r.id, username: r.username, fullName: r.full_name, role: r.role, isActive: r.is_active, createdAt: r.created_at });

const findByUsername = async (db, username) => (await db.query('SELECT * FROM users WHERE username = $1', [username])).rows[0] || null;
const findById = async (db, id) => map((await db.query('SELECT * FROM users WHERE id = $1', [id])).rows[0]);
const list = async (db) => (await db.query('SELECT * FROM users ORDER BY id')).rows.map(map);
const countActiveAdmins = async (db) => (await db.query("SELECT COUNT(*)::int AS n FROM users WHERE role = 'ADMIN' AND is_active")).rows[0].n;
async function insert(db, u) {
  const r = await db.query('INSERT INTO users (username, password_hash, full_name, role) VALUES ($1,$2,$3,$4) RETURNING *', [u.username, u.passwordHash, u.fullName, u.role]);
  return map(r.rows[0]);
}
const COLUMN = { fullName: 'full_name', role: 'role', isActive: 'is_active', passwordHash: 'password_hash' };
async function update(db, id, fields) {
  const sets = []; const params = [id];
  for (const [key, col] of Object.entries(COLUMN)) {
    if (fields[key] !== undefined) { params.push(fields[key]); sets.push(`${col} = $${params.length}`); }
  }
  const r = await db.query(`UPDATE users SET ${sets.join(', ')} WHERE id = $1 RETURNING *`, params);
  return map(r.rows[0]);
}
const remove = async (db, id) => (await db.query('DELETE FROM users WHERE id = $1', [id])).rowCount > 0;

module.exports = { findByUsername, findById, list, countActiveAdmins, insert, update, remove };
