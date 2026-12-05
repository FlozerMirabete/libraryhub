const COLS = 'id, student_id, status, student_verified, manual_hold, hold_note, open_issues, unpaid_total, updated_at';
const map = (r) => r && ({
  id: r.id, studentId: r.student_id, status: r.status, studentVerified: r.student_verified,
  manualHold: r.manual_hold, holdNote: r.hold_note, openIssues: r.open_issues, unpaidTotal: r.unpaid_total, updatedAt: r.updated_at
});

const list = async (db) => (await db.query(`SELECT ${COLS} FROM library_clearance ORDER BY student_id`)).rows.map(map);
const find = async (db, studentId) => map((await db.query(`SELECT ${COLS} FROM library_clearance WHERE student_id = $1`, [studentId])).rows[0]);

async function insert(db, studentId, verified) {
  // ON CONFLICT: two requests creating the same student at once must not fail with a 500.
  await db.query('INSERT INTO library_records (student_id, student_verified) VALUES ($1,$2) ON CONFLICT (student_id) DO NOTHING', [studentId, verified]);
  return find(db, studentId);
}
const markVerified = (db, studentId) => db.query('UPDATE library_records SET student_verified = TRUE, updated_at = now() WHERE student_id = $1', [studentId]);
const setHold = (db, studentId, hold, note) => db.query('UPDATE library_records SET manual_hold = $2, hold_note = $3, updated_at = now() WHERE student_id = $1', [studentId, hold, note]);
const remove = async (db, studentId) => (await db.query('DELETE FROM library_records WHERE student_id = $1', [studentId])).rowCount > 0;

module.exports = { list, find, insert, markVerified, setHold, remove };
