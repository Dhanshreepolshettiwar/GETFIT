import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT || 4000),
  databaseUrl: (process.env.DATABASE_URL || '').trim(),
  databaseSsl: process.env.DATABASE_SSL === 'true',
  pgliteDir:
    process.env.PGLITE_DATA_DIR ||
    path.resolve(__dirname, '../../data/pglite'),
  sessionSecret:
    process.env.SESSION_SECRET ||
    'dev-only-insecure-session-secret-change-in-production',
  sessionTtlDays: Number(process.env.SESSION_TTL_DAYS || 30),
  allowPublicRegistration: process.env.ALLOW_PUBLIC_REGISTRATION === 'true',
  ownerName: (process.env.OWNER_NAME || '').trim(),
  ownerEmail: (process.env.OWNER_EMAIL || '').trim().toLowerCase(),
  ownerPassword: process.env.OWNER_PASSWORD || '',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
};

if (
  env.isProduction &&
  (!process.env.SESSION_SECRET ||
    process.env.SESSION_SECRET.includes('replace-with-a-strong'))
) {
  throw new Error(
    'SESSION_SECRET must be set to a strong secret in production.'
  );
}
