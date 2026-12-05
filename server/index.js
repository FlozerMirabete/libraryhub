const config = require('./config');
const { createApp } = require('./app');
const { migrate } = require('./db/migrate');
const { seed } = require('./db/seed');
const { close } = require('./db/pool');

async function main() {
  config.validate();                 // refuse to start without DATABASE_URL / JWT_SECRET
  await migrate();                   // create or update tables
  await seed();                      // first accounts only (no sample records)
  const server = createApp().listen(config.port, () => {
    console.log(`Library module running on port ${config.port} (${config.env}). Swagger UI: /docs`);
  });
  const stop = () => server.close(() => close().then(() => process.exit(0)));
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
