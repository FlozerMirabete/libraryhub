const { db, tx } = require('../db/pool');
const repo = require('../repositories/borrowings.repo');
const damagesRepo = require('../repositories/damages.repo');
const { createWithPenalty } = require('./damages.service');
const { ensureRecord } = require('./students');
const { validateBorrowing, parseId, parseStudentIdParam, BOOK_STATUSES, today } = require('../rules');
const { notFound, conflict, badRequest } = require('../errors');

function list(query = {}) {
  const f = {};
  if (query.studentId) f.studentId = parseStudentIdParam(query.studentId);
  if (query.bookStatus) {
    if (!BOOK_STATUSES.includes(query.bookStatus)) throw badRequest(`bookStatus must be one of: ${BOOK_STATUSES.join(', ')}.`);
    f.bookStatus = query.bookStatus;
  }
  if (query.search) f.search = String(query.search).slice(0, 100);
  return repo.list(db, f);
}

async function get(idParam) {
  const id = parseId(idParam);
  const row = await repo.get(db, id);
  if (!row) throw notFound(`Book record ${id} was not found.`);
  return row;
}

const lostOrDamaged = (s) => s === 'LOST' || s === 'DAMAGED';
const reportText = (s) => (s === 'LOST' ? 'Book reported lost' : 'Book reported damaged');

async function create(input, registrar) {
  const v = validateBorrowing(input);
  const { registrarStatus } = await ensureRecord(registrar, v.studentId);
  const data = await tx(async (c) => {
    if (v.bookStatus === 'BORROWED' && (await repo.findActiveByBookId(c, v.bookId))) {
      throw conflict(`Book ${v.bookId} is already borrowed. Return it before borrowing it again.`);
    }
    const row = await repo.insert(c, v);
    if (lostOrDamaged(v.bookStatus)) {
      await createWithPenalty(c, { bookId: v.bookId, studentId: v.studentId, damageType: v.bookStatus, description: reportText(v.bookStatus), penaltyAmount: v.penaltyAmount });
    }
    return row;
  });
  return { data, registrarStatus };
}

async function update(idParam, input) {
  const id = parseId(idParam);
  const v = validateBorrowing(input, { partial: true });
  return tx(async (c) => {
    const current = await repo.get(c, id, { lock: true });
    if (!current) throw notFound(`Book record ${id} was not found.`);
    const next = { ...current, ...v };
    if (next.dueDate < next.borrowDate) throw badRequest('The due date cannot be before the borrow date.', [{ field: 'dueDate', message: 'The due date cannot be before the borrow date.' }]);
    if (v.bookStatus === 'RETURNED' && !next.returnDate) v.returnDate = today();
    const transitionToDamaged = Boolean(v.bookStatus && lostOrDamaged(v.bookStatus) && current.bookStatus !== v.bookStatus);
    if (transitionToDamaged && v.penaltyAmount === undefined) {
      throw badRequest('Enter the penalty amount for a lost or damaged book.', [{ field: 'penaltyAmount', message: 'Enter the penalty amount for a lost or damaged book.' }]);
    }
    // Re-borrowing or moving a book ID must not create two active loans of the same physical book.
    if (next.bookStatus === 'BORROWED' && (current.bookStatus !== 'BORROWED' || (v.bookId !== undefined && v.bookId !== current.bookId))) {
      const active = await repo.findActiveByBookId(c, next.bookId);
      if (active && active.id !== id) throw conflict(`Book ${next.bookId} is already borrowed. Return it before borrowing it again.`);
    }
    const row = await repo.update(c, id, v);
    // Reporting a book LOST/DAMAGED opens an issue + penalty (once), exactly like POST /book-damages.
    if (transitionToDamaged && !(await damagesRepo.findOpen(c, row.bookId, row.studentId))) {
      await createWithPenalty(c, { bookId: row.bookId, studentId: row.studentId, damageType: v.bookStatus, description: reportText(v.bookStatus), penaltyAmount: v.penaltyAmount });
    }
    return row;
  });
}

async function remove(idParam) {
  const id = parseId(idParam);
  if (!(await repo.remove(db, id))) throw notFound(`Book record ${id} was not found.`);
}

module.exports = { list, get, create, update, remove };
