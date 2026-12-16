import { query } from '../db/pool';
import { AppError } from '../middleware/errorHandler';
import {
  addDaysISO,
  getMondayISO,
  normalizeDateValue,
  todayISO,
} from '../utils/date';
import {
  BodyMeasurement,
  StepLog,
  WaterLog,
  WeightLog,
} from '../../../shared/types';
import { getUserBundle } from './authService';

function mapWaterLog(row: any): WaterLog {
  return {
    id: row.id,
    user_id: row.user_id,
    log_date: normalizeDateValue(row.log_date),
    amount_ml: Number(row.amount_ml),
    notes: row.notes || null,
    logged_at: new Date(row.logged_at).toISOString(),
    created_at: new Date(row.created_at).toISOString(),
  };
}

function mapWeightLog(row: any): WeightLog {
  return {
    id: row.id,
    user_id: row.user_id,
    log_date: normalizeDateValue(row.log_date),
    weight_kg: Number(row.weight_kg),
    notes: row.notes || null,
    created_at: new Date(row.created_at).toISOString(),
  };
}

function mapMeasurement(row: any): BodyMeasurement {
  return {
    id: row.id,
    user_id: row.user_id,
    log_date: normalizeDateValue(row.log_date),
    waist_cm:
      row.waist_cm !== null && row.waist_cm !== undefined
        ? Number(row.waist_cm)
        : null,
    hip_cm:
      row.hip_cm !== null && row.hip_cm !== undefined
        ? Number(row.hip_cm)
        : null,
    thigh_cm:
      row.thigh_cm !== null && row.thigh_cm !== undefined
        ? Number(row.thigh_cm)
        : null,
    arm_cm:
      row.arm_cm !== null && row.arm_cm !== undefined
        ? Number(row.arm_cm)
        : null,
    notes: row.notes || null,
    created_at: new Date(row.created_at).toISOString(),
  };
}

function mapStepLog(row: any): StepLog {
  return {
    id: row.id,
    user_id: row.user_id,
    log_date: normalizeDateValue(row.log_date),
    steps: Number(row.steps),
    walking_duration_min:
      row.walking_duration_min !== null && row.walking_duration_min !== undefined
        ? Number(row.walking_duration_min)
        : null,
    distance_km:
      row.distance_km !== null && row.distance_km !== undefined
        ? Number(row.distance_km)
        : null,
    notes: row.notes || null,
    created_at: new Date(row.created_at).toISOString(),
  };
}

// --- Water ---
export async function getWaterOverview(userId: string, date: string) {
  const startDate = addDaysISO(date, -13);
  const [{ settings }, dayRes, histRes] = await Promise.all([
    getUserBundle(userId),
    query(
      `SELECT * FROM water_logs
       WHERE user_id = $1 AND log_date = $2
       ORDER BY logged_at DESC, created_at DESC`,
      [userId, date]
    ),
    query(
      `SELECT log_date, SUM(amount_ml)::integer AS total_ml
       FROM water_logs
       WHERE user_id = $1 AND log_date >= $2 AND log_date <= $3
       GROUP BY log_date
       ORDER BY log_date ASC`,
      [userId, startDate, date]
    ),
  ]);

  const entries = dayRes.rows.map(mapWaterLog);
  const totalMl = entries.reduce((sum, e) => sum + e.amount_ml, 0);

  const byDate = new Map<string, number>();
  for (const row of histRes.rows) {
    byDate.set(normalizeDateValue(row.log_date), Number(row.total_ml));
  }

  const weeklyChart: Array<{ date: string; total_ml: number; target_ml: number }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = addDaysISO(date, -i);
    weeklyChart.push({
      date: d,
      total_ml: byDate.get(d) || 0,
      target_ml: settings.water_target_ml,
    });
  }

  const allHistoryRes = await query(
    `SELECT * FROM water_logs
     WHERE user_id = $1
     ORDER BY log_date DESC, logged_at DESC
     LIMIT 60`,
    [userId]
  );

  return {
    date,
    target_ml: settings.water_target_ml,
    total_ml: totalMl,
    entries,
    weekly_chart: weeklyChart,
    history: allHistoryRes.rows.map(mapWaterLog),
  };
}

