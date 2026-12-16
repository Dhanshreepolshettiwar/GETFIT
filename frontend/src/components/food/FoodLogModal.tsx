import React, { useEffect, useMemo, useState } from 'react';
import { Search, Star, Plus, Check } from 'lucide-react';
import {
  Badge,
  Button,
  Input,
  Modal,
  Select,
} from '../ui';
import { foodsApi, ApiError } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import {
  FoodItem,
  MealType,
  MeasurementType,
  scaleMacros,
} from '../../types';
import { CustomFoodModal } from './CustomFoodModal';

interface FoodLogModalProps {
  open: boolean;
  onClose: () => void;
  logDate: string;
  defaultMealType?: MealType;
  initialFood?: FoodItem | null;
  onLogged: () => void;
}

export function FoodLogModal({
  open,
  onClose,
  logDate,
  defaultMealType = 'breakfast',
  initialFood = null,
  onLogged,
}: FoodLogModalProps) {
  const { showToast } = useToast();
  const [entryMode, setEntryMode] = useState<'database' | 'manual'>('database');
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [search, setSearch] = useState('');
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [mealType, setMealType] = useState<MealType>(defaultMealType);
  const [quantityG, setQuantityG] = useState('100');
  const [measurementType, setMeasurementType] = useState<MeasurementType>('raw');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [customModalOpen, setCustomModalOpen] = useState(false);

  // Manual entry fields
  const [manualName, setManualName] = useState('');
  const [manualCalories, setManualCalories] = useState('');
  const [manualProtein, setManualProtein] = useState('');
  const [manualCarbs, setManualCarbs] = useState('');
  const [manualFat, setManualFat] = useState('');
  const [manualFibre, setManualFibre] = useState('0');
  const [manualSugar, setManualSugar] = useState('');
  const [manualEstimated, setManualEstimated] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMealType(defaultMealType);
    setSelectedFood(initialFood);
    if (initialFood) {
      setEntryMode('database');
      setQuantityG(String(initialFood.reference_grams || 100));
      setMeasurementType(initialFood.measurement_type);
    } else {
      setQuantityG('100');
    }
    setNotes('');
    foodsApi
      .list()
      .then((res) => setFoods(res.foods))
      .catch(() => {});
  }, [open, defaultMealType, initialFood]);

  const filteredFoods = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return foods.slice(0, 40);
    return foods
      .filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          f.category.toLowerCase().includes(q) ||
          (f.brand_or_label && f.brand_or_label.toLowerCase().includes(q))
      )
      .slice(0, 40);
  }, [foods, search]);

  const previewMacros = useMemo(() => {
    if (!selectedFood) return null;
    const qty = Number(quantityG) || 0;
    return scaleMacros(selectedFood, selectedFood.reference_grams, qty);
  }, [selectedFood, quantityG]);

  const handleToggleFav = async (food: FoodItem, e: React.MouseEvent) => {
    e.stopPropagation();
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
      // ignore
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (entryMode === 'database') {
        if (!selectedFood) {
          showToast('Please select a food from the list.', 'error');
          setSaving(false);
          return;
        }
        await foodsApi.createLog({
          log_date: logDate,
          meal_type: mealType,
          food_id: selectedFood.kind === 'standard' ? selectedFood.id : null,
          custom_food_id: selectedFood.kind === 'custom' ? selectedFood.id : null,
          quantity_g: Number(quantityG),
          measurement_type: measurementType,
          notes: notes || null,
        });
      } else {
        await foodsApi.createLog({
          log_date: logDate,
          meal_type: mealType,
          food_name: manualName,
          quantity_g: Number(quantityG),
          measurement_type: measurementType,
          calories: Number(manualCalories),
          protein_g: Number(manualProtein),
          carbs_g: Number(manualCarbs),
          fat_g: Number(manualFat),
          fibre_g: Number(manualFibre || 0),
          sugar_g: manualSugar.trim() !== '' ? Number(manualSugar) : null,
          is_estimated: manualEstimated,
          source_type: manualEstimated ? 'estimated' : 'user_custom',
          notes: notes || null,
        });
      }
      showToast('Food logged successfully.');
      onLogged();
      onClose();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to log food',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Log Food"
        subtitle={`Recording actual food intake for ${logDate}`}
        maxWidth="max-w-2xl"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-[#F9EDF1] p-1">
            <button
              type="button"
              onClick={() => setEntryMode('database')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                entryMode === 'database'
                  ? 'bg-white text-[#291A21] shadow-xs'
                  : 'text-[#6E5260]'
              }`}
            >
              Search Database
            </button>
            <button
              type="button"
              onClick={() => setEntryMode('manual')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                entryMode === 'manual'
                  ? 'bg-white text-[#291A21] shadow-xs'
                  : 'text-[#6E5260]'
              }`}
            >
              Manual Quick Entry
            </button>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setCustomModalOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            New Label / Custom Food
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {entryMode === 'database' ? (
            <>
              <div className="relative">
                <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-[#967986]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search besan, paneer, tofu, soya, dal, jowar roti, yogurt..."
                  className="w-full rounded-xl border border-[#E9D2DB] bg-white pl-10 pr-4 py-2 text-sm focus:border-[#BE4B76] focus:outline-none"
                />
              </div>

              <div className="max-h-52 overflow-y-auto rounded-xl border border-[#EEDCE3] divide-y divide-[#F5E8ED]">
                {filteredFoods.length === 0 ? (
                  <p className="p-4 text-center text-sm text-[#967986]">
                    No matching foods. Try adding a custom/package-label food.
                  </p>
                ) : (
                  filteredFoods.map((food) => {
                    const isSelected =
                      selectedFood?.id === food.id &&
                      selectedFood?.kind === food.kind;
                    return (
                      <div
                        key={`${food.kind}-${food.id}`}
                        onClick={() => {
                          setSelectedFood(food);
                          setMeasurementType(food.measurement_type);
                        }}
                        className={`flex items-center justify-between gap-3 px-3.5 py-2.5 cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#FBEAF0]' : 'hover:bg-[#FFF9FB]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium text-[#291A21] truncate">
                              {food.name}
                            </span>
                            <Badge tone={food.is_estimated ? 'amber' : 'neutral'}>
                              {food.measurement_type}
                            </Badge>
                            {food.is_estimated && (
                              <Badge tone="amber">Est.</Badge>
                            )}
                          </div>
                          <p className="text-xs text-[#7D5E6D] tabular-nums mt-0.5">
                            Per {food.reference_grams}g: {food.calories} kcal •{' '}
                            {food.protein_g}g P • {food.carbs_g}g C •{' '}
                            {food.fat_g}g F • {food.fibre_g}g Fib
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => handleToggleFav(food, e)}
                            className="p-1 rounded-lg hover:bg-white cursor-pointer"
                            title="Toggle favorite"
                          >
                            <Star
                              className={`h-4 w-4 ${
                                food.is_favorite
                                  ? 'fill-amber-400 text-amber-500'
                                  : 'text-[#AE929E]'
                              }`}
                            />
                          </button>
                          {isSelected && (
                            <Check className="h-4 w-4 text-[#BE4B76]" />
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <div className="space-y-3 rounded-xl border border-[#EEDCE3] bg-[#FFF9FB] p-4">
              <Input
                label="Food Name"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="e.g. Homemade Lauki Sabzi"
                required
              />
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <Input
                  label="Calories (kcal)"
                  type="number"
                  step="0.1"
                  min="0"
                  value={manualCalories}
                  onChange={(e) => setManualCalories(e.target.value)}
                  required
                />
                <Input
                  label="Protein (g)"
                  type="number"
                  step="0.1"
                  min="0"
                  value={manualProtein}
                  onChange={(e) => setManualProtein(e.target.value)}
                  required
                />
                <Input
                  label="Carbs (g)"
                  type="number"
                  step="0.1"
                  min="0"
                  value={manualCarbs}
                  onChange={(e) => setManualCarbs(e.target.value)}
                  required
                />
                <Input
                  label="Fat (g)"
                  type="number"
                  step="0.1"
                  min="0"
                  value={manualFat}
                  onChange={(e) => setManualFat(e.target.value)}
                  required
                />
                <Input
                  label="Fibre (g)"
                  type="number"
                  step="0.1"
                  min="0"
                  value={manualFibre}
                  onChange={(e) => setManualFibre(e.target.value)}
                />
                <Input
                  label="Sugar (g, opt)"
                  type="number"
                  step="0.1"
                  min="0"
                  value={manualSugar}
                  onChange={(e) => setManualSugar(e.target.value)}
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-[#6E5260] cursor-pointer">
                <input
                  type="checkbox"
                  checked={manualEstimated}
                  onChange={(e) => setManualEstimated(e.target.checked)}
                />
                These values are estimated
              </label>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              label="Meal Type"
              value={mealType}
              onChange={(e) => setMealType(e.target.value as MealType)}
            >
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="snack">Snack</option>
              <option value="dinner">Dinner</option>
            </Select>

            <Input
              label="Quantity (grams)"
              type="number"
              step="0.1"
              min="1"
              value={quantityG}
              onChange={(e) => setQuantityG(e.target.value)}
              required
            />

            <Select
              label="Measurement"
              value={measurementType}
              onChange={(e) =>
                setMeasurementType(e.target.value as MeasurementType)
              }
            >
              <option value="raw">Raw</option>
              <option value="cooked">Cooked</option>
            </Select>
          </div>

          {entryMode === 'database' && selectedFood && previewMacros && (
            <div className="rounded-xl border border-[#EBBDD0] bg-[#FDF0F5] p-3.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <p className="text-sm font-semibold text-[#6E2140]">
                  {selectedFood.name} — {quantityG} g ({measurementType})
                </p>
                {selectedFood.is_estimated && (
                  <Badge tone="amber">Estimated values</Badge>
                )}
              </div>
              <p className="mt-1 text-xs text-[#6E2140] tabular-nums">
                {previewMacros.calories} kcal • {previewMacros.protein_g} g
                Protein • {previewMacros.carbs_g} g Carbs •{' '}
                {previewMacros.fat_g} g Fat • {previewMacros.fibre_g} g Fibre
              </p>
            </div>
          )}

          <Input
            label="Notes (Optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. With 1 tsp ghee"
          />

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Food Log
            </Button>
          </div>
        </form>
      </Modal>

      <CustomFoodModal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        onSaved={(food) => {
          setFoods((prev) => [food, ...prev]);
          setSelectedFood(food);
          setEntryMode('database');
          setMeasurementType(food.measurement_type);
        }}
      />
    </>
  );
}
