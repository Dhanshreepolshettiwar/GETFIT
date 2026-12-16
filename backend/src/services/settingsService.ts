import { query, withTransaction } from '../db/pool';
import { AppError } from '../middleware/errorHandler';
import { hashPassword } from '../utils/crypto';
import {
  ActivityLevel,
  DietaryPreference,
  User,
  UserProfile,
  UserSettings,
} from '../../../shared/types';
import { getUserBundle, mapProfile, mapSettings, mapUser } from './authService';

export async function getSettingsOverview(userId: string, role: 'owner' | 'member') {
  const bundle = await getUserBundle(userId);
  let accessSettings: { allow_public_registration: boolean } | null = null;
  let managedUsers: User[] | null = null;

  if (role === 'owner') {
    const appRes = await query<{ value: string }>(
      "SELECT value FROM app_settings WHERE key = 'allow_public_registration'"
    );
    accessSettings = {
      allow_public_registration: appRes.rows[0]?.value === 'true',
    };
    const usersRes = await query(
      'SELECT id, email, name, role, is_active, created_at FROM users ORDER BY created_at ASC'
    );
    managedUsers = usersRes.rows.map(mapUser);
  }

  return {
    ...bundle,
    accessSettings,
    managedUsers,
  };
}

export async function updateProfile(
  userId: string,
  input: {
    name?: string;
    age?: number | null;
    height_cm?: number | null;
    current_weight_kg?: number | null;
    goal_weight_kg?: number | null;
    activity_level?: ActivityLevel;
    dietary_preference?: DietaryPreference;
    food_exclusions?: string[];
  }
): Promise<{ user: User; profile: UserProfile }> {
  return withTransaction(async (tx) => {
    if (input.name !== undefined) {
      await tx.query(
        'UPDATE users SET name = $1, updated_at = NOW() WHERE id = $2',
        [input.name.trim(), userId]
      );
    }

    const existing = await tx.query(
      'SELECT * FROM user_profiles WHERE user_id = $1',
      [userId]
    );
    const cur = existing.rows[0] || {};

    const next = {
      age: input.age !== undefined ? input.age : cur.age ?? null,
      height_cm:
        input.height_cm !== undefined ? input.height_cm : cur.height_cm ?? null,
      current_weight_kg:
        input.current_weight_kg !== undefined
          ? input.current_weight_kg
          : cur.current_weight_kg ?? null,
      goal_weight_kg:
        input.goal_weight_kg !== undefined
          ? input.goal_weight_kg
          : cur.goal_weight_kg ?? null,
      activity_level:
        input.activity_level ?? cur.activity_level ?? 'moderate',
      dietary_preference:
        input.dietary_preference ?? cur.dietary_preference ?? 'vegetarian',
      food_exclusions:
        input.food_exclusions !== undefined
          ? input.food_exclusions
              .map((s) => s.trim())
              .filter(Boolean)
          : cur.food_exclusions ?? [],
    };

    const profRes = await tx.query(
      `INSERT INTO user_profiles (
        user_id, age, height_cm, current_weight_kg, goal_weight_kg,
        activity_level, dietary_preference, food_exclusions, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,NOW())
      ON CONFLICT (user_id) DO UPDATE SET
        age = EXCLUDED.age,
        height_cm = EXCLUDED.height_cm,
        current_weight_kg = EXCLUDED.current_weight_kg,
        goal_weight_kg = EXCLUDED.goal_weight_kg,
        activity_level = EXCLUDED.activity_level,
        dietary_preference = EXCLUDED.dietary_preference,
        food_exclusions = EXCLUDED.food_exclusions,
        updated_at = NOW()
      RETURNING *`,
      [
        userId,
        next.age,
        next.height_cm,
        next.current_weight_kg,
        next.goal_weight_kg,
        next.activity_level,
        next.dietary_preference,
        JSON.stringify(next.food_exclusions),
      ]
    );

    const userRes = await tx.query('SELECT * FROM users WHERE id = $1', [
      userId,
    ]);

    return {
      user: mapUser(userRes.rows[0]),
      profile: mapProfile(profRes.rows[0]),
    };
  });
}

