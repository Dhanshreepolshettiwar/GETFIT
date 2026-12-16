import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import { AppShell } from './components/layout/AppShell';
import { PageLoader } from './components/ui';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { FoodTrackerPage } from './pages/FoodTrackerPage';
import { WeeklyMealPlannerPage } from './pages/WeeklyMealPlannerPage';
import { GroceryListPage } from './pages/GroceryListPage';

function ComingSoon({ title }: { title: string }) {
  return (
    <div className="rounded-2xl border border-[#E3E7DE] bg-white p-8">
      <h1 className="text-xl font-semibold text-[#1D2420]">{title}</h1>
    </div>
  );
}

export default function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F6F7F3] flex items-center justify-center">
        <PageLoader label="Loading MyFit..." />
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="*" element={<LoginPage />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/food" element={<FoodTrackerPage />} />
        <Route path="/meal-planner" element={<WeeklyMealPlannerPage />} />
        <Route path="/groceries" element={<GroceryListPage />} />
        <Route path="/water" element={<ComingSoon title="Water Tracker" />} />
        <Route
          path="/workouts"
          element={<ComingSoon title="Workout Planner" />}
        />
        <Route
          path="/weight"
          element={<ComingSoon title="Weight & Measurements" />}
        />
        <Route
          path="/analytics"
          element={<ComingSoon title="Progress & Analytics" />}
        />
        <Route path="/habits" element={<ComingSoon title="Habits" />} />
        <Route path="/settings" element={<ComingSoon title="Settings" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
