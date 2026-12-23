import { createApiApp } from './app.js';
import { db } from './store/db.js';

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  await db.init();
  const app = createApiApp();
  app.listen(PORT, () => {
    const mode = db.isCloud ? 'Cloud PostgreSQL' : 'Local SQLite';
    console.log(`Lumen Scholars Academy API running at http://localhost:${PORT} (${mode})`);
  });
}

start().catch((err) => {
  console.error('Failed to start backend server:', err);
  process.exit(1);
});
