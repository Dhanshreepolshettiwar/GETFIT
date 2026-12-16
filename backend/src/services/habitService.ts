import { query, withTransaction } from '../db/pool';
import { AppError } from '../middleware/errorHandler';
import { addDaysISO, normalizeDateValue } from '../utils/date';
import { Habit, HabitWithStatus } from '../../../shared/types';

export async function listHabitsWithStatus(
  userId: string,
  date: string
): Promise<{
  date: string;
  habits: HabitWithStatus[];
  completed_today_count: number;
  total_active_count: number;
  weekly_overall_pct: number;
}> {
  const habitsRes = await query(
    `SELECT * FROM habits
     WHERE user_id = $1 AND is_active = TRUE
     ORDER BY sort_order ASC, created_at ASC`,
    [userId]
  );

  if (habitsRes.rows.length === 0) {
    return {
      date,
      habits: [],
      completed_today_count: 0,
      total_active_count: 0,
      weekly_overall_pct: 0,
    };
  }

  const habitIds = habitsRes.rows.map((h) => h.id);
  const compRes = await query<{
    habit_id: string;
    log_date: string | Date;
    completed: boolean;
  }>(
    `SELECT habit_id, log_date, completed
     FROM habit_completions
     WHERE user_id = $1 AND habit_id = ANY($2::uuid[]) AND completed = TRUE
     ORDER BY log_date DESC`,
    [userId, habitIds]
  );

  const completedDatesByHabit = new Map<string, Set<string>>();
  for (const row of compRes.rows) {
    const set = completedDatesByHabit.get(row.habit_id) || new Set<string>();
    set.add(normalizeDateValue(row.log_date));
    completedDatesByHabit.set(row.habit_id, set);
  }

  const habits: HabitWithStatus[] = habitsRes.rows.map((row) => {
    const datesSet = completedDatesByHabit.get(row.id) || new Set<string>();
    const completedToday = datesSet.has(date);

    // Current streak ending on `date` (or yesterday if today isn't ticked yet)
    let currentStreak = 0;
    let cursor = completedToday ? date : addDaysISO(date, -1);
    while (datesSet.has(cursor)) {
      currentStreak++;
      cursor = addDaysISO(cursor, -1);
    }

    // Best streak across recorded dates
    const sorted = Array.from(datesSet).sort();
    let bestStreak = 0;
    let run = 0;
    let prev: string | null = null;
    for (const d of sorted) {
      if (prev && addDaysISO(prev, 1) === d) {
        run++;
      } else {
        run = 1;
      }
      if (run > bestStreak) bestStreak = run;
      prev = d;
    }

    // 7-day completion percentage (last 7 days up to `date`)
    let weeklyDone = 0;
    const recentDates: Record<string, boolean> = {};
    for (let i = 13; i >= 0; i--) {
      const d = addDaysISO(date, -i);
      const done = datesSet.has(d);
      recentDates[d] = done;
      if (i < 7 && done) weeklyDone++;
    }

    return {
      id: row.id,
      user_id: row.user_id,
      title: row.title,
      category: row.category,
      description: row.description || null,
      is_active: Boolean(row.is_active),
      sort_order: Number(row.sort_order || 0),
      created_at: new Date(row.created_at).toISOString(),
      completed_today: completedToday,
      current_streak: currentStreak,
      best_streak: bestStreak,
      weekly_completion_pct: Math.round((weeklyDone / 7) * 100),
      recent_dates: recentDates,
    };
  });

  const completedTodayCount = habits.filter((h) => h.completed_today).length;
  const weeklyOverallPct =
    habits.length > 0
      ? Math.round(
          habits.reduce((s, h) => s + h.weekly_completion_pct, 0) / habits.length
        )
      : 0;

  return {
    date,
    habits,
    completed_today_count: completedTodayCount,
    total_active_count: habits.length,
    weekly_overall_pct: weeklyOverallPct,
  };
}

