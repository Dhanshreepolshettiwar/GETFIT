import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  Copy,
  Edit3,
  History,
  Plus,
  RefreshCw,
  ShoppingBasket,
  Sparkles,
  Trash2,
  Repeat,
  Save,
  Search,
} from 'lucide-react';
import { foodsApi, mealPlanApi, groceryApi, ApiError } from '../services/api';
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
  Textarea,
} from '../components/ui';
import {
  FoodItem,
  MealPlanMode,
  MealReplacementOption,
  MealType,
  MeasurementType,
  PlannedFoodItem,
  PlannedMeal,
  ProteinSuggestion,
  WeeklyMealPlan,
} from '../types';
import {
  addDaysLocalISO,
  DAY_OPTIONS,
  getMondayLocalISO,
  MEAL_TYPE_LABELS,
} from '../utils/format';

const MEAL_SLOTS: MealType[] = ['breakfast', 'lunch', 'snack', 'dinner'];

export function WeeklyMealPlannerPage() {
  const { settings } = useAuth();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();

  const [plans, setPlans] = useState<WeeklyMealPlan[]>([]);
  const [activePlan, setActivePlan] = useState<WeeklyMealPlan | null>(null);
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingPlan, setSavingPlan] = useState(false);

  // Plan metadata edits
  const [planTitle, setPlanTitle] = useState('');
  const [planNotes, setPlanNotes] = useState('');

  // Modals
  const [newWeekOpen, setNewWeekOpen] = useState(false);
  const [newWeekTitle, setNewWeekTitle] = useState('Balanced Vegetarian Week');
  const [newWeekDate, setNewWeekDate] = useState(getMondayLocalISO());
  const [newWeekMode, setNewWeekMode] = useState<MealPlanMode>('same_every_day');
  const [copyFromPlanId, setCopyFromPlanId] = useState('');

  const [historyOpen, setHistoryOpen] = useState(false);

  // Add/Edit Meal Modal
  const [mealModalOpen, setMealModalOpen] = useState(false);
  const [editingMeal, setEditingMeal] = useState<PlannedMeal | null>(null);
  const [mealType, setMealType] = useState<MealType>('breakfast');
  const [mealName, setMealName] = useState('');
  const [mealInstructions, setMealInstructions] = useState('');
  const [mealNotes, setMealNotes] = useState('');

  // Food Item Picker Modal (Add / Edit / Replace item inside a meal)
  const [itemModalMeal, setItemModalMeal] = useState<PlannedMeal | null>(null);
  const [editingItem, setEditingItem] = useState<PlannedFoodItem | null>(null);
  const [itemSearch, setItemSearch] = useState('');
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [itemQty, setItemQty] = useState('100');
  const [itemMeasure, setItemMeasure] = useState<MeasurementType>('raw');

  // Copy Day Modal
  const [copyDayOpen, setCopyDayOpen] = useState(false);
  const [copyTargets, setCopyTargets] = useState<number[]>([]);
  const [copyReplace, setCopyReplace] = useState(true);

  // "I'm Bored of This Meal" Modal
  const [boredMeal, setBoredMeal] = useState<PlannedMeal | null>(null);
  const [replacements, setReplacements] = useState<MealReplacementOption[]>([]);
  const [loadingReplacements, setLoadingReplacements] = useState(false);

  // Add Protein Suggestion to Meal Modal
  const [proteinTargetSuggestion, setProteinTargetSuggestion] =
    useState<ProteinSuggestion | null>(null);
  const [proteinTargetMealId, setProteinTargetMealId] = useState('');

  const syncPlanState = useCallback((plan: WeeklyMealPlan | null) => {
    setActivePlan(plan);
    if (plan) {
      setPlanTitle(plan.title);
      setPlanNotes(plan.notes || '');
    }
  }, []);

  const loadAll = useCallback(async (preferredPlanId?: string) => {
    try {
      const [plansRes, foodsRes] = await Promise.all([
        mealPlanApi.list(),
        foodsApi.list(),
      ]);
      setPlans(plansRes.plans);
      setFoods(foodsRes.foods);

      let chosen: WeeklyMealPlan | null = null;
      if (preferredPlanId) {
        chosen = plansRes.plans.find((p) => p.id === preferredPlanId) || null;
      }
      if (!chosen) {
        chosen =
          plansRes.plans.find((p) => p.is_active) ||
          plansRes.plans[0] ||
          null;
      }
      syncPlanState(chosen);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to load meal plans',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast, syncPlanState]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const applyUpdatedPlan = (plan: WeeklyMealPlan) => {
    syncPlanState(plan);
    setPlans((prev) => prev.map((p) => (p.id === plan.id ? plan : p)));
  };

  const currentDayKey =
    activePlan?.mode === 'same_every_day' ? 0 : selectedDay;

  const displayedMeals = useMemo(() => {
    if (!activePlan) return [];
    return activePlan.meals.filter((m) => m.day_of_week === currentDayKey);
  }, [activePlan, currentDayKey]);

  const filteredFoods = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    if (!q) return foods.slice(0, 30);
    return foods
      .filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          f.category.toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [foods, itemSearch]);

  const handleCreateNewWeek = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await mealPlanApi.create({
        title: newWeekTitle,
        week_start_date: newWeekDate,
        mode: newWeekMode,
        copy_from_plan_id: copyFromPlanId || null,
        set_active: true,
      });
      showToast(`Created weekly plan "${res.plan.title}".`);
      setNewWeekOpen(false);
      setCopyFromPlanId('');
      await loadAll(res.plan.id);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to create weekly plan',
        'error'
      );
    }
  };

  const handleRepeatPreviousWeek = async () => {
    if (!activePlan) return;
    const nextMonday = addDaysLocalISO(activePlan.week_start_date, 7);
    try {
      const res = await mealPlanApi.create({
        title: `Week of ${nextMonday}`,
        week_start_date: nextMonday,
        mode: activePlan.mode,
        copy_from_plan_id: activePlan.id,
        set_active: true,
      });
      showToast(
        `Created new week (${nextMonday}) copied from "${activePlan.title}". Older plans remain saved.`
      );
      await loadAll(res.plan.id);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to repeat plan',
        'error'
      );
    }
  };

  const handleSavePlanMetadata = async () => {
    if (!activePlan) return;
    setSavingPlan(true);
    try {
      const res = await mealPlanApi.update(activePlan.id, {
        title: planTitle,
        notes: planNotes || null,
        is_active: true,
      });
      applyUpdatedPlan(res.plan);
      showToast('Weekly meal plan saved to PostgreSQL.');
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to save plan',
        'error'
      );
    } finally {
      setSavingPlan(false);
    }
  };

  const handleSwitchMode = async (targetMode: MealPlanMode) => {
    if (!activePlan || activePlan.mode === targetMode) return;
    try {
      const res = await mealPlanApi.update(activePlan.id, {
        mode: targetMode,
        source_day_for_all: selectedDay,
      });
      applyUpdatedPlan(res.plan);
      showToast(
        targetMode === 'same_every_day'
          ? 'Applied meals to all seven days.'
          : 'Switched to individual daily customization (Mon–Sun).'
      );
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to switch mode',
        'error'
      );
    }
  };

  const handleGenerateGroceryList = async () => {
    if (!activePlan) return;
    try {
      await groceryApi.generate(activePlan.id);
      showToast('Weekly grocery list generated from this meal plan!');
      navigate('/groceries');
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to generate grocery list',
        'error'
      );
    }
  };

  const openAddMealModal = (slot: MealType) => {
    setEditingMeal(null);
    setMealType(slot);
    setMealName(`${MEAL_TYPE_LABELS[slot]} Meal`);
    setMealInstructions('');
    setMealNotes('');
    setMealModalOpen(true);
  };

  const openEditMealModal = (meal: PlannedMeal) => {
    setEditingMeal(meal);
    setMealType(meal.meal_type);
    setMealName(meal.meal_name);
    setMealInstructions(meal.cooking_instructions || '');
    setMealNotes(meal.notes || '');
    setMealModalOpen(true);
  };

  const handleSaveMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlan) return;
    try {
      if (editingMeal) {
        const res = await mealPlanApi.updateMeal(activePlan.id, editingMeal.id, {
          meal_type: mealType,
          meal_name: mealName,
          cooking_instructions: mealInstructions || null,
          notes: mealNotes || null,
        });
        applyUpdatedPlan(res.plan);
        showToast('Meal updated.');
      } else {
        const res = await mealPlanApi.addMeal(activePlan.id, {
          day_of_week: currentDayKey,
          meal_type: mealType,
          meal_name: mealName,
          cooking_instructions: mealInstructions || null,
          notes: mealNotes || null,
        });
        applyUpdatedPlan(res.plan);
        showToast('Meal added. Now add food items to it.');
      }
      setMealModalOpen(false);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to save meal',
        'error'
      );
    }
  };

  const handleDeleteMeal = async (meal: PlannedMeal) => {
    if (!activePlan) return;
    const ok = await confirm({
      title: 'Delete Planned Meal',
      message: `Remove "${meal.meal_name}" and its food items from this plan?`,
    });
    if (!ok) return;
    try {
      const res = await mealPlanApi.deleteMeal(activePlan.id, meal.id);
      applyUpdatedPlan(res.plan);
      showToast('Meal removed.');
    } catch {
      showToast('Failed to remove meal', 'error');
    }
  };

  const openAddItemModal = (meal: PlannedMeal) => {
    setItemModalMeal(meal);
    setEditingItem(null);
    setSelectedFood(null);
    setItemSearch('');
    setItemQty('100');
    setItemMeasure('raw');
  };

  const openEditItemModal = (meal: PlannedMeal, item: PlannedFoodItem) => {
    setItemModalMeal(meal);
    setEditingItem(item);
    const matched = foods.find(
      (f) =>
        (item.food_id && f.kind === 'standard' && f.id === item.food_id) ||
        (item.custom_food_id &&
          f.kind === 'custom' &&
          f.id === item.custom_food_id)
    );
    setSelectedFood(matched || null);
    setItemSearch('');
    setItemQty(String(item.quantity_g));
    setItemMeasure(item.measurement_type);
  };

  const handleSaveFoodItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlan || !itemModalMeal) return;
    try {
      if (editingItem) {
        const payload: Record<string, unknown> = {
          quantity_g: Number(itemQty),
          measurement_type: itemMeasure,
        };
        if (selectedFood) {
          payload.food_id =
            selectedFood.kind === 'standard' ? selectedFood.id : null;
          payload.custom_food_id =
            selectedFood.kind === 'custom' ? selectedFood.id : null;
        }
        const res = await mealPlanApi.updateItem(
          activePlan.id,
          itemModalMeal.id,
          editingItem.id,
          payload
        );
        applyUpdatedPlan(res.plan);
        showToast('Food item updated and nutrition recalculated.');
      } else {
        if (!selectedFood) {
          showToast('Select a food item from the database.', 'error');
          return;
        }
        const res = await mealPlanApi.addItem(activePlan.id, itemModalMeal.id, {
          food_id: selectedFood.kind === 'standard' ? selectedFood.id : null,
          custom_food_id: selectedFood.kind === 'custom' ? selectedFood.id : null,
          quantity_g: Number(itemQty),
          measurement_type: itemMeasure,
        });
        applyUpdatedPlan(res.plan);
        showToast('Food item added to meal.');
      }
      setItemModalMeal(null);
      setEditingItem(null);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to save food item',
        'error'
      );
    }
  };

  const handleDeleteItem = async (meal: PlannedMeal, item: PlannedFoodItem) => {
    if (!activePlan) return;
    const ok = await confirm({
      title: 'Remove Food Item',
      message: `Remove "${item.food_name}" (${item.quantity_g} g) from "${meal.meal_name}"?`,
    });
    if (!ok) return;
    try {
      const res = await mealPlanApi.deleteItem(
        activePlan.id,
        meal.id,
        item.id
      );
      applyUpdatedPlan(res.plan);
      showToast('Food item removed.');
    } catch {
      showToast('Failed to remove item', 'error');
    }
  };

  const handleCopyDayMeals = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlan || copyTargets.length === 0) return;
    try {
      const res = await mealPlanApi.copyDay(activePlan.id, {
        source_day: selectedDay,
        target_days: copyTargets,
        replace_existing: copyReplace,
      });
      applyUpdatedPlan(res.plan);
      showToast(`Copied ${DAY_OPTIONS[selectedDay - 1]?.label}'s meals.`);
      setCopyDayOpen(false);
      setCopyTargets([]);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to copy meals',
        'error'
      );
    }
  };

  const openBoredModal = async (meal: PlannedMeal) => {
    if (!activePlan) return;
    setBoredMeal(meal);
    setLoadingReplacements(true);
    setReplacements([]);
    try {
      const res = await mealPlanApi.getReplacements(activePlan.id, meal.id);
      setReplacements(res.options);
    } catch {
      showToast('Failed to fetch meal alternatives', 'error');
    } finally {
      setLoadingReplacements(false);
    }
  };

  const handleSelectReplacement = async (option: MealReplacementOption) => {
    if (!activePlan || !boredMeal) return;
    try {
      const res = await mealPlanApi.replaceMeal(activePlan.id, boredMeal.id, {
        meal_name: option.meal_name,
        cooking_instructions: option.cooking_instructions,
        items: option.items,
      });
      applyUpdatedPlan(res.plan);
      showToast(`Swapped meal to "${option.meal_name}" and recalculated macros!`);
      setBoredMeal(null);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to replace meal',
        'error'
      );
    }
  };

  const handleConfirmAddProteinSuggestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlan || !proteinTargetSuggestion || !proteinTargetMealId) return;
    try {
      const res = await mealPlanApi.addItem(activePlan.id, proteinTargetMealId, {
        food_id: proteinTargetSuggestion.food_id,
        quantity_g: proteinTargetSuggestion.quantity_g,
        measurement_type: proteinTargetSuggestion.measurement_type,
      });
      applyUpdatedPlan(res.plan);
      showToast(
        `Added ${proteinTargetSuggestion.quantity_g}g ${proteinTargetSuggestion.name} to meal.`
      );
      setProteinTargetSuggestion(null);
    } catch {
      showToast('Failed to add suggestion', 'error');
    }
  };

  const handleReusePreviousPlan = async (sourcePlan: WeeklyMealPlan) => {
    const nextMonday = getMondayLocalISO();
    try {
      const res = await mealPlanApi.create({
        title: `${sourcePlan.title} (Copy)`,
        week_start_date: nextMonday,
        mode: sourcePlan.mode,
        copy_from_plan_id: sourcePlan.id,
        set_active: true,
      });
      showToast(
        `Copied "${sourcePlan.title}" into a new active weekly plan without altering the original.`
      );
      setHistoryOpen(false);
      await loadAll(res.plan.id);
    } catch {
      showToast('Failed to copy plan', 'error');
    }
  };

  const handleDeletePreviousPlan = async (plan: WeeklyMealPlan) => {
    const ok = await confirm({
      title: 'Delete Weekly Plan',
      message: `Permanently delete "${plan.title}" (${plan.week_start_date})?`,
    });
    if (!ok) return;
    try {
      await mealPlanApi.delete(plan.id);
      showToast('Weekly plan deleted.');
      await loadAll();
    } catch {
      showToast('Failed to delete plan', 'error');
    }
  };

  if (loading) {
    return <PageLoader label="Loading My Weekly Meal Planner..." />;
  }

  return (
    <div className="space-y-6">
      {/* Header & Plan Actions */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1D2420]">
            My Weekly Meal Planner
          </h1>
          <p className="text-sm text-[#6A766F]">
            Plan every week independently. Older plans are always preserved in
            history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setHistoryOpen(true)}
          >
            <History className="h-4 w-4" />
            View Previous Plans ({plans.length})
          </Button>
          {activePlan && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleRepeatPreviousWeek}
            >
              <Repeat className="h-4 w-4" />
              Repeat Previous Week
            </Button>
          )}
          <Button size="sm" onClick={() => setNewWeekOpen(true)}>
            <Plus className="h-4 w-4" />
            Create New Week
          </Button>
        </div>
      </div>

      {!activePlan ? (
        <EmptyState
          icon={<CalendarDays className="h-6 w-6" />}
          title="Create Your First Weekly Meal Plan"
          description="Start with Mode A (Same Meals Every Day) for easy prep, or customize each weekday individually. Your weekly nutrition and grocery list calculate automatically."
          action={
            <Button onClick={() => setNewWeekOpen(true)}>
              <Plus className="h-4 w-4" />
              Create New Week
            </Button>
          }
        />
      ) : (
        <>
          {/* Active Plan Controls Bar */}
          <Card className="space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                <Input
                  label="Weekly Plan Name"
                  value={planTitle}
                  onChange={(e) => setPlanTitle(e.target.value)}
                />
                <Input
                  label="Plan Notes (Optional)"
                  value={planNotes}
                  onChange={(e) => setPlanNotes(e.target.value)}
                  placeholder="e.g. High-protein vegetarian prep"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  loading={savingPlan}
                  onClick={handleSavePlanMetadata}
                >
                  <Save className="h-4 w-4" />
                  Save Weekly Plan
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleGenerateGroceryList}
                >
                  <ShoppingBasket className="h-4 w-4" />
                  Generate Grocery List
                </Button>
              </div>
            </div>

            {/* Mode Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#EEF0EA]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-[#5A655E]">
                  Planning Mode:
                </span>
                <button
                  type="button"
                  onClick={() => handleSwitchMode('same_every_day')}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold border cursor-pointer transition-colors ${
                    activePlan.mode === 'same_every_day'
                      ? 'border-[#3D6B57] bg-[#E8F0EC] text-[#284D3D]'
                      : 'border-[#DCE0D6] bg-white text-[#5A655E] hover:bg-[#F5F7F3]'
                  }`}
                >
                  Mode A: Apply Meals to All Seven Days
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchMode('custom_days')}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold border cursor-pointer transition-colors ${
                    activePlan.mode === 'custom_days'
                      ? 'border-[#3D6B57] bg-[#E8F0EC] text-[#284D3D]'
                      : 'border-[#DCE0D6] bg-white text-[#5A655E] hover:bg-[#F5F7F3]'
                  }`}
                >
                  Mode B: Customise Individual Days
                </button>
              </div>

              <span className="text-xs text-[#6A766F]">
                Week starting <strong>{activePlan.week_start_date}</strong>
              </span>
            </div>
          </Card>

          {/* Weekly Nutrition Summary + Warnings + Protein Suggestions */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#1D2420]">
                  Weekly Nutrition Summary
                </h2>
                <p className="text-xs text-[#6A766F]">
                  Total weekly calories:{' '}
                  <strong className="text-[#1D2420] tabular-nums">
                    {Math.round(
                      activePlan.summary.total_weekly.calories
                    ).toLocaleString()}{' '}
                    kcal
                  </strong>
                </p>
              </div>
              <Badge tone="sage">
                Targets: {settings?.calorie_target || 1900} kcal •{' '}
                {settings?.protein_target_g || 95}g P
              </Badge>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                {
                  label: 'Avg Daily Calories',
                  val: Math.round(activePlan.summary.average_daily.calories),
                  target: settings?.calorie_target || 1900,
                  unit: 'kcal',
                },
                {
                  label: 'Avg Daily Protein',
                  val: activePlan.summary.average_daily.protein_g,
                  target: settings?.protein_target_g || 95,
                  unit: 'g',
                },
                {
                  label: 'Avg Daily Carbs',
                  val: activePlan.summary.average_daily.carbs_g,
                  target: settings?.carbs_target_g || 220,
                  unit: 'g',
                },
                {
                  label: 'Avg Daily Fat',
                  val: activePlan.summary.average_daily.fat_g,
                  target: settings?.fat_target_g || 60,
                  unit: 'g',
                },
                {
                  label: 'Avg Daily Fibre',
                  val: activePlan.summary.average_daily.fibre_g,
                  target: settings?.fibre_target_g || 32,
                  unit: 'g',
                },
              ].map((m) => (
                <div
                  key={m.label}
                  className="rounded-xl border border-[#EEF0EA] bg-[#FAFBF8] p-3"
                >
                  <p className="text-[11px] font-medium text-[#6A766F]">
                    {m.label}
                  </p>
                  <p className="mt-1 text-base font-bold text-[#1D2420] tabular-nums">
                    {m.val}{' '}
                    <span className="text-[11px] font-normal text-[#7D8982]">
                      / {m.target} {m.unit}
                    </span>
                  </p>
                  <div className="mt-1.5">
                    <ProgressBar value={m.val} max={m.target} height="h-1.5" />
                  </div>
                </div>
              ))}
            </div>

            {/* Warnings */}
            {activePlan.summary.warnings.length > 0 && (
              <div className="space-y-2">
                {activePlan.summary.warnings.map((w) => (
                  <div
                    key={w.code}
                    className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
                      w.severity === 'warning'
                        ? 'border-amber-200 bg-amber-50 text-amber-900'
                        : 'border-sky-200 bg-sky-50 text-sky-900'
                    }`}
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{w.message}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Vegetarian Protein Additions (Optional, never auto-modified) */}
            {activePlan.summary.protein_suggestions.length > 0 && (
              <div className="rounded-xl border border-[#C8DDD2] bg-[#F1F7F4] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#1F4032]">
                    Optional Vegetarian Protein Additions (we never modify your
                    meal quantities without permission)
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {activePlan.summary.protein_suggestions.map((sug) => (
                    <div
                      key={sug.name}
                      className="rounded-xl border border-[#D4E4DC] bg-white p-3 flex flex-col justify-between gap-2"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#1D2420]">
                          +{sug.quantity_g}g {sug.name}
                        </p>
                        <p className="text-[11px] text-[#3D6B57] mt-0.5">
                          {sug.reason} • {Math.round(sug.calories)} kcal
                        </p>
                      </div>
                      {displayedMeals.length > 0 && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setProteinTargetSuggestion(sug);
                            setProteinTargetMealId(displayedMeals[0].id);
                          }}
                        >
                          Add to Meal
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Daily Breakdown Strip (Mon-Sun) */}
            {activePlan.mode === 'custom_days' && (
              <div className="grid grid-cols-2 sm:grid-cols-7 gap-2 pt-1">
                {activePlan.summary.daily_breakdown.map((d) => (
                  <button
                    key={d.day_of_week}
                    type="button"
                    onClick={() => setSelectedDay(d.day_of_week)}
                    className={`rounded-xl border p-2.5 text-left cursor-pointer transition-colors ${
                      selectedDay === d.day_of_week
                        ? 'border-[#3D6B57] bg-[#E8F0EC]'
                        : 'border-[#E3E7DE] bg-white hover:bg-[#FAFBF8]'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#1D2420]">
                      {d.day_label.slice(0, 3)}
                    </p>
                    <p className="text-xs font-bold text-[#3D6B57] tabular-nums mt-0.5">
                      {Math.round(d.totals.calories)} kcal
                    </p>
                    <p className="text-[11px] text-[#6A766F] tabular-nums">
                      {d.totals.protein_g.toFixed(0)}g P
                    </p>
                  </button>
                ))}
              </div>
            )}
          </Card>

          {/* Day Header (Mode B) */}
          {activePlan.mode === 'custom_days' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-[#1D2420]">
                {DAY_OPTIONS[selectedDay - 1]?.label} Menu
              </h2>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setCopyTargets([]);
                  setCopyDayOpen(true);
                }}
                disabled={displayedMeals.length === 0}
              >
                <Copy className="h-3.5 w-3.5" />
                Copy {DAY_OPTIONS[selectedDay - 1]?.label}&apos;s Meals to Other Days
              </Button>
            </div>
          )}

          {/* Meal Slots Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {MEAL_SLOTS.map((slot) => {
              const slotMeals = displayedMeals.filter(
                (m) => m.meal_type === slot
              );
              return (
                <Card key={slot} className="space-y-4">
                  <div className="flex items-center justify-between border-b border-[#EEF0EA] pb-3">
                    <div>
                      <h3 className="text-base font-semibold text-[#1D2420]">
                        {MEAL_TYPE_LABELS[slot]}
                      </h3>
                      <p className="text-xs text-[#6A766F]">
                        {activePlan.mode === 'same_every_day'
                          ? 'Applied to Monday – Sunday'
                          : DAY_OPTIONS[selectedDay - 1]?.label}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => openAddMealModal(slot)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Meal
                    </Button>
                  </div>

                  {slotMeals.length === 0 ? (
                    <p className="py-4 text-sm text-[#86928B]">
                      No meal planned for {MEAL_TYPE_LABELS[slot].toLowerCase()}{' '}
                      yet.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {slotMeals.map((meal) => (
                        <div
                          key={meal.id}
                          className="rounded-xl border border-[#E3E7DE] bg-[#FAFBF8] p-4 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="font-semibold text-sm text-[#1D2420]">
                                {meal.meal_name}
                              </h4>
                              <p className="text-xs text-[#3D6B57] font-medium tabular-nums mt-0.5">
                                {Math.round(meal.totals.calories)} kcal •{' '}
                                {meal.totals.protein_g.toFixed(1)}g P •{' '}
                                {meal.totals.carbs_g.toFixed(1)}g C •{' '}
                                {meal.totals.fat_g.toFixed(1)}g F •{' '}
                                {meal.totals.fibre_g.toFixed(1)}g Fib
                              </p>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditMealModal(meal)}
                                className="rounded-lg p-1.5 text-[#5A655E] hover:bg-white cursor-pointer"
                                title="Edit meal details"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteMeal(meal)}
                                className="rounded-lg p-1.5 text-[#5A655E] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                                title="Delete meal"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Food Items List */}
                          {meal.items.length > 0 ? (
                            <div className="divide-y divide-[#EAEDE5] rounded-lg border border-[#E6E9E1] bg-white px-3">
                              {meal.items.map((item) => (
                                <div
                                  key={item.id}
                                  className="flex items-center justify-between gap-2 py-2 text-xs"
                                >
                                  <div className="min-w-0">
                                    <p className="font-medium text-[#1D2420] truncate">
                                      {item.food_name}
                                    </p>
                                    <p className="text-[#6A766F] tabular-nums">
                                      {item.quantity_g} g ({item.measurement_type})
                                      {' • '}
                                      {Math.round(item.calories)} kcal •{' '}
                                      {item.protein_g}g P
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openEditItemModal(meal, item)
                                      }
                                      className="rounded p-1 text-[#5A655E] hover:bg-[#EFF2EB] cursor-pointer"
                                      title="Edit or replace food item"
                                    >
                                      <Edit3 className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteItem(meal, item)
                                      }
                                      className="rounded p-1 text-[#5A655E] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                                      title="Remove food item"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-[#7D8982] italic">
                              No ingredients added yet.
                            </p>
                          )}

                          {meal.cooking_instructions && (
                            <p className="text-xs text-[#5A655E] bg-white rounded-lg px-3 py-2 border border-[#EAEDE5]">
                              <strong>Instructions:</strong>{' '}
                              {meal.cooking_instructions}
                            </p>
                          )}
                          {meal.notes && (
                            <p className="text-xs text-[#7D8982] italic">
                              Note: {meal.notes}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openAddItemModal(meal)}
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Add Food Item
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => openBoredModal(meal)}
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              I&apos;m Bored of This Meal
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* Modal: Create New Week */}
      <Modal
        open={newWeekOpen}
        onClose={() => setNewWeekOpen(false)}
        title="Create New Weekly Meal Plan"
        subtitle="Creates a brand new saved week without altering any older weekly plans."
      >
        <form onSubmit={handleCreateNewWeek} className="space-y-4">
          <Input
            label="Plan Title"
            value={newWeekTitle}
            onChange={(e) => setNewWeekTitle(e.target.value)}
            placeholder="e.g. Week 1 – High Protein Vegetarian"
            required
          />
          <Input
            label="Week Starting (Monday)"
            type="date"
            value={newWeekDate}
            onChange={(e) => setNewWeekDate(e.target.value)}
            required
          />
          <Select
            label="Planning Mode"
            value={newWeekMode}
            onChange={(e) => setNewWeekMode(e.target.value as MealPlanMode)}
          >
            <option value="same_every_day">
              Mode A: Same Meals Every Day (Default)
            </option>
            <option value="custom_days">
              Mode B: Different Meals on Different Days
            </option>
          </Select>
          {plans.length > 0 && (
            <Select
              label="Optional: Copy Meals from Previous Plan"
              value={copyFromPlanId}
              onChange={(e) => setCopyFromPlanId(e.target.value)}
            >
              <option value="">Start fresh (blank week)</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.week_start_date})
                </option>
              ))}
            </Select>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setNewWeekOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Create Week Plan</Button>
          </div>
        </form>
      </Modal>

      {/* Modal: View Previous Plans */}
      <Modal
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Saved Weekly Meal Plans"
        subtitle="Each week is saved separately. Load any plan or copy it as a new week template."
        maxWidth="max-w-2xl"
      >
        {plans.length === 0 ? (
          <p className="text-sm text-[#6A766F]">No weekly plans saved yet.</p>
        ) : (
          <div className="space-y-3">
            {plans.map((p) => (
              <div
                key={p.id}
                className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  p.id === activePlan?.id
                    ? 'border-[#3D6B57] bg-[#F2F7F4]'
                    : 'border-[#E3E7DE] bg-white'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm text-[#1D2420]">
                      {p.title}
                    </span>
                    {p.is_active && <Badge tone="sage">Active</Badge>}
                    <Badge tone="neutral">
                      {p.mode === 'same_every_day' ? 'Same Daily' : 'Custom Days'}
                    </Badge>
                  </div>
                  <p className="text-xs text-[#6A766F] mt-1 tabular-nums">
                    Week of {p.week_start_date} • Avg{' '}
                    {Math.round(p.summary.average_daily.calories)} kcal/day •{' '}
                    {p.summary.average_daily.protein_g.toFixed(1)}g P/day
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      syncPlanState(p);
                      setHistoryOpen(false);
                    }}
                  >
                    Open
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleReusePreviousPlan(p)}
                  >
                    Copy as New Week
                  </Button>
                  <button
                    type="button"
                    onClick={() => handleDeletePreviousPlan(p)}
                    className="rounded-lg p-1.5 text-[#6A766F] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    title="Delete plan"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Modal: Add / Edit Meal */}
      <Modal
        open={mealModalOpen}
        onClose={() => setMealModalOpen(false)}
        title={editingMeal ? 'Edit Planned Meal' : 'Add Planned Meal'}
      >
        <form onSubmit={handleSaveMeal} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Meal Slot"
              value={mealType}
              onChange={(e) => setMealType(e.target.value as MealType)}
            >
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="snack">Snack</option>
              <option value="dinner">Dinner</option>
            </Select>
            <Input
              label="Meal Name"
              value={mealName}
              onChange={(e) => setMealName(e.target.value)}
              placeholder="e.g. Besan Cheela & Curd"
              required
            />
          </div>
          <Textarea
            label="Cooking Instructions (Optional)"
            rows={3}
            value={mealInstructions}
            onChange={(e) => setMealInstructions(e.target.value)}
            placeholder="Soaking, seasoning, or prep notes..."
          />
          <Input
            label="Personal Notes (Optional)"
            value={mealNotes}
            onChange={(e) => setMealNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setMealModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">
              {editingMeal ? 'Update Meal' : 'Add Meal'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Add / Edit / Replace Food Item inside Meal */}
      <Modal
        open={Boolean(itemModalMeal)}
        onClose={() => {
          setItemModalMeal(null);
          setEditingItem(null);
        }}
        title={
          editingItem
            ? `Edit / Replace Item in ${itemModalMeal?.meal_name}`
            : `Add Food Item to ${itemModalMeal?.meal_name}`
        }
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveFoodItem} className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-[#7D8982]" />
            <input
              type="text"
              value={itemSearch}
              onChange={(e) => setItemSearch(e.target.value)}
              placeholder="Search Indian veg database or your custom foods..."
              className="w-full rounded-xl border border-[#DCE0D6] bg-white pl-10 pr-4 py-2 text-sm focus:border-[#3D6B57] focus:outline-none"
            />
          </div>

          <div className="max-h-52 overflow-y-auto rounded-xl border border-[#E3E7DE] divide-y divide-[#EEF0EA]">
            {filteredFoods.map((food) => {
              const isSelected =
                selectedFood?.id === food.id && selectedFood?.kind === food.kind;
              return (
                <div
                  key={`${food.kind}-${food.id}`}
                  onClick={() => {
                    setSelectedFood(food);
                    setItemMeasure(food.measurement_type);
                  }}
                  className={`flex items-center justify-between px-3.5 py-2 cursor-pointer ${
                    isSelected ? 'bg-[#E8F0EC]' : 'hover:bg-[#FAFBF8]'
                  }`}
                >
                  <div>
                    <p className="text-sm font-medium text-[#1D2420]">
                      {food.name}{' '}
                      <span className="text-xs text-[#6A766F]">
                        ({food.measurement_type})
                      </span>
                    </p>
                    <p className="text-xs text-[#6A766F] tabular-nums">
                      Per {food.reference_grams}g: {food.calories} kcal •{' '}
                      {food.protein_g}g P
                    </p>
                  </div>
                  {isSelected && <Check className="h-4 w-4 text-[#3D6B57]" />}
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Quantity (grams)"
              type="number"
              step="0.1"
              min="1"
              value={itemQty}
              onChange={(e) => setItemQty(e.target.value)}
              required
            />
            <Select
              label="Measurement"
              value={itemMeasure}
              onChange={(e) =>
                setItemMeasure(e.target.value as MeasurementType)
              }
            >
              <option value="raw">Raw</option>
              <option value="cooked">Cooked</option>
            </Select>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setItemModalMeal(null);
                setEditingItem(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit">
              {editingItem ? 'Update Food Item' : 'Add to Meal'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Copy Meals Between Days */}
      <Modal
        open={copyDayOpen}
        onClose={() => setCopyDayOpen(false)}
        title={`Copy ${DAY_OPTIONS[selectedDay - 1]?.label}'s Meals`}
        subtitle="Select which days of the week should receive these meals."
      >
        <form onSubmit={handleCopyDayMeals} className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {DAY_OPTIONS.filter((d) => d.day !== selectedDay).map((d) => {
              const checked = copyTargets.includes(d.day);
              return (
                <label
                  key={d.day}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer ${
                    checked
                      ? 'border-[#3D6B57] bg-[#E8F0EC] text-[#284D3D]'
                      : 'border-[#DCE0D6] bg-white'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setCopyTargets((prev) =>
                        prev.includes(d.day)
                          ? prev.filter((x) => x !== d.day)
                          : [...prev, d.day]
                      )
                    }
                  />
                  {d.label}
                </label>
              );
            })}
          </div>
          <label className="flex items-center gap-2 text-xs text-[#5A655E] cursor-pointer">
            <input
              type="checkbox"
              checked={copyReplace}
              onChange={(e) => setCopyReplace(e.target.checked)}
            />
            Replace existing meals on selected target days
          </label>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCopyDayOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={copyTargets.length === 0}>
              Copy Meals
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: "I'm Bored of This Meal" */}
      <Modal
        open={Boolean(boredMeal)}
        onClose={() => setBoredMeal(null)}
        title="I'm Bored of This Meal — Vegetarian Swaps"
        subtitle={
          boredMeal
            ? `Replacing "${boredMeal.meal_name}" (${Math.round(
                boredMeal.totals.calories
              )} kcal, ${boredMeal.totals.protein_g.toFixed(1)}g protein)`
            : ''
        }
        maxWidth="max-w-2xl"
      >
        {loadingReplacements ? (
          <PageLoader label="Finding vegetarian alternatives matching your preferences..." />
        ) : replacements.length === 0 ? (
          <p className="text-sm text-[#6A766F]">
            No alternatives available for your current food exclusions. You can
            also save custom meal templates in Food Tracker.
          </p>
        ) : (
          <div className="space-y-3">
            {replacements.map((opt) => (
              <div
                key={opt.id}
                className="rounded-xl border border-[#E3E7DE] bg-[#FAFBF8] p-4 space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[#3D6B57]" />
                      <h4 className="font-semibold text-sm text-[#1D2420]">
                        {opt.meal_name}
                      </h4>
                      <Badge tone="neutral">{opt.source}</Badge>
                    </div>
                    <p className="text-xs text-[#6A766F] mt-0.5">
                      {opt.description}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => handleSelectReplacement(opt)}
                  >
                    Select Swap
                  </Button>
                </div>

                <div className="flex flex-wrap gap-3 text-xs font-medium text-[#2D5242] tabular-nums">
                  <span>{Math.round(opt.totals.calories)} kcal</span>
                  <span>{opt.totals.protein_g.toFixed(1)}g Protein</span>
                  <span>{opt.totals.carbs_g.toFixed(1)}g Carbs</span>
                  <span>{opt.totals.fat_g.toFixed(1)}g Fat</span>
                  <span>{opt.totals.fibre_g.toFixed(1)}g Fibre</span>
                </div>

                <p className="text-xs text-[#5A655E]">
                  Ingredients:{' '}
                  {opt.items
                    .map((i) => `${i.food_name} (${i.quantity_g}g)`)
                    .join(', ')}
                </p>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Modal: Confirm Adding Optional Protein Suggestion */}
      <Modal
        open={Boolean(proteinTargetSuggestion)}
        onClose={() => setProteinTargetSuggestion(null)}
        title="Add Vegetarian Protein Boost"
        subtitle={
          proteinTargetSuggestion
            ? `Add ${proteinTargetSuggestion.quantity_g}g ${proteinTargetSuggestion.name} (+${proteinTargetSuggestion.protein_g}g protein)`
            : ''
        }
      >
        <form onSubmit={handleConfirmAddProteinSuggestion} className="space-y-4">
          <Select
            label="Select Which Planned Meal to Add To"
            value={proteinTargetMealId}
            onChange={(e) => setProteinTargetMealId(e.target.value)}
          >
            {displayedMeals.map((m) => (
              <option key={m.id} value={m.id}>
                {MEAL_TYPE_LABELS[m.meal_type]}: {m.meal_name}
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setProteinTargetSuggestion(null)}
            >
              Cancel
            </Button>
            <Button type="submit">Add to Meal</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
