import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

// Point PGlite to an isolated temp directory for tests
const testDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'myfit-test-db-'));
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = '';
process.env.PGLITE_DATA_DIR = testDataDir;
process.env.SESSION_SECRET = 'test-session-secret-for-integration-suite-only';
process.env.ALLOW_PUBLIC_REGISTRATION = 'false';

let server: http.Server;
let baseUrl: string;
let closeDbFn: () => Promise<void>;

class CookieClient {
  private cookies = new Map<string, string>();

  async request(
    method: string,
    pathname: string,
    body?: unknown
  ): Promise<{ status: number; json: any }> {
    const headers: Record<string, string> = {};
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (this.cookies.size > 0) {
      headers['Cookie'] = Array.from(this.cookies.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join('; ');
    }

    const res = await fetch(`${baseUrl}${pathname}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const setCookie = res.headers.getSetCookie?.() || [];
    for (const sc of setCookie) {
      const [pair] = sc.split(';');
      const eqIdx = pair.indexOf('=');
      if (eqIdx > 0) {
        const k = pair.slice(0, eqIdx).trim();
        const v = pair.slice(eqIdx + 1).trim();
        if (v === '') {
          this.cookies.delete(k);
        } else {
          this.cookies.set(k, v);
        }
      }
    }

    const text = await res.text();
    let json: any = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = text;
      }
    }
    return { status: res.status, json };
  }
}

before(async () => {
  const { createApp } = await import('../src/app');
  const { runMigrations } = await import('../src/db/migrate');
  const { seedDatabase } = await import('../src/db/seed');
  const { closeDb } = await import('../src/db/pool');
  closeDbFn = closeDb;

  await runMigrations();
  await seedDatabase();
  const app = createApp();
  server = app.listen(0);
  const addr = server.address();
  assert(addr && typeof addr === 'object');
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  server.closeAllConnections?.();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await closeDbFn();
  fs.rmSync(testDataDir, { recursive: true, force: true });
});

describe('MyFit End-to-End Backend API Suite', () => {
  const owner = new CookieClient();
  const member = new CookieClient();
  const anon = new CookieClient();

  let besanId = '';
  let paneerId = '';
  let week1Id = '';
  let week2Id = '';
  let groceryListId = '';
  let foodLogId = '';

  it('returns healthy status from /api/health', async () => {
    const res = await anon.request('GET', '/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.json.status, 'ok');
  });

  it('protects private routes when unauthenticated', async () => {
    const res = await anon.request('GET', '/api/dashboard');
    assert.equal(res.status, 401);
  });

  it('creates owner account once and blocks public registration by default', async () => {
    const status1 = await anon.request('GET', '/api/auth/setup-status');
    assert.equal(status1.json.needsInitialSetup, true);
    assert.equal(status1.json.publicRegistrationEnabled, false);

    const setupRes = await owner.request('POST', '/api/auth/setup', {
      name: 'Owner Test',
      email: 'owner@example.com',
      password: 'StrongPassword123',
    });
    assert.equal(setupRes.status, 201);
    assert.equal(setupRes.json.user.role, 'owner');

    const secondSetup = await anon.request('POST', '/api/auth/setup', {
      name: 'Hacker',
      email: 'hacker@example.com',
      password: 'Password1234',
    });
    assert.equal(secondSetup.status, 403);

    const regAttempt = await anon.request('POST', '/api/auth/register', {
      name: 'Public User',
      email: 'public@example.com',
      password: 'Password1234',
    });
    assert.equal(regAttempt.status, 403);
  });

  it('seeds Indian vegetarian food database and supports custom/package-label foods + scaling', async () => {
    const foodsRes = await owner.request('GET', '/api/foods');
    assert.equal(foodsRes.status, 200);
    const foods = foodsRes.json.foods as any[];
    const besan = foods.find((f) => f.name.includes('Besan (Chickpea Flour)'));
    const paneer = foods.find((f) =>
      f.name.includes('Paneer (Fresh Cottage Cheese)')
    );
    const soya = foods.find((f) => f.name.includes('Soya Chunks'));
    const jowar = foods.find((f) => f.name.includes('Jowar Roti'));
    const bhagar = foods.find((f) => f.name.includes('Bhagar'));
    assert(besan && paneer && soya && jowar && bhagar);
    besanId = besan.id;
    paneerId = paneer.id;

    // Create package label food
    const customRes = await owner.request('POST', '/api/foods/custom', {
      name: 'Amul Protein Buttermilk',
      brand_or_label: 'Amul',
      grocery_category: 'Dairy',
      measurement_type: 'raw',
      reference_grams: 200,
      calories: 108,
      protein_g: 15,
      carbs_g: 8,
      fat_g: 1.5,
      fibre_g: 0,
      source_type: 'package_label',
      is_estimated: false,
    });
    assert.equal(customRes.status, 201);
    assert.equal(customRes.json.food.source_type, 'package_label');

    // Log 60g raw Besan -> 60% of 387 kcal = 232.2 kcal, 13.4g protein
    const logRes = await owner.request('POST', '/api/foods/logs', {
      log_date: '2026-12-16',
      meal_type: 'breakfast',
      food_id: besanId,
      quantity_g: 60,
      measurement_type: 'raw',
    });
    assert.equal(logRes.status, 201);
    assert.equal(logRes.json.entry.calories, 232.2);
    assert.equal(logRes.json.entry.protein_g, 13.4);
    foodLogId = logRes.json.entry.id;

    // Update log to 100g -> recalculates to 387 kcal
    const updRes = await owner.request('PUT', `/api/foods/logs/${foodLogId}`, {
      quantity_g: 100,
    });
    assert.equal(updRes.status, 200);
    assert.equal(updRes.json.entry.calories, 387);
  });

  it('creates weekly meal plans (Mode A & Mode B), preserves history, and replaces bored meals respecting exclusions', async () => {
    // Exclude 'soya' in profile first
    const profRes = await owner.request('PUT', '/api/settings/profile', {
      dietary_preference: 'vegetarian',
      food_exclusions: ['soya'],
    });
    assert.equal(profRes.status, 200);

    // Create Week 1 (Mode A default: same_every_day)
    const w1Res = await owner.request('POST', '/api/meal-plans', {
      title: 'Week 1 Prep',
      week_start_date: '2026-12-14',
      mode: 'same_every_day',
    });
    assert.equal(w1Res.status, 201);
    week1Id = w1Res.json.plan.id;

    // Add Breakfast with 60g Besan + 60g Paneer
    const addMealRes = await owner.request(
      'POST',
      `/api/meal-plans/${week1Id}/meals`,
      {
        day_of_week: 0,
        meal_type: 'breakfast',
        meal_name: 'Besan Paneer Cheela',
        cooking_instructions: 'Grate paneer inside besan batter.',
        items: [
          { food_id: besanId, quantity_g: 60, measurement_type: 'raw' },
          { food_id: paneerId, quantity_g: 60, measurement_type: 'raw' },
        ],
      }
    );
    assert.equal(addMealRes.status, 201);
    const w1Plan = addMealRes.json.plan;
    assert.equal(w1Plan.meals.length, 1);
    const mealId = w1Plan.meals[0].id;
    // Daily calories = 232.2 + 159 = 391.2, weekly = 2738.4
    assert.equal(w1Plan.summary.average_daily.calories, 391.2);
    assert.equal(w1Plan.summary.total_weekly.calories, 2738.4);

    // Create Week 2 copying Week 1 (Mode B custom_days)
    const w2Res = await owner.request('POST', '/api/meal-plans', {
      title: 'Week 2 Custom',
      week_start_date: '2026-12-21',
      mode: 'custom_days',
      copy_from_plan_id: week1Id,
    });
    assert.equal(w2Res.status, 201);
    week2Id = w2Res.json.plan.id;
    assert.equal(w2Res.json.plan.meals.length, 7);

    // Test "I'm Bored of This Meal" on Week 2 Monday breakfast, verify 'soya' excluded
    const monMealId = w2Res.json.plan.meals[0].id;
    const repRes = await owner.request(
      'GET',
      `/api/meal-plans/${week2Id}/meals/${monMealId}/replacements`
    );
    assert.equal(repRes.status, 200);
    assert(repRes.json.options.length > 0);
    for (const opt of repRes.json.options) {
      assert(!opt.meal_name.toLowerCase().includes('soya'));
      for (const item of opt.items) {
        assert(!item.food_name.toLowerCase().includes('soya'));
      }
    }

    // Replace Week 2 Monday meal and verify Week 1 was NOT modified
    const chosen = repRes.json.options[0];
    const swapRes = await owner.request(
      'POST',
      `/api/meal-plans/${week2Id}/meals/${monMealId}/replace`,
      {
        meal_name: chosen.meal_name,
        cooking_instructions: chosen.cooking_instructions,
        items: chosen.items,
      }
    );
    assert.equal(swapRes.status, 200);

    const checkW1 = await owner.request('GET', `/api/meal-plans/${week1Id}`);
    assert.equal(checkW1.json.plan.meals[0].meal_name, 'Besan Paneer Cheela');
    assert.equal(checkW1.json.plan.meals[0].id, mealId);
  });

  it('generates grocery list combining 7-day quantities and preserves manual items on regeneration', async () => {
    const genRes = await owner.request('POST', '/api/groceries/generate', {
      plan_id: week1Id,
    });
    assert.equal(genRes.status, 201);
    groceryListId = genRes.json.list.id;

    // 60g * 7 days = 420g Besan, 60g * 7 days = 420g Paneer
    const besanItem = genRes.json.list.items.find((i: any) =>
      i.item_name.includes('Besan')
    );
    const paneerItem = genRes.json.list.items.find((i: any) =>
      i.item_name.includes('Paneer')
    );
    assert.equal(besanItem.quantity_value, 420);
    assert.equal(paneerItem.quantity_value, 420);

    // Add manual item
    const addManualRes = await owner.request(
      'POST',
      `/api/groceries/${groceryListId}/items`,
      {
        item_name: 'Fresh Coriander',
        category: 'Vegetables',
        quantity_value: 100,
        unit: 'g',
      }
    );
    assert.equal(addManualRes.status, 201);

    // Regenerate list and verify manual item survived
    const regenRes = await owner.request('POST', '/api/groceries/generate', {
      plan_id: week1Id,
    });
    assert.equal(regenRes.status, 201);
    const coriander = regenRes.json.list.items.find(
      (i: any) => i.item_name === 'Fresh Coriander' && i.is_manual === true
    );
    assert(coriander);
  });

  it('tracks water, weight, measurements, workouts, steps, habits, dashboard, and analytics', async () => {
    const waterRes = await owner.request('POST', '/api/tracking/water', {
      log_date: '2026-12-16',
      amount_ml: 500,
    });
    assert.equal(waterRes.status, 201);

    const w1 = await owner.request('POST', '/api/tracking/weight', {
      log_date: '2026-12-15',
      weight_kg: 65.4,
    });
    const w2 = await owner.request('POST', '/api/tracking/weight', {
      log_date: '2026-12-16',
      weight_kg: 65.0,
    });
    assert.equal(w1.status, 201);
    assert.equal(w2.status, 201);

    const weightOv = await owner.request('GET', '/api/tracking/weight');
    assert.equal(weightOv.json.current_week_avg_kg, 65.2);

    const stepRes = await owner.request('POST', '/api/tracking/steps', {
      log_date: '2026-12-16',
      steps: 8500,
      walking_duration_min: 55,
    });
    assert.equal(stepRes.status, 201);

    const workoutRes = await owner.request('POST', '/api/workouts/logs', {
      log_date: '2026-12-16',
      title: 'Full Body Dumbbells',
      category: 'Strength training',
      completed: true,
      duration_min: 40,
      exercises: [
        {
          exercise_name: 'Goblet Squat',
          muscle_group: 'Legs & Glutes',
          sets: 3,
          reps: 12,
          weight_kg: 10,
        },
      ],
    });
    assert.equal(workoutRes.status, 201);

    const habRes = await owner.request('POST', '/api/habits/starter-pack');
    assert.equal(habRes.status, 201);
    const firstHabitId = habRes.json.created[0].id;
    const togRes = await owner.request(
      'POST',
      `/api/habits/${firstHabitId}/toggle`,
      { date: '2026-12-16' }
    );
    assert.equal(togRes.json.completed, true);

    const dashRes = await owner.request(
      'GET',
      '/api/dashboard?date=2026-12-16'
    );
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.json.nutrition.calories_consumed, 387);
    assert.equal(dashRes.json.water.total_ml, 500);
    assert.equal(dashRes.json.steps.today_steps, 8500);
    assert.equal(dashRes.json.workouts.completed_count, 1);
    assert.equal(dashRes.json.habits.completed_count, 1);

    const analyticsRes = await owner.request(
      'GET',
      '/api/analytics?range=weekly'
    );
    assert.equal(analyticsRes.status, 200);
    assert.equal(analyticsRes.json.daily_series.length, 7);
  });

  it('isolates user data across different user accounts', async () => {
    const createMember = await owner.request('POST', '/api/settings/users', {
      name: 'Family Member',
      email: 'member@example.com',
      password: 'MemberPassword123',
    });
    assert.equal(createMember.status, 201);

    const memberLogin = await member.request('POST', '/api/auth/login', {
      email: 'member@example.com',
      password: 'MemberPassword123',
    });
    assert.equal(memberLogin.status, 200);

    // Member has zero food logs, zero meal plans, and cannot access owner's resources
    const memberDash = await member.request(
      'GET',
      '/api/dashboard?date=2026-12-16'
    );
    assert.equal(memberDash.json.nutrition.calories_consumed, 0);

    const hijackPlan = await member.request('GET', `/api/meal-plans/${week1Id}`);
    assert.equal(hijackPlan.status, 404);

    const hijackGrocery = await member.request(
      'GET',
      `/api/groceries/${groceryListId}`
    );
    assert.equal(hijackGrocery.status, 404);

    const hijackDelete = await member.request(
      'DELETE',
      `/api/foods/logs/${foodLogId}`
    );
    assert.equal(hijackDelete.status, 404);
  });
});
