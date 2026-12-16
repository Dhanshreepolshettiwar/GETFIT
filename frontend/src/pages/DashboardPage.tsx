import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Droplets,
  Dumbbell,
  Footprints,
  Plus,
  Scale,
  Utensils,
  CheckCircle2,
  Circle,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  dashboardApi,
  habitsApi,
  trackingApi,
  workoutApi,
  ApiError,
} from '../services/api';
import { useToast } from '../hooks/useToast';
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  PageLoader,
  ProgressBar,
  ProgressRing,
  Select,
} from '../components/ui';
import { FoodLogModal } from '../components/food/FoodLogModal';
import { DashboardResponse, WorkoutCategory } from '../types';
import {
  formatDisplayDate,
  formatShortDate,
  MEAL_TYPE_LABELS,
  todayLocalISO,
} from '../utils/format';

export function DashboardPage() {
  const { showToast } = useToast();
  const [date, setDate] = useState(todayLocalISO());
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Quick-add modals
  const [foodModalOpen, setFoodModalOpen] = useState(false);
  const [waterModalOpen, setWaterModalOpen] = useState(false);
  const [weightModalOpen, setWeightModalOpen] = useState(false);
  const [activityModalOpen, setActivityModalOpen] = useState(false);

  // Quick water state
  const [waterAmount, setWaterAmount] = useState('250');
  // Quick weight state
  const [weightKg, setWeightKg] = useState('');
  const [weightNotes, setWeightNotes] = useState('');
  // Quick steps / workout state
  const [activityTab, setActivityTab] = useState<'steps' | 'workout'>('steps');
  const [stepsInput, setStepsInput] = useState('');
  const [walkMinInput, setWalkMinInput] = useState('');
  const [workoutTitle, setWorkoutTitle] = useState('');
  const [workoutCategory, setWorkoutCategory] =
    useState<WorkoutCategory>('Strength training');
  const [workoutDuration, setWorkoutDuration] = useState('35');
  const [submitting, setSubmitting] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await dashboardApi.get(date);
      setData(res);
      if (res.weight.current_kg && !weightKg) {
        setWeightKg(String(res.weight.current_kg));
      }
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to load dashboard',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [date, showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleQuickWater = async (amountMl: number) => {
    try {
      await trackingApi.addWater({ log_date: date, amount_ml: amountMl });
      showToast(`Added ${amountMl} ml water.`);
      loadDashboard();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to log water',
        'error'
      );
    }
  };

  const handleWaterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await trackingApi.addWater({
        log_date: date,
        amount_ml: Number(waterAmount),
      });
      showToast('Water intake logged.');
      setWaterModalOpen(false);
      loadDashboard();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to log water',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleWeightSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await trackingApi.addWeight({
        log_date: date,
        weight_kg: Number(weightKg),
        notes: weightNotes || null,
      });
      showToast('Weight entry saved.');
      setWeightModalOpen(false);
      setWeightNotes('');
      loadDashboard();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to log weight',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleActivitySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (activityTab === 'steps') {
        await trackingApi.addSteps({
          log_date: date,
          steps: Number(stepsInput),
          walking_duration_min: walkMinInput ? Number(walkMinInput) : null,
        });
        showToast('Daily steps updated.');
        setStepsInput('');
        setWalkMinInput('');
      } else {
        await workoutApi.createLog({
          log_date: date,
          title: workoutTitle,
          category: workoutCategory,
          completed: true,
          duration_min: workoutDuration ? Number(workoutDuration) : null,
        });
        showToast('Workout logged!');
        setWorkoutTitle('');
      }
      setActivityModalOpen(false);
      loadDashboard();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to save activity',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleHabit = async (habitId: string) => {
    try {
      await habitsApi.toggle(habitId, date);
      loadDashboard();
    } catch {
      showToast('Failed to update habit', 'error');
    }
  };

  const handleCompletePlannedWorkout = async (planId: string, title: string, category: WorkoutCategory) => {
    try {
      await workoutApi.createLog({
        log_date: date,
        workout_plan_id: planId,
        title,
        category,
        completed: true,
      });
      showToast(`Completed "${title}"!`);
      loadDashboard();
    } catch {
      showToast('Failed to mark workout complete', 'error');
    }
  };

  if (loading || !data) {
    return <PageLoader label="Loading your daily wellness overview..." />;
  }

  const remainingLabel =
    data.nutrition.calories_remaining >= 0
      ? `${data.nutrition.calories_remaining} left`
      : `${Math.abs(data.nutrition.calories_remaining)} over`;

  return (
    <div className="space-y-6">
      {/* Header + Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#6A766F]">
            {formatDisplayDate(date)}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#1D2420] mt-0.5">
            Welcome back, {data.user.name}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="rounded-xl border border-[#DCE0D6] bg-white px-3 py-2 text-xs font-medium text-[#2F3A34]"
          />
          <Button size="sm" onClick={() => setFoodModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Food
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setWaterModalOpen(true)}
          >
            <Droplets className="h-4 w-4" />
            Water
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setWeightModalOpen(true)}
          >
            <Scale className="h-4 w-4" />
            Weight
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setActivityModalOpen(true)}
          >
            <Dumbbell className="h-4 w-4" />
            Exercise / Steps
          </Button>
        </div>
      </div>

      {/* Top Hero Row: Calorie & Protein Rings + Macro Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#1D2420]">
                Calories & Protein
              </h2>
              <p className="text-xs text-[#6A766F]">
                Target: {data.nutrition.calories_target} kcal •{' '}
                {data.nutrition.protein_target_g} g protein
              </p>
            </div>
            <Link
              to="/food"
              className="text-xs font-medium text-[#3D6B57] hover:underline flex items-center gap-1 shrink-0"
            >
              Food log <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex flex-wrap items-center justify-evenly gap-3 py-2">
            <div className="flex flex-col items-center">
              <ProgressRing
                value={data.nutrition.calories_consumed}
                max={data.nutrition.calories_target}
                size={112}
                strokeWidth={9}
                color="#3D6B57"
                centerLabel={`${data.nutrition.calories_consumed}`}
                centerSub={remainingLabel}
              />
              <span className="mt-2 text-xs font-semibold text-[#3A433E]">
                Calories Consumed
              </span>
            </div>

            <div className="flex flex-col items-center">
              <ProgressRing
                value={data.nutrition.protein_g}
                max={data.nutrition.protein_target_g}
                size={112}
                strokeWidth={9}
                color="#5B8C75"
                centerLabel={`${data.nutrition.protein_g.toFixed(0)}g`}
                centerSub={`of ${data.nutrition.protein_target_g}g`}
              />
              <span className="mt-2 text-xs font-semibold text-[#3A433E]">
                Protein
              </span>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#EEF0EA] grid grid-cols-3 gap-3 text-center">
            <div>
              <p className="text-[11px] text-[#7D8982]">Target</p>
              <p className="text-sm font-semibold tabular-nums">
                {data.nutrition.calories_target} kcal
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#7D8982]">Consumed</p>
              <p className="text-sm font-semibold tabular-nums">
                {data.nutrition.calories_consumed} kcal
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#7D8982]">Remaining</p>
              <p
                className={`text-sm font-semibold tabular-nums ${
                  data.nutrition.calories_remaining < 0
                    ? 'text-amber-700'
                    : 'text-[#3D6B57]'
                }`}
              >
                {data.nutrition.calories_remaining} kcal
              </p>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-6 xl:col-span-7 flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#1D2420]">
              Daily Macros & Hydration
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleQuickWater(250)}
                className="rounded-lg bg-[#E8F0EC] px-2.5 py-1 text-xs font-semibold text-[#284D3D] hover:bg-[#DAE7E0] cursor-pointer"
              >
                +250 ml Water
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-[#3A433E]">Carbohydrates</span>
                <span className="tabular-nums text-[#5A655E]">
                  {data.nutrition.carbs_g.toFixed(1)} /{' '}
                  {data.nutrition.carbs_target_g} g
                </span>
              </div>
              <ProgressBar
                value={data.nutrition.carbs_g}
                max={data.nutrition.carbs_target_g}
                color="#6D8F7F"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-[#3A433E]">Fat</span>
                <span className="tabular-nums text-[#5A655E]">
                  {data.nutrition.fat_g.toFixed(1)} /{' '}
                  {data.nutrition.fat_target_g} g
                </span>
              </div>
              <ProgressBar
                value={data.nutrition.fat_g}
                max={data.nutrition.fat_target_g}
                color="#B88B58"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-[#3A433E]">Fibre</span>
                <span className="tabular-nums text-[#5A655E]">
                  {data.nutrition.fibre_g.toFixed(1)} /{' '}
                  {data.nutrition.fibre_target_g} g
                </span>
              </div>
              <ProgressBar
                value={data.nutrition.fibre_g}
                max={data.nutrition.fibre_target_g}
                color="#4E7A65"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-[#3A433E]">Water Intake</span>
                <span className="tabular-nums text-[#5A655E]">
                  {data.water.total_ml} / {data.water.target_ml} ml
                </span>
              </div>
              <ProgressBar
                value={data.water.total_ml}
                max={data.water.target_ml}
                color="#4A8594"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-[#3A433E] flex items-center gap-1.5">
                  <Footprints className="h-3.5 w-3.5 text-[#3D6B57]" />
                  Daily Steps
                </span>
                <span className="tabular-nums text-[#5A655E]">
                  {data.steps.today_steps.toLocaleString()} /{' '}
                  {data.steps.target.toLocaleString()} steps
                </span>
              </div>
              <ProgressBar
                value={data.steps.today_steps}
                max={data.steps.target}
                color="#3D6B57"
              />
            </div>
          </div>
        </Card>
      </div>

      {/* KPI Summary Strip: Weight, Workouts, Habits */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Card>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#6A766F]">
                Current Weight
              </p>
              <p className="mt-1 text-2xl font-bold text-[#1D2420] tabular-nums">
                {data.weight.current_kg !== null
                  ? `${data.weight.current_kg} kg`
                  : 'Not logged'}
              </p>
            </div>
            <Link
              to="/weight"
              className="rounded-lg bg-[#EFF2EB] px-2.5 py-1 text-xs font-medium text-[#3A433E] hover:bg-[#E2E7DC]"
            >
              History
            </Link>
          </div>
          <div className="mt-3 text-xs text-[#5A655E] space-y-1">
            <p>
              Weekly average:{' '}
              <span className="font-semibold text-[#1D2420] tabular-nums">
                {data.weight.current_week_avg_kg !== null
                  ? `${data.weight.current_week_avg_kg} kg`
                  : '—'}
              </span>
            </p>
            <p className="text-[#7D8982]">
              {data.weight.weekly_trend_delta_kg !== null
                ? `Week-over-week average change: ${
                    data.weight.weekly_trend_delta_kg > 0 ? '+' : ''
                  }${data.weight.weekly_trend_delta_kg} kg`
                : 'Log multiple days to see weekly average trend.'}
            </p>
          </div>
        </Card>

        <Card>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#6A766F]">
                Workouts Today
              </p>
              <p className="mt-1 text-2xl font-bold text-[#1D2420] tabular-nums">
                {data.workouts.completed_count}
                {data.workouts.planned_count > 0
                  ? ` / ${data.workouts.planned_count}`
                  : ' completed'}
              </p>
            </div>
            <Link
              to="/workouts"
              className="rounded-lg bg-[#EFF2EB] px-2.5 py-1 text-xs font-medium text-[#3A433E] hover:bg-[#E2E7DC]"
            >
              Planner
            </Link>
          </div>
          <div className="mt-3">
            {data.workouts.planned_today.length > 0 ? (
              <div className="space-y-1.5">
                {data.workouts.planned_today.map((wp) => {
                  const isDone = data.workouts.logged_today.some(
                    (l) => l.workout_plan_id === wp.id && l.completed
                  );
                  return (
                    <div
                      key={wp.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate font-medium text-[#2F3A34]">
                        {wp.title}
                      </span>
                      {isDone ? (
                        <Badge tone="sage">Completed</Badge>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            handleCompletePlannedWorkout(
                              wp.id,
                              wp.title,
                              wp.category
                            )
                          }
                          className="text-[#3D6B57] font-semibold hover:underline cursor-pointer shrink-0"
                        >
                          Mark Done
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-[#7D8982]">
                No scheduled workout for this weekday. Log any session or rest day.
              </p>
            )}
          </div>
        </Card>

        <Card>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#6A766F]">
                Daily Habits
              </p>
              <p className="mt-1 text-2xl font-bold text-[#1D2420] tabular-nums">
                {data.habits.completed_count} / {data.habits.total_count}
              </p>
            </div>
            <Link
              to="/habits"
              className="rounded-lg bg-[#EFF2EB] px-2.5 py-1 text-xs font-medium text-[#3A433E] hover:bg-[#E2E7DC]"
            >
              Manage
            </Link>
          </div>
          <div className="mt-3 space-y-1.5">
            {data.habits.list.length === 0 ? (
              <p className="text-xs text-[#7D8982]">
                No habits created yet. Add your daily wellness habits!
              </p>
            ) : (
              data.habits.list.slice(0, 3).map((habit) => (
                <button
                  key={habit.id}
                  type="button"
                  onClick={() => handleToggleHabit(habit.id)}
                  className="flex w-full items-center gap-2 text-left text-xs text-[#2F3A34] hover:text-[#3D6B57] cursor-pointer"
                >
                  {habit.completed_today ? (
                    <CheckCircle2 className="h-4 w-4 text-[#3D6B57] shrink-0" />
                  ) : (
                    <Circle className="h-4 w-4 text-[#9BA69F] shrink-0" />
                  )}
                  <span
                    className={`truncate ${
                      habit.completed_today ? 'line-through text-[#7D8982]' : ''
                    }`}
                  >
                    {habit.title}
                  </span>
                </button>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Charts Row: Weekly Weight + 7-Day Calorie & Protein */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#1D2420]">
                Weight Trend
              </h2>
              <p className="text-xs text-[#6A766F]">
                Recent entries (weekly averages smooth daily water shifts)
              </p>
            </div>
            <Badge tone="neutral">kg</Badge>
          </div>
          {data.weight.chart.length < 1 ? (
            <div className="flex h-52 items-center justify-center text-sm text-[#7D8982]">
              Log your first weigh-in to see your trend chart.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.weight.chart}>
                  <defs>
                    <linearGradient id="weightGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3D6B57" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#3D6B57" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EEF0EA" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={formatShortDate}
                    tick={{ fontSize: 11, fill: '#6A766F' }}
                  />
                  <YAxis
                    domain={['dataMin - 1', 'dataMax + 1']}
                    tick={{ fontSize: 11, fill: '#6A766F' }}
                    width={42}
                  />
                  <Tooltip
                    formatter={(val: any) => [`${val} kg`, 'Weight']}
                    labelFormatter={(l: any) => formatDisplayDate(String(l))}
                  />
                  <Area
                    type="monotone"
                    dataKey="weight_kg"
                    stroke="#3D6B57"
                    strokeWidth={2.5}
                    fill="url(#weightGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#1D2420]">
                7-Day Calories & Protein
              </h2>
              <p className="text-xs text-[#6A766F]">
                Logged nutrition across the past week
              </p>
            </div>
            <Link
              to="/analytics"
              className="text-xs font-medium text-[#3D6B57] hover:underline"
            >
              Full Analytics
            </Link>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.nutrition_7d}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EEF0EA" />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatShortDate}
                  tick={{ fontSize: 11, fill: '#6A766F' }}
                />
                <YAxis
                  yAxisId="cal"
                  tick={{ fontSize: 11, fill: '#6A766F' }}
                  width={42}
                />
                <YAxis
                  yAxisId="prot"
                  orientation="right"
                  tick={{ fontSize: 11, fill: '#6A766F' }}
                  width={36}
                />
                <Tooltip
                  labelFormatter={(l: any) => formatDisplayDate(String(l))}
                />
                <Bar
                  yAxisId="cal"
                  dataKey="calories"
                  name="Calories (kcal)"
                  fill="#3D6B57"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  yAxisId="prot"
                  dataKey="protein_g"
                  name="Protein (g)"
                  fill="#94B8A7"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Bottom Summary: Today's Meals + Active Plan Quick Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Utensils className="h-4 w-4 text-[#3D6B57]" />
              <h2 className="text-base font-semibold text-[#1D2420]">
                Today&apos;s Meals Summary
              </h2>
            </div>
            <Link
              to="/food"
              className="text-xs font-medium text-[#3D6B57] hover:underline"
            >
              Open Food Tracker
            </Link>
          </div>
          <div className="space-y-3">
            {data.today_meals.planned_vs_actual.slot_comparison.map((slot) => (
              <div
                key={slot.meal_type}
                className="flex items-center justify-between rounded-xl border border-[#EEF0EA] bg-[#FAFBF8] px-3.5 py-2.5"
              >
                <div>
                  <p className="text-sm font-medium text-[#1D2420]">
                    {MEAL_TYPE_LABELS[slot.meal_type]}
                  </p>
                  <p className="text-xs text-[#6A766F]">
                    {slot.logged_count} logged
                    {slot.planned_count > 0
                      ? ` • Planned: ${Math.round(slot.planned.calories)} kcal (${slot.planned.protein_g.toFixed(0)}g P)`
                      : ''}
                  </p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="text-sm font-semibold text-[#1D2420]">
                    {Math.round(slot.actual.calories)} kcal
                  </p>
                  <p className="text-xs text-[#5A655E]">
                    {slot.actual.protein_g.toFixed(1)} g protein
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#3D6B57]" />
                <h2 className="text-base font-semibold text-[#1D2420]">
                  Active Weekly Meal Plan
                </h2>
              </div>
              <Link
                to="/meal-planner"
                className="text-xs font-medium text-[#3D6B57] hover:underline"
              >
                Open Planner
              </Link>
            </div>
            {data.today_meals.planned_vs_actual.active_plan ? (
              <div className="space-y-3">
                <div className="rounded-xl bg-[#E8F0EC] px-4 py-3">
                  <p className="text-sm font-semibold text-[#1F4032]">
                    {data.today_meals.planned_vs_actual.active_plan.title}
                  </p>
                  <p className="text-xs text-[#315746] mt-0.5">
                    Mode:{' '}
                    {data.today_meals.planned_vs_actual.active_plan.mode ===
                    'same_every_day'
                      ? 'Same Meals Every Day'
                      : 'Custom Daily Meals'}
                  </p>
                </div>
                {data.today_meals.planned_vs_actual.planned_meals.length > 0 ? (
                  <div className="space-y-2">
                    {data.today_meals.planned_vs_actual.planned_meals.map(
                      (pm) => (
                        <div
                          key={pm.id}
                          className="flex items-center justify-between rounded-xl border border-[#EEF0EA] px-3.5 py-2 text-sm"
                        >
                          <div>
                            <span className="text-xs uppercase font-semibold text-[#6A766F] mr-2">
                              {MEAL_TYPE_LABELS[pm.meal_type]}
                            </span>
                            <span className="font-medium text-[#1D2420]">
                              {pm.meal_name}
                            </span>
                          </div>
                          <span className="text-xs text-[#5A655E] tabular-nums">
                            {Math.round(pm.totals.calories)} kcal
                          </span>
                        </div>
                      )
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-[#6A766F]">
                    Add meals to this plan in My Weekly Meal Planner.
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#D7DDD1] p-6 text-center">
                <p className="text-sm text-[#5A655E]">
                  No active weekly meal plan yet.
                </p>
                <Link to="/meal-planner">
                  <Button size="sm" variant="secondary" className="mt-3">
                    Create Weekly Plan
                  </Button>
                </Link>
              </div>
            )}
          </div>
          <div className="mt-4 pt-3 border-t border-[#EEF0EA] flex justify-between text-xs text-[#6A766F]">
            <span>Weekly plans stay separate from actual food logs.</span>
            <Link to="/groceries" className="text-[#3D6B57] font-medium hover:underline">
              View Grocery List
            </Link>
          </div>
        </Card>
      </div>

      {/* Quick-Add Modals */}
      <FoodLogModal
        open={foodModalOpen}
        onClose={() => setFoodModalOpen(false)}
        logDate={date}
        onLogged={loadDashboard}
      />

      <Modal
        open={waterModalOpen}
        onClose={() => setWaterModalOpen(false)}
        title="Log Water Intake"
        subtitle={`Date: ${date}`}
      >
        <form onSubmit={handleWaterSubmit} className="space-y-4">
          <div className="flex gap-2">
            {[100, 250, 500].map((ml) => (
              <Button
                key={ml}
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setWaterAmount(String(ml))}
              >
                {ml} ml
              </Button>
            ))}
          </div>
          <Input
            label="Amount (ml)"
            type="number"
            min="1"
            max="5000"
            value={waterAmount}
            onChange={(e) => setWaterAmount(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setWaterModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Save Water
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={weightModalOpen}
        onClose={() => setWeightModalOpen(false)}
        title="Log Weight"
        subtitle={`Date: ${date}`}
      >
        <form onSubmit={handleWeightSubmit} className="space-y-4">
          <Input
            label="Weight (kg)"
            type="number"
            step="0.05"
            min="20"
            max="350"
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            placeholder="e.g. 64.5"
            required
          />
          <Input
            label="Notes (Optional)"
            value={weightNotes}
            onChange={(e) => setWeightNotes(e.target.value)}
            placeholder="e.g. Morning empty stomach"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setWeightModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Save Weight
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={activityModalOpen}
        onClose={() => setActivityModalOpen(false)}
        title="Log Steps or Exercise"
        subtitle={`Date: ${date}`}
      >
        <div className="mb-4 inline-flex rounded-xl bg-[#EFF2EB] p-1">
          <button
            type="button"
            onClick={() => setActivityTab('steps')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              activityTab === 'steps'
                ? 'bg-white text-[#1D2420] shadow-xs'
                : 'text-[#5A655E]'
            }`}
          >
            Daily Steps
          </button>
          <button
            type="button"
            onClick={() => setActivityTab('workout')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              activityTab === 'workout'
                ? 'bg-white text-[#1D2420] shadow-xs'
                : 'text-[#5A655E]'
            }`}
          >
            Workout Session
          </button>
        </div>

        <form onSubmit={handleActivitySubmit} className="space-y-4">
          {activityTab === 'steps' ? (
            <>
              <Input
                label="Steps Count"
                type="number"
                min="0"
                max="200000"
                value={stepsInput}
                onChange={(e) => setStepsInput(e.target.value)}
                placeholder="e.g. 8500"
                required
              />
              <Input
                label="Walking Duration (minutes, optional)"
                type="number"
                min="0"
                value={walkMinInput}
                onChange={(e) => setWalkMinInput(e.target.value)}
                placeholder="e.g. 45"
              />
            </>
          ) : (
            <>
              <Input
                label="Workout Title"
                value={workoutTitle}
                onChange={(e) => setWorkoutTitle(e.target.value)}
                placeholder="e.g. Full Body Dumbbell Session"
                required
              />
              <div className="grid grid-cols-2 gap-3">
                <Select
                  label="Category"
                  value={workoutCategory}
                  onChange={(e) =>
                    setWorkoutCategory(e.target.value as WorkoutCategory)
                  }
                >
                  <option value="Strength training">Strength training</option>
                  <option value="Walking">Walking</option>
                  <option value="Cardio">Cardio</option>
                  <option value="Core workouts">Core workouts</option>
                  <option value="Mobility">Mobility</option>
                  <option value="Rest days">Rest days</option>
                </Select>
                <Input
                  label="Duration (min)"
                  type="number"
                  min="1"
                  value={workoutDuration}
                  onChange={(e) => setWorkoutDuration(e.target.value)}
                />
              </div>
            </>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setActivityModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Save Entry
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
