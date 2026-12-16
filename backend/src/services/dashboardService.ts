import { query } from '../db/pool';
import {
  addDaysISO,
  getIsoDayOfWeek,
  normalizeDateValue,
} from '../utils/date';
import { getUserBundle } from './authService';
import { getFoodLogsForDate } from './foodService';
import { listHabitsWithStatus } from './habitService';
import {
  getStepsOverview,
  getWaterOverview,
  getWeightAndMeasurementsOverview,
} from './trackingService';
import { listWorkoutLogs, listWorkoutPlans } from './workoutService';

export async function getDashboardData(userId: string, date: string) {
  const startDate = addDaysISO(date, -6);

  const [
    bundle,
    foodSummary,
    waterOverview,
    weightOverview,
    stepsOverview,
    habitsSummary,
    workoutPlans,
    workoutLogs,
    macroTrendRes,
  ] = await Promise.all([
    getUserBundle(userId),
    getFoodLogsForDate(userId, date),
    getWaterOverview(userId, date),
    getWeightAndMeasurementsOverview(userId),
    getStepsOverview(userId, date),
    listHabitsWithStatus(userId, date),
    listWorkoutPlans(userId),
    listWorkoutLogs(userId, 30),
    query<{
      log_date: string | Date;
      calories: string;
      protein_g: string;
    }>(
      `SELECT log_date,
              COALESCE(SUM(calories), 0)::text AS calories,
              COALESCE(SUM(protein_g), 0)::text AS protein_g
       FROM food_logs
       WHERE user_id = $1 AND log_date >= $2 AND log_date <= $3
       GROUP BY log_date
       ORDER BY log_date ASC`,
      [userId, startDate, date]
    ),
  ]);

  const isoDay = getIsoDayOfWeek(date);
  const todaysPlannedWorkouts = workoutPlans.filter(
    (p) => !p.is_template && p.day_of_week === isoDay
  );
  const todaysWorkoutLogs = workoutLogs.filter((l) => l.log_date === date);
  const completedWorkoutsCount = todaysWorkoutLogs.filter(
    (l) => l.completed
  ).length;
  const plannedWorkoutsCount = todaysPlannedWorkouts.length;

  const macroMap = new Map<string, { calories: number; protein_g: number }>();
  for (const row of macroTrendRes.rows) {
    macroMap.set(normalizeDateValue(row.log_date), {
      calories: Math.round(Number(row.calories) * 10) / 10,
      protein_g: Math.round(Number(row.protein_g) * 10) / 10,
    });
  }

  const nutrition7d = [];
  for (let i = 6; i >= 0; i--) {
    const d = addDaysISO(date, -i);
    const val = macroMap.get(d) || { calories: 0, protein_g: 0 };
    nutrition7d.push({
      date: d,
      calories: val.calories,
      protein_g: val.protein_g,
      calorie_target: bundle.settings.calorie_target,
      protein_target_g: bundle.settings.protein_target_g,
    });
  }

  const weightChart = [...weightOverview.weights]
    .slice(0, 14)
    .reverse()
    .map((w) => ({
      date: w.log_date,
      weight_kg: w.weight_kg,
    }));

  const caloriesRemaining = Math.round(
    bundle.settings.calorie_target - foodSummary.totals.calories
  );

  return {
    date,
    user: bundle.user,
    targets: bundle.settings,
    nutrition: {
      calories_consumed: Math.round(foodSummary.totals.calories),
      calories_target: bundle.settings.calorie_target,
      calories_remaining: caloriesRemaining,
      protein_g: foodSummary.totals.protein_g,
      protein_target_g: bundle.settings.protein_target_g,
      carbs_g: foodSummary.totals.carbs_g,
      carbs_target_g: bundle.settings.carbs_target_g,
      fat_g: foodSummary.totals.fat_g,
      fat_target_g: bundle.settings.fat_target_g,
      fibre_g: foodSummary.totals.fibre_g,
      fibre_target_g: bundle.settings.fibre_target_g,
    },
    water: {
      total_ml: waterOverview.total_ml,
      target_ml: waterOverview.target_ml,
    },
    steps: {
      today_steps: stepsOverview.today_steps,
      target: stepsOverview.target,
      walking_duration_min: stepsOverview.today_duration_min,
    },
    weight: {
      current_kg: weightOverview.current_weight_kg,
      goal_kg: weightOverview.goal_weight_kg,
      current_week_avg_kg: weightOverview.current_week_avg_kg,
      previous_week_avg_kg: weightOverview.previous_week_avg_kg,
      weekly_trend_delta_kg: weightOverview.weekly_trend_delta_kg,
      chart: weightChart,
      weekly_averages: weightOverview.weekly_averages.slice(-6),
    },
    workouts: {
      planned_today: todaysPlannedWorkouts,
      logged_today: todaysWorkoutLogs,
      completed_count: completedWorkoutsCount,
      planned_count: plannedWorkoutsCount,
    },
    habits: {
      completed_count: habitsSummary.completed_today_count,
      total_count: habitsSummary.total_active_count,
      weekly_overall_pct: habitsSummary.weekly_overall_pct,
      list: habitsSummary.habits,
    },
    today_meals: {
      logs: foodSummary.logs,
      planned_vs_actual: foodSummary.planned_vs_actual,
    },
    charts: {
      nutrition_7d: nutrition7d,
    },
  };
}
