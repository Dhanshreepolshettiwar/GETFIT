import { query, closeDb } from './pool';
import { SEED_EXERCISES, SEED_FOODS } from './seedData';
import { env } from '../config/env';
import { hashPassword } from '../utils/crypto';

export async function seedDatabase(): Promise<void> {
  for (const food of SEED_FOODS) {
    await query(
      `INSERT INTO foods (
        slug, name, category, grocery_category, measurement_type,
        reference_grams, calories, protein_g, carbs_g, fat_g, fibre_g, sugar_g,
        is_estimated, source_type, dietary_tags, notes
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb,$16)
      ON CONFLICT (slug) DO UPDATE SET
        name = EXCLUDED.name,
        category = EXCLUDED.category,
        grocery_category = EXCLUDED.grocery_category,
        measurement_type = EXCLUDED.measurement_type,
        reference_grams = EXCLUDED.reference_grams,
        calories = EXCLUDED.calories,
        protein_g = EXCLUDED.protein_g,
        carbs_g = EXCLUDED.carbs_g,
        fat_g = EXCLUDED.fat_g,
        fibre_g = EXCLUDED.fibre_g,
        sugar_g = EXCLUDED.sugar_g,
        is_estimated = EXCLUDED.is_estimated,
        source_type = EXCLUDED.source_type,
        dietary_tags = EXCLUDED.dietary_tags,
        notes = EXCLUDED.notes`,
      [
        food.slug,
        food.name,
        food.category,
        food.grocery_category,
        food.measurement_type,
        food.reference_grams,
        food.calories,
        food.protein_g,
        food.carbs_g,
        food.fat_g,
        food.fibre_g,
        food.sugar_g,
        food.is_estimated,
        food.source_type,
        JSON.stringify(food.dietary_tags),
        food.notes,
      ]
    );
  }

  for (const ex of SEED_EXERCISES) {
    await query(
      `INSERT INTO exercises (
        slug, user_id, name, category, muscle_group,
        default_sets, default_reps, default_duration_min, instructions, is_custom
      ) VALUES ($1, NULL, $2, $3, $4, $5, $6, $7, $8, FALSE)
      ON CONFLICT (slug) DO UPDATE SET
        name = EXCLUDED.name,
        category = EXCLUDED.category,
        muscle_group = EXCLUDED.muscle_group,
        default_sets = EXCLUDED.default_sets,
        default_reps = EXCLUDED.default_reps,
        default_duration_min = EXCLUDED.default_duration_min,
        instructions = EXCLUDED.instructions`,
      [
        ex.slug,
        ex.name,
        ex.category,
        ex.muscle_group,
        ex.default_sets,
        ex.default_reps,
        ex.default_duration_min,
        ex.instructions,
      ]
    );
  }

  // Ensure app_settings has initial public registration flag
  await query(
    `INSERT INTO app_settings (key, value)
     VALUES ('allow_public_registration', $1)
     ON CONFLICT (key) DO NOTHING`,
    [env.allowPublicRegistration ? 'true' : 'false']
  );

  // Optionally bootstrap owner account if OWNER_EMAIL + OWNER_PASSWORD env vars are provided
  if (env.ownerEmail && env.ownerPassword) {
    const existing = await query<{ id: string }>(
      'SELECT id FROM users WHERE email = $1',
      [env.ownerEmail]
    );
    if (existing.rows.length === 0) {
      const passwordHash = await hashPassword(env.ownerPassword);
      const userRes = await query<{ id: string }>(
        `INSERT INTO users (email, password_hash, name, role)
         VALUES ($1, $2, $3, 'owner')
         RETURNING id`,
        [env.ownerEmail, passwordHash, env.ownerName || 'Owner']
      );
      const userId = userRes.rows[0].id;
      await query('INSERT INTO user_profiles (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [userId]);
      await query('INSERT INTO user_settings (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [userId]);
    }
  }
}

if (require.main === module) {
  seedDatabase()
    .then(async () => {
      console.log(
        `Seeded ${SEED_FOODS.length} Indian vegetarian foods and ${SEED_EXERCISES.length} exercises.`
      );
      await closeDb();
    })
    .catch(async (err) => {
      console.error('Seed failed:', err);
      await closeDb();
      process.exit(1);
    });
}
