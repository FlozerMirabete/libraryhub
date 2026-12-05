const map = (r) => r && ({
  id: r.id, bookId: r.book_id, title: r.title, studentId: r.student_id,
  borrowDate: r.borrow_date, dueDate: r.due_date, returnDate: r.return_date, bookStatus: r.book_status
});
const COLUMN = { bookId: 'book_id', title: 'title', borrowDate: 'borrow_date', dueDate: 'due_date', returnDate: 'return_date', bookStatus: 'book_status' };
const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

async function list(db, { studentId, bookStatus, search } = {}) {
  const where = []; const params = [];
  if (studentId) { params.push(studentId); where.push(`student_id = $${params.length}`); }
  if (bookStatus) { params.push(bookStatus); where.push(`book_status = $${params.length}`); }
  if (search) { params.push(`%${escapeLike(search)}%`); where.push(`(title ILIKE $${params.length} OR book_id ILIKE $${params.length} OR student_id ILIKE $${params.length})`); }
  const sql = `SELECT * FROM borrowings ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT 500`;
  return (await db.query(sql, params)).rows.map(map);
}
const get = async (db, id, { lock = false } = {}) => map((await db.query(`SELECT * FROM borrowings WHERE id = $1${lock ? ' FOR UPDATE' : ''}`, [id])).rows[0]);
const findActiveByBookId = async (db, bookId) => map((await db.query("SELECT * FROM borrowings WHERE book_id = $1 AND book_status = 'BORROWED' LIMIT 1", [bookId])).rows[0]);

async function insert(db, v) {
  const r = await db.query(
    'INSERT INTO borrowings (book_id, title, student_id, borrow_date, due_date, return_date, book_status) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *',
    [v.bookId, v.title, v.studentId, v.borrowDate, v.dueDate, v.returnDate || null, v.bookStatus]
  );
  return map(r.rows[0]);
}

async function update(db, id, fields) {
  const sets = []; const params = [id];
  for (const [key, col] of Object.entries(COLUMN)) {
    if (fields[key] !== undefined) { params.push(fields[key]); sets.push(`${col} = $${params.length}`); }
  }
  sets.push('updated_at = now()');
  return map((await db.query(`UPDATE borrowings SET ${sets.join(', ')} WHERE id = $1 RETURNING *`, params)).rows[0]);
}
const remove = async (db, id) => (await db.query('DELETE FROM borrowings WHERE id = $1', [id])).rowCount > 0;

module.exports = { list, get, findActiveByBookId, insert, update, remove };
