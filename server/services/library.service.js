const { db } = require('../db/pool');
const repo = require('../repositories/library.repo');
const { checkStudent } = require('./students');
const { validateHold, validateStudentBody, parseStudentIdParam } = require('../rules');
const { notFound, conflict, badRequest } = require('../errors');

const list = () => repo.list(db);

async function get(studentIdParam) {
  const studentId = parseStudentIdParam(studentIdParam);
  const rec = await repo.find(db, studentId);
  if (!rec) throw notFound(`Library record for student ${studentId} was not found.`);
  return rec;
}

async function create(input, registrar) {
  const studentId = validateStudentBody(input);
  if (await repo.find(db, studentId)) throw conflict(`A library record already exists for student ${studentId}.`);
  const check = await checkStudent(registrar, studentId);
  const data = await repo.insert(db, studentId, check.verified);
  return { data, registrarStatus: check.verified ? 'verified' : 'unavailable' };
}

async function update(studentIdParam, input) {
  const studentId = parseStudentIdParam(studentIdParam);
  const v = validateHold(input);
  const rec = await repo.find(db, studentId);
  if (!rec) throw notFound(`Library record for student ${studentId} was not found.`);
  if (v.status === 'CLEARED') {
    if (rec.openIssues > 0 || rec.unpaidTotal > 0) {
      throw badRequest('Student cannot be cleared while lost/damaged book records or penalties remain unresolved.');
    }
    await repo.setHold(db, studentId, false, null);
  } else {
    await repo.setHold(db, studentId, true, v.holdNote);
  }
  return repo.find(db, studentId);
}

async function remove(studentIdParam) {
  const studentId = parseStudentIdParam(studentIdParam);
  try {
    if (!(await repo.remove(db, studentId))) throw notFound(`Library record for student ${studentId} was not found.`);
  } catch (e) {
    if (e && e.code === '23503') throw conflict('This student still has borrowing, issue or penalty records, so the library record cannot be deleted.');
    throw e;
  }
}

module.exports = { list, get, create, update, remove };
