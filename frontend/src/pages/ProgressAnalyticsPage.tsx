import { useCallback, useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { analyticsApi, ApiError } from '../services/api';
import { useToast } from '../hooks/useToast';
import { Card, PageLoader } from '../components/ui';
import { AnalyticsResponse } from '../types';
import { formatDisplayDate, formatShortDate } from '../utils/format';

export function ProgressAnalyticsPage() {
  const { showToast } = useToast();
  const [range, setRange] = useState<'weekly' | 'monthly'>('weekly');
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await analyticsApi.get(range);
      setData(res);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to load analytics',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [range, showToast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading || !data) {
    return <PageLoader label="Loading Progress & Analytics..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#291A21]">
            Progress & Analytics
          </h1>
          <p className="text-sm text-[#7D5E6D]">
            Long-term trends across nutrition, hydration, steps, workouts,
            habits, and body weight.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-[#F5E6EC] p-1 self-start">
          <button
            type="button"
            onClick={() => setRange('weekly')}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium cursor-pointer ${
              range === 'weekly'
                ? 'bg-white text-[#291A21] shadow-xs'
                : 'text-[#6E5260]'
            }`}
          >
            Weekly (7 Days)
          </button>
          <button
            type="button"
            onClick={() => setRange('monthly')}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium cursor-pointer ${
              range === 'monthly'
                ? 'bg-white text-[#291A21] shadow-xs'
                : 'text-[#6E5260]'
            }`}
          >
            Monthly (30 Days)
          </button>
        </div>
      </div>

      {/* Responsible note */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#F0CAD8] bg-[#FDF1F5] px-4 py-3 text-xs text-[#6E2140]">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          Trends reflect logged inputs and weekly averages. Single-day calorie
          intake or individual weigh-ins never tell the whole story—consistency
          over multiple weeks matters most.
        </span>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {[
          {
            label: 'Avg Calories',
            val: `${data.kpis.avg_calories} kcal`,
            sub: `Target ${data.targets.calorie_target}`,
          },
          {
            label: 'Avg Protein',
            val: `${data.kpis.avg_protein_g} g`,
            sub: `Target ${data.targets.protein_target_g} g`,
          },
          {
            label: 'Avg Water',
            val: `${data.kpis.avg_water_ml} ml`,
            sub: `Target ${data.targets.water_target_ml} ml`,
          },
          {
            label: 'Avg Steps',
            val: data.kpis.avg_steps.toLocaleString(),
            sub: `Target ${data.targets.step_target.toLocaleString()}`,
          },
          {
            label: 'Workouts Done',
            val: `${data.kpis.workouts_completed}`,
            sub: range === 'weekly' ? 'In 7 days' : 'In 30 days',
          },
          {
            label: 'Habit Completion',
            val: `${data.kpis.avg_habit_pct}%`,
            sub:
              data.kpis.current_week_avg_weight !== null
                ? `Wk Avg Wt: ${data.kpis.current_week_avg_weight} kg`
                : 'Consistency score',
          },
        ].map((k) => (
          <Card key={k.label} className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7D5E6D]">
              {k.label}
            </p>
            <p className="mt-1 text-lg font-bold text-[#291A21] tabular-nums">
              {k.val}
            </p>
            <p className="text-xs text-[#967986] mt-0.5">{k.sub}</p>
          </Card>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Weight Trend + Weekly Averages */}
        <Card>
          <h2 className="text-base font-semibold text-[#291A21]">
            Weight Trend
          </h2>
          <p className="text-xs text-[#7D5E6D] mb-4">
            Logged weigh-ins (kg)
          </p>
          {data.weight_trend.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-[#967986]">
              No weigh-ins in this window yet.
            </div>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.weight_trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F5E8ED" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={formatShortDate}
                    tick={{ fontSize: 11, fill: '#7D5E6D' }}
                  />
                  <YAxis
                    domain={['dataMin - 1', 'dataMax + 1']}
                    tick={{ fontSize: 11, fill: '#7D5E6D' }}
                    width={42}
                  />
                  <Tooltip
                    formatter={(v: any) => [`${v} kg`, 'Weight']}
                    labelFormatter={(l: any) => formatDisplayDate(String(l))}
                  />
                  <Area
                    type="monotone"
                    dataKey="weight_kg"
                    stroke="#BE4B76"
                    strokeWidth={2.5}
                    fill="#BE4B76"
                    fillOpacity={0.15}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* Weekly Average Weight */}
        <Card>
          <h2 className="text-base font-semibold text-[#291A21]">
            Weekly Average Weight
          </h2>
          <p className="text-xs text-[#7D5E6D] mb-4">
            Smoothed week-over-week progress
          </p>
          {data.weekly_weight_averages.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-[#967986]">
              Log weights to compute weekly averages.
            </div>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.weekly_weight_averages}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F5E8ED" />
                  <XAxis
                    dataKey="week_start"
                    tickFormatter={formatShortDate}
                    tick={{ fontSize: 11, fill: '#7D5E6D' }}
                  />
                  <YAxis
                    domain={['dataMin - 1', 'dataMax + 1']}
                    tick={{ fontSize: 11, fill: '#7D5E6D' }}
                    width={42}
                  />
                  <Tooltip
                    formatter={(v: any) => [`${v} kg`, 'Weekly Avg']}
                  />
                  <Line
                    type="monotone"
                    dataKey="avg_weight_kg"
                    stroke="#7C2748"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* Planned vs Actual Calories */}
        <Card>
          <h2 className="text-base font-semibold text-[#291A21]">
            Planned vs Actual Calorie Intake
          </h2>
          <p className="text-xs text-[#7D5E6D] mb-4">
            Comparing active weekly meal plan against actual logged foods
          </p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.planned_vs_actual_days}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F5E8ED" />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatShortDate}
                  tick={{ fontSize: 11, fill: '#7D5E6D' }}
                />
                <YAxis tick={{ fontSize: 11, fill: '#7D5E6D' }} width={44} />
                <Tooltip
                  labelFormatter={(l: any) => formatDisplayDate(String(l))}
                />
                <Legend />
                <Bar
                  dataKey="planned_calories"
                  name="Planned kcal"
                  fill="#F2C8D7"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="actual_calories"
                  name="Actual kcal"
                  fill="#BE4B76"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Protein Trend (Planned vs Actual) */}
        <Card>
          <h2 className="text-base font-semibold text-[#291A21]">
            Protein Intake Trend (Planned vs Actual)
          </h2>
          <p className="text-xs text-[#7D5E6D] mb-4">Daily grams of protein</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.planned_vs_actual_days}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F5E8ED" />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatShortDate}
                  tick={{ fontSize: 11, fill: '#7D5E6D' }}
                />
                <YAxis tick={{ fontSize: 11, fill: '#7D5E6D' }} width={40} />
                <Tooltip
                  labelFormatter={(l: any) => formatDisplayDate(String(l))}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="planned_protein_g"
                  name="Planned (g)"
                  stroke="#E6A1BA"
                  strokeDasharray="4 4"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="actual_protein_g"
                  name="Actual (g)"
                  stroke="#BE4B76"
                  strokeWidth={2.5}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Water Intake Trend */}
        <Card>
          <h2 className="text-base font-semibold text-[#291A21]">
            Water Intake Trend
          </h2>
          <p className="text-xs text-[#7D5E6D] mb-4">Daily hydration (ml)</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.daily_series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F5E8ED" />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatShortDate}
                  tick={{ fontSize: 11, fill: '#7D5E6D' }}
                />
                <YAxis tick={{ fontSize: 11, fill: '#7D5E6D' }} width={46} />
                <Tooltip
                  labelFormatter={(l: any) => formatDisplayDate(String(l))}
                />
                <Bar
                  dataKey="water_ml"
                  name="Water (ml)"
                  fill="#5E8CA6"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Steps & Habit Completion */}
        <Card>
          <h2 className="text-base font-semibold text-[#291A21]">
            Steps & Habit Completion
          </h2>
          <p className="text-xs text-[#7D5E6D] mb-4">
            Daily step count and habit consistency %
          </p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.daily_series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F5E8ED" />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatShortDate}
                  tick={{ fontSize: 11, fill: '#7D5E6D' }}
                />
                <YAxis
                  yAxisId="steps"
                  tick={{ fontSize: 11, fill: '#7D5E6D' }}
                  width={46}
                />
                <YAxis
                  yAxisId="hab"
                  orientation="right"
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: '#7D5E6D' }}
                  width={36}
                />
                <Tooltip
                  labelFormatter={(l: any) => formatDisplayDate(String(l))}
                />
                <Legend />
                <Bar
                  yAxisId="steps"
                  dataKey="steps"
                  name="Steps"
                  fill="#BE4B76"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  yAxisId="hab"
                  dataKey="habit_completion_pct"
                  name="Habits %"
                  fill="#D99387"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
}
