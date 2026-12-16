import { query, withTransaction } from '../db/pool';
import { AppError } from '../middleware/errorHandler';
import { normalizeDateValue } from '../utils/date';
import {
  ExerciseLibraryItem,
  WorkoutCategory,
  WorkoutExerciseLog,
  WorkoutLog,
  WorkoutPlan,
  WorkoutPlanExercise,
} from '../../../shared/types';

function mapExercise(row: any): ExerciseLibraryItem {
  return {
    id: row.id,
    user_id: row.user_id || null,
    name: row.name,
    category: row.category as WorkoutCategory,
    muscle_group: row.muscle_group,
    default_sets:
      row.default_sets !== null && row.default_sets !== undefined
        ? Number(row.default_sets)
        : null,
    default_reps:
      row.default_reps !== null && row.default_reps !== undefined
        ? Number(row.default_reps)
        : null,
    default_duration_min:
      row.default_duration_min !== null &&
      row.default_duration_min !== undefined
        ? Number(row.default_duration_min)
        : null,
    instructions: row.instructions || null,
    is_custom: Boolean(row.is_custom),
  };
}

export async function listExercises(
  userId: string,
  category?: string
): Promise<ExerciseLibraryItem[]> {
  const res = await query(
    `SELECT * FROM exercises
     WHERE user_id IS NULL OR user_id = $1
     ORDER BY is_custom DESC, category ASC, name ASC`,
    [userId]
  );
  let items = res.rows.map(mapExercise);
  if (category && category !== 'All') {
    items = items.filter((e) => e.category === category);
  }
  return items;
}

export async function createCustomExercise(
  userId: string,
  input: {
    name: string;
    category: WorkoutCategory;
    muscle_group: string;
    default_sets?: number | null;
    default_reps?: number | null;
    default_duration_min?: number | null;
    instructions?: string | null;
  }
): Promise<ExerciseLibraryItem> {
  const res = await query(
    `INSERT INTO exercises (
      user_id, name, category, muscle_group,
      default_sets, default_reps, default_duration_min, instructions, is_custom
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,TRUE)
    RETURNING *`,
    [
      userId,
      input.name.trim(),
      input.category,
      input.muscle_group.trim(),
      input.default_sets ?? null,
      input.default_reps ?? null,
      input.default_duration_min ?? null,
      input.instructions?.trim() || null,
    ]
  );
  return mapExercise(res.rows[0]);
}

export async function listWorkoutPlans(userId: string): Promise<WorkoutPlan[]> {
  const plansRes = await query(
    `SELECT * FROM workout_plans
     WHERE user_id = $1
     ORDER BY is_template ASC, day_of_week ASC NULLS LAST, created_at ASC`,
    [userId]
  );
  if (plansRes.rows.length === 0) return [];
  const ids = plansRes.rows.map((p) => p.id);
  const exRes = await query(
    `SELECT * FROM workout_plan_exercises
     WHERE workout_plan_id = ANY($1::uuid[])
     ORDER BY sort_order ASC`,
    [ids]
  );

  const byPlan = new Map<string, WorkoutPlanExercise[]>();
  for (const row of exRes.rows) {
    const list = byPlan.get(row.workout_plan_id) || [];
    list.push({
      id: row.id,
      workout_plan_id: row.workout_plan_id,
      exercise_id: row.exercise_id || null,
      exercise_name: row.exercise_name,
      muscle_group: row.muscle_group,
      sets:
        row.sets !== null && row.sets !== undefined ? Number(row.sets) : null,
      reps:
        row.reps !== null && row.reps !== undefined ? Number(row.reps) : null,
      weight_kg:
        row.weight_kg !== null && row.weight_kg !== undefined
          ? Number(row.weight_kg)
          : null,
      duration_min:
        row.duration_min !== null && row.duration_min !== undefined
          ? Number(row.duration_min)
          : null,
      notes: row.notes || null,
      sort_order: Number(row.sort_order || 0),
    });
    byPlan.set(row.workout_plan_id, list);
  }

  return plansRes.rows.map((row) => ({
    id: row.id,
    user_id: row.user_id,
    title: row.title,
    day_of_week:
      row.day_of_week !== null && row.day_of_week !== undefined
        ? Number(row.day_of_week)
        : null,
    category: row.category as WorkoutCategory,
    notes: row.notes || null,
    is_template: Boolean(row.is_template),
    exercises: byPlan.get(row.id) || [],
    created_at: new Date(row.created_at).toISOString(),
    updated_at: new Date(row.updated_at).toISOString(),
  }));
}

