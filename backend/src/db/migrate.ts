import fs from 'node:fs';
import path from 'node:path';
import { execSql, query, closeDb } from './pool';

function resolveMigrationsDir(): string {
  const candidates = [
    path.resolve(__dirname, 'migrations'),
    path.resolve(process.cwd(), 'src/db/migrations'),
    path.resolve(process.cwd(), 'backend/src/db/migrations'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir)) {
      return dir;
    }
  }
  throw new Error('Could not locate database migrations directory.');
}

export async function runMigrations(): Promise<string[]> {
  await execSql(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const dir = resolveMigrationsDir();
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const appliedRes = await query<{ filename: string }>(
    'SELECT filename FROM schema_migrations'
  );
  const appliedSet = new Set(appliedRes.rows.map((r) => r.filename));
  const newlyApplied: string[] = [];

  for (const file of files) {
    if (appliedSet.has(file)) continue;
    const sql = fs.readFileSync(path.join(dir, file), 'utf-8');
    await execSql(sql);
    await query('INSERT INTO schema_migrations (filename) VALUES ($1)', [
      file,
    ]);
    newlyApplied.push(file);
  }

  return newlyApplied;
}

if (require.main === module) {
  runMigrations()
    .then((applied) => {
      console.log(
        applied.length > 0
          ? `Applied migrations: ${applied.join(', ')}`
          : 'All migrations already applied.'
      );
      return closeDb();
    })
    .catch(async (err) => {
      console.error('Migration failed:', err);
      await closeDb();
      process.exit(1);
    });
}
