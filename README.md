# MyFit – Personal Wellness Tracker

A full-stack, production-ready personal wellness, Indian vegetarian nutrition, weekly meal planning, grocery automation, workout, habit, and analytics application built with React, TypeScript, Tailwind CSS, Express.js, and PostgreSQL.

---

## Tech Stack

- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS v4, Lucide Icons, Recharts
- **Backend:** Node.js, Express.js, TypeScript, Zod validation
- **Database:** PostgreSQL (`pg` Pool for standard / Render PostgreSQL, with persistent embedded `@electric-sql/pglite` fallback for zero-setup local development when `DATABASE_URL` is omitted)
- **Authentication:** DB-backed sessions via `httpOnly`, `SameSite=Lax` cookies and Node `crypto.scrypt` per-user salted password hashing

---

## Core Features

1. **Private Authentication & Multi-User Isolation:**
   - First-run owner account setup (or `OWNER_EMAIL` / `OWNER_PASSWORD` bootstrap)
   - Public registration disabled by default (`ALLOW_PUBLIC_REGISTRATION=false`), controllable by the owner in Settings
   - Full per-user data isolation (`user_id` scoping on all queries)
2. **Personalized Dashboard:**
   - Calorie & protein rings, carbs/fat/fibre/water/steps progress bars, current weight & weekly average trend, daily habits, 7-day charts, today's meals & workout summaries, and working Quick-Add modals
3. **Food & Nutrition Tracker:**
   - Pre-seeded Indian vegetarian food database (Besan, Paneer, Low-Fat Paneer, Tofu, Soya Chunks, Moong/Toor Dal, Rajma, Chole, Sprouts, Greek Yogurt, Curd, Jowar Roti, Bajra Roti, Rice, Bhagar, Idli, Dosa, Cheela, Vegetables, Fruits, Nuts, Seeds, Roasted Chana)
   - Clear separation between `Reference`, `Package Label`, and `Estimated` foods with clone-and-adjust capability
   - Raw vs cooked tracking, exact gram scaling, favorites, custom & package-label food creation, meal templates, copy meals from another day, and **Planned vs Actual** comparison
4. **My Weekly Meal Planner:**
   - **Mode A:** Same Meals Every Day (default)
   - **Mode B:** Customise Individual Days (Monday–Sunday) + copy meals between days
   - Preserves every saved weekly plan in history (never overwrites previous weeks)
   - Create New Week, Repeat Previous Week, Copy Previous Week as Template, Apply Meals to All Seven Days, Save Weekly Plan, Generate Grocery List, View Previous Plans
   - Automatic weekly nutrition summary, target warnings, optional vegetarian protein addition suggestions, and **"I'm Bored of This Meal"** vegetarian replacement engine respecting user dietary preferences & food exclusions
5. **Automatic Weekly Grocery List:**
   - Aggregates duplicate ingredients across all 7 days into combined totals grouped across 8 categories
   - Preserves manually added items when regenerating from the meal plan
   - Pending vs Purchased views, inline edits, text export, and print-ready layout
6. **Water, Weight & Measurements, Workouts & Steps, Habits, Analytics & Settings:**
   - Full CRUD with confirmation dialogs, weekly average weight smoothing, workout routines & templates + exercise progress tracking, manual daily steps, habit streaks, weekly/monthly analytics charts, and customizable targets/units

---

## Project Structure

```text
myfit-wellness-tracker/
├── package.json              # Root scripts (dev, build, start, test, db:migrate, db:seed)
├── .env.example              # Environment variable template
├── render.yaml               # Render Blueprint (Web Service + Render PostgreSQL)
├── scripts/dev.mjs           # Runs backend + frontend concurrently in dev
├── shared/types/index.ts     # Shared TypeScript interfaces & macro scaling utilities
├── backend/
│   ├── src/
│   │   ├── app.ts            # Express setup, /api/health, static SPA serving in prod
│   │   ├── index.ts          # Startup migrations, seeding, HTTP server
│   │   ├── config/env.ts     # Environment configuration
│   │   ├── db/
│   │   │   ├── pool.ts       # PostgreSQL pg.Pool + PGlite dev adapter
│   │   │   ├── migrate.ts    # SQL migration runner
│   │   │   ├── seed.ts       # Idempotent reference food & exercise seed
│   │   │   └── migrations/001_initial_schema.sql
│   │   ├── controllers/      # Express request handlers
│   │   ├── middleware/       # Auth, error handling, validation
│   │   ├── routes/           # REST API route definitions
│   │   ├── services/         # Domain logic & parameterized PostgreSQL queries
│   │   └── utils/            # Crypto, dates, weekly nutrition calculations
│   └── tests/api.test.ts     # End-to-end API integration test suite
└── frontend/
    └── src/
        ├── components/       # UI primitives, AppShell, food & planner modals
        ├── hooks/            # AuthProvider, ToastProvider, ConfirmProvider
        ├── pages/            # All 10 application pages + Login/Setup page
        ├── services/api.ts   # Typed fetch API client
        └── utils/format.ts   # Dates and grocery quantity formatting
```

---

## Local Development Setup

### Prerequisites
- Node.js `>= 20`
- PostgreSQL (optional locally: if `DATABASE_URL` is provided, MyFit connects directly to PostgreSQL; if left empty in development, MyFit automatically uses a persistent local PostgreSQL-compatible PGlite directory in `backend/data/pglite`)

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Update `SESSION_SECRET` and (optionally) `DATABASE_URL=postgresql://postgres:password@localhost:5432/myfit`.

### 3. Run Database Migrations & Seed
```bash
npm run db:migrate
npm run db:seed
```

### 4. Start Development Servers
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000`
- Health check: `http://localhost:4000/api/health`

On first launch, open `http://localhost:5173` and complete the one-time **Create Owner Account** form (or create a user via CLI: `npm run create-user -- --email you@example.com --password YourStrongPassword --name "Your Name"`).

---

## Running Tests & Production Build

```bash
# Run integration tests (auth, privacy, nutrition scaling, weekly plans, grocery lists, tracking)
npm test

# Build backend + frontend for production
npm run build

# Start production server (serves API + compiled React frontend)
npm start
```

---

## Deploying to Render

This repository includes a ready-to-use `render.yaml` Blueprint:

1. Push the repository to GitHub.
2. In the **Render Dashboard**, click **New +** -> **Blueprint** (or create a **PostgreSQL** database + **Web Service** manually).
3. If configuring manually:
   - **Build Command:** `npm run install:all && npm run build`
   - **Start Command:** `npm start` (automatically applies pending PostgreSQL migrations and seeds reference foods/exercises on boot)
   - **Health Check Path:** `/api/health`
   - **Environment Variables:**
     - `NODE_ENV=production`
     - `DATABASE_URL` = Internal Database URL from your Render PostgreSQL instance (or any external PostgreSQL like Neon/Supabase)
     - `DATABASE_SSL=true`
     - `SESSION_SECRET` = strong random string (Render can auto-generate)
     - `ALLOW_PUBLIC_REGISTRATION=false`
     - `SESSION_TTL_DAYS=30`
4. Open your deployed Render URL and create your owner account on first visit (or set `OWNER_EMAIL` + `OWNER_PASSWORD` env vars for automatic owner creation).

> **Note on Data Retention:** All production user data lives in PostgreSQL (`DATABASE_URL`), never on the Render web server's ephemeral disk. On Render's Free PostgreSQL tier, databases expire 30 days after creation (with a 14-day grace period to upgrade). For permanent free cloud storage, you can point `DATABASE_URL` to a non-expiring free PostgreSQL host or upgrade the database plan.