export interface WorkoutExerciseInput {
  exercise_id?: string | null;
  exercise_name: string;
  muscle_group: string;
  sets?: number | null;
  reps?: number | null;
  weight_kg?: number | null;
  duration_min?: number | null;
  notes?: string | null;
}

export async function createWorkoutPlan(
  userId: string,
  input: {
    title: string;
    day_of_week?: number | null;
    category: WorkoutCategory;
    notes?: string | null;
    is_template?: boolean;
    exercises: WorkoutExerciseInput[];
  }
): Promise<WorkoutPlan> {
  const planId = await withTransaction(async (tx) => {
    const res = await tx.query<{ id: string }>(
      `INSERT INTO workout_plans (
        user_id, title, day_of_week, category, notes, is_template
      ) VALUES ($1,$2,$3,$4,$5,$6)
      RETURNING id`,
      [
        userId,
        input.title.trim(),
        input.is_template ? null : input.day_of_week ?? null,
        input.category,
        input.notes?.trim() || null,
        Boolean(input.is_template),
      ]
    );
    const id = res.rows[0].id;
    for (let i = 0; i < input.exercises.length; i++) {
      const ex = input.exercises[i];
      await tx.query(
        `INSERT INTO workout_plan_exercises (
          workout_plan_id, exercise_id, exercise_name, muscle_group,
          sets, reps, weight_kg, duration_min, notes, sort_order
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          id,
          ex.exercise_id ?? null,
          ex.exercise_name.trim(),
          ex.muscle_group.trim(),
          ex.sets ?? null,
          ex.reps ?? null,
          ex.weight_kg ?? null,
          ex.duration_min ?? null,
          ex.notes?.trim() || null,
          i,
        ]
      );
    }
    return id;
  });

  const all = await listWorkoutPlans(userId);
  const created = all.find((p) => p.id === planId);
  if (!created) throw new AppError(500, 'Failed to load workout plan', 'INTERNAL');
  return created;
}

export async function updateWorkoutPlan(
  userId: string,
  planId: string,
  input: {
    title?: string;
    day_of_week?: number | null;
    category?: WorkoutCategory;
    notes?: string | null;
    is_template?: boolean;
    exercises?: WorkoutExerciseInput[];
  }
): Promise<WorkoutPlan> {
  await withTransaction(async (tx) => {
    const existing = await tx.query(
      'SELECT * FROM workout_plans WHERE id = $1 AND user_id = $2',
      [planId, userId]
    );
    if (existing.rows.length === 0) {
      throw new AppError(404, 'Workout plan not found', 'NOT_FOUND');
    }
    const cur = existing.rows[0];
    const nextIsTpl =
      input.is_template !== undefined ? input.is_template : cur.is_template;

    await tx.query(
      `UPDATE workout_plans SET
        title = $1,
        day_of_week = $2,
        category = $3,
        notes = $4,
        is_template = $5,
        updated_at = NOW()
       WHERE id = $6 AND user_id = $7`,
      [
        input.title?.trim() ?? cur.title,
        nextIsTpl
          ? null
          : input.day_of_week !== undefined
          ? input.day_of_week
          : cur.day_of_week,
        input.category ?? cur.category,
        input.notes !== undefined ? input.notes : cur.notes,
        nextIsTpl,
        planId,
        userId,
      ]
    );

    if (input.exercises) {
      await tx.query(
        'DELETE FROM workout_plan_exercises WHERE workout_plan_id = $1',
        [planId]
      );
      for (let i = 0; i < input.exercises.length; i++) {
        const ex = input.exercises[i];
        await tx.query(
          `INSERT INTO workout_plan_exercises (
            workout_plan_id, exercise_id, exercise_name, muscle_group,
            sets, reps, weight_kg, duration_min, notes, sort_order
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [
            planId,
            ex.exercise_id ?? null,
            ex.exercise_name.trim(),
            ex.muscle_group.trim(),
            ex.sets ?? null,
            ex.reps ?? null,
            ex.weight_kg ?? null,
            ex.duration_min ?? null,
            ex.notes?.trim() || null,
            i,
          ]
        );
      }
    }
  });

  const all = await listWorkoutPlans(userId);
  const updated = all.find((p) => p.id === planId);
  if (!updated) throw new AppError(404, 'Workout plan not found', 'NOT_FOUND');
  return updated;
}

