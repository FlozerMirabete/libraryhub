const map = (r) => r && ({
  id: r.id, bookId: r.book_id, studentId: r.student_id, damageType: r.damage_type, description: r.description,
  penaltyAmount: r.penalty_amount, status: r.status, createdAt: r.created_at, resolvedAt: r.resolved_at
});

async function list(db, studentId) {
  const r = studentId
    ? await db.query('SELECT * FROM book_damages WHERE student_id = $1 ORDER BY id DESC', [studentId])
    : await db.query('SELECT * FROM book_damages ORDER BY id DESC LIMIT 500');
  return r.rows.map(map);
}
const get = async (db, id, { lock = false } = {}) => map((await db.query(`SELECT * FROM book_damages WHERE id = $1${lock ? ' FOR UPDATE' : ''}`, [id])).rows[0]);
const findOpen = async (db, bookId, studentId) =>
  map((await db.query("SELECT * FROM book_damages WHERE book_id = $1 AND student_id = $2 AND status = 'UNRESOLVED' LIMIT 1", [bookId, studentId])).rows[0]);
async function insert(db, v) {
  const r = await db.query(
    'INSERT INTO book_damages (book_id, student_id, damage_type, description, penalty_amount) VALUES ($1,$2,$3,$4,$5) RETURNING *',
    [v.bookId, v.studentId, v.damageType, v.description, v.penaltyAmount]
  );
  return map(r.rows[0]);
}
const COLUMN = { damageType: 'damage_type', description: 'description', penaltyAmount: 'penalty_amount', status: 'status' };
async function update(db, id, fields) {
  const sets = []; const params = [id];
  for (const [key, col] of Object.entries(COLUMN)) {
    if (fields[key] !== undefined) { params.push(fields[key]); sets.push(`${col} = $${params.length}`); }
  }
  if (fields.status !== undefined) {
    params.push(fields.status === 'RESOLVED');
    sets.push(`resolved_at = CASE WHEN $${params.length}::boolean THEN now() ELSE NULL END`);
  }
  const r = await db.query(`UPDATE book_damages SET ${sets.join(', ')} WHERE id = $1 RETURNING *`, params);
  return map(r.rows[0]);
}
const setStatus = (db, id, status) =>
  // Separate boolean parameter avoids PostgreSQL 17 type-inference conflicts on $2.
  db.query('UPDATE book_damages SET status = $2, resolved_at = CASE WHEN $3::boolean THEN now() ELSE NULL END WHERE id = $1', [id, status, status === 'RESOLVED']);
const remove = async (db, id) => (await db.query('DELETE FROM book_damages WHERE id = $1', [id])).rowCount > 0;

module.exports = { list, get, findOpen, insert, update, setStatus, remove };
