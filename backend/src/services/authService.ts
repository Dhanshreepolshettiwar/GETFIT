import { env } from '../config/env';
import { query, withTransaction } from '../db/pool';
import { AppError } from '../middleware/errorHandler';
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from '../utils/crypto';
import { User, UserProfile, UserSettings } from '../../../shared/types';

export function mapUser(row: any): User {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    is_active: Boolean(row.is_active),
    created_at: new Date(row.created_at).toISOString(),
  };
}

export function mapProfile(row: any): UserProfile {
  return {
    user_id: row.user_id,
    age: row.age !== null && row.age !== undefined ? Number(row.age) : null,
    height_cm:
      row.height_cm !== null && row.height_cm !== undefined
        ? Number(row.height_cm)
        : null,
    current_weight_kg:
      row.current_weight_kg !== null && row.current_weight_kg !== undefined
        ? Number(row.current_weight_kg)
        : null,
    goal_weight_kg:
      row.goal_weight_kg !== null && row.goal_weight_kg !== undefined
        ? Number(row.goal_weight_kg)
        : null,
    activity_level: row.activity_level,
    dietary_preference: row.dietary_preference,
    food_exclusions: Array.isArray(row.food_exclusions)
      ? row.food_exclusions
      : [],
    updated_at: new Date(row.updated_at).toISOString(),
  };
}

export function mapSettings(row: any): UserSettings {
  return {
    user_id: row.user_id,
    calorie_target: Number(row.calorie_target),
    protein_target_g: Number(row.protein_target_g),
    carbs_target_g: Number(row.carbs_target_g),
    fat_target_g: Number(row.fat_target_g),
    fibre_target_g: Number(row.fibre_target_g),
    water_target_ml: Number(row.water_target_ml),
    step_target: Number(row.step_target),
    weight_unit: row.weight_unit,
    measurement_unit: row.measurement_unit,
    volume_unit: row.volume_unit,
    updated_at: new Date(row.updated_at).toISOString(),
  };
}

export async function getSetupStatus(): Promise<{
  needsInitialSetup: boolean;
  publicRegistrationEnabled: boolean;
}> {
  const countRes = await query<{ cnt: string }>(
    'SELECT COUNT(*)::text AS cnt FROM users'
  );
  const userCount = Number(countRes.rows[0]?.cnt || 0);

  const settingRes = await query<{ value: string }>(
    "SELECT value FROM app_settings WHERE key = 'allow_public_registration'"
  );
  const publicReg = settingRes.rows[0]?.value === 'true';

  return {
    needsInitialSetup: userCount === 0,
    publicRegistrationEnabled: publicReg,
  };
}

async function createSessionForUser(userId: string): Promise<string> {
  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(
    Date.now() + env.sessionTtlDays * 24 * 60 * 60 * 1000
  );
  await query(
    `INSERT INTO sessions (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [userId, tokenHash, expiresAt.toISOString()]
  );
  return rawToken;
}

export async function setupOwnerAccount(input: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: User; token: string }> {
  const email = input.email.trim().toLowerCase();
  const passwordHash = await hashPassword(input.password);

  const user = await withTransaction(async (tx) => {
    const countRes = await tx.query<{ cnt: string }>(
      'SELECT COUNT(*)::text AS cnt FROM users'
    );
    if (Number(countRes.rows[0]?.cnt || 0) > 0) {
      throw new AppError(
        403,
        'Initial setup is already completed. Please sign in.',
        'SETUP_ALREADY_COMPLETED'
      );
    }

    const userRes = await tx.query(
      `INSERT INTO users (email, password_hash, name, role)
       VALUES ($1, $2, $3, 'owner')
       RETURNING *`,
      [email, passwordHash, input.name.trim()]
    );
    const created = userRes.rows[0];
    await tx.query('INSERT INTO user_profiles (user_id) VALUES ($1)', [
      created.id,
    ]);
    await tx.query('INSERT INTO user_settings (user_id) VALUES ($1)', [
      created.id,
    ]);
    return mapUser(created);
  });

  const token = await createSessionForUser(user.id);
  return { user, token };
}

export async function registerPublicUser(input: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: User; token: string }> {
  const status = await getSetupStatus();
  if (!status.publicRegistrationEnabled) {
    throw new AppError(
      403,
      'Public registration is disabled by the owner.',
      'REGISTRATION_DISABLED'
    );
  }

  const email = input.email.trim().toLowerCase();
  const existing = await query('SELECT id FROM users WHERE email = $1', [
    email,
  ]);
  if (existing.rows.length > 0) {
    throw new AppError(
      409,
      'An account with this email already exists.',
      'EMAIL_EXISTS'
    );
  }

  const passwordHash = await hashPassword(input.password);
  const user = await withTransaction(async (tx) => {
    const userRes = await tx.query(
      `INSERT INTO users (email, password_hash, name, role)
       VALUES ($1, $2, $3, 'member')
       RETURNING *`,
      [email, passwordHash, input.name.trim()]
    );
    const created = userRes.rows[0];
    await tx.query('INSERT INTO user_profiles (user_id) VALUES ($1)', [
      created.id,
    ]);
    await tx.query('INSERT INTO user_settings (user_id) VALUES ($1)', [
      created.id,
    ]);
    return mapUser(created);
  });

  const token = await createSessionForUser(user.id);
  return { user, token };
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ user: User; token: string }> {
  const email = input.email.trim().toLowerCase();
  const res = await query('SELECT * FROM users WHERE email = $1', [email]);
  if (res.rows.length === 0) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }
  const row = res.rows[0];
  if (!row.is_active) {
    throw new AppError(403, 'Account has been disabled', 'ACCOUNT_DISABLED');
  }
  const ok = await verifyPassword(input.password, row.password_hash);
  if (!ok) {
    throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const token = await createSessionForUser(row.id);
  return { user: mapUser(row), token };
}

export async function logoutSession(sessionId: string): Promise<void> {
  await query('DELETE FROM sessions WHERE id = $1', [sessionId]);
}

export async function getUserBundle(userId: string): Promise<{
  user: User;
  profile: UserProfile;
  settings: UserSettings;
}> {
  const userRes = await query('SELECT * FROM users WHERE id = $1', [userId]);
  if (userRes.rows.length === 0) {
    throw new AppError(404, 'User not found', 'NOT_FOUND');
  }

  let profRes = await query('SELECT * FROM user_profiles WHERE user_id = $1', [
    userId,
  ]);
  if (profRes.rows.length === 0) {
    profRes = await query(
      'INSERT INTO user_profiles (user_id) VALUES ($1) RETURNING *',
      [userId]
    );
  }

  let setRes = await query('SELECT * FROM user_settings WHERE user_id = $1', [
    userId,
  ]);
  if (setRes.rows.length === 0) {
    setRes = await query(
      'INSERT INTO user_settings (user_id) VALUES ($1) RETURNING *',
      [userId]
    );
  }

  return {
    user: mapUser(userRes.rows[0]),
    profile: mapProfile(profRes.rows[0]),
    settings: mapSettings(setRes.rows[0]),
  };
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const res = await query<{ password_hash: string }>(
    'SELECT password_hash FROM users WHERE id = $1',
    [userId]
  );
  if (res.rows.length === 0) {
    throw new AppError(404, 'User not found', 'NOT_FOUND');
  }
  const ok = await verifyPassword(currentPassword, res.rows[0].password_hash);
  if (!ok) {
    throw new AppError(
      400,
      'Current password is incorrect',
      'INVALID_PASSWORD'
    );
  }
  const nextHash = await hashPassword(newPassword);
  await query(
    'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2',
    [nextHash, userId]
  );
}