export async function deleteWorkoutPlan(
  userId: string,
  planId: string
): Promise<void> {
  const res = await query(
    'DELETE FROM workout_plans WHERE id = $1 AND user_id = $2 RETURNING id',
    [planId, userId]
  );
  if (res.rows.length === 0) {
    throw new AppError(404, 'Workout plan not found', 'NOT_FOUND');
  }
}

export async function applyWorkoutTemplateToDay(
  userId: string,
  templateId: string,
  dayOfWeek: number
): Promise<WorkoutPlan> {
  const all = await listWorkoutPlans(userId);
  const tpl = all.find((p) => p.id === templateId);
  if (!tpl) {
    throw new AppError(404, 'Workout template not found', 'NOT_FOUND');
  }

  return createWorkoutPlan(userId, {
    title: tpl.title,
    day_of_week: dayOfWeek,
    category: tpl.category,
    notes: tpl.notes,
    is_template: false,
    exercises: tpl.exercises.map((e) => ({
      exercise_id: e.exercise_id,
      exercise_name: e.exercise_name,
      muscle_group: e.muscle_group,
      sets: e.sets,
      reps: e.reps,
      weight_kg: e.weight_kg,
      duration_min: e.duration_min,
      notes: e.notes,
    })),
  });
}

export async function listWorkoutLogs(
  userId: string,
  limit = 60
): Promise<WorkoutLog[]> {
  const logsRes = await query(
    `SELECT * FROM workout_logs
     WHERE user_id = $1
     ORDER BY log_date DESC, created_at DESC
     LIMIT $2`,
    [userId, limit]
  );
  if (logsRes.rows.length === 0) return [];
  const ids = logsRes.rows.map((r) => r.id);
  const exRes = await query(
    `SELECT * FROM workout_exercise_logs
     WHERE workout_log_id = ANY($1::uuid[])
     ORDER BY created_at ASC`,
    [ids]
  );

  const byLog = new Map<string, WorkoutExerciseLog[]>();
  for (const row of exRes.rows) {
    const list = byLog.get(row.workout_log_id) || [];
    list.push({
      id: row.id,
      workout_log_id: row.workout_log_id,
      exercise_id: row.exercise_id || null,
      exercise_name: row.exercise_name,
      muscle_group: row.muscle_group,
      sets:
        row.sets !== null && row.sets !== undefined ? Number(row.sets) : null,
      reps:
        row.reps !== null && row.reps !== undefined ? Number(row.reps) : null,
      weight_kg:
        row.weight_kg !== null && row.weight_kg !== undefined
          ? Number(row.weight_kg)
          : null,
      duration_min:
        row.duration_min !== null && row.duration_min !== undefined
          ? Number(row.duration_min)
          : null,
      notes: row.notes || null,
      log_date: normalizeDateValue(row.log_date),
    });
    byLog.set(row.workout_log_id, list);
  }

  return logsRes.rows.map((row) => ({
    id: row.id,
    user_id: row.user_id,
    log_date: normalizeDateValue(row.log_date),
    workout_plan_id: row.workout_plan_id || null,
    title: row.title,
    category: row.category as WorkoutCategory,
    completed: Boolean(row.completed),
    duration_min:
      row.duration_min !== null && row.duration_min !== undefined
        ? Number(row.duration_min)
        : null,
    notes: row.notes || null,
    exercises: byLog.get(row.id) || [],
    created_at: new Date(row.created_at).toISOString(),
    updated_at: new Date(row.updated_at).toISOString(),
  }));
}

