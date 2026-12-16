import {
  DayNutritionBreakdown,
  MacroValues,
  MealPlanMode,
  NutritionWarning,
  PlannedMeal,
  ProteinSuggestion,
  UserProfile,
  UserSettings,
  WeeklyPlanSummary,
  sumMacros,
} from '../../../shared/types';
import { DAY_NAMES } from './date';

export function calculateWeeklyPlanSummary(
  mode: MealPlanMode,
  meals: PlannedMeal[],
  settings: UserSettings,
  profile: UserProfile,
  proteinFoods: Array<{
    id: string;
    name: string;
    grocery_category: any;
    measurement_type: 'raw' | 'cooked';
    reference_grams: number;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fibre_g: number;
    dietary_tags: string[];
  }>
): WeeklyPlanSummary {
  const dailyBreakdown: DayNutritionBreakdown[] = [];

  if (mode === 'same_every_day') {
    const sharedMeals = meals.filter((m) => m.day_of_week === 0);
    const dailyTotals = sumMacros(sharedMeals.map((m) => m.totals));
    for (let day = 1; day <= 7; day++) {
      dailyBreakdown.push({
        day_of_week: day,
        day_label: DAY_NAMES[day],
        totals: { ...dailyTotals },
        meal_count: sharedMeals.length,
      });
    }
  } else {
    for (let day = 1; day <= 7; day++) {
      const dayMeals = meals.filter((m) => m.day_of_week === day);
      dailyBreakdown.push({
        day_of_week: day,
        day_label: DAY_NAMES[day],
        totals: sumMacros(dayMeals.map((m) => m.totals)),
        meal_count: dayMeals.length,
      });
    }
  }

  const totalWeekly = sumMacros(dailyBreakdown.map((d) => d.totals));
  const averageDaily: MacroValues = {
    calories: Math.round((totalWeekly.calories / 7) * 10) / 10,
    protein_g: Math.round((totalWeekly.protein_g / 7) * 10) / 10,
    carbs_g: Math.round((totalWeekly.carbs_g / 7) * 10) / 10,
    fat_g: Math.round((totalWeekly.fat_g / 7) * 10) / 10,
    fibre_g: Math.round((totalWeekly.fibre_g / 7) * 10) / 10,
    sugar_g:
      totalWeekly.sugar_g !== null && totalWeekly.sugar_g !== undefined
        ? Math.round((totalWeekly.sugar_g / 7) * 10) / 10
        : null,
  };

  const warnings: NutritionWarning[] = [];
  const hasAnyFood = totalWeekly.calories > 0;

  if (hasAnyFood) {
    const calRatio = averageDaily.calories / Math.max(1, settings.calorie_target);
    if (calRatio < 0.8) {
      warnings.push({
        code: 'CALORIES_LOW',
        severity: 'warning',
        message: `Planned daily average (${Math.round(averageDaily.calories)} kcal) is more than 20% below your ${settings.calorie_target} kcal target. Consider adding balanced complex carbs, nuts, or protein.`,
      });
    } else if (calRatio > 1.2) {
      warnings.push({
        code: 'CALORIES_HIGH',
        severity: 'warning',
        message: `Planned daily average (${Math.round(averageDaily.calories)} kcal) is more than 20% above your ${settings.calorie_target} kcal target.`,
      });
    }

    const proteinRatio =
      averageDaily.protein_g / Math.max(1, settings.protein_target_g);
    if (proteinRatio < 0.85) {
      const gap = Math.round(settings.protein_target_g - averageDaily.protein_g);
      warnings.push({
        code: 'PROTEIN_LOW',
        severity: 'warning',
        message: `Average daily protein is ${averageDaily.protein_g.toFixed(1)} g, about ${gap} g below your ${settings.protein_target_g} g target. Review optional vegetarian protein additions below.`,
      });
    }

    if (averageDaily.fibre_g < settings.fibre_target_g * 0.75) {
      warnings.push({
        code: 'FIBRE_LOW',
        severity: 'info',
        message: `Average daily fibre (${averageDaily.fibre_g.toFixed(1)} g) is below your ${settings.fibre_target_g} g target. Whole pulses, vegetables, millets, guava, or chia seeds can help.`,
      });
    }
  }

  const proteinSuggestions: ProteinSuggestion[] = [];
  if (hasAnyFood && averageDaily.protein_g < settings.protein_target_g * 0.9) {
    const exclusions = (profile.food_exclusions || []).map((s) =>
      s.toLowerCase().trim()
    );
    const isVegan = profile.dietary_preference === 'vegan';

    const preferredSlugs = [
      { nameMatch: 'Low-Fat Paneer', grams: 100, reason: 'High-protein dairy addition (+21g protein)' },
      { nameMatch: 'Paneer (Fresh Cottage Cheese)', grams: 100, reason: 'Rich vegetarian protein (+18.3g protein)' },
      { nameMatch: 'Greek Yogurt (Plain Unsweetened)', grams: 150, reason: 'Light, easy-to-digest protein (+15g protein)' },
      { nameMatch: 'Soya Chunks (Dry / Raw)', grams: 40, reason: 'Very protein-dense plant option (+20.8g protein)' },
      { nameMatch: 'Tofu (Firm)', grams: 120, reason: 'Plant-based protein with low saturated fat (+20.8g protein)' },
      { nameMatch: 'Roasted Chana (Bhuna Chana)', grams: 40, reason: 'Crunchy snack boost (+8.2g protein, +5.9g fibre)' },
      { nameMatch: 'Besan (Chickpea Flour)', grams: 50, reason: 'Great for cheela or batters (+11.2g protein)' },
    ];

    for (const candidate of preferredSlugs) {
      const food = proteinFoods.find((f) => f.name === candidate.nameMatch);
      if (!food) continue;
      if (isVegan && !(food.dietary_tags || []).includes('vegan')) continue;
      if (
        exclusions.some(
          (ex) => ex && food.name.toLowerCase().includes(ex)
        )
      ) {
        continue;
      }
      const factor = candidate.grams / (food.reference_grams || 100);
      proteinSuggestions.push({
        food_id: food.id,
        name: food.name,
        quantity_g: candidate.grams,
        measurement_type: food.measurement_type,
        calories: Math.round(food.calories * factor * 10) / 10,
        protein_g: Math.round(food.protein_g * factor * 10) / 10,
        carbs_g: Math.round(food.carbs_g * factor * 10) / 10,
        fat_g: Math.round(food.fat_g * factor * 10) / 10,
        fibre_g: Math.round(food.fibre_g * factor * 10) / 10,
        grocery_category: food.grocery_category,
        reason: candidate.reason,
      });
      if (proteinSuggestions.length >= 4) break;
    }
  }

  return {
    average_daily: averageDaily,
    total_weekly: totalWeekly,
    daily_breakdown: dailyBreakdown,
    warnings,
    protein_suggestions: proteinSuggestions,
  };
}
