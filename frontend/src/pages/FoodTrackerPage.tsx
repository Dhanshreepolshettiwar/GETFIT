import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Copy,
  Edit3,
  Plus,
  Search,
  Star,
  Trash2,
  Utensils,
  CheckCircle2,
  SlidersHorizontal,
} from 'lucide-react';
import { foodsApi, ApiError } from '../services/api';
import { useAuth } from '../hooks/useAuth';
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
} from '../components/ui';
import { FoodLogModal } from '../components/food/FoodLogModal';
import { CustomFoodModal } from '../components/food/CustomFoodModal';
import {
  FoodItem,
  FoodLogEntry,
  MealTemplate,
  MealType,
  MeasurementType,
  PlannedVsActualData,
} from '../types';
import {
  addDaysLocalISO,
  MEAL_TYPE_LABELS,
  todayLocalISO,
} from '../utils/format';

const MEAL_SLOTS: MealType[] = ['breakfast', 'lunch', 'snack', 'dinner'];

export function FoodTrackerPage() {
  const { settings } = useAuth();
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [date, setDate] = useState(todayLocalISO());
  const [tab, setTab] = useState<'log' | 'database' | 'templates'>('log');
  const [loading, setLoading] = useState(true);

  const [logs, setLogs] = useState<FoodLogEntry[]>([]);
  const [totals, setTotals] = useState({
    calories: 0,
    protein_g: 0,
    carbs_g: 0,
    fat_g: 0,
    fibre_g: 0,
  });
  const [plannedVsActual, setPlannedVsActual] =
    useState<PlannedVsActualData | null>(null);

  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [templates, setTemplates] = useState<MealTemplate[]>([]);

  // Database filters
  const [search, setSearch] = useState('');
  const [favOnly, setFavOnly] = useState(false);
  const [customOnly, setCustomOnly] = useState(false);
  const [measureFilter, setMeasureFilter] = useState<'' | MeasurementType>('');

  // Modals
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logDefaultSlot, setLogDefaultSlot] = useState<MealType>('breakfast');
  const [logInitialFood, setLogInitialFood] = useState<FoodItem | null>(null);

  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [editingCustomFood, setEditingCustomFood] = useState<FoodItem | null>(
    null
  );
  const [cloneFood, setCloneFood] = useState<FoodItem | null>(null);

  const [editingLog, setEditingLog] = useState<FoodLogEntry | null>(null);
  const [editQty, setEditQty] = useState('');
  const [editMealType, setEditMealType] = useState<MealType>('breakfast');
  const [editMeasure, setEditMeasure] = useState<MeasurementType>('cooked');
  const [editNotes, setEditNotes] = useState('');

  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [copySourceDate, setCopySourceDate] = useState(
    addDaysLocalISO(todayLocalISO(), -1)
  );
  const [copyMealFilter, setCopyMealFilter] = useState<'' | MealType>('');

  const [saveTemplateSlot, setSaveTemplateSlot] = useState<MealType | null>(null);
  const [templateName, setTemplateName] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [logRes, foodRes, tplRes] = await Promise.all([
        foodsApi.getLogs(date),
        foodsApi.list(),
        foodsApi.listTemplates(),
      ]);
      setLogs(logRes.logs);
      setTotals(logRes.totals);
      setPlannedVsActual(logRes.planned_vs_actual);
      setFoods(foodRes.foods);
      setTemplates(tplRes.templates);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to load food data',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [date, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredFoods = useMemo(() => {
    const q = search.trim().toLowerCase();
    return foods.filter((f) => {
      if (favOnly && !f.is_favorite) return false;
      if (customOnly && f.kind !== 'custom') return false;
      if (measureFilter && f.measurement_type !== measureFilter) return false;
      if (
        q &&
        !f.name.toLowerCase().includes(q) &&
        !f.category.toLowerCase().includes(q) &&
        !(f.brand_or_label && f.brand_or_label.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [foods, search, favOnly, customOnly, measureFilter]);

  const handleToggleFav = async (food: FoodItem) => {
    try {
      const res = await foodsApi.toggleFavorite(
        food.kind === 'standard'
          ? { food_id: food.id }
          : { custom_food_id: food.id }
      );
      setFoods((prev) =>
        prev.map((f) =>
          f.id === food.id && f.kind === food.kind
            ? { ...f, is_favorite: res.is_favorite }
            : f
        )
      );
    } catch {
      showToast('Could not update favorite', 'error');
    }
  };

  const handleDeleteLog = async (entry: FoodLogEntry) => {
    const ok = await confirm({
      title: 'Delete Food Entry',
      message: `Remove "${entry.food_name}" (${entry.quantity_g} g) from ${MEAL_TYPE_LABELS[entry.meal_type]}?`,
    });
    if (!ok) return;
    try {
      await foodsApi.deleteLog(entry.id);
      showToast('Food entry removed.');
      loadData();
    } catch {
      showToast('Failed to delete entry', 'error');
    }
  };

  const openEditLog = (entry: FoodLogEntry) => {
    setEditingLog(entry);
    setEditQty(String(entry.quantity_g));
    setEditMealType(entry.meal_type);
    setEditMeasure(entry.measurement_type);
    setEditNotes(entry.notes || '');
  };

  const handleSaveEditLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLog) return;
    try {
      await foodsApi.updateLog(editingLog.id, {
        quantity_g: Number(editQty),
        meal_type: editMealType,
        measurement_type: editMeasure,
        notes: editNotes || null,
      });
      showToast('Food entry updated.');
      setEditingLog(null);
      loadData();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to update entry',
        'error'
      );
    }
  };

  const handleCopyDay = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await foodsApi.copyDay({
        source_date: copySourceDate,
        target_date: date,
        meal_type: copyMealFilter || undefined,
      });
      showToast(`Copied ${res.entries.length} food items to ${date}.`);
      setCopyModalOpen(false);
      loadData();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Nothing found to copy',
        'error'
      );
    }
  };

  const handleLogPlannedMeal = async (plannedMealId: string) => {
    try {
      await foodsApi.logPlannedMeal({
        planned_meal_id: plannedMealId,
        target_date: date,
      });
      showToast('Planned meal logged to your actual intake.');
      loadData();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to log planned meal',
        'error'
      );
    }
  };

  const handleSaveSlotAsTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveTemplateSlot) return;
    const slotLogs = logs.filter((l) => l.meal_type === saveTemplateSlot);
    if (slotLogs.length === 0) return;

    try {
      await foodsApi.createTemplate({
        name: templateName,
        meal_type: saveTemplateSlot,
        items: slotLogs.map((l) => ({
          food_id: l.food_id,
          custom_food_id: l.custom_food_id,
          food_name: l.food_name,
          quantity_g: l.quantity_g,
          measurement_type: l.measurement_type,
          calories: l.calories,
          protein_g: l.protein_g,
          carbs_g: l.carbs_g,
          fat_g: l.fat_g,
          fibre_g: l.fibre_g,
          sugar_g: l.sugar_g,
        })),
      });
      showToast('Meal template saved!');
      setSaveTemplateSlot(null);
      setTemplateName('');
      loadData();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to save template',
        'error'
      );
    }
  };

  const handleApplyTemplate = async (tpl: MealTemplate) => {
    try {
      await foodsApi.applyTemplate(tpl.id, {
        log_date: date,
        meal_type: tpl.meal_type,
      });
      showToast(`Logged "${tpl.name}" to ${MEAL_TYPE_LABELS[tpl.meal_type]}.`);
      setTab('log');
      loadData();
    } catch {
      showToast('Failed to apply template', 'error');
    }
  };

  const handleDeleteTemplate = async (tpl: MealTemplate) => {
    const ok = await confirm({
      title: 'Delete Meal Template',
      message: `Delete saved template "${tpl.name}"?`,
    });
    if (!ok) return;
    try {
      await foodsApi.deleteTemplate(tpl.id);
      showToast('Template deleted.');
      loadData();
    } catch {
      showToast('Failed to delete template', 'error');
    }
  };

  const handleDeleteCustomFood = async (food: FoodItem) => {
    const ok = await confirm({
      title: 'Delete Custom Food',
      message: `Delete "${food.name}" from your custom foods?`,
    });
    if (!ok) return;
    try {
      await foodsApi.deleteCustom(food.id);
      showToast('Custom food deleted.');
      loadData();
    } catch {
      showToast('Failed to delete custom food', 'error');
    }
  };

  if (loading) {
    return <PageLoader label="Loading Food & Nutrition Tracker..." />;
  }

  const calTarget = settings?.calorie_target || 1900;
  const protTarget = settings?.protein_target_g || 95;
  const carbTarget = settings?.carbs_target_g || 220;
  const fatTarget = settings?.fat_target_g || 60;
  const fibTarget = settings?.fibre_target_g || 32;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#291A21]">
            Food & Nutrition Tracker
          </h1>
          <p className="text-sm text-[#7D5E6D]">
            Track actual intake in grams (raw or cooked), separate from your
            weekly meal plan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="rounded-xl border border-[#E9D2DB] bg-white px-3 py-2 text-xs font-medium"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCopyModalOpen(true)}
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Previous Day
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setLogInitialFood(null);
              setLogDefaultSlot('breakfast');
              setLogModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Log Food
          </Button>
        </div>
      </div>

      {/* Macro Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
        {[
          {
            label: 'Calories',
            val: Math.round(totals.calories),
            target: calTarget,
            unit: 'kcal',
          },
          {
            label: 'Protein',
            val: Number(totals.protein_g.toFixed(1)),
            target: protTarget,
            unit: 'g',
          },
          {
            label: 'Carbs',
            val: Number(totals.carbs_g.toFixed(1)),
            target: carbTarget,
            unit: 'g',
          },
          {
            label: 'Fat',
            val: Number(totals.fat_g.toFixed(1)),
            target: fatTarget,
            unit: 'g',
          },
          {
            label: 'Fibre',
            val: Number(totals.fibre_g.toFixed(1)),
            target: fibTarget,
            unit: 'g',
          },
        ].map((m) => (
          <Card key={m.label} className="p-4">
            <p className="text-xs font-medium text-[#7D5E6D]">{m.label}</p>
            <p className="mt-1 text-lg font-bold text-[#291A21] tabular-nums">
              {m.val}{' '}
              <span className="text-xs font-normal text-[#967986]">
                / {m.target} {m.unit}
              </span>
            </p>
            <div className="mt-2">
              <ProgressBar value={m.val} max={m.target} height="h-1.5" />
            </div>
          </Card>
        ))}
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-xl bg-[#F5E6EC] p-1">
        {[
          { id: 'log', label: `Daily Log (${logs.length})` },
          { id: 'database', label: `Food Database (${foods.length})` },
          { id: 'templates', label: `Meal Templates (${templates.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as any)}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
              tab === t.id
                ? 'bg-white text-[#291A21] shadow-xs'
                : 'text-[#6E5260] hover:text-[#291A21]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: DAILY LOG + PLANNED VS ACTUAL */}
      {tab === 'log' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-4">
            {MEAL_SLOTS.map((slot) => {
              const slotLogs = logs.filter((l) => l.meal_type === slot);
              const slotCals = Math.round(
                slotLogs.reduce((s, l) => s + l.calories, 0)
              );
              const slotProt =
                Math.round(slotLogs.reduce((s, l) => s + l.protein_g, 0) * 10) /
                10;

              return (
                <Card key={slot}>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F5E8ED]">
                    <div>
                      <h2 className="text-base font-semibold text-[#291A21]">
                        {MEAL_TYPE_LABELS[slot]}
                      </h2>
                      <p className="text-xs text-[#7D5E6D] tabular-nums">
                        {slotCals} kcal • {slotProt} g protein
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {slotLogs.length > 0 && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setSaveTemplateSlot(slot);
                            setTemplateName(`${MEAL_TYPE_LABELS[slot]} Combo`);
                          }}
                        >
                          <BookmarkPlus className="h-3.5 w-3.5" />
                          Save Template
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setLogInitialFood(null);
                          setLogDefaultSlot(slot);
                          setLogModalOpen(true);
                        }}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Food
                      </Button>
                    </div>
                  </div>

                  {slotLogs.length === 0 ? (
                    <p className="py-4 text-sm text-[#9E828E]">
                      Nothing logged for {MEAL_TYPE_LABELS[slot].toLowerCase()}{' '}
                      yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#F6E9EE]">
                      {slotLogs.map((entry) => (
                        <div
                          key={entry.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-medium text-sm text-[#291A21]">
                                {entry.food_name}
                              </span>
                              <Badge tone="neutral">
                                {entry.quantity_g} g ({entry.measurement_type})
                              </Badge>
                              {entry.is_estimated && (
                                <Badge tone="amber">Estimated</Badge>
                              )}
                            </div>
                            <p className="text-xs text-[#7D5E6D] tabular-nums mt-0.5">
                              {entry.calories} kcal • {entry.protein_g}g P •{' '}
                              {entry.carbs_g}g C • {entry.fat_g}g F •{' '}
                              {entry.fibre_g}g Fib
                              {entry.sugar_g !== null
                                ? ` • ${entry.sugar_g}g Sugar`
                                : ''}
                            </p>
                            {entry.notes && (
                              <p className="text-xs text-[#967986] italic mt-0.5">
                                {entry.notes}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditLog(entry)}
                              className="rounded-lg p-1.5 text-[#6E5260] hover:bg-[#F9EDF1] cursor-pointer"
                              title="Edit entry"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteLog(entry)}
                              className="rounded-lg p-1.5 text-[#6E5260] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                              title="Delete entry"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>

          {/* Planned vs Actual Sidebar */}
          <div className="lg:col-span-4 space-y-4">
            <Card>
              <h2 className="text-base font-semibold text-[#291A21]">
                Planned vs Actual Today
              </h2>
              <p className="text-xs text-[#7D5E6D] mt-0.5">
                Logging actual food never overwrites your weekly meal plan.
              </p>

              {plannedVsActual?.active_plan ? (
                <div className="mt-4 space-y-4">
                  <div className="rounded-xl bg-[#FCF2F5] p-3.5 text-xs space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-[#6E5260]">Planned Calories</span>
                      <span className="font-semibold tabular-nums">
                        {Math.round(plannedVsActual.planned_totals.calories)} kcal
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6E5260]">Actual Logged</span>
                      <span className="font-semibold text-[#BE4B76] tabular-nums">
                        {Math.round(plannedVsActual.actual_totals.calories)} kcal
                      </span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-[#EEDCE3]">
                      <span className="text-[#6E5260]">Planned Protein</span>
                      <span className="font-semibold tabular-nums">
                        {plannedVsActual.planned_totals.protein_g.toFixed(1)} g
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#6E5260]">Actual Protein</span>
                      <span className="font-semibold text-[#BE4B76] tabular-nums">
                        {plannedVsActual.actual_totals.protein_g.toFixed(1)} g
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#6E5260]">
                      From Active Plan: {plannedVsActual.active_plan.title}
                    </p>
                    {plannedVsActual.planned_meals.length === 0 ? (
                      <p className="text-xs text-[#967986]">
                        No planned meals for this day.
                      </p>
                    ) : (
                      plannedVsActual.planned_meals.map((pm) => (
                        <div
                          key={pm.id}
                          className="rounded-xl border border-[#EEDCE3] p-3 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <Badge tone="sage">
                                {MEAL_TYPE_LABELS[pm.meal_type]}
                              </Badge>
                              <p className="text-sm font-medium text-[#291A21] mt-1">
                                {pm.meal_name}
                              </p>
                              <p className="text-xs text-[#7D5E6D] tabular-nums">
                                {Math.round(pm.totals.calories)} kcal •{' '}
                                {pm.totals.protein_g.toFixed(1)}g P
                              </p>
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant="secondary"
                            className="w-full"
                            onClick={() => handleLogPlannedMeal(pm.id)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Log Planned Meal as Eaten
                          </Button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-sm text-[#967986]">
                  Create an active weekly plan in Weekly Meal Planner to compare
                  planned vs actual meals here.
                </p>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: INDIAN VEGETARIAN + CUSTOM FOOD DATABASE */}
      {tab === 'database' && (
        <Card className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-[#967986]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search besan, paneer, tofu, soya chunks, jowar roti, bhagar, roasted chana..."
                className="w-full rounded-xl border border-[#E9D2DB] bg-white pl-10 pr-4 py-2 text-sm focus:border-[#BE4B76] focus:outline-none"
              />
            </div>
            <Button
              size="sm"
              onClick={() => {
                setEditingCustomFood(null);
                setCloneFood(null);
                setCustomModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Custom / Label Food
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFavOnly((v) => !v)}
              className={`rounded-full px-3 py-1 text-xs font-medium border cursor-pointer ${
                favOnly
                  ? 'border-[#BE4B76] bg-[#FBEAF0] text-[#7C2748]'
                  : 'border-[#E9D2DB] bg-white text-[#6E5260]'
              }`}
            >
              ★ Favorites
            </button>
            <button
              type="button"
              onClick={() => setCustomOnly((v) => !v)}
              className={`rounded-full px-3 py-1 text-xs font-medium border cursor-pointer ${
                customOnly
                  ? 'border-[#BE4B76] bg-[#FBEAF0] text-[#7C2748]'
                  : 'border-[#E9D2DB] bg-white text-[#6E5260]'
              }`}
            >
              Custom & Package Labels
            </button>
            {(['', 'raw', 'cooked'] as const).map((m) => (
              <button
                key={m || 'all'}
                type="button"
                onClick={() => setMeasureFilter(m)}
                className={`rounded-full px-3 py-1 text-xs font-medium border cursor-pointer ${
                  measureFilter === m
                    ? 'border-[#BE4B76] bg-[#FBEAF0] text-[#7C2748]'
                    : 'border-[#E9D2DB] bg-white text-[#6E5260]'
                }`}
              >
                {m === '' ? 'All Measurements' : m === 'raw' ? 'Raw Only' : 'Cooked Only'}
              </button>
            ))}
          </div>

          <div className="divide-y divide-[#F5E8ED]">
            {filteredFoods.map((food) => (
              <div
                key={`${food.kind}-${food.id}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm text-[#291A21]">
                      {food.name}
                    </span>
                    <Badge tone="neutral">{food.measurement_type}</Badge>
                    {food.source_type === 'package_label' && (
                      <Badge tone="blue">Package Label</Badge>
                    )}
                    {food.is_estimated ? (
                      <Badge tone="amber">Estimated</Badge>
                    ) : (
                      <Badge tone="sage">Reference</Badge>
                    )}
                  </div>
                  <p className="text-xs text-[#6E5260] tabular-nums">
                    Per {food.reference_grams} g: <strong>{food.calories}</strong> kcal •{' '}
                    {food.protein_g} g P • {food.carbs_g} g C • {food.fat_g} g F •{' '}
                    {food.fibre_g} g Fib
                    {food.sugar_g !== null ? ` • ${food.sugar_g} g Sugar` : ''}
                  </p>
                  {food.notes && (
                    <p className="text-xs text-[#967986]">{food.notes}</p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleFav(food)}
                    className="rounded-lg p-2 hover:bg-[#FAF0F4] cursor-pointer"
                    title="Favorite"
                  >
                    <Star
                      className={`h-4 w-4 ${
                        food.is_favorite
                          ? 'fill-amber-400 text-amber-500'
                          : 'text-[#AE929E]'
                      }`}
                    />
                  </button>
                  {food.kind === 'custom' ? (
                    <>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setCloneFood(null);
                          setEditingCustomFood(food);
                          setCustomModalOpen(true);
                        }}
                      >
                        Edit
                      </Button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomFood(food)}
                        className="rounded-lg p-2 text-[#7D5E6D] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        title="Delete custom food"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  ) : (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setEditingCustomFood(null);
                        setCloneFood(food);
                        setCustomModalOpen(true);
                      }}
                      title="Save an adjusted copy if your recipe or package differs"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      Adjust
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setLogInitialFood(food);
                      setLogModalOpen(true);
                    }}
                  >
                    Log
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* TAB 3: SAVED MEAL TEMPLATES */}
      {tab === 'templates' && (
        <div className="space-y-4">
          {templates.length === 0 ? (
            <EmptyState
              icon={<Utensils className="h-6 w-6" />}
              title="No saved meal templates yet"
              description='Log a meal in Daily Log and click "Save Template" on any meal slot (Breakfast, Lunch, Snack, or Dinner) to reuse repeated combos in one click.'
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {templates.map((tpl) => (
                <Card key={tpl.id} className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Badge tone="sage">{MEAL_TYPE_LABELS[tpl.meal_type]}</Badge>
                      <h3 className="mt-1.5 text-base font-semibold text-[#291A21]">
                        {tpl.name}
                      </h3>
                      <p className="text-xs text-[#7D5E6D] tabular-nums">
                        {Math.round(tpl.totals.calories)} kcal •{' '}
                        {tpl.totals.protein_g.toFixed(1)} g P •{' '}
                        {tpl.totals.carbs_g.toFixed(1)} g C •{' '}
                        {tpl.totals.fat_g.toFixed(1)} g F
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteTemplate(tpl)}
                      className="rounded-lg p-1.5 text-[#7D5E6D] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <ul className="space-y-1 text-xs text-[#6E5260]">
                    {tpl.items.map((item) => (
                      <li key={item.id}>
                        • {item.food_name} — {item.quantity_g} g (
                        {item.measurement_type})
                      </li>
                    ))}
                  </ul>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="w-full"
                    onClick={() => handleApplyTemplate(tpl)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Log Template to {date}
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      <FoodLogModal
        open={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        logDate={date}
        defaultMealType={logDefaultSlot}
        initialFood={logInitialFood}
        onLogged={loadData}
      />

      <CustomFoodModal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        editingFood={editingCustomFood}
        cloneFromFood={cloneFood}
        onSaved={() => loadData()}
      />

      {/* Edit Food Log Modal */}
      <Modal
        open={Boolean(editingLog)}
        onClose={() => setEditingLog(null)}
        title="Edit Logged Food"
        subtitle={editingLog?.food_name}
      >
        <form onSubmit={handleSaveEditLog} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <Select
              label="Meal"
              value={editMealType}
              onChange={(e) => setEditMealType(e.target.value as MealType)}
            >
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="snack">Snack</option>
              <option value="dinner">Dinner</option>
            </Select>
            <Input
              label="Quantity (g)"
              type="number"
              step="0.1"
              min="1"
              value={editQty}
              onChange={(e) => setEditQty(e.target.value)}
              required
            />
            <Select
              label="Measure"
              value={editMeasure}
              onChange={(e) =>
                setEditMeasure(e.target.value as MeasurementType)
              }
            >
              <option value="raw">Raw</option>
              <option value="cooked">Cooked</option>
            </Select>
          </div>
          <Input
            label="Notes"
            value={editNotes}
            onChange={(e) => setEditNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingLog(null)}
            >
              Cancel
            </Button>
            <Button type="submit">Update Entry</Button>
          </div>
        </form>
      </Modal>

      {/* Copy Previous Day Modal */}
      <Modal
        open={copyModalOpen}
        onClose={() => setCopyModalOpen(false)}
        title="Copy Meals from Another Day"
        subtitle={`Copy logged foods into ${date}`}
      >
        <form onSubmit={handleCopyDay} className="space-y-4">
          <Input
            label="Source Date"
            type="date"
            value={copySourceDate}
            onChange={(e) => setCopySourceDate(e.target.value)}
            required
          />
          <Select
            label="Meals to Copy"
            value={copyMealFilter}
            onChange={(e) => setCopyMealFilter(e.target.value as any)}
          >
            <option value="">All Meals (Full Day)</option>
            <option value="breakfast">Breakfast Only</option>
            <option value="lunch">Lunch Only</option>
            <option value="snack">Snack Only</option>
            <option value="dinner">Dinner Only</option>
          </Select>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCopyModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Copy Meals</Button>
          </div>
        </form>
      </Modal>

      {/* Save Meal Template Modal */}
      <Modal
        open={Boolean(saveTemplateSlot)}
        onClose={() => setSaveTemplateSlot(null)}
        title="Save Meal as Template"
        subtitle="Reuse this meal combination quickly in the future."
      >
        <form onSubmit={handleSaveSlotAsTemplate} className="space-y-4">
          <Input
            label="Template Name"
            value={templateName}
            onChange={(e) => setTemplateName(e.target.value)}
            placeholder="e.g. Morning Besan Cheela & Curd"
            required
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSaveTemplateSlot(null)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Template</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
