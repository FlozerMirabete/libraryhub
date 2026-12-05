// All settings come from environment variables (see .env.example). Nothing secret lives in the code.
try { process.loadEnvFile(); } catch { /* no .env file: real environment variables are used */ }

const env = process.env;
const int = (v, d) => (Number.isFinite(Number(v)) && v !== '' && v !== undefined ? Number(v) : d);

const config = {
  env: env.NODE_ENV || 'development',
  port: int(env.PORT, 3007),
  version: env.RENDER_GIT_COMMIT || env.APP_VERSION || 'dev',
  databaseUrl: env.DATABASE_URL || '',
  databaseSsl: env.DATABASE_SSL === 'true',
  jwtSecret: env.JWT_SECRET || '',
  jwtExpiresIn: env.JWT_EXPIRES_IN || '8h',
  seed: {
    admin: { username: env.SEED_ADMIN_USERNAME, password: env.SEED_ADMIN_PASSWORD, role: 'ADMIN', fullName: 'Library Administrator' },
    librarian: { username: env.SEED_LIBRARIAN_USERNAME, password: env.SEED_LIBRARIAN_PASSWORD, role: 'LIBRARIAN', fullName: 'Library Staff' },
    service: { username: env.SEED_SERVICE_USERNAME, password: env.SEED_SERVICE_PASSWORD, role: 'SERVICE', fullName: 'Other modules (read-only)' }
  },
  registrar: {
    mode: env.REGISTRAR_MODE === 'live' ? 'live' : 'offline',
    baseUrl: (env.REGISTRAR_BASE_URL || '').trim(),
    loginPath: env.REGISTRAR_LOGIN_PATH || '/api/v1/auth/login',
    lookupStyle: env.REGISTRAR_LOOKUP_STYLE === 'by-number' ? 'by-number' : 'list',
    lookupPath: env.REGISTRAR_LOOKUP_PATH || '/api/v1/students',
    healthPath: env.REGISTRAR_HEALTH_PATH || '/health',
    username: env.REGISTRAR_USERNAME || '',
    password: env.REGISTRAR_PASSWORD || '',
    timeoutMs: int(env.REGISTRAR_TIMEOUT_MS, 3000),
    retries: int(env.REGISTRAR_RETRIES, 1),
    offlinePolicy: env.REGISTRAR_OFFLINE_POLICY === 'reject' ? 'reject' : 'allow_unverified'
  }
};

// Called once at startup. Fails fast with a clear message instead of running half-configured.
config.validate = function validate() {
  const problems = [];
  if (!config.databaseUrl) problems.push('DATABASE_URL is not set.');
  if (config.jwtSecret.length < 32) problems.push('JWT_SECRET must be at least 32 characters.');
  if (config.registrar.mode === 'live' && !config.registrar.baseUrl) problems.push('REGISTRAR_MODE=live needs REGISTRAR_BASE_URL.');
  if (problems.length) throw new Error('Invalid configuration:\n - ' + problems.join('\n - '));
};

module.exports = config;
