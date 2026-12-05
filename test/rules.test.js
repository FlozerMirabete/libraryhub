const { test } = require('node:test');
const assert = require('node:assert/strict');
const rules = require('../server/rules');

test('computeClearance: a student is cleared only when nothing blocks them', () => {
  assert.equal(rules.computeClearance({}), 'CLEARED');
  assert.equal(rules.computeClearance({ openIssues: 1 }), 'NOT_CLEARED');
  assert.equal(rules.computeClearance({ unpaidTotal: 500 }), 'NOT_CLEARED');
  assert.equal(rules.computeClearance({ manualHold: true }), 'NOT_CLEARED');
});

test('student ids: Library (5 digits) and Clinic (4 digits) formats pass, others fail', () => {
  assert.ok(rules.STUDENT_ID_RE.test('2026-00123'));
  assert.ok(rules.STUDENT_ID_RE.test('2026-0001'));
  assert.ok(!rules.STUDENT_ID_RE.test('26-123'));
  assert.ok(!rules.STUDENT_ID_RE.test('2026-123456'));
  assert.ok(rules.BOOK_ID_RE.test('BK-0009'));
  assert.ok(!rules.BOOK_ID_RE.test('0091'));
  assert.ok(!rules.BOOK_ID_RE.test('BK-9'));
});

test('validateBorrowing applies defaults and rejects bad input with field messages', () => {
  const v = rules.validateBorrowing({ bookId: 'BK-0001', title: 'Databases', studentId: '2026-00123' });
  assert.equal(v.bookStatus, 'BORROWED');
  assert.equal(v.dueDate, rules.addDays(v.borrowDate, 14));
  assert.throws(() => rules.validateBorrowing({}), (e) => e.status === 400 && e.extra.errors.some((x) => x.field === 'bookId'));
  assert.throws(() => rules.validateBorrowing({ bookId: 'BK-0001', title: 'T', studentId: 'bad' }), (e) => e.extra.errors[0].field === 'studentId');
  assert.throws(() => rules.validateBorrowing({ bookId: 'BK-0001', title: 'T', studentId: '2026-00123', dueDate: '2026-02-30' }), (e) => e.extra.errors[0].field === 'dueDate');
  assert.throws(() => rules.validateBorrowing({ bookId: 'BK-0001', title: 'T', studentId: '2026-00123', bookStatus: 'LOST' }), (e) => e.extra.errors.some((x) => x.field === 'penaltyAmount'));
  const lost = rules.validateBorrowing({ bookId: 'BK-0001', title: 'T', studentId: '2026-00123', bookStatus: 'DAMAGED', penaltyAmount: 300 });
  assert.equal(lost.penaltyAmount, 300);
});

test('validateDamage requires an explicit penalty and rejects non-positive amounts', () => {
  const v = rules.validateDamage({ bookId: 'BK-0003', studentId: '2026-00123', damageType: 'LOST', penaltyAmount: 750 });
  assert.equal(v.penaltyAmount, 750);
  assert.throws(() => rules.validateDamage({ bookId: 'BK-0003', studentId: '2026-00123', damageType: 'LOST' }), (e) => e.extra.errors.some((x) => x.field === 'penaltyAmount'));
  assert.throws(() => rules.validateDamage({ bookId: 'BK-0003', studentId: '2026-00123', damageType: 'LOST', penaltyAmount: 0 }));
  assert.throws(() => rules.validateDamage({ bookId: 'BK-0003', studentId: '2026-00123', damageType: 'BROKEN' }));
});

test('validateUser lowercases usernames and enforces password length and role', () => {
  assert.equal(rules.validateUser({ username: 'Mary.Lib', password: 'longenough', role: 'LIBRARIAN' }).username, 'mary.lib');
  assert.throws(() => rules.validateUser({ username: 'ab', password: 'short', role: 'BOSS' }), (e) => e.extra.errors.length === 3);
});

test('parseId only accepts positive whole numbers', () => {
  assert.equal(rules.parseId('12'), 12);
  for (const bad of ['0', '-1', 'abc', '1.5', '']) assert.throws(() => rules.parseId(bad), (e) => e.status === 400);
});
