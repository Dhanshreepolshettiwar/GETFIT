import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Utensils,
  CalendarDays,
  ShoppingBasket,
  Droplets,
  Dumbbell,
  Scale,
  LineChart,
  CheckSquare,
  Settings,
  LogOut,
  Menu,
  X,
  Leaf,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/food', label: 'Food Tracker', icon: Utensils },
  { to: '/meal-planner', label: 'Weekly Meal Planner', icon: CalendarDays },
  { to: '/groceries', label: 'Grocery List', icon: ShoppingBasket },
  { to: '/water', label: 'Water Tracker', icon: Droplets },
  { to: '/workouts', label: 'Workout Planner', icon: Dumbbell },
  { to: '/weight', label: 'Weight & Measurements', icon: Scale },
  { to: '/analytics', label: 'Progress & Analytics', icon: LineChart },
  { to: '/habits', label: 'Habits', icon: CheckSquare },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const MOBILE_PRIMARY = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/food', label: 'Food', icon: Utensils },
  { to: '/meal-planner', label: 'Planner', icon: CalendarDays },
  { to: '/groceries', label: 'Grocery', icon: ShoppingBasket },
];

export function AppShell() {
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  const currentItem =
    NAV_ITEMS.find((n) => n.to === location.pathname) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#F6F7F3] text-[#1D2420] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E3E7DE] bg-white no-print">
        <div className="flex items-center gap-3 px-6 py-5 border-b border-[#EEF0EA]">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#3D6B57] text-white shadow-sm">
            <Leaf className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight text-[#1D2420]">
              MyFit
            </p>
            <p className="text-[11px] font-medium text-[#6A766F]">
              Personal Wellness
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#E8F0EC] text-[#274F3E]'
                      : 'text-[#5A655E] hover:bg-[#F3F5F0] hover:text-[#1D2420]'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-[#EEF0EA] p-4">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F8F9F6] px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#1D2420]">
                {user?.name}
              </p>
              <p className="truncate text-xs text-[#7D8982]">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              className="rounded-lg p-2 text-[#6A766F] hover:bg-white hover:text-red-600 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E3E7DE] bg-white/95 px-4 py-3 backdrop-blur-sm lg:hidden no-print">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#3D6B57] text-white">
            <Leaf className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#1D2420]">MyFit</p>
            <p className="text-[11px] text-[#6A766F]">{currentItem.label}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="rounded-xl border border-[#DCE0D6] p-2 text-[#3A433E] hover:bg-[#F3F5F0]"
          aria-label="Toggle navigation menu"
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>
      </header>

      {/* Mobile Full Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 lg:hidden no-print"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="absolute right-0 top-0 bottom-0 w-72 bg-white p-4 shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#EEF0EA]">
              <span className="font-semibold text-[#1D2420]">Navigation</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-[#5A655E] hover:bg-[#F3F5F0]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto py-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                        isActive
                          ? 'bg-[#E8F0EC] text-[#274F3E]'
                          : 'text-[#5A655E] hover:bg-[#F3F5F0]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <div className="border-t border-[#EEF0EA] pt-3">
              <div className="mb-2 px-2">
                <p className="text-sm font-semibold text-[#1D2420]">
                  {user?.name}
                </p>
                <p className="text-xs text-[#7D8982]">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  logout();
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-20 lg:pb-10">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </div>
      </main>

      {/* Mobile Compact Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-[#E3E7DE] bg-white/95 py-1.5 backdrop-blur-sm lg:hidden no-print">
        {MOBILE_PRIMARY.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-medium ${
                  isActive ? 'text-[#3D6B57]' : 'text-[#6A766F]'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-medium text-[#6A766F]"
        >
          <Menu className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
