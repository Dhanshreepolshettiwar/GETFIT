import { createApp } from './app';
import { env } from './config/env';
import { runMigrations } from './db/migrate';
import { closeDb } from './db/pool';
import { seedDatabase } from './db/seed';

async function start() {
  const applied = await runMigrations();
  if (applied.length > 0) {
    console.log(`Applied migrations: ${applied.join(', ')}`);
  }
  await seedDatabase();

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(
      `MyFit backend listening on http://localhost:${env.port} (${env.nodeEnv})`
    );
  });

  const shutdown = async () => {
    server.close(async () => {
      await closeDb();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch(async (err) => {
  console.error('Failed to start MyFit server:', err);
  await closeDb();
  process.exit(1);
});
