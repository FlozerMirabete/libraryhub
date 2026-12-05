// Client for the Registrar module. Library NEVER reads Registrar's database; it only calls its API.
// Result of verifyStudent():  { status: 'verified', student } | { status: 'not_found' } | { status: 'unavailable', reason }
const config = require('../config');

class RegistrarUnavailable extends Error {}

function normalize(s) {
  const first = s.firstName || s.first_name || '';
  const last = s.lastName || s.last_name || '';
  return {
    studentNumber: String(s.studentNumber || s.student_number || s.student_id || ''),
    name: s.name || `${first} ${last}`.trim(),
    course: s.course || s.program || '',
    yearLevel: s.yearLevel != null ? String(s.yearLevel) : '',
    status: s.status || ''
  };
}

function jwtExpiry(token) {
  try { const p = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()); return p.exp ? p.exp * 1000 : null; } catch { return null; }
}

function createOfflineRegistrar() {
  const reason = 'The Registrar module is not connected. Set REGISTRAR_MODE=live and REGISTRAR_BASE_URL to enable student verification.';
  return {
    mode: 'offline',
    async verifyStudent() {
      return { status: 'unavailable', reason };
    },
    async status() {
      return {
        mode: 'offline', baseUrlConfigured: false, reachable: false, latencyMs: 0,
        offlinePolicy: config.registrar.offlinePolicy, lookupStyle: 'offline', detail: reason
      };
    }
  };
}

function createRegistrarClient(cfg = config.registrar, fetchImpl = (...a) => globalThis.fetch(...a)) {
  if (cfg.mode !== 'live') return createOfflineRegistrar();

  const base = cfg.baseUrl.replace(/\/+$/, '');
  const url = (p) => base + (p.startsWith('/') ? p : `/${p}`);
  let token = null;
  let expiresAt = 0;

  // Every call has a timeout, so a slow Registrar can never freeze the Library.
  async function timed(u, opts = {}) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), cfg.timeoutMs);
    try {
      return await fetchImpl(u, { ...opts, signal: ctl.signal });
    } catch (e) {
      throw new RegistrarUnavailable(e.name === 'AbortError' ? `Registrar did not answer within ${cfg.timeoutMs} ms.` : `Registrar could not be reached (${e.message}).`);
    } finally {
      clearTimeout(timer);
    }
  }

  async function login() {
    const res = await timed(url(cfg.loginPath), {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ username: cfg.username, password: cfg.password })
    });
    if (res.status >= 500) throw new RegistrarUnavailable(`Registrar login answered ${res.status}.`);
    if (!res.ok) throw new RegistrarUnavailable(`Registrar refused the Library service account (${res.status}).`);
    const body = await res.json().catch(() => ({}));
    token = body.token || body.accessToken || body.access_token || null;
    if (!token) throw new RegistrarUnavailable('Registrar login did not return a token.');
    expiresAt = (jwtExpiry(token) || Date.now() + 10 * 60 * 1000) - 30 * 1000;
  }

  async function authedGet(path) {
    const send = () => timed(url(path), { headers: { accept: 'application/json', authorization: `Bearer ${token}` } });
    if (!token || Date.now() >= expiresAt) await login();
    let res = await send();
    if (res.status === 401) { await login(); res = await send(); }   // token expired early: log in again once
    if (res.status >= 500) throw new RegistrarUnavailable(`Registrar answered ${res.status}.`);
    if (res.status === 403) throw new RegistrarUnavailable('The Library service account is not allowed to read students in Registrar.');
    return res;
  }

  async function lookup(studentNumber) {
    if (cfg.lookupStyle === 'by-number') {
      const res = await authedGet(cfg.lookupPath.replace('{studentNumber}', encodeURIComponent(studentNumber)));
      if (res.status === 404) return null;
      if (!res.ok) throw new RegistrarUnavailable(`Registrar answered ${res.status}.`);
      return normalize(await res.json());
    }
    const res = await authedGet(cfg.lookupPath);
    if (!res.ok) throw new RegistrarUnavailable(`Registrar answered ${res.status}.`);
    const body = await res.json();
    const rows = Array.isArray(body) ? body : body.items || body.data || [];
    const found = rows.find((s) => String(s.studentNumber || s.student_number || s.student_id || '').toLowerCase() === studentNumber.toLowerCase());
    return found ? normalize(found) : null;
  }

  return {
    mode: 'live',
    async verifyStudent(studentNumber) {
      for (let attempt = 0; ; attempt++) {
        try {
          const student = await lookup(studentNumber);
          return student ? { status: 'verified', student } : { status: 'not_found' };
        } catch (e) {
          if (!(e instanceof RegistrarUnavailable)) return { status: 'unavailable', reason: e.message };
          if (attempt >= cfg.retries) return { status: 'unavailable', reason: e.message };
        }
      }
    },
    async status() {
      const started = Date.now();
      let reachable = false;
      let detail;
      try {
        const res = await timed(url(cfg.healthPath), { headers: { accept: 'application/json' } });
        reachable = res.ok;
        if (!res.ok) detail = `Registrar health answered ${res.status}.`;
      } catch (e) { detail = e.message; }
      return {
        mode: 'live', baseUrlConfigured: true, reachable, latencyMs: Date.now() - started,
        offlinePolicy: cfg.offlinePolicy, lookupStyle: cfg.lookupStyle, ...(detail ? { detail } : {})
      };
    }
  };
}

module.exports = { createRegistrarClient, createOfflineRegistrar, RegistrarUnavailable };
