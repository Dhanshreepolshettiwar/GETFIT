import { query, closeDb } from '../db/pool';
import { hashPassword } from '../utils/crypto';
import { runMigrations } from '../db/migrate';

function parseArgs(): Record<string, string> {
  const args: Record<string, string> = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--') && argv[i + 1]) {
      args[argv[i].slice(2)] = argv[i + 1];
      i++;
    }
  }
  return args;
}

async function main() {
  const args = parseArgs();
  const email = (args.email || '').trim().toLowerCase();
  const password = args.password || '';
  const name = (args.name || 'Owner').trim();
  const role = args.role === 'member' ? 'member' : 'owner';

  if (!email || !password || password.length < 8) {
    console.error(
      'Usage: npm run create-user -- --email user@example.com --password YourStrongPassword --name "Your Name" [--role owner|member]'
    );
    process.exit(1);
  }

  await runMigrations();

  const existing = await query<{ id: string }>(
    'SELECT id FROM users WHERE email = $1',
    [email]
  );
  if (existing.rows.length > 0) {
    console.error(`User with email ${email} already exists.`);
    process.exit(1);
  }

  const passwordHash = await hashPassword(password);
  const res = await query<{ id: string }>(
    `INSERT INTO users (email, password_hash, name, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [email, passwordHash, name, role]
  );
  const userId = res.rows[0].id;
  await query('INSERT INTO user_profiles (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [userId]);
  await query('INSERT INTO user_settings (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [userId]);

  console.log(`Created ${role} account for ${email} (id: ${userId}).`);
  await closeDb();
}

main().catch(async (err) => {
  console.error(err);
  await closeDb();
  process.exit(1);
});
