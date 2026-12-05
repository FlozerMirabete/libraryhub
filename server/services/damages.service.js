const { db, tx } = require('../db/pool');
const repo = require('../repositories/damages.repo');
const penalties = require('../repositories/penalties.repo');
const { ensureRecord } = require('./students');
const { validateDamage, validateDamageUpdate, parseId, parseStudentIdParam } = require('../rules');
const { conflict, notFound } = require('../errors');

// Business rule: every lost/damaged report creates exactly one UNPAID penalty. Always called inside a transaction.
async function createWithPenalty(client, v) {
  const damage = await repo.insert(client, v);
  await penalties.insert(client, { damageId: damage.id, bookId: v.bookId, studentId: v.studentId, penaltyType: v.damageType, amount: v.penaltyAmount });
  return damage;
}

const list = (studentId) => repo.list(db, studentId ? parseStudentIdParam(studentId) : undefined);

async function get(idParam) {
  const id = parseId(idParam);
  const row = await repo.get(db, id);
  if (!row) throw notFound(`Book issue ${id} was not found.`);
  return row;
}

async function create(input, registrar) {
  const v = validateDamage(input);
  const { registrarStatus } = await ensureRecord(registrar, v.studentId);
  const data = await tx(async (c) => {
    if (await repo.findOpen(c, v.bookId, v.studentId)) throw conflict(`There is already an unresolved issue for book ${v.bookId} and student ${v.studentId}.`);
    return createWithPenalty(c, v);
  });
  return { data, registrarStatus };
}

// Editing an issue keeps its one penalty in step: amount and type are copied, and resolving the issue
// marks the penalty PAID while re-opening it marks the penalty UNPAID.
async function update(idParam, input) {
  const id = parseId(idParam);
  const v = validateDamageUpdate(input);
  return tx(async (c) => {
    if (!(await repo.get(c, id, { lock: true }))) throw notFound(`Book issue ${id} was not found.`);
    const row = await repo.update(c, id, v);
    const sync = {};
    if (v.damageType !== undefined) sync.penaltyType = v.damageType;
    if (v.penaltyAmount !== undefined) sync.amount = v.penaltyAmount;
    if (v.status !== undefined) sync.paymentStatus = v.status === 'RESOLVED' ? 'PAID' : 'UNPAID';
    if (Object.keys(sync).length) await penalties.updateForDamage(c, id, sync);
    return row;
  });
}

// Deleting an issue also removes its penalty (ON DELETE CASCADE in the schema).
async function remove(idParam) {
  const id = parseId(idParam);
  if (!(await repo.remove(db, id))) throw notFound(`Book issue ${id} was not found.`);
}

module.exports = { list, get, create, update, remove, createWithPenalty };
