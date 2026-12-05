const { db, tx } = require('../db/pool');
const repo = require('../repositories/penalties.repo');
const damages = require('../repositories/damages.repo');
const { obj, parseId, parseStudentIdParam } = require('../rules');
const { notFound, badRequest } = require('../errors');

const list = (studentId) => repo.list(db, studentId ? parseStudentIdParam(studentId) : undefined);

// Marking a penalty PAID resolves its book issue; reversing it re-opens the issue. Clearance follows automatically (SQL view).
// NOTE: the official payment record belongs to Finance. Here PAID means "confirmed at the library counter".
async function update(idParam, input) {
  const id = parseId(idParam);
  const status = obj(input).paymentStatus;
  if (!['UNPAID', 'PAID'].includes(status)) {
    throw badRequest('paymentStatus must be UNPAID or PAID.', [{ field: 'paymentStatus', message: 'Choose UNPAID or PAID.' }]);
  }
  return tx(async (c) => {
    if (!(await repo.get(c, id))) throw notFound(`Penalty ${id} was not found.`);
    const updated = await repo.setPayment(c, id, status);
    await damages.setStatus(c, updated.damageId, status === 'PAID' ? 'RESOLVED' : 'UNRESOLVED');
    return updated;
  });
}

// Waiving a penalty deletes it and resolves the linked issue, so clearance can follow.
async function remove(idParam) {
  const id = parseId(idParam);
  return tx(async (c) => {
    const p = await repo.get(c, id);
    if (!p) throw notFound(`Penalty ${id} was not found.`);
    await repo.remove(c, id);
    await damages.setStatus(c, p.damageId, 'RESOLVED');
  });
}

module.exports = { list, update, remove };
