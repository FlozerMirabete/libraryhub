// All HTTP routes live here. Each route is registered with the roles that may call it, and the same list is
// exported as routeTable so `npm run check` can prove openapi.yaml documents exactly these routes.
const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth');
const { wrap } = require('../errors');
const { db } = require('../db/pool');
const config = require('../config');
const auth = require('../services/auth.service');
const users = require('../services/users.service');
const library = require('../services/library.service');
const borrowings = require('../services/borrowings.service');
const damages = require('../services/damages.service');
const penalties = require('../services/penalties.service');
const { parseStudentIdParam } = require('../rules');
const { notFound, unavailable } = require('../errors');

const ADMIN = 'ADMIN';
const STAFF = ['ADMIN', 'LIBRARIAN'];
const READ = ['ADMIN', 'LIBRARIAN', 'SERVICE']; // SERVICE = other modules calling Library (read only)

async function health(req, res) {
  const base = { service: 'library', version: config.version };
  try {
    await db.query('SELECT 1');
    res.status(200).json({ status: 'ok', ...base, database: 'up' });
  } catch {
    res.status(503).json({ status: 'degraded', ...base, database: 'down' });
  }
}

function buildRouter({ registrar }) {
  const router = express.Router();
  const routeTable = [];

  // roles: 'public' | 'any' (any signed-in user) | array of role names
  const def = (method, path, roles, handler) => {
    routeTable.push({ method: method.toUpperCase(), path, roles });
    const chain = [];
    if (roles !== 'public') {
      chain.push(authenticate);
      if (roles !== 'any') chain.push(requireRole(...roles));
    }
    router[method](path, ...chain, wrap(handler));
  };
  const withRegistrarHeader = (res, result, code = 201) => res.status(code).set('X-Registrar-Status', result.registrarStatus).json(result.data);

  def('get', '/health', 'public', health);

  def('post', '/auth/login', 'public', async (req, res) => res.json(await auth.login(req.body)));
  def('get', '/auth/me', 'any', (req, res) => res.json(req.user));

  def('get', '/users', [ADMIN], async (req, res) => res.json(await users.list()));
  def('post', '/users', [ADMIN], async (req, res) => res.status(201).json(await users.create(req.body)));
  def('put', '/users/:id', [ADMIN], async (req, res) => res.json(await users.update(req.params.id, req.body, req.user)));
  def('delete', '/users/:id', [ADMIN], async (req, res) => { await users.remove(req.params.id, req.user); res.status(204).end(); });

  def('get', '/library', READ, async (req, res) => res.json(await library.list()));
  def('get', '/library/:studentId', READ, async (req, res) => res.json(await library.get(req.params.studentId)));
  def('post', '/library', STAFF, async (req, res) => withRegistrarHeader(res, await library.create(req.body, registrar)));
  def('put', '/library/:studentId', STAFF, async (req, res) => res.json(await library.update(req.params.studentId, req.body)));
  def('delete', '/library/:studentId', [ADMIN], async (req, res) => { await library.remove(req.params.studentId); res.status(204).end(); });

  def('get', '/books', STAFF, async (req, res) => res.json(await borrowings.list(req.query)));
  def('get', '/books/:id', STAFF, async (req, res) => res.json(await borrowings.get(req.params.id)));
  def('post', '/books', STAFF, async (req, res) => withRegistrarHeader(res, await borrowings.create(req.body, registrar)));
  def('put', '/books/:id', STAFF, async (req, res) => res.json(await borrowings.update(req.params.id, req.body)));
  def('delete', '/books/:id', [ADMIN], async (req, res) => { await borrowings.remove(req.params.id); res.status(204).end(); });

  def('get', '/book-damages', STAFF, async (req, res) => res.json(await damages.list(req.query.studentId)));
  def('get', '/book-damages/:id', STAFF, async (req, res) => res.json(await damages.get(req.params.id)));
  def('post', '/book-damages', STAFF, async (req, res) => withRegistrarHeader(res, await damages.create(req.body, registrar)));
  def('put', '/book-damages/:id', STAFF, async (req, res) => res.json(await damages.update(req.params.id, req.body)));
  def('delete', '/book-damages/:id', [ADMIN], async (req, res) => { await damages.remove(req.params.id); res.status(204).end(); });

  def('get', '/penalties', READ, async (req, res) => res.json(await penalties.list(req.query.studentId)));
  def('put', '/penalties/:id', STAFF, async (req, res) => res.json(await penalties.update(req.params.id, req.body)));
  def('delete', '/penalties/:id', [ADMIN], async (req, res) => { await penalties.remove(req.params.id); res.status(204).end(); });

  def('get', '/integration/status', STAFF, async (req, res) => res.json({ registrar: await registrar.status() }));
  def('get', '/integration/registrar/students/:studentId', STAFF, async (req, res) => {
    const studentId = parseStudentIdParam(req.params.studentId);
    const r = await registrar.verifyStudent(studentId);
    if (r.status === 'not_found') throw notFound(`Student ${studentId} was not found in the Registrar.`);
    if (r.status === 'unavailable') throw unavailable('The Registrar module is not answering right now. Please try again in a few minutes.');
    res.json({ source: 'registrar', mode: registrar.mode, student: r.student });
  });

  router.routeTable = routeTable;
  return router;
}

module.exports = { buildRouter };
