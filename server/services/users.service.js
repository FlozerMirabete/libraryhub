const { db } = require('../db/pool');
const repo = require('../repositories/users.repo');
const passwords = require('./passwords');
const { validateUser, validateUserUpdate, parseId } = require('../rules');
const { conflict, notFound } = require('../errors');

const list = () => repo.list(db);

async function create(input) {
  const v = validateUser(input);
  if (await repo.findByUsername(db, v.username)) throw conflict(`The username "${v.username}" is already taken.`);
  return repo.insert(db, { ...v, passwordHash: await passwords.hash(v.password) });
}

async function update(idParam, input, actor) {
  const id = parseId(idParam);
  const v = validateUserUpdate(input);
  const target = await repo.findById(db, id);
  if (!target) throw notFound(`User ${id} was not found.`);
  if (id === actor.id) {
    if (v.role !== undefined && v.role !== target.role) throw conflict('You cannot change your own role while signed in.');
    if (v.isActive === false) throw conflict('You cannot turn off sign-in for the account you are signed in with.');
  }
  const losesAdmin = target.role === 'ADMIN' && target.isActive
    && ((v.role !== undefined && v.role !== 'ADMIN') || v.isActive === false);
  if (losesAdmin && (await repo.countActiveAdmins(db)) <= 1) throw conflict('The last administrator cannot be demoted or turned off.');
  const fields = { fullName: v.fullName, role: v.role, isActive: v.isActive };
  if (v.password !== undefined) fields.passwordHash = await passwords.hash(v.password);
  return repo.update(db, id, fields);
}

async function remove(idParam, actor) {
  const id = parseId(idParam);
  if (id === actor.id) throw conflict('You cannot delete the account you are signed in with.');
  const target = await repo.findById(db, id);
  if (!target) throw notFound(`User ${id} was not found.`);
  if (target.role === 'ADMIN' && target.isActive && (await repo.countActiveAdmins(db)) <= 1) throw conflict('The last administrator cannot be deleted.');
  await repo.remove(db, id);
}

module.exports = { list, create, update, remove };
