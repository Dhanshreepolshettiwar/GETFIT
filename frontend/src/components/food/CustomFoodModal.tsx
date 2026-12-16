import React, { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Input,
  Modal,
  Select,
  Textarea,
} from '../ui';
import { foodsApi, ApiError } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import {
  FoodItem,
  FoodSourceType,
  GROCERY_CATEGORIES,
  GroceryCategory,
  MeasurementType,
} from '../../types';

interface CustomFoodModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: (food: FoodItem) => void;
  editingFood?: FoodItem | null;
  cloneFromFood?: FoodItem | null;
}

export function CustomFoodModal({
  open,
  onClose,
  onSaved,
  editingFood,
  cloneFromFood,
}: CustomFoodModalProps) {
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [brandOrLabel, setBrandOrLabel] = useState('');
  const [groceryCategory, setGroceryCategory] = useState<GroceryCategory>('Protein sources');
  const [measurementType, setMeasurementType] = useState<MeasurementType>('raw');
  const [referenceGrams, setReferenceGrams] = useState('100');
  const [calories, setCalories] = useState('');
  const [proteinG, setProteinG] = useState('');
  const [carbsG, setCarbsG] = useState('');
  const [fatG, setFatG] = useState('');
  const [fibreG, setFibreG] = useState('0');
  const [sugarG, setSugarG] = useState('');
  const [sourceType, setSourceType] = useState<FoodSourceType>('package_label');
  const [isEstimated, setIsEstimated] = useState(false);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const src = editingFood || cloneFromFood;
    if (src) {
      setName(
        cloneFromFood && !editingFood ? `${src.name} (Adjusted)` : src.name
      );
      setBrandOrLabel(src.brand_or_label || '');
      setGroceryCategory(src.grocery_category);
      setMeasurementType(src.measurement_type);
      setReferenceGrams(String(src.reference_grams));
      setCalories(String(src.calories));
      setProteinG(String(src.protein_g));
      setCarbsG(String(src.carbs_g));
      setFatG(String(src.fat_g));
      setFibreG(String(src.fibre_g));
      setSugarG(src.sugar_g !== null && src.sugar_g !== undefined ? String(src.sugar_g) : '');
      setSourceType(
        editingFood
          ? src.source_type
          : cloneFromFood
          ? 'user_custom'
          : 'package_label'
      );
      setIsEstimated(cloneFromFood ? false : src.is_estimated);
      setNotes(src.notes || '');
    } else {
      setName('');
      setBrandOrLabel('');
      setGroceryCategory('Protein sources');
      setMeasurementType('raw');
      setReferenceGrams('100');
      setCalories('');
      setProteinG('');
      setCarbsG('');
      setFatG('');
      setFibreG('0');
      setSugarG('');
      setSourceType('package_label');
      setIsEstimated(false);
      setNotes('');
    }
  }, [editingFood, cloneFromFood, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        base_food_id: cloneFromFood?.kind === 'standard' ? cloneFromFood.id : null,
        name,
        brand_or_label: brandOrLabel || null,
        category: sourceType === 'package_label' ? 'Package Label' : 'Custom',
        grocery_category: groceryCategory,
        measurement_type: measurementType,
        reference_grams: Number(referenceGrams),
        calories: Number(calories),
        protein_g: Number(proteinG),
        carbs_g: Number(carbsG),
        fat_g: Number(fatG),
        fibre_g: Number(fibreG || 0),
        sugar_g: sugarG.trim() !== '' ? Number(sugarG) : null,
        source_type: sourceType,
        is_estimated: isEstimated,
        notes: notes || null,
      };

      const res =
        editingFood && editingFood.kind === 'custom'
          ? await foodsApi.updateCustom(editingFood.id, payload)
          : await foodsApi.createCustom(payload);

      showToast(
        editingFood
          ? 'Custom food updated.'
          : 'Custom / package-label food saved to database.'
      );
      onSaved(res.food);
      onClose();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to save food',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        editingFood
          ? 'Edit Custom Food'
          : cloneFromFood
          ? 'Adjust Food Nutrition Values'
          : 'Add Custom or Package Label Food'
      }
      subtitle="Enter exact nutrition values per 100g or per package serving size in grams."
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Input
            label="Food Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Amul High Protein Paneer"
            required
          />
          <Input
            label="Brand / Label (Optional)"
            value={brandOrLabel}
            onChange={(e) => setBrandOrLabel(e.target.value)}
            placeholder="e.g. Amul, Epigamia"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <Select
            label="Source Type"
            value={sourceType}
            onChange={(e) => {
              const val = e.target.value as FoodSourceType;
              setSourceType(val);
              if (val === 'estimated') setIsEstimated(true);
              if (val === 'package_label') setIsEstimated(false);
            }}
          >
            <option value="package_label">Package Nutrition Label</option>
            <option value="user_custom">Custom Home Recipe</option>
            <option value="estimated">Estimated Values</option>
          </Select>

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

          <Select
            label="Grocery Category"
            value={groceryCategory}
            onChange={(e) =>
              setGroceryCategory(e.target.value as GroceryCategory)
            }
          >
            {GROCERY_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </Select>
        </div>

        <div className="rounded-xl border border-[#EEDCE3] bg-[#FFF9FB] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#5E4450]">
              Nutrition Per Reference Weight
            </p>
            <Badge tone={isEstimated ? 'amber' : 'sage'}>
              {isEstimated ? 'Estimated' : 'Verified / Label'}
            </Badge>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Input
              label="Ref Grams (g)"
              type="number"
              step="0.1"
              min="1"
              value={referenceGrams}
              onChange={(e) => setReferenceGrams(e.target.value)}
              required
            />
            <Input
              label="Calories (kcal)"
              type="number"
              step="0.1"
              min="0"
              value={calories}
              onChange={(e) => setCalories(e.target.value)}
              required
            />
            <Input
              label="Protein (g)"
              type="number"
              step="0.1"
              min="0"
              value={proteinG}
              onChange={(e) => setProteinG(e.target.value)}
              required
            />
            <Input
              label="Carbs (g)"
              type="number"
              step="0.1"
              min="0"
              value={carbsG}
              onChange={(e) => setCarbsG(e.target.value)}
              required
            />
            <Input
              label="Fat (g)"
              type="number"
              step="0.1"
              min="0"
              value={fatG}
              onChange={(e) => setFatG(e.target.value)}
              required
            />
            <Input
              label="Fibre (g)"
              type="number"
              step="0.1"
              min="0"
              value={fibreG}
              onChange={(e) => setFibreG(e.target.value)}
            />
            <Input
              label="Sugar (g, opt)"
              type="number"
              step="0.1"
              min="0"
              value={sugarG}
              onChange={(e) => setSugarG(e.target.value)}
              placeholder="Optional"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-[#6E5260] pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={isEstimated}
              onChange={(e) => setIsEstimated(e.target.checked)}
              className="rounded border-[#E6CBD5] text-[#BE4B76]"
            />
            Mark values as estimated (useful if recipe varies)
          </label>
        </div>

        <Textarea
          label="Notes (Optional)"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g. Per 100g from back of packet"
        />

        <div className="flex justify-end gap-2.5 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {editingFood ? 'Save Changes' : 'Save Food'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
