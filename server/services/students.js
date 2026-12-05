// Student verification: the one place where Library decides what to do with the Registrar's answer.
const config = require('../config');
const { db } = require('../db/pool');
const library = require('../repositories/library.repo');
const { badRequest, unavailable } = require('../errors');

async function checkStudent(registrar, studentId) {
  const r = await registrar.verifyStudent(studentId);
  if (r.status === 'verified') return { verified: true, student: r.student };
  if (r.status === 'not_found') {
    throw badRequest(`Student ${studentId} was not found in the Registrar.`, [{ field: 'studentId', message: 'This student ID is not in the Registrar. Check the number and try again.' }]);
  }
  // Registrar is offline or too slow. The policy is a documented agreement (docs/integration.md).
  if (config.registrar.offlinePolicy === 'reject') {
    throw unavailable('The Registrar module is not answering, so the student could not be verified. Please try again in a few minutes.');
  }
  return { verified: false, reason: r.reason };
}

// Makes sure a library record exists for the student. Verified students are cached, so Registrar is only asked once.
async function ensureRecord(registrar, studentId) {
  let record = await library.find(db, studentId);
  if (record && record.studentVerified) return { record, registrarStatus: 'cached' };
  const check = await checkStudent(registrar, studentId);
  if (record) {
    if (check.verified) await library.markVerified(db, studentId);
  } else {
    record = await library.insert(db, studentId, check.verified);
  }
  return { record, registrarStatus: check.verified ? 'verified' : 'unavailable' };
}

module.exports = { checkStudent, ensureRecord };
