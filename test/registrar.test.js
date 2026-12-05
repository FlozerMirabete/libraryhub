// Tests the Registrar client with a fake fetch: no network, no database.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createRegistrarClient } = require('../server/integrations/registrar');

const cfg = (over = {}) => ({
  mode: 'live', baseUrl: 'http://registrar.test/', loginPath: '/api/v1/auth/login', lookupStyle: 'list', lookupPath: '/api/v1/students',
  healthPath: '/health', username: 'library-svc', password: 'x', timeoutMs: 200, retries: 1, offlinePolicy: 'allow_unverified', ...over
});
const json = (status, body) => ({ status, ok: status >= 200 && status < 300, json: async () => body });
const STUDENTS = [{ id: 1, studentNumber: '2026-00123', firstName: 'Alex', lastName: 'Santos', course: 'BSIT', yearLevel: '3', status: 'Active' }];

test('logs in once, then verifies a student from the Registrar student list', async () => {
  const calls = [];
  const fakeFetch = async (url, opts) => {
    calls.push(`${opts.method || 'GET'} ${url}`);
    if (url.endsWith('/auth/login')) return json(200, { token: 'abc.def.ghi', username: 'library-svc', role: 'Registrar' });
    assert.equal(opts.headers.authorization, 'Bearer abc.def.ghi');
    return json(200, STUDENTS);
  };
  const reg = createRegistrarClient(cfg(), fakeFetch);
  const r = await reg.verifyStudent('2026-00123');
  assert.equal(r.status, 'verified');
  assert.equal(r.student.name, 'Alex Santos');
  assert.equal((await reg.verifyStudent('2026-09999')).status, 'not_found');
  assert.equal(calls.filter((c) => c.includes('/auth/login')).length, 1, 'token is cached between calls');
  assert.equal(calls[0], 'POST http://registrar.test/api/v1/auth/login');
});

test('by-number style asks Registrar for one student and maps 404 to not_found', async () => {
  const fakeFetch = async (url) => {
    if (url.endsWith('/auth/login')) return json(200, { token: 't.t.t' });
    return url.endsWith('2026-00123') ? json(200, STUDENTS[0]) : json(404, {});
  };
  const reg = createRegistrarClient(cfg({ lookupStyle: 'by-number', lookupPath: '/api/v1/students/by-number/{studentNumber}' }), fakeFetch);
  assert.equal((await reg.verifyStudent('2026-00123')).status, 'verified');
  assert.equal((await reg.verifyStudent('2026-00999')).status, 'not_found');
});

test('Registrar offline: network error and 500 both become "unavailable" after a retry', async () => {
  let attempts = 0;
  const down = createRegistrarClient(cfg(), async () => { attempts++; throw new Error('ECONNREFUSED'); });
  const r = await down.verifyStudent('2026-00123');
  assert.equal(r.status, 'unavailable');
  assert.equal(attempts, 2, 'one try plus one retry');

  const broken = createRegistrarClient(cfg(), async (url) => (url.endsWith('/auth/login') ? json(200, { token: 'a.b.c' }) : json(503, {})));
  assert.equal((await broken.verifyStudent('2026-00123')).status, 'unavailable');
});

test('a Registrar that never answers is cut off by the timeout', async () => {
  const slow = (url, opts) => new Promise((_, reject) => opts.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
  const reg = createRegistrarClient(cfg({ timeoutMs: 50, retries: 0 }), slow);
  const started = Date.now();
  const r = await reg.verifyStudent('2026-00123');
  assert.equal(r.status, 'unavailable');
  assert.match(r.reason, /did not answer/);
  assert.ok(Date.now() - started < 1000);
});

test('a refused service account is reported as unavailable with a clear reason', async () => {
  const reg = createRegistrarClient(cfg({ retries: 0 }), async () => json(401, {}));
  const r = await reg.verifyStudent('2026-00123');
  assert.equal(r.status, 'unavailable');
  assert.match(r.reason, /service account/);
});

test('offline mode never invents students', async () => {
  const reg = createRegistrarClient({ mode: 'offline' });
  const r = await reg.verifyStudent('2026-00123');
  assert.equal(r.status, 'unavailable');
  assert.match(r.reason, /not connected/i);
});