export async function createHabit(
  userId: string,
  input: { title: string; category?: string; description?: string | null }
): Promise<Habit> {
  const countRes = await query<{ cnt: string }>(
    'SELECT COUNT(*)::text AS cnt FROM habits WHERE user_id = $1',
    [userId]
  );
  const sortOrder = Number(countRes.rows[0]?.cnt || 0);

  const res = await query(
    `INSERT INTO habits (user_id, title, category, description, sort_order)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [
      userId,
      input.title.trim(),
      input.category?.trim() || 'Wellness',
      input.description?.trim() || null,
      sortOrder,
    ]
  );
  const r = res.rows[0];
  return {
    id: r.id,
    user_id: r.user_id,
    title: r.title,
    category: r.category,
    description: r.description || null,
    is_active: Boolean(r.is_active),
    sort_order: Number(r.sort_order),
    created_at: new Date(r.created_at).toISOString(),
  };
}

export async function seedStarterHabits(userId: string): Promise<Habit[]> {
  const starters = [
    { title: 'Morning walk', category: 'Movement' },
    { title: 'Workout', category: 'Fitness' },
    { title: 'Drink enough water', category: 'Hydration' },
    { title: 'Eat planned meals', category: 'Nutrition' },
    { title: 'Sleep on time', category: 'Recovery' },
    { title: 'Stretching', category: 'Mobility' },
    { title: 'Meditation', category: 'Mindfulness' },
  ];

  const existing = await query<{ title: string }>(
    'SELECT title FROM habits WHERE user_id = $1',
    [userId]
  );
  const existingSet = new Set(existing.rows.map((r) => r.title.toLowerCase()));

  const created: Habit[] = [];
  await withTransaction(async (tx) => {
    for (let i = 0; i < starters.length; i++) {
      if (existingSet.has(starters[i].title.toLowerCase())) continue;
      const res = await tx.query(
        `INSERT INTO habits (user_id, title, category, sort_order)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [userId, starters[i].title, starters[i].category, existingSet.size + i]
      );
      const r = res.rows[0];
      created.push({
        id: r.id,
        user_id: r.user_id,
        title: r.title,
        category: r.category,
        description: r.description || null,
        is_active: Boolean(r.is_active),
        sort_order: Number(r.sort_order),
        created_at: new Date(r.created_at).toISOString(),
      });
    }
  });
  return created;
}

export async function updateHabit(
  userId: string,
  habitId: string,
  input: {
    title?: string;
    category?: string;
    description?: string | null;
    is_active?: boolean;
  }
): Promise<Habit> {
  const existing = await query(
    'SELECT * FROM habits WHERE id = $1 AND user_id = $2',
    [habitId, userId]
  );
  if (existing.rows.length === 0) {
    throw new AppError(404, 'Habit not found', 'NOT_FOUND');
  }
  const cur = existing.rows[0];
  const res = await query(
    `UPDATE habits SET
      title = $1,
      category = $2,
      description = $3,
      is_active = $4,
      updated_at = NOW()
     WHERE id = $5 AND user_id = $6
     RETURNING *`,
    [
      input.title?.trim() ?? cur.title,
      input.category?.trim() ?? cur.category,
      input.description !== undefined ? input.description : cur.description,
      input.is_active !== undefined ? input.is_active : cur.is_active,
      habitId,
      userId,
    ]
  );
  const r = res.rows[0];
  return {
    id: r.id,
    user_id: r.user_id,
    title: r.title,
    category: r.category,
    description: r.description || null,
    is_active: Boolean(r.is_active),
    sort_order: Number(r.sort_order),
    created_at: new Date(r.created_at).toISOString(),
  };
}

export async function deleteHabit(
  userId: string,
  habitId: string
): Promise<void> {
  const res = await query(
    'DELETE FROM habits WHERE id = $1 AND user_id = $2 RETURNING id',
    [habitId, userId]
  );
  if (res.rows.length === 0) {
    throw new AppError(404, 'Habit not found', 'NOT_FOUND');
  }
}

export async function toggleHabitCompletion(
  userId: string,
  habitId: string,
  date: string
): Promise<{ completed: boolean }> {
  const own = await query(
    'SELECT id FROM habits WHERE id = $1 AND user_id = $2',
    [habitId, userId]
  );
  if (own.rows.length === 0) {
    throw new AppError(404, 'Habit not found', 'NOT_FOUND');
  }

  const existing = await query<{ id: string; completed: boolean }>(
    `SELECT id, completed FROM habit_completions
     WHERE habit_id = $1 AND user_id = $2 AND log_date = $3`,
    [habitId, userId, date]
  );

  if (existing.rows.length > 0) {
    const nextVal = !existing.rows[0].completed;
    await query(
      'UPDATE habit_completions SET completed = $1 WHERE id = $2',
      [nextVal, existing.rows[0].id]
    );
    return { completed: nextVal };
  }

  await query(
    `INSERT INTO habit_completions (habit_id, user_id, log_date, completed)
     VALUES ($1, $2, $3, TRUE)`,
    [habitId, userId, date]
  );
  return { completed: true };
}