export async function createWaterLog(
  userId: string,
  input: { log_date: string; amount_ml: number; notes?: string | null }
): Promise<WaterLog> {
  const res = await query(
    `INSERT INTO water_logs (user_id, log_date, amount_ml, notes)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [userId, input.log_date, input.amount_ml, input.notes?.trim() || null]
  );
  return mapWaterLog(res.rows[0]);
}

export async function updateWaterLog(
  userId: string,
  id: string,
  input: { amount_ml?: number; log_date?: string; notes?: string | null }
): Promise<WaterLog> {
  const existing = await query(
    'SELECT * FROM water_logs WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  if (existing.rows.length === 0) {
    throw new AppError(404, 'Water entry not found', 'NOT_FOUND');
  }
  const cur = existing.rows[0];
  const res = await query(
    `UPDATE water_logs SET
      amount_ml = $1,
      log_date = $2,
      notes = $3
     WHERE id = $4 AND user_id = $5
     RETURNING *`,
    [
      input.amount_ml ?? cur.amount_ml,
      input.log_date ?? normalizeDateValue(cur.log_date),
      input.notes !== undefined ? input.notes : cur.notes,
      id,
      userId,
    ]
  );
  return mapWaterLog(res.rows[0]);
}

export async function deleteWaterLog(userId: string, id: string): Promise<void> {
  const res = await query(
    'DELETE FROM water_logs WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (res.rows.length === 0) {
    throw new AppError(404, 'Water entry not found', 'NOT_FOUND');
  }
}

// --- Weight & Body Measurements ---
export async function getWeightAndMeasurementsOverview(userId: string) {
  const [weightRes, measRes, bundle] = await Promise.all([
    query(
      'SELECT * FROM weight_logs WHERE user_id = $1 ORDER BY log_date DESC, created_at DESC',
      [userId]
    ),
    query(
      'SELECT * FROM body_measurements WHERE user_id = $1 ORDER BY log_date DESC, created_at DESC',
      [userId]
    ),
    getUserBundle(userId),
  ]);

  const weights = weightRes.rows.map(mapWeightLog);
  const measurements = measRes.rows.map(mapMeasurement);

  // Calculate weekly averages grouped by Monday week start
  const weekBuckets = new Map<string, number[]>();
  for (const w of weights) {
    const mon = getMondayISO(w.log_date);
    const list = weekBuckets.get(mon) || [];
    list.push(w.weight_kg);
    weekBuckets.set(mon, list);
  }

  const weeklyAverages = Array.from(weekBuckets.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([week_start, vals]) => ({
      week_start,
      avg_weight_kg:
        Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 100) / 100,
      entries_count: vals.length,
    }));

  const currentWeekAvg =
    weeklyAverages.length > 0
      ? weeklyAverages[weeklyAverages.length - 1].avg_weight_kg
      : null;
  const previousWeekAvg =
    weeklyAverages.length > 1
      ? weeklyAverages[weeklyAverages.length - 2].avg_weight_kg
      : null;
  const weeklyTrendDelta =
    currentWeekAvg !== null && previousWeekAvg !== null
      ? Math.round((currentWeekAvg - previousWeekAvg) * 100) / 100
      : null;

  // Monthly progress (30-day average vs older 30-day or baseline)
  const today = todayISO();
  const d30 = addDaysISO(today, -30);
  const d60 = addDaysISO(today, -60);
  const recent30 = weights.filter((w) => w.log_date >= d30);
  const prev30 = weights.filter((w) => w.log_date >= d60 && w.log_date < d30);

  const avgRecent30 =
    recent30.length > 0
      ? Math.round(
          (recent30.reduce((s, w) => s + w.weight_kg, 0) / recent30.length) * 100
        ) / 100
      : null;
  const avgPrev30 =
    prev30.length > 0
      ? Math.round(
          (prev30.reduce((s, w) => s + w.weight_kg, 0) / prev30.length) * 100
        ) / 100
      : null;

  // Measurement comparison: latest vs earliest (or previous)
  const latestMeasurement = measurements[0] || null;
  const baselineMeasurement =
    measurements.length > 1 ? measurements[measurements.length - 1] : null;

  return {
    weights,
    measurements,
    current_weight_kg:
      weights[0]?.weight_kg ?? bundle.profile.current_weight_kg ?? null,
    goal_weight_kg: bundle.profile.goal_weight_kg ?? null,
    current_week_avg_kg: currentWeekAvg,
    previous_week_avg_kg: previousWeekAvg,
    weekly_trend_delta_kg: weeklyTrendDelta,
    monthly_summary: {
      recent_30d_avg_kg: avgRecent30,
      previous_30d_avg_kg: avgPrev30,
      delta_kg:
        avgRecent30 !== null && avgPrev30 !== null
          ? Math.round((avgRecent30 - avgPrev30) * 100) / 100
          : null,
    },
    weekly_averages: weeklyAverages,
    measurement_comparison: {
      latest: latestMeasurement,
      baseline: baselineMeasurement,
    },
  };
}

export async function createWeightLog(
  userId: string,
  input: { log_date: string; weight_kg: number; notes?: string | null }
): Promise<WeightLog> {
  const res = await query(
    `INSERT INTO weight_logs (user_id, log_date, weight_kg, notes)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [userId, input.log_date, input.weight_kg, input.notes?.trim() || null]
  );
  // Also sync latest weight on profile if this log is >= latest
  await query(
    `UPDATE user_profiles SET current_weight_kg = $1, updated_at = NOW()
     WHERE user_id = $2`,
    [input.weight_kg, userId]
  );
  return mapWeightLog(res.rows[0]);
}

