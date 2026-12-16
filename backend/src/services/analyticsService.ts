import { query } from '../db/pool';
import {
  addDaysISO,
  getIsoDayOfWeek,
  normalizeDateValue,
  todayISO,
} from '../utils/date';
import { getUserBundle } from './authService';
import { getActiveWeeklyPlan } from './mealPlanService';
import { getWeightAndMeasurementsOverview } from './trackingService';

export async function getAnalyticsData(
  userId: string,
  range: 'weekly' | 'monthly' = 'weekly'
) {
  const daysCount = range === 'monthly' ? 30 : 7;
  const endDate = todayISO();
  const startDate = addDaysISO(endDate, -(daysCount - 1));

  const [
    bundle,
    weightOverview,
    activePlan,
    foodRes,
    waterRes,
    stepRes,
    workoutRes,
    habitsCountRes,
    habitCompRes,
  ] = await Promise.all([
    getUserBundle(userId),
    getWeightAndMeasurementsOverview(userId),
    getActiveWeeklyPlan(userId),
    query<{
      log_date: string | Date;
      calories: string;
      protein_g: string;
      carbs_g: string;
      fat_g: string;
      fibre_g: string;
    }>(
      `SELECT log_date,
              COALESCE(SUM(calories),0)::text AS calories,
              COALESCE(SUM(protein_g),0)::text AS protein_g,
              COALESCE(SUM(carbs_g),0)::text AS carbs_g,
              COALESCE(SUM(fat_g),0)::text AS fat_g,
              COALESCE(SUM(fibre_g),0)::text AS fibre_g
       FROM food_logs
       WHERE user_id = $1 AND log_date >= $2 AND log_date <= $3
       GROUP BY log_date
       ORDER BY log_date ASC`,
      [userId, startDate, endDate]
    ),
    query<{ log_date: string | Date; total_ml: string }>(
      `SELECT log_date, COALESCE(SUM(amount_ml),0)::text AS total_ml
       FROM water_logs
       WHERE user_id = $1 AND log_date >= $2 AND log_date <= $3
       GROUP BY log_date`,
      [userId, startDate, endDate]
    ),
    query<{ log_date: string | Date; steps: string }>(
      `SELECT log_date, COALESCE(SUM(steps),0)::text AS steps
       FROM step_logs
       WHERE user_id = $1 AND log_date >= $2 AND log_date <= $3
       GROUP BY log_date`,
      [userId, startDate, endDate]
    ),
    query<{ log_date: string | Date; completed: boolean; category: string }>(
      `SELECT log_date, completed, category
       FROM workout_logs
       WHERE user_id = $1 AND log_date >= $2 AND log_date <= $3`,
      [userId, startDate, endDate]
    ),
    query<{ cnt: string }>(
      'SELECT COUNT(*)::text AS cnt FROM habits WHERE user_id = $1 AND is_active = TRUE',
      [userId]
    ),
    query<{ log_date: string | Date; done_cnt: string }>(
      `SELECT log_date, COUNT(*)::text AS done_cnt
       FROM habit_completions
       WHERE user_id = $1 AND completed = TRUE AND log_date >= $2 AND log_date <= $3
       GROUP BY log_date`,
      [userId, startDate, endDate]
    ),
  ]);

  const foodMap = new Map<string, any>();
  for (const r of foodRes.rows) {
    foodMap.set(normalizeDateValue(r.log_date), {
      calories: Math.round(Number(r.calories)),
      protein_g: Math.round(Number(r.protein_g) * 10) / 10,
      carbs_g: Math.round(Number(r.carbs_g) * 10) / 10,
      fat_g: Math.round(Number(r.fat_g) * 10) / 10,
      fibre_g: Math.round(Number(r.fibre_g) * 10) / 10,
    });
  }

  const waterMap = new Map<string, number>();
  for (const r of waterRes.rows) {
    waterMap.set(normalizeDateValue(r.log_date), Number(r.total_ml));
  }

  const stepsMap = new Map<string, number>();
  for (const r of stepRes.rows) {
    stepsMap.set(normalizeDateValue(r.log_date), Number(r.steps));
  }

  const workoutCompletedDates = new Set<string>();
  for (const r of workoutRes.rows) {
    if (r.completed) workoutCompletedDates.add(normalizeDateValue(r.log_date));
  }

  const totalActiveHabits = Number(habitsCountRes.rows[0]?.cnt || 0);
  const habitCompMap = new Map<string, number>();
  for (const r of habitCompRes.rows) {
    habitCompMap.set(normalizeDateValue(r.log_date), Number(r.done_cnt));
  }

  const dailySeries = [];
  for (let i = 0; i < daysCount; i++) {
    const d = addDaysISO(startDate, i);
    const f = foodMap.get(d) || {
      calories: 0,
      protein_g: 0,
      carbs_g: 0,
      fat_g: 0,
      fibre_g: 0,
    };

    let plannedCalories = 0;
    let plannedProtein = 0;
    if (activePlan) {
      const isoDay = getIsoDayOfWeek(d);
      const dayEntry = activePlan.summary.daily_breakdown.find(
        (b) => b.day_of_week === isoDay
      );
      if (dayEntry) {
        plannedCalories = Math.round(dayEntry.totals.calories);
        plannedProtein = Math.round(dayEntry.totals.protein_g * 10) / 10;
      }
    }

    const doneHabits = habitCompMap.get(d) || 0;
    const habitPct =
      totalActiveHabits > 0
        ? Math.min(100, Math.round((doneHabits / totalActiveHabits) * 100))
        : 0;

    dailySeries.push({
      date: d,
      calories: f.calories,
      calorie_target: bundle.settings.calorie_target,
      planned_calories: plannedCalories,
      protein_g: f.protein_g,
      protein_target_g: bundle.settings.protein_target_g,
      planned_protein_g: plannedProtein,
      water_ml: waterMap.get(d) || 0,
      water_target_ml: bundle.settings.water_target_ml,
      steps: stepsMap.get(d) || 0,
      step_target: bundle.settings.step_target,
      workout_completed: workoutCompletedDates.has(d) ? 1 : 0,
      habit_completion_pct: habitPct,
    });
  }

  const weightTrend = [...weightOverview.weights]
    .filter((w) => w.log_date >= addDaysISO(endDate, range === 'monthly' ? -90 : -30))
    .reverse()
    .map((w) => ({
      date: w.log_date,
      weight_kg: w.weight_kg,
    }));

  const loggedCalDays = dailySeries.filter((d) => d.calories > 0);
  const avgCalories =
    loggedCalDays.length > 0
      ? Math.round(
          loggedCalDays.reduce((s, d) => s + d.calories, 0) / loggedCalDays.length
        )
      : 0;
  const avgProtein =
    loggedCalDays.length > 0
      ? Math.round(
          (loggedCalDays.reduce((s, d) => s + d.protein_g, 0) /
            loggedCalDays.length) *
            10
        ) / 10
      : 0;
  const avgWater = Math.round(
    dailySeries.reduce((s, d) => s + d.water_ml, 0) / daysCount
  );
  const avgSteps = Math.round(
    dailySeries.reduce((s, d) => s + d.steps, 0) / daysCount
  );
  const workoutsCompletedCount = workoutRes.rows.filter((r) => r.completed).length;
  const avgHabitPct = Math.round(
    dailySeries.reduce((s, d) => s + d.habit_completion_pct, 0) / daysCount
  );

  return {
    range,
    start_date: startDate,
    end_date: endDate,
    targets: bundle.settings,
    kpis: {
      avg_calories: avgCalories,
      avg_protein_g: avgProtein,
      avg_water_ml: avgWater,
      avg_steps: avgSteps,
      workouts_completed: workoutsCompletedCount,
      avg_habit_pct: avgHabitPct,
      current_week_avg_weight: weightOverview.current_week_avg_kg,
      previous_week_avg_weight: weightOverview.previous_week_avg_kg,
      weekly_weight_delta: weightOverview.weekly_trend_delta_kg,
    },
    daily_series: dailySeries,
    weight_trend: weightTrend,
    weekly_weight_averages: weightOverview.weekly_averages,
    planned_vs_actual_days: dailySeries.map((d) => ({
      date: d.date,
      planned_calories: d.planned_calories,
      actual_calories: d.calories,
      planned_protein_g: d.planned_protein_g,
      actual_protein_g: d.protein_g,
    })),
  };
}
