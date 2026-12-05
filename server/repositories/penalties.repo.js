const map = (r) => r && ({
  id: r.id, damageId: r.damage_id, bookId: r.book_id, studentId: r.student_id, penaltyType: r.penalty_type,
  amount: r.amount, paymentStatus: r.payment_status, paidAt: r.paid_at, createdAt: r.created_at
});

async function list(db, studentId) {
  const r = studentId
    ? await db.query('SELECT * FROM penalties WHERE student_id = $1 ORDER BY id DESC', [studentId])
    : await db.query('SELECT * FROM penalties ORDER BY id DESC LIMIT 500');
  return r.rows.map(map);
}
const get = async (db, id) => map((await db.query('SELECT * FROM penalties WHERE id = $1', [id])).rows[0]);
async function insert(db, v) {
  const r = await db.query(
    'INSERT INTO penalties (damage_id, book_id, student_id, penalty_type, amount) VALUES ($1,$2,$3,$4,$5) RETURNING *',
    [v.damageId, v.bookId, v.studentId, v.penaltyType, v.amount]
  );
  return map(r.rows[0]);
}
async function updateForDamage(db, damageId, fields) {
  const sets = []; const params = [damageId];
  if (fields.amount !== undefined) { params.push(fields.amount); sets.push(`amount = $${params.length}`); }
  if (fields.penaltyType !== undefined) { params.push(fields.penaltyType); sets.push(`penalty_type = $${params.length}`); }
  if (fields.paymentStatus !== undefined) {
    params.push(fields.paymentStatus);
    sets.push(`payment_status = $${params.length}`);
    params.push(fields.paymentStatus === 'PAID');
    sets.push(`paid_at = CASE WHEN $${params.length}::boolean THEN now() ELSE NULL END`);
  }
  if (!sets.length) return null;
  const r = await db.query(`UPDATE penalties SET ${sets.join(', ')} WHERE damage_id = $1 RETURNING *`, params);
  return map(r.rows[0]);
}
async function setPayment(db, id, status) {
  // Use a separate boolean parameter instead of comparing $2 to a text literal:
  // PostgreSQL 17 otherwise infers two different types for the same parameter.
  const r = await db.query(
    'UPDATE penalties SET payment_status = $2, paid_at = CASE WHEN $3::boolean THEN now() ELSE NULL END WHERE id = $1 RETURNING *',
    [id, status, status === 'PAID']
  );
  return map(r.rows[0]);
}

const remove = async (db, id) => (await db.query('DELETE FROM penalties WHERE id = $1', [id])).rowCount > 0;

module.exports = { list, get, insert, setPayment, updateForDamage, remove };