export async function updateWeightLog(
  userId: string,
  id: string,
  input: { log_date?: string; weight_kg?: number; notes?: string | null }
): Promise<WeightLog> {
  const existing = await query(
    'SELECT * FROM weight_logs WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  if (existing.rows.length === 0) {
    throw new AppError(404, 'Weight log not found', 'NOT_FOUND');
  }
  const cur = existing.rows[0];
  const res = await query(
    `UPDATE weight_logs SET log_date = $1, weight_kg = $2, notes = $3
     WHERE id = $4 AND user_id = $5
     RETURNING *`,
    [
      input.log_date ?? normalizeDateValue(cur.log_date),
      input.weight_kg ?? cur.weight_kg,
      input.notes !== undefined ? input.notes : cur.notes,
      id,
      userId,
    ]
  );
  return mapWeightLog(res.rows[0]);
}

export async function deleteWeightLog(userId: string, id: string): Promise<void> {
  const res = await query(
    'DELETE FROM weight_logs WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (res.rows.length === 0) {
    throw new AppError(404, 'Weight log not found', 'NOT_FOUND');
  }
}

export async function createBodyMeasurement(
  userId: string,
  input: {
    log_date: string;
    waist_cm?: number | null;
    hip_cm?: number | null;
    thigh_cm?: number | null;
    arm_cm?: number | null;
    notes?: string | null;
  }
): Promise<BodyMeasurement> {
  const res = await query(
    `INSERT INTO body_measurements (
      user_id, log_date, waist_cm, hip_cm, thigh_cm, arm_cm, notes
    ) VALUES ($1,$2,$3,$4,$5,$6,$7)
    RETURNING *`,
    [
      userId,
      input.log_date,
      input.waist_cm ?? null,
      input.hip_cm ?? null,
      input.thigh_cm ?? null,
      input.arm_cm ?? null,
      input.notes?.trim() || null,
    ]
  );
  return mapMeasurement(res.rows[0]);
}

export async function updateBodyMeasurement(
  userId: string,
  id: string,
  input: Partial<{
    log_date: string;
    waist_cm: number | null;
    hip_cm: number | null;
    thigh_cm: number | null;
    arm_cm: number | null;
    notes: string | null;
  }>
): Promise<BodyMeasurement> {
  const existing = await query(
    'SELECT * FROM body_measurements WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  if (existing.rows.length === 0) {
    throw new AppError(404, 'Measurement entry not found', 'NOT_FOUND');
  }
  const cur = existing.rows[0];
  const res = await query(
    `UPDATE body_measurements SET
      log_date = $1,
      waist_cm = $2,
      hip_cm = $3,
      thigh_cm = $4,
      arm_cm = $5,
      notes = $6
     WHERE id = $7 AND user_id = $8
     RETURNING *`,
    [
      input.log_date ?? normalizeDateValue(cur.log_date),
      input.waist_cm !== undefined ? input.waist_cm : cur.waist_cm,
      input.hip_cm !== undefined ? input.hip_cm : cur.hip_cm,
      input.thigh_cm !== undefined ? input.thigh_cm : cur.thigh_cm,
      input.arm_cm !== undefined ? input.arm_cm : cur.arm_cm,
      input.notes !== undefined ? input.notes : cur.notes,
      id,
      userId,
    ]
  );
  return mapMeasurement(res.rows[0]);
}

