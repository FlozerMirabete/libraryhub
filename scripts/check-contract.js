// `npm run check`: proves openapi.yaml and the running routes say the same thing.
//  1. every route in server/routes is documented, and every documented path is a real route
//  2. every operation with an {id} or {studentId} documents a 404; every operation with a body or filters documents a 400
//  3. every protected route documents 401 (and 403 when only some roles may call it)
const fs = require('fs');
const YAML = require('yaml');
const { buildRouter } = require('../server/routes');
const { SPEC_PATH } = require('../server/app');

const spec = YAML.parse(fs.readFileSync(SPEC_PATH, 'utf8'));
const routes = buildRouter({ registrar: {} }).routeTable;
const key = (m, p) => `${m.toUpperCase()} ${p}`;
const problems = [];

const documented = new Map();
for (const [p, item] of Object.entries(spec.paths)) {
  for (const [m, o] of Object.entries(item)) if (['get', 'post', 'put', 'patch', 'delete'].includes(m)) documented.set(key(m, p), o);
}
const real = new Map(routes.map((r) => [key(r.method, '/api/v1' + r.path.replace(/:(\w+)/g, '{$1}')), r]));

for (const k of real.keys()) if (!documented.has(k)) problems.push(`Route not documented in openapi.yaml: ${k}`);
for (const k of documented.keys()) if (!real.has(k)) problems.push(`openapi.yaml documents a route that does not exist: ${k}`);

for (const [k, o] of documented) {
  const r = real.get(k);
  if (!r) continue;
  const codes = Object.keys(o.responses || {});
  const hasPathParam = k.includes('{');
  const hasInput = Boolean(o.requestBody) || (o.parameters || []).some((p) => p.in === 'query');
  if (hasPathParam && !codes.includes('404') && !codes.includes('400')) problems.push(`${k}: document 400 and 404`);
  if (hasPathParam && !codes.includes('404')) problems.push(`${k}: missing 404 response`);
  if ((hasInput || hasPathParam) && !codes.includes('400')) problems.push(`${k}: missing 400 response`);
  if (r.roles !== 'public' && !codes.includes('401')) problems.push(`${k}: protected route must document 401`);
  if (Array.isArray(r.roles) && r.roles.length < 3 && !codes.includes('403')) problems.push(`${k}: role-restricted route must document 403`);
}

if (problems.length) {
  console.error('openapi.yaml does not match the API:\n - ' + problems.join('\n - '));
  process.exit(1);
}
console.log(`Contract OK: ${real.size} routes match ${documented.size} documented operations.`);
