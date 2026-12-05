const fs = require('fs');
const path = require('path');
const express = require('express');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yaml');
const { buildRouter } = require('./routes');
const { createRegistrarClient } = require('./integrations/registrar');
const { notFoundHandler, errorHandler } = require('./errors');
const { db } = require('./db/pool');
const config = require('./config');

const SPEC_PATH = path.join(__dirname, 'openapi.yaml');

function createApp({ registrar = createRegistrarClient() } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'SAMEORIGIN' });
    next();
  });
  app.use(express.json({ limit: '100kb' }));

  // /health at the root as well (the class API conventions ask for it; Clinic and Registrar answer there too).
  app.get('/health', async (req, res) => {
    try { await db.query('SELECT 1'); res.json({ status: 'ok', service: 'library', version: config.version, database: 'up' }); }
    catch { res.status(503).json({ status: 'degraded', service: 'library', version: config.version, database: 'down' }); }
  });

  // Swagger UI on the deployed site: open /docs, press Authorize, paste the token from POST /api/v1/auth/login.
  const spec = YAML.parse(fs.readFileSync(SPEC_PATH, 'utf8'));
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(spec, { customSiteTitle: 'Library API', swaggerOptions: { persistAuthorization: true } }));
  app.get('/openapi.yaml', (req, res) => res.type('text/yaml').sendFile(SPEC_PATH));

  app.use('/api/v1', buildRouter({ registrar }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp, SPEC_PATH };