export async function updateTargets(
  userId: string,
  input: Partial<{
    calorie_target: number;
    protein_target_g: number;
    carbs_target_g: number;
    fat_target_g: number;
    fibre_target_g: number;
    water_target_ml: number;
    step_target: number;
    weight_unit: 'kg' | 'lb';
    measurement_unit: 'cm' | 'in';
    volume_unit: 'ml' | 'oz';
  }>
): Promise<UserSettings> {
  const existing = await query('SELECT * FROM user_settings WHERE user_id = $1', [
    userId,
  ]);
  const cur = existing.rows[0] || {};

  const res = await query(
    `INSERT INTO user_settings (
      user_id, calorie_target, protein_target_g, carbs_target_g, fat_target_g,
      fibre_target_g, water_target_ml, step_target,
      weight_unit, measurement_unit, volume_unit, updated_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW())
    ON CONFLICT (user_id) DO UPDATE SET
      calorie_target = EXCLUDED.calorie_target,
      protein_target_g = EXCLUDED.protein_target_g,
      carbs_target_g = EXCLUDED.carbs_target_g,
      fat_target_g = EXCLUDED.fat_target_g,
      fibre_target_g = EXCLUDED.fibre_target_g,
      water_target_ml = EXCLUDED.water_target_ml,
      step_target = EXCLUDED.step_target,
      weight_unit = EXCLUDED.weight_unit,
      measurement_unit = EXCLUDED.measurement_unit,
      volume_unit = EXCLUDED.volume_unit,
      updated_at = NOW()
    RETURNING *`,
    [
      userId,
      input.calorie_target ?? Number(cur.calorie_target ?? 1900),
      input.protein_target_g ?? Number(cur.protein_target_g ?? 95),
      input.carbs_target_g ?? Number(cur.carbs_target_g ?? 220),
      input.fat_target_g ?? Number(cur.fat_target_g ?? 60),
      input.fibre_target_g ?? Number(cur.fibre_target_g ?? 32),
      input.water_target_ml ?? Number(cur.water_target_ml ?? 2500),
      input.step_target ?? Number(cur.step_target ?? 8000),
      input.weight_unit ?? cur.weight_unit ?? 'kg',
      input.measurement_unit ?? cur.measurement_unit ?? 'cm',
      input.volume_unit ?? cur.volume_unit ?? 'ml',
    ]
  );

  return mapSettings(res.rows[0]);
}

export async function setPublicRegistration(
  allow: boolean
): Promise<{ allow_public_registration: boolean }> {
  await query(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES ('allow_public_registration', $1, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [allow ? 'true' : 'false']
  );
  return { allow_public_registration: allow };
}

export async function createMemberAccount(input: {
  name: string;
  email: string;
  password: string;
  role?: 'owner' | 'member';
}): Promise<User> {
  const email = input.email.trim().toLowerCase();
  const existing = await query('SELECT id FROM users WHERE email = $1', [
    email,
  ]);
  if (existing.rows.length > 0) {
    throw new AppError(409, 'Email already exists', 'EMAIL_EXISTS');
  }
  const passwordHash = await hashPassword(input.password);
  return withTransaction(async (tx) => {
    const res = await tx.query(
      `INSERT INTO users (email, password_hash, name, role)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [email, passwordHash, input.name.trim(), input.role || 'member']
    );
    const created = res.rows[0];
    await tx.query('INSERT INTO user_profiles (user_id) VALUES ($1)', [
      created.id,
    ]);
    await tx.query('INSERT INTO user_settings (user_id) VALUES ($1)', [
      created.id,
    ]);
    return mapUser(created);
  });
}

export async function updateMemberStatus(
  ownerUserId: string,
  targetUserId: string,
  isActive: boolean
): Promise<User> {
  if (ownerUserId === targetUserId && !isActive) {
    throw new AppError(
      400,
      'You cannot disable your own active owner account.',
      'CANNOT_DISABLE_SELF'
    );
  }
  const res = await query(
    `UPDATE users SET is_active = $1, updated_at = NOW()
     WHERE id = $2
     RETURNING *`,
    [isActive, targetUserId]
  );
  if (res.rows.length === 0) {
    throw new AppError(404, 'User not found', 'NOT_FOUND');
  }
  if (!isActive) {
    await query('DELETE FROM sessions WHERE user_id = $1', [targetUserId]);
  }
  return mapUser(res.rows[0]);
}