export async function createWorkoutLog(
  userId: string,
  input: {
    log_date: string;
    workout_plan_id?: string | null;
    title: string;
    category: WorkoutCategory;
    completed?: boolean;
    duration_min?: number | null;
    notes?: string | null;
    exercises?: WorkoutExerciseInput[];
  }
): Promise<WorkoutLog> {
  const logId = await withTransaction(async (tx) => {
    const res = await tx.query<{ id: string }>(
      `INSERT INTO workout_logs (
        user_id, log_date, workout_plan_id, title, category,
        completed, duration_min, notes
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      RETURNING id`,
      [
        userId,
        input.log_date,
        input.workout_plan_id ?? null,
        input.title.trim(),
        input.category,
        input.completed !== false,
        input.duration_min ?? null,
        input.notes?.trim() || null,
      ]
    );
    const id = res.rows[0].id;
    for (const ex of input.exercises || []) {
      await tx.query(
        `INSERT INTO workout_exercise_logs (
          workout_log_id, user_id, exercise_id, exercise_name, muscle_group,
          sets, reps, weight_kg, duration_min, notes, log_date
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          id,
          userId,
          ex.exercise_id ?? null,
          ex.exercise_name.trim(),
          ex.muscle_group.trim(),
          ex.sets ?? null,
          ex.reps ?? null,
          ex.weight_kg ?? null,
          ex.duration_min ?? null,
          ex.notes?.trim() || null,
          input.log_date,
        ]
      );
    }
    return id;
  });

  const logs = await listWorkoutLogs(userId, 60);
  const created = logs.find((l) => l.id === logId);
  if (!created) throw new AppError(500, 'Failed to load workout log', 'INTERNAL');
  return created;
}

export async function updateWorkoutLog(
  userId: string,
  logId: string,
  input: {
    completed?: boolean;
    duration_min?: number | null;
    notes?: string | null;
    title?: string;
    exercises?: WorkoutExerciseInput[];
  }
): Promise<WorkoutLog> {
  await withTransaction(async (tx) => {
    const existing = await tx.query(
      'SELECT * FROM workout_logs WHERE id = $1 AND user_id = $2',
      [logId, userId]
    );
    if (existing.rows.length === 0) {
      throw new AppError(404, 'Workout log not found', 'NOT_FOUND');
    }
    const cur = existing.rows[0];
    await tx.query(
      `UPDATE workout_logs SET
        completed = $1,
        duration_min = $2,
        notes = $3,
        title = $4,
        updated_at = NOW()
       WHERE id = $5 AND user_id = $6`,
      [
        input.completed !== undefined ? input.completed : cur.completed,
        input.duration_min !== undefined ? input.duration_min : cur.duration_min,
        input.notes !== undefined ? input.notes : cur.notes,
        input.title?.trim() ?? cur.title,
        logId,
        userId,
      ]
    );

    if (input.exercises) {
      await tx.query(
        'DELETE FROM workout_exercise_logs WHERE workout_log_id = $1 AND user_id = $2',
        [logId, userId]
      );
      const logDate = normalizeDateValue(cur.log_date);
      for (const ex of input.exercises) {
        await tx.query(
          `INSERT INTO workout_exercise_logs (
            workout_log_id, user_id, exercise_id, exercise_name, muscle_group,
            sets, reps, weight_kg, duration_min, notes, log_date
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [
            logId,
            userId,
            ex.exercise_id ?? null,
            ex.exercise_name.trim(),
            ex.muscle_group.trim(),
            ex.sets ?? null,
            ex.reps ?? null,
            ex.weight_kg ?? null,
            ex.duration_min ?? null,
            ex.notes?.trim() || null,
            logDate,
          ]
        );
      }
    }
  });

  const logs = await listWorkoutLogs(userId, 60);
  const updated = logs.find((l) => l.id === logId);
  if (!updated) throw new AppError(404, 'Workout log not found', 'NOT_FOUND');
  return updated;
}

export async function deleteWorkoutLog(
  userId: string,
  logId: string
): Promise<void> {
  const res = await query(
    'DELETE FROM workout_logs WHERE id = $1 AND user_id = $2 RETURNING id',
    [logId, userId]
  );
  if (res.rows.length === 0) {
    throw new AppError(404, 'Workout log not found', 'NOT_FOUND');
  }
}

export async function getExerciseProgress(
  userId: string,
  exerciseName?: string
) {
  const namesRes = await query<{ exercise_name: string }>(
    `SELECT DISTINCT exercise_name
     FROM workout_exercise_logs
     WHERE user_id = $1
     ORDER BY exercise_name ASC`,
    [userId]
  );
  const trackedNames = namesRes.rows.map((r) => r.exercise_name);
  const targetName = exerciseName || trackedNames[0] || '';

  if (!targetName) {
    return { tracked_exercises: [], selected_exercise: '', entries: [] };
  }

  const entriesRes = await query(
    `SELECT * FROM workout_exercise_logs
     WHERE user_id = $1 AND LOWER(exercise_name) = LOWER($2)
     ORDER BY log_date ASC, created_at ASC`,
    [userId, targetName]
  );

  return {
    tracked_exercises: trackedNames,
    selected_exercise: targetName,
    entries: entriesRes.rows.map((r) => ({
      id: r.id,
      log_date: normalizeDateValue(r.log_date),
      sets: r.sets !== null ? Number(r.sets) : null,
      reps: r.reps !== null ? Number(r.reps) : null,
      weight_kg: r.weight_kg !== null ? Number(r.weight_kg) : null,
      duration_min: r.duration_min !== null ? Number(r.duration_min) : null,
      notes: r.notes || null,
    })),
  };
}
