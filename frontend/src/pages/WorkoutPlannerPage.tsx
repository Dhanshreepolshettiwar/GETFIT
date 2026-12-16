import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Dumbbell,
  Edit3,
  Footprints,
  Plus,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { trackingApi, workoutApi, ApiError } from '../services/api';
import { useConfirm } from '../hooks/useConfirm';
import { useToast } from '../hooks/useToast';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageLoader,
  ProgressBar,
  Select,
  Textarea,
} from '../components/ui';
import {
  ExerciseLibraryItem,
  StepLog,
  WorkoutCategory,
  WorkoutLog,
  WorkoutPlan,
} from '../types';
import {
  DAY_OPTIONS,
  formatDisplayDate,
  formatShortDate,
  todayLocalISO,
} from '../utils/format';

const CATEGORIES: WorkoutCategory[] = [
  'Strength training',
  'Walking',
  'Cardio',
  'Core workouts',
  'Mobility',
  'Rest days',
];

interface DraftExercise {
  exercise_id?: string | null;
  exercise_name: string;
  muscle_group: string;
  sets: string;
  reps: string;
  weight_kg: string;
  duration_min: string;
  notes: string;
}

export function WorkoutPlannerPage() {
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [tab, setTab] = useState<'calendar' | 'steps' | 'templates' | 'progress'>(
    'calendar'
  );
  const [loading, setLoading] = useState(true);

  const [plans, setPlans] = useState<WorkoutPlan[]>([]);
  const [logs, setLogs] = useState<WorkoutLog[]>([]);
  const [exercises, setExercises] = useState<ExerciseLibraryItem[]>([]);

  // Steps state
  const [stepsDate, setStepsDate] = useState(todayLocalISO());
  const [stepsOverview, setStepsOverview] = useState<{
    target: number;
    today_steps: number;
    today_duration_min: number;
    today_distance_km: number;
    weekly_chart: Array<{ date: string; steps: number; target: number }>;
    history: StepLog[];
  } | null>(null);
  const [stepsInput, setStepsInput] = useState('');
  const [walkMinInput, setWalkMinInput] = useState('');
  const [distanceKmInput, setDistanceKmInput] = useState('');
  const [stepsNotes, setStepsNotes] = useState('');
  const [editingStep, setEditingStep] = useState<StepLog | null>(null);

  // Plan/Template Builder Modal
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<WorkoutPlan | null>(null);
  const [planTitle, setPlanTitle] = useState('');
  const [planDay, setPlanDay] = useState<string>('1');
  const [planCategory, setPlanCategory] =
    useState<WorkoutCategory>('Strength training');
  const [planIsTemplate, setPlanIsTemplate] = useState(false);
  const [planNotes, setPlanNotes] = useState('');
  const [draftExercises, setDraftExercises] = useState<DraftExercise[]>([]);

  // Log Workout Modal
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logDate, setLogDate] = useState(todayLocalISO());
  const [logPlanId, setLogPlanId] = useState<string | null>(null);
  const [logTitle, setLogTitle] = useState('');
  const [logCategory, setLogCategory] =
    useState<WorkoutCategory>('Strength training');
  const [logDuration, setLogDuration] = useState('35');
  const [logNotes, setLogNotes] = useState('');
  const [logExercises, setLogExercises] = useState<DraftExercise[]>([]);

  // Custom Exercise Modal
  const [customExOpen, setCustomExOpen] = useState(false);
  const [exName, setExName] = useState('');
  const [exCategory, setExCategory] =
    useState<WorkoutCategory>('Strength training');
  const [exMuscle, setExMuscle] = useState('');
  const [exSets, setExSets] = useState('3');
  const [exReps, setExReps] = useState('12');

  // Apply Template Modal
  const [applyTpl, setApplyTpl] = useState<WorkoutPlan | null>(null);
  const [applyDay, setApplyDay] = useState('1');

  // Exercise Progress
  const [progressData, setProgressData] = useState<{
    tracked_exercises: string[];
    selected_exercise: string;
    entries: Array<{
      id: string;
      log_date: string;
      sets: number | null;
      reps: number | null;
      weight_kg: number | null;
      duration_min: number | null;
      notes: string | null;
    }>;
  }>({ tracked_exercises: [], selected_exercise: '', entries: [] });

  const loadAll = useCallback(
    async (selectedExercise?: string) => {
      try {
        const [pRes, lRes, eRes, sRes, progRes] = await Promise.all([
          workoutApi.listPlans(),
          workoutApi.listLogs(),
          workoutApi.listExercises(),
          trackingApi.getSteps(stepsDate),
          workoutApi.getProgress(selectedExercise),
        ]);
        setPlans(pRes.plans);
        setLogs(lRes.logs);
        setExercises(eRes.exercises);
        setStepsOverview(sRes);
        setProgressData(progRes);
      } catch (err) {
        showToast(
          err instanceof ApiError ? err.message : 'Failed to load workouts',
          'error'
        );
      } finally {
        setLoading(false);
      }
    },
    [stepsDate, showToast]
  );

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const weeklyRoutines = plans.filter((p) => !p.is_template);
  const workoutTemplates = plans.filter((p) => p.is_template);

  const openCreatePlanModal = (day: number | null, isTemplate: boolean) => {
    setEditingPlan(null);
    setPlanTitle('');
    setPlanDay(day ? String(day) : '1');
    setPlanCategory('Strength training');
    setPlanIsTemplate(isTemplate);
    setPlanNotes('');
    setDraftExercises([]);
    setPlanModalOpen(true);
  };

  const openEditPlanModal = (p: WorkoutPlan) => {
    setEditingPlan(p);
    setPlanTitle(p.title);
    setPlanDay(p.day_of_week ? String(p.day_of_week) : '1');
    setPlanCategory(p.category);
    setPlanIsTemplate(p.is_template);
    setPlanNotes(p.notes || '');
    setDraftExercises(
      p.exercises.map((e) => ({
        exercise_id: e.exercise_id,
        exercise_name: e.exercise_name,
        muscle_group: e.muscle_group,
        sets: e.sets !== null ? String(e.sets) : '',
        reps: e.reps !== null ? String(e.reps) : '',
        weight_kg: e.weight_kg !== null ? String(e.weight_kg) : '',
        duration_min: e.duration_min !== null ? String(e.duration_min) : '',
        notes: e.notes || '',
      }))
    );
    setPlanModalOpen(true);
  };

  const addLibraryExerciseToDraft = (
    ex: ExerciseLibraryItem,
    target: 'plan' | 'log'
  ) => {
    const next: DraftExercise = {
      exercise_id: ex.id,
      exercise_name: ex.name,
      muscle_group: ex.muscle_group,
      sets: ex.default_sets ? String(ex.default_sets) : '',
      reps: ex.default_reps ? String(ex.default_reps) : '',
      weight_kg: '',
      duration_min: ex.default_duration_min
        ? String(ex.default_duration_min)
        : '',
      notes: '',
    };
    if (target === 'plan') {
      setDraftExercises((prev) => [...prev, next]);
    } else {
      setLogExercises((prev) => [...prev, next]);
    }
  };

  const serializeDraftExercises = (list: DraftExercise[]) =>
    list
      .filter((e) => e.exercise_name.trim())
      .map((e) => ({
        exercise_id: e.exercise_id ?? null,
        exercise_name: e.exercise_name.trim(),
        muscle_group: e.muscle_group.trim() || 'General',
        sets: e.sets ? Number(e.sets) : null,
        reps: e.reps ? Number(e.reps) : null,
        weight_kg: e.weight_kg ? Number(e.weight_kg) : null,
        duration_min: e.duration_min ? Number(e.duration_min) : null,
        notes: e.notes || null,
      }));

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        title: planTitle,
        day_of_week: planIsTemplate ? null : Number(planDay),
        category: planCategory,
        notes: planNotes || null,
        is_template: planIsTemplate,
        exercises: serializeDraftExercises(draftExercises),
      };
      if (editingPlan) {
        await workoutApi.updatePlan(editingPlan.id, payload);
        showToast('Workout routine updated.');
      } else {
        await workoutApi.createPlan(payload);
        showToast(
          planIsTemplate
            ? 'Workout template saved.'
            : 'Workout scheduled on weekly calendar.'
        );
      }
      setPlanModalOpen(false);
      loadAll();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to save workout',
        'error'
      );
    }
  };

  const handleDeletePlan = async (p: WorkoutPlan) => {
    const ok = await confirm({
      title: 'Delete Workout Routine',
      message: `Remove "${p.title}"?`,
    });
    if (!ok) return;
    try {
      await workoutApi.deletePlan(p.id);
      showToast('Workout routine deleted.');
      loadAll();
    } catch {
      showToast('Failed to delete routine', 'error');
    }
  };

  const openLogFromPlan = (plan: WorkoutPlan) => {
    setLogDate(todayLocalISO());
    setLogPlanId(plan.id);
    setLogTitle(plan.title);
    setLogCategory(plan.category);
    setLogDuration('35');
    setLogNotes(plan.notes || '');
    setLogExercises(
      plan.exercises.map((e) => ({
        exercise_id: e.exercise_id,
        exercise_name: e.exercise_name,
        muscle_group: e.muscle_group,
        sets: e.sets !== null ? String(e.sets) : '',
        reps: e.reps !== null ? String(e.reps) : '',
        weight_kg: e.weight_kg !== null ? String(e.weight_kg) : '',
        duration_min: e.duration_min !== null ? String(e.duration_min) : '',
        notes: e.notes || '',
      }))
    );
    setLogModalOpen(true);
  };

  const openAdhocLog = () => {
    setLogDate(todayLocalISO());
    setLogPlanId(null);
    setLogTitle('');
    setLogCategory('Strength training');
    setLogDuration('30');
    setLogNotes('');
    setLogExercises([]);
    setLogModalOpen(true);
  };

  const handleSaveWorkoutLog = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await workoutApi.createLog({
        log_date: logDate,
        workout_plan_id: logPlanId,
        title: logTitle,
        category: logCategory,
        completed: true,
        duration_min: logDuration ? Number(logDuration) : null,
        notes: logNotes || null,
        exercises: serializeDraftExercises(logExercises),
      });
      showToast('Workout session logged!');
      setLogModalOpen(false);
      loadAll();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to log workout',
        'error'
      );
    }
  };

  const handleToggleWorkoutCompleted = async (log: WorkoutLog) => {
    try {
      await workoutApi.updateLog(log.id, { completed: !log.completed });
      loadAll();
    } catch {
      showToast('Failed to update status', 'error');
    }
  };

  const handleDeleteWorkoutLog = async (log: WorkoutLog) => {
    const ok = await confirm({
      title: 'Delete Workout Log',
      message: `Delete logged workout "${log.title}" on ${log.log_date}?`,
    });
    if (!ok) return;
    try {
      await workoutApi.deleteLog(log.id);
      showToast('Workout log deleted.');
      loadAll();
    } catch {
      showToast('Failed to delete log', 'error');
    }
  };

  const handleCreateCustomExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await workoutApi.createExercise({
        name: exName,
        category: exCategory,
        muscle_group: exMuscle,
        default_sets: exSets ? Number(exSets) : null,
        default_reps: exReps ? Number(exReps) : null,
      });
      showToast('Custom exercise added to your library.');
      setCustomExOpen(false);
      setExName('');
      setExMuscle('');
      loadAll();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to add exercise',
        'error'
      );
    }
  };

  const handleApplyTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyTpl) return;
    try {
      await workoutApi.applyTemplate(applyTpl.id, Number(applyDay));
      showToast(`Applied "${applyTpl.title}" to weekly schedule.`);
      setApplyTpl(null);
      setTab('calendar');
      loadAll();
    } catch {
      showToast('Failed to apply template', 'error');
    }
  };

  const handleSaveSteps = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingStep) {
        await trackingApi.updateSteps(editingStep.id, {
          log_date: stepsDate,
          steps: Number(stepsInput),
          walking_duration_min: walkMinInput ? Number(walkMinInput) : null,
          distance_km: distanceKmInput ? Number(distanceKmInput) : null,
          notes: stepsNotes || null,
        });
        showToast('Step entry updated.');
        setEditingStep(null);
      } else {
        await trackingApi.addSteps({
          log_date: stepsDate,
          steps: Number(stepsInput),
          walking_duration_min: walkMinInput ? Number(walkMinInput) : null,
          distance_km: distanceKmInput ? Number(distanceKmInput) : null,
          notes: stepsNotes || null,
        });
        showToast('Steps & walking activity logged.');
      }
      setStepsInput('');
      setWalkMinInput('');
      setDistanceKmInput('');
      setStepsNotes('');
      loadAll();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to save steps',
        'error'
      );
    }
  };

  const handleDeleteStep = async (step: StepLog) => {
    const ok = await confirm({
      title: 'Delete Step Log',
      message: `Remove ${step.steps.toLocaleString()} steps from ${step.log_date}?`,
    });
    if (!ok) return;
    try {
      await trackingApi.deleteSteps(step.id);
      showToast('Step entry deleted.');
      loadAll();
    } catch {
      showToast('Failed to delete entry', 'error');
    }
  };

  if (loading) {
    return <PageLoader label="Loading Workout & Activity Planner..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#291A21]">
            Workout Planner & Activity
          </h1>
          <p className="text-sm text-[#7D5E6D]">
            Plan weekly routines, track sets/reps/weights, and log daily steps
            manually.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={openAdhocLog}>
            <CheckCircle2 className="h-4 w-4" />
            Log Completed Workout
          </Button>
          <Button
            size="sm"
            onClick={() => openCreatePlanModal(1, false)}
          >
            <Plus className="h-4 w-4" />
            Add Routine
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex flex-wrap rounded-xl bg-[#F5E6EC] p-1 gap-1">
        {[
          { id: 'calendar', label: 'Weekly Workout Calendar' },
          { id: 'steps', label: 'Daily Steps & Walking' },
          { id: 'templates', label: `Templates & Exercises (${workoutTemplates.length})` },
          { id: 'progress', label: `Logs & Progress (${logs.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as any)}
            className={`rounded-lg px-3.5 py-1.5 text-sm font-medium cursor-pointer ${
              tab === t.id
                ? 'bg-white text-[#291A21] shadow-xs'
                : 'text-[#6E5260] hover:text-[#291A21]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: WEEKLY WORKOUT CALENDAR */}
      {tab === 'calendar' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {DAY_OPTIONS.map((d) => {
            const dayPlans = weeklyRoutines.filter(
              (p) => p.day_of_week === d.day
            );
            return (
              <Card key={d.day} className="flex flex-col justify-between space-y-3">
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-[#F5E8ED] pb-2">
                    <h2 className="text-sm font-bold text-[#291A21]">
                      {d.label}
                    </h2>
                    <button
                      type="button"
                      onClick={() => openCreatePlanModal(d.day, false)}
                      className="rounded-lg p-1 text-[#BE4B76] hover:bg-[#FBEAF0] cursor-pointer"
                      title={`Add routine to ${d.label}`}
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  {dayPlans.length === 0 ? (
                    <p className="text-xs text-[#9E828E] py-3">
                      Rest or unscheduled day.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {dayPlans.map((wp) => (
                        <div
                          key={wp.id}
                          className="rounded-xl border border-[#EEDCE3] bg-[#FFF9FB] p-3 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <Badge tone="sage">{wp.category}</Badge>
                              <p className="font-semibold text-sm text-[#291A21] mt-1">
                                {wp.title}
                              </p>
                            </div>
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() => openEditPlanModal(wp)}
                                className="p-1 text-[#6E5260] hover:bg-white rounded cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeletePlan(wp)}
                                className="p-1 text-[#6E5260] hover:text-red-600 rounded cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {wp.exercises.length > 0 && (
                            <ul className="space-y-1 text-xs text-[#6E5260]">
                              {wp.exercises.map((ex) => (
                                <li key={ex.id}>
                                  • {ex.exercise_name}
                                  {ex.sets && ex.reps
                                    ? ` (${ex.sets}×${ex.reps}${
                                        ex.weight_kg ? ` @ ${ex.weight_kg}kg` : ''
                                      })`
                                    : ex.duration_min
                                    ? ` (${ex.duration_min} min)`
                                    : ''}
                                </li>
                              ))}
                            </ul>
                          )}

                          <Button
                            size="sm"
                            variant="secondary"
                            className="w-full"
                            onClick={() => openLogFromPlan(wp)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Log Completed Session
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* TAB 2: DAILY STEPS & WALKING */}
      {tab === 'steps' && stepsOverview && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#291A21]">
                  Daily Steps & Activity
                </h2>
                <p className="text-xs text-[#7D5E6D]">
                  Manual entry — no smartwatch needed
                </p>
              </div>
              <Footprints className="h-5 w-5 text-[#BE4B76]" />
            </div>

            <div className="rounded-xl bg-[#FDF0F5] p-4 space-y-2">
              <div className="flex justify-between items-baseline">
                <span className="text-2xl font-bold text-[#291A21] tabular-nums">
                  {stepsOverview.today_steps.toLocaleString()}
                </span>
                <span className="text-xs text-[#BE4B76] font-semibold">
                  Target: {stepsOverview.target.toLocaleString()} steps
                </span>
              </div>
              <ProgressBar
                value={stepsOverview.today_steps}
                max={stepsOverview.target}
              />
              <p className="text-xs text-[#6E5260] tabular-nums">
                Walking: {stepsOverview.today_duration_min} min •{' '}
                {stepsOverview.today_distance_km} km on {stepsDate}
              </p>
            </div>

            <form onSubmit={handleSaveSteps} className="space-y-3">
              <Input
                label="Date"
                type="date"
                value={stepsDate}
                onChange={(e) => setStepsDate(e.target.value)}
                required
              />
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
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Walking Duration (min)"
                  type="number"
                  min="0"
                  value={walkMinInput}
                  onChange={(e) => setWalkMinInput(e.target.value)}
                  placeholder="Optional"
                />
                <Input
                  label="Distance (km, opt)"
                  type="number"
                  step="0.1"
                  min="0"
                  value={distanceKmInput}
                  onChange={(e) => setDistanceKmInput(e.target.value)}
                  placeholder="Optional"
                />
              </div>
              <Input
                label="Notes"
                value={stepsNotes}
                onChange={(e) => setStepsNotes(e.target.value)}
                placeholder="e.g. Morning park walk"
              />
              <div className="flex gap-2">
                {editingStep && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setEditingStep(null);
                      setStepsInput('');
                      setWalkMinInput('');
                      setDistanceKmInput('');
                      setStepsNotes('');
                    }}
                  >
                    Cancel Edit
                  </Button>
                )}
                <Button type="submit" className="flex-1">
                  {editingStep ? 'Update Steps' : 'Log Steps'}
                </Button>
              </div>
            </form>
          </Card>

          <div className="lg:col-span-7 space-y-5">
            <Card>
              <h2 className="text-base font-semibold text-[#291A21] mb-4">
                Weekly Step Chart
              </h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stepsOverview.weekly_chart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F5E8ED" />
                    <XAxis
                      dataKey="date"
                      tickFormatter={formatShortDate}
                      tick={{ fontSize: 11, fill: '#7D5E6D' }}
                    />
                    <YAxis tick={{ fontSize: 11, fill: '#7D5E6D' }} width={46} />
                    <Tooltip
                      labelFormatter={(l: any) => formatDisplayDate(String(l))}
                    />
                    <ReferenceLine
                      y={stepsOverview.target}
                      stroke="#BE4B76"
                      strokeDasharray="4 4"
                    />
                    <Bar
                      dataKey="steps"
                      name="Steps"
                      fill="#BE4B76"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <h2 className="text-base font-semibold text-[#291A21] mb-3">
                Activity History
              </h2>
              {stepsOverview.history.length === 0 ? (
                <p className="text-sm text-[#967986]">
                  No step entries recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-[#F6E9EE]">
                  {stepsOverview.history.slice(0, 15).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between py-2.5"
                    >
                      <div>
                        <p className="text-sm font-semibold tabular-nums">
                          {item.steps.toLocaleString()} steps{' '}
                          <span className="text-xs font-normal text-[#7D5E6D]">
                            • {item.log_date}
                          </span>
                        </p>
                        <p className="text-xs text-[#7D5E6D]">
                          {item.walking_duration_min
                            ? `${item.walking_duration_min} min`
                            : ''}
                          {item.distance_km ? ` • ${item.distance_km} km` : ''}
                          {item.notes ? ` • ${item.notes}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingStep(item);
                            setStepsDate(item.log_date);
                            setStepsInput(String(item.steps));
                            setWalkMinInput(
                              item.walking_duration_min
                                ? String(item.walking_duration_min)
                                : ''
                            );
                            setDistanceKmInput(
                              item.distance_km ? String(item.distance_km) : ''
                            );
                            setStepsNotes(item.notes || '');
                          }}
                          className="rounded-lg p-1.5 text-[#6E5260] hover:bg-[#F9EDF1] cursor-pointer"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteStep(item)}
                          className="rounded-lg p-1.5 text-[#6E5260] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 3: WORKOUT TEMPLATES & EXERCISE LIBRARY */}
      {tab === 'templates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#291A21]">
                Saved Workout Templates
              </h2>
              <Button
                size="sm"
                onClick={() => openCreatePlanModal(null, true)}
              >
                <Plus className="h-4 w-4" />
                Create Template
              </Button>
            </div>
            {workoutTemplates.length === 0 ? (
              <EmptyState
                icon={<Dumbbell className="h-6 w-6" />}
                title="No Workout Templates"
                description="Save reusable routines (like Full Body Strength or Core Flow) and assign them to any day."
              />
            ) : (
              workoutTemplates.map((tpl) => (
                <Card key={tpl.id} className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Badge tone="sage">{tpl.category}</Badge>
                      <h3 className="text-base font-semibold text-[#291A21] mt-1">
                        {tpl.title}
                      </h3>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setApplyTpl(tpl)}
                      >
                        Assign to Day
                      </Button>
                      <button
                        type="button"
                        onClick={() => handleDeletePlan(tpl)}
                        className="rounded-lg p-1.5 text-[#7D5E6D] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <ul className="text-xs text-[#6E5260] space-y-1">
                    {tpl.exercises.map((e) => (
                      <li key={e.id}>
                        • {e.exercise_name} ({e.muscle_group})
                      </li>
                    ))}
                  </ul>
                </Card>
              ))
            )}
          </div>

          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#291A21]">
                Beginner Exercise Library ({exercises.length})
              </h2>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setCustomExOpen(true)}
              >
                <Plus className="h-4 w-4" />
                Custom Exercise
              </Button>
            </div>
            <Card className="max-h-[520px] overflow-y-auto divide-y divide-[#F6E9EE]">
              {exercises.map((ex) => (
                <div key={ex.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-[#291A21]">
                      {ex.name}
                    </span>
                    <Badge tone="neutral">{ex.category}</Badge>
                    <Badge tone="sage">{ex.muscle_group}</Badge>
                    {ex.is_custom && <Badge tone="blue">Custom</Badge>}
                  </div>
                  {ex.instructions && (
                    <p className="text-xs text-[#7D5E6D] mt-1">
                      {ex.instructions}
                    </p>
                  )}
                </div>
              ))}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 4: WORKOUT LOGS & EXERCISE PROGRESS */}
      {tab === 'progress' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#291A21]">
                  Exercise Progress
                </h2>
                <p className="text-xs text-[#7D5E6D]">
                  Track weight and reps over time
                </p>
              </div>
              <TrendingUp className="h-5 w-5 text-[#BE4B76]" />
            </div>

            {progressData.tracked_exercises.length === 0 ? (
              <p className="text-sm text-[#967986]">
                Log a workout containing exercises to chart strength/weight
                progression.
              </p>
            ) : (
              <>
                <Select
                  label="Select Exercise"
                  value={progressData.selected_exercise}
                  onChange={(e) => loadAll(e.target.value)}
                >
                  {progressData.tracked_exercises.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </Select>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={progressData.entries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#F5E8ED" />
                      <XAxis
                        dataKey="log_date"
                        tickFormatter={formatShortDate}
                        tick={{ fontSize: 11, fill: '#7D5E6D' }}
                      />
                      <YAxis tick={{ fontSize: 11, fill: '#7D5E6D' }} width={40} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="weight_kg"
                        name="Weight (kg)"
                        stroke="#BE4B76"
                        strokeWidth={2.5}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}
          </Card>

          <Card className="lg:col-span-6 space-y-3">
            <h2 className="text-base font-semibold text-[#291A21]">
              Recent Workout Logs ({logs.length})
            </h2>
            {logs.length === 0 ? (
              <p className="text-sm text-[#967986]">
                No workouts logged yet.
              </p>
            ) : (
              <div className="divide-y divide-[#F6E9EE]">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start justify-between gap-2 py-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleToggleWorkoutCompleted(log)}
                          className="cursor-pointer"
                        >
                          <Badge tone={log.completed ? 'sage' : 'amber'}>
                            {log.completed ? 'Completed' : 'Incomplete'}
                          </Badge>
                        </button>
                        <span className="font-semibold text-sm text-[#291A21]">
                          {log.title}
                        </span>
                      </div>
                      <p className="text-xs text-[#7D5E6D] mt-1">
                        {log.log_date} • {log.category}
                        {log.duration_min ? ` • ${log.duration_min} min` : ''}
                      </p>
                      {log.exercises.length > 0 && (
                        <p className="text-xs text-[#6E5260] mt-1">
                          {log.exercises
                            .map(
                              (e) =>
                                `${e.exercise_name}${
                                  e.weight_kg ? ` (${e.weight_kg}kg)` : ''
                                }`
                            )
                            .join(', ')}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteWorkoutLog(log)}
                      className="rounded-lg p-1.5 text-[#6E5260] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Modal: Create/Edit Workout Routine or Template */}
      <Modal
        open={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        title={
          editingPlan
            ? 'Edit Workout Routine'
            : planIsTemplate
            ? 'Create Workout Template'
            : 'Add Workout to Weekly Schedule'
        }
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSavePlan} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Routine Title"
              value={planTitle}
              onChange={(e) => setPlanTitle(e.target.value)}
              placeholder="e.g. Beginner Strength A"
              required
            />
            <Select
              label="Category"
              value={planCategory}
              onChange={(e) =>
                setPlanCategory(e.target.value as WorkoutCategory)
              }
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>

          {!planIsTemplate && (
            <Select
              label="Day of Week"
              value={planDay}
              onChange={(e) => setPlanDay(e.target.value)}
            >
              {DAY_OPTIONS.map((d) => (
                <option key={d.day} value={d.day}>
                  {d.label}
                </option>
              ))}
            </Select>
          )}

          <div className="rounded-xl border border-[#EEDCE3] bg-[#FFF9FB] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#6E5260]">
                Exercises ({draftExercises.length})
              </span>
              <select
                onChange={(e) => {
                  const ex = exercises.find((x) => x.id === e.target.value);
                  if (ex) addLibraryExerciseToDraft(ex, 'plan');
                  e.target.value = '';
                }}
                defaultValue=""
                className="rounded-xl border border-[#E9D2DB] bg-white px-3 py-1.5 text-xs"
              >
                <option value="">+ Add from exercise library...</option>
                {exercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name} ({ex.category})
                  </option>
                ))}
              </select>
            </div>

            {draftExercises.map((de, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#EEDCE3] bg-white p-3 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#291A21]">
                    {de.exercise_name}{' '}
                    <span className="text-xs font-normal text-[#7D5E6D]">
                      ({de.muscle_group})
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftExercises((prev) =>
                        prev.filter((_, i) => i !== idx)
                      )
                    }
                    className="text-xs text-red-600 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <Input
                    label="Sets"
                    type="number"
                    value={de.sets}
                    onChange={(e) =>
                      setDraftExercises((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, sets: e.target.value } : item
                        )
                      )
                    }
                  />
                  <Input
                    label="Reps"
                    type="number"
                    value={de.reps}
                    onChange={(e) =>
                      setDraftExercises((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, reps: e.target.value } : item
                        )
                      )
                    }
                  />
                  <Input
                    label="Weight (kg)"
                    type="number"
                    step="0.5"
                    value={de.weight_kg}
                    onChange={(e) =>
                      setDraftExercises((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, weight_kg: e.target.value }
                            : item
                        )
                      )
                    }
                  />
                  <Input
                    label="Min"
                    type="number"
                    value={de.duration_min}
                    onChange={(e) =>
                      setDraftExercises((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, duration_min: e.target.value }
                            : item
                        )
                      )
                    }
                  />
                </div>
              </div>
            ))}
          </div>

          <Textarea
            label="Notes (Optional)"
            rows={2}
            value={planNotes}
            onChange={(e) => setPlanNotes(e.target.value)}
          />

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPlanModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Routine</Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Log Completed Workout */}
      <Modal
        open={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        title="Log Completed Workout"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveWorkoutLog} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Date"
              type="date"
              value={logDate}
              onChange={(e) => setLogDate(e.target.value)}
              required
            />
            <Input
              label="Workout Title"
              value={logTitle}
              onChange={(e) => setLogTitle(e.target.value)}
              placeholder="e.g. Strength Training"
              required
            />
            <Input
              label="Duration (min)"
              type="number"
              value={logDuration}
              onChange={(e) => setLogDuration(e.target.value)}
            />
          </div>

          <Select
            label="Category"
            value={logCategory}
            onChange={(e) =>
              setLogCategory(e.target.value as WorkoutCategory)
            }
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>

          <div className="rounded-xl border border-[#EEDCE3] bg-[#FFF9FB] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-[#6E5260]">
                Actual Exercise Performance
              </span>
              <select
                onChange={(e) => {
                  const ex = exercises.find((x) => x.id === e.target.value);
                  if (ex) addLibraryExerciseToDraft(ex, 'log');
                  e.target.value = '';
                }}
                defaultValue=""
                className="rounded-xl border border-[#E9D2DB] bg-white px-3 py-1.5 text-xs"
              >
                <option value="">+ Add exercise...</option>
                {exercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
            </div>
            {logExercises.map((le, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#EEDCE3] bg-white p-3 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">
                    {le.exercise_name}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setLogExercises((prev) =>
                        prev.filter((_, i) => i !== idx)
                      )
                    }
                    className="text-xs text-red-600 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  <Input
                    label="Sets"
                    type="number"
                    value={le.sets}
                    onChange={(e) =>
                      setLogExercises((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, sets: e.target.value } : item
                        )
                      )
                    }
                  />
                  <Input
                    label="Reps"
                    type="number"
                    value={le.reps}
                    onChange={(e) =>
                      setLogExercises((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, reps: e.target.value } : item
                        )
                      )
                    }
                  />
                  <Input
                    label="Weight (kg)"
                    type="number"
                    step="0.5"
                    value={le.weight_kg}
                    onChange={(e) =>
                      setLogExercises((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, weight_kg: e.target.value }
                            : item
                        )
                      )
                    }
                  />
                  <Input
                    label="Min"
                    type="number"
                    value={le.duration_min}
                    onChange={(e) =>
                      setLogExercises((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, duration_min: e.target.value }
                            : item
                        )
                      )
                    }
                  />
                </div>
              </div>
            ))}
          </div>

          <Input
            label="Session Notes (Optional)"
            value={logNotes}
            onChange={(e) => setLogNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setLogModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Workout Log</Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Create Custom Exercise */}
      <Modal
        open={customExOpen}
        onClose={() => setCustomExOpen(false)}
        title="Add Custom Exercise"
      >
        <form onSubmit={handleCreateCustomExercise} className="space-y-4">
          <Input
            label="Exercise Name"
            value={exName}
            onChange={(e) => setExName(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Category"
              value={exCategory}
              onChange={(e) =>
                setExCategory(e.target.value as WorkoutCategory)
              }
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <Input
              label="Muscle Group"
              value={exMuscle}
              onChange={(e) => setExMuscle(e.target.value)}
              placeholder="e.g. Glutes & Hamstrings"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Default Sets"
              type="number"
              value={exSets}
              onChange={(e) => setExSets(e.target.value)}
            />
            <Input
              label="Default Reps"
              type="number"
              value={exReps}
              onChange={(e) => setExReps(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCustomExOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Add Exercise</Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Apply Template to Day */}
      <Modal
        open={Boolean(applyTpl)}
        onClose={() => setApplyTpl(null)}
        title={`Assign "${applyTpl?.title}" to Weekly Schedule`}
      >
        <form onSubmit={handleApplyTemplate} className="space-y-4">
          <Select
            label="Choose Weekday"
            value={applyDay}
            onChange={(e) => setApplyDay(e.target.value)}
          >
            {DAY_OPTIONS.map((d) => (
              <option key={d.day} value={d.day}>
                {d.label}
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setApplyTpl(null)}
            >
              Cancel
            </Button>
            <Button type="submit">Assign to Day</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
