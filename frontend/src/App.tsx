import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import { AppShell } from './components/layout/AppShell';
import { PageLoader } from './components/ui';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { FoodTrackerPage } from './pages/FoodTrackerPage';
import { WeeklyMealPlannerPage } from './pages/WeeklyMealPlannerPage';
import { GroceryListPage } from './pages/GroceryListPage';
import { WaterTrackerPage } from './pages/WaterTrackerPage';
import { WorkoutPlannerPage } from './pages/WorkoutPlannerPage';
import { WeightMeasurementsPage } from './pages/WeightMeasurementsPage';
import { ProgressAnalyticsPage } from './pages/ProgressAnalyticsPage';
import { HabitsPage } from './pages/HabitsPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FDF6F8] flex items-center justify-center">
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
        <Route path="/water" element={<WaterTrackerPage />} />
        <Route path="/workouts" element={<WorkoutPlannerPage />} />
        <Route path="/weight" element={<WeightMeasurementsPage />} />
        <Route path="/analytics" element={<ProgressAnalyticsPage />} />
        <Route path="/habits" element={<HabitsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