export async function deleteBodyMeasurement(
  userId: string,
  id: string
): Promise<void> {
  const res = await query(
    'DELETE FROM body_measurements WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (res.rows.length === 0) {
    throw new AppError(404, 'Measurement entry not found', 'NOT_FOUND');
  }
}

// --- Steps & Activity ---
export async function getStepsOverview(userId: string, date: string) {
  const startDate = addDaysISO(date, -6);
  const [{ settings }, logsRes] = await Promise.all([
    getUserBundle(userId),
    query(
      `SELECT * FROM step_logs
       WHERE user_id = $1
       ORDER BY log_date DESC, created_at DESC
       LIMIT 60`,
      [userId]
    ),
  ]);

  const logs = logsRes.rows.map(mapStepLog);
  const todayLogs = logs.filter((l) => l.log_date === date);
  const todaySteps = todayLogs.reduce((s, l) => s + l.steps, 0);

  const byDate = new Map<string, number>();
  for (const l of logs) {
    byDate.set(l.log_date, (byDate.get(l.log_date) || 0) + l.steps);
  }

  const weeklyChart: Array<{ date: string; steps: number; target: number }> = [];
  for (let i = 0; i < 7; i++) {
    const d = addDaysISO(startDate, i);
    weeklyChart.push({
      date: d,
      steps: byDate.get(d) || 0,
      target: settings.step_target,
    });
  }

  return {
    date,
    target: settings.step_target,
    today_steps: todaySteps,
    today_duration_min: todayLogs.reduce(
      (s, l) => s + (l.walking_duration_min || 0),
      0
    ),
    today_distance_km:
      Math.round(
        todayLogs.reduce((s, l) => s + (l.distance_km || 0), 0) * 100
      ) / 100,
    weekly_chart: weeklyChart,
    history: logs,
  };
}

export async function createStepLog(
  userId: string,
  input: {
    log_date: string;
    steps: number;
    walking_duration_min?: number | null;
    distance_km?: number | null;
    notes?: string | null;
  }
): Promise<StepLog> {
  const res = await query(
    `INSERT INTO step_logs (
      user_id, log_date, steps, walking_duration_min, distance_km, notes
    ) VALUES ($1,$2,$3,$4,$5,$6)
    RETURNING *`,
    [
      userId,
      input.log_date,
      input.steps,
      input.walking_duration_min ?? null,
      input.distance_km ?? null,
      input.notes?.trim() || null,
    ]
  );
  return mapStepLog(res.rows[0]);
}

export async function updateStepLog(
  userId: string,
  id: string,
  input: Partial<{
    log_date: string;
    steps: number;
    walking_duration_min: number | null;
    distance_km: number | null;
    notes: string | null;
  }>
): Promise<StepLog> {
  const existing = await query(
    'SELECT * FROM step_logs WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  if (existing.rows.length === 0) {
    throw new AppError(404, 'Step log not found', 'NOT_FOUND');
  }
  const cur = existing.rows[0];
  const res = await query(
    `UPDATE step_logs SET
      log_date = $1,
      steps = $2,
      walking_duration_min = $3,
      distance_km = $4,
      notes = $5,
      updated_at = NOW()
     WHERE id = $6 AND user_id = $7
     RETURNING *`,
    [
      input.log_date ?? normalizeDateValue(cur.log_date),
      input.steps ?? cur.steps,
      input.walking_duration_min !== undefined
        ? input.walking_duration_min
        : cur.walking_duration_min,
      input.distance_km !== undefined ? input.distance_km : cur.distance_km,
      input.notes !== undefined ? input.notes : cur.notes,
      id,
      userId,
    ]
  );
  return mapStepLog(res.rows[0]);
}

export async function deleteStepLog(userId: string, id: string): Promise<void> {
  const res = await query(
    'DELETE FROM step_logs WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (res.rows.length === 0) {
    throw new AppError(404, 'Step log not found', 'NOT_FOUND');
  }
}
