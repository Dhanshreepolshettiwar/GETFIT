import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, Info, Plus, Scale, Trash2 } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { trackingApi, ApiError } from '../services/api';
import { useConfirm } from '../hooks/useConfirm';
import { useToast } from '../hooks/useToast';
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  PageLoader,
} from '../components/ui';
import {
  BodyMeasurement,
  WeightLog,
  WeightOverviewResponse,
} from '../types';
import {
  formatDisplayDate,
  formatShortDate,
  todayLocalISO,
} from '../utils/format';

export function WeightMeasurementsPage() {
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [data, setData] = useState<WeightOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [logDate, setLogDate] = useState(todayLocalISO());
  const [weightKg, setWeightKg] = useState('');
  const [waistCm, setWaistCm] = useState('');
  const [hipCm, setHipCm] = useState('');
  const [thighCm, setThighCm] = useState('');
  const [armCm, setArmCm] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [editingWeight, setEditingWeight] = useState<WeightLog | null>(null);
  const [editWDate, setEditWDate] = useState('');
  const [editWVal, setEditWVal] = useState('');
  const [editWNotes, setEditWNotes] = useState('');

  const [editingMeas, setEditingMeas] = useState<BodyMeasurement | null>(null);
  const [editMDate, setEditMDate] = useState('');
  const [editWaist, setEditWaist] = useState('');
  const [editHip, setEditHip] = useState('');
  const [editThigh, setEditThigh] = useState('');
  const [editArm, setEditArm] = useState('');

  const loadData = useCallback(async () => {
    try {
      const res = await trackingApi.getWeightOverview();
      setData(res);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to load weight data',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const hasWeight = weightKg.trim() !== '';
    const hasMeas =
      waistCm.trim() !== '' ||
      hipCm.trim() !== '' ||
      thighCm.trim() !== '' ||
      armCm.trim() !== '';

    if (!hasWeight && !hasMeas) {
      showToast(
        'Enter at least weight or one body measurement.',
        'error'
      );
      return;
    }

    setSaving(true);
    try {
      if (hasWeight) {
        await trackingApi.addWeight({
          log_date: logDate,
          weight_kg: Number(weightKg),
          notes: notes || null,
        });
      }
      if (hasMeas) {
        await trackingApi.addMeasurement({
          log_date: logDate,
          waist_cm: waistCm ? Number(waistCm) : null,
          hip_cm: hipCm ? Number(hipCm) : null,
          thigh_cm: thighCm ? Number(thighCm) : null,
          arm_cm: armCm ? Number(armCm) : null,
          notes: notes || null,
        });
      }
      showToast('Saved entry to PostgreSQL.');
      setWeightKg('');
      setWaistCm('');
      setHipCm('');
      setThighCm('');
      setArmCm('');
      setNotes('');
      loadData();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to save entry',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWeight) return;
    try {
      await trackingApi.updateWeight(editingWeight.id, {
        log_date: editWDate,
        weight_kg: Number(editWVal),
        notes: editWNotes || null,
      });
      showToast('Weight entry updated.');
      setEditingWeight(null);
      loadData();
    } catch {
      showToast('Failed to update weight', 'error');
    }
  };

  const handleDeleteWeight = async (w: WeightLog) => {
    const ok = await confirm({
      title: 'Delete Weight Entry',
      message: `Delete ${w.weight_kg} kg logged on ${w.log_date}?`,
    });
    if (!ok) return;
    try {
      await trackingApi.deleteWeight(w.id);
      showToast('Weight entry deleted.');
      loadData();
    } catch {
      showToast('Failed to delete entry', 'error');
    }
  };

  const handleUpdateMeasurement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMeas) return;
    try {
      await trackingApi.updateMeasurement(editingMeas.id, {
        log_date: editMDate,
        waist_cm: editWaist ? Number(editWaist) : null,
        hip_cm: editHip ? Number(editHip) : null,
        thigh_cm: editThigh ? Number(editThigh) : null,
        arm_cm: editArm ? Number(editArm) : null,
      });
      showToast('Measurement updated.');
      setEditingMeas(null);
      loadData();
    } catch {
      showToast('Failed to update measurement', 'error');
    }
  };

  const handleDeleteMeasurement = async (m: BodyMeasurement) => {
    const ok = await confirm({
      title: 'Delete Measurement Entry',
      message: `Delete body measurements logged on ${m.log_date}?`,
    });
    if (!ok) return;
    try {
      await trackingApi.deleteMeasurement(m.id);
      showToast('Measurement deleted.');
      loadData();
    } catch {
      showToast('Failed to delete entry', 'error');
    }
  };

  if (loading || !data) {
    return <PageLoader label="Loading Weight & Body Measurements..." />;
  }

  const dailyChart = [...data.weights].reverse().slice(-30);
  const latestM = data.measurement_comparison.latest;
  const baseM = data.measurement_comparison.baseline;

  const renderDelta = (latestVal: number | null, baseVal: number | null) => {
    if (latestVal === null) return '—';
    if (baseVal === null || latestVal === baseVal) return `${latestVal} cm`;
    const diff = Math.round((latestVal - baseVal) * 10) / 10;
    return `${latestVal} cm (${diff > 0 ? '+' : ''}${diff} cm)`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1D2420]">
          Weight & Body Measurements
        </h1>
        <p className="text-sm text-[#6A766F]">
          Focus on weekly average trends and circumference progress rather than
          single-day shifts.
        </p>
      </div>

      {/* Calming scientific guidance banner */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#D4E1D9] bg-[#F1F6F3] px-4 py-3 text-xs text-[#2D5242]">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          Daily body weight naturally fluctuates by 0.5–1.5 kg from hydration,
          meal timing, sodium, and digestion. Weekly averages give the clearest
          picture of real progress.
        </span>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-[#6A766F]">Latest Weight</p>
          <p className="mt-1 text-2xl font-bold text-[#1D2420] tabular-nums">
            {data.current_weight_kg !== null ? `${data.current_weight_kg} kg` : '—'}
          </p>
          <p className="text-xs text-[#7D8982] mt-1">
            Goal: {data.goal_weight_kg !== null ? `${data.goal_weight_kg} kg` : 'Not set'}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-[#6A766F]">
            Current Week Average
          </p>
          <p className="mt-1 text-2xl font-bold text-[#3D6B57] tabular-nums">
            {data.current_week_avg_kg !== null
              ? `${data.current_week_avg_kg} kg`
              : '—'}
          </p>
          <p className="text-xs text-[#7D8982] mt-1">
            {data.weekly_trend_delta_kg !== null
              ? `vs last week: ${data.weekly_trend_delta_kg > 0 ? '+' : ''}${
                  data.weekly_trend_delta_kg
                } kg`
              : 'Needs 2+ weeks'}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-[#6A766F]">
            30-Day Average
          </p>
          <p className="mt-1 text-2xl font-bold text-[#1D2420] tabular-nums">
            {data.monthly_summary.recent_30d_avg_kg !== null
              ? `${data.monthly_summary.recent_30d_avg_kg} kg`
              : '—'}
          </p>
          <p className="text-xs text-[#7D8982] mt-1">
            {data.monthly_summary.delta_kg !== null
              ? `vs prior 30d: ${data.monthly_summary.delta_kg > 0 ? '+' : ''}${
                  data.monthly_summary.delta_kg
                } kg`
              : 'Monthly baseline building'}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-[#6A766F]">
            Latest Measurements
          </p>
          <div className="mt-1.5 text-xs space-y-0.5 text-[#2F3A34] tabular-nums">
            <p>Waist: {renderDelta(latestM?.waist_cm ?? null, baseM?.waist_cm ?? null)}</p>
            <p>Hip: {renderDelta(latestM?.hip_cm ?? null, baseM?.hip_cm ?? null)}</p>
            <p>
              Thigh / Arm: {latestM?.thigh_cm ?? '—'} / {latestM?.arm_cm ?? '—'} cm
            </p>
          </div>
        </Card>
      </div>

      {/* Form + Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-4">
          <div className="flex items-center gap-2 mb-4">
            <Scale className="h-4 w-4 text-[#3D6B57]" />
            <h2 className="text-base font-semibold text-[#1D2420]">
              Record Weight / Measurements
            </h2>
          </div>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <Input
              label="Date"
              type="date"
              value={logDate}
              onChange={(e) => setLogDate(e.target.value)}
              required
            />
            <Input
              label="Weight (kg)"
              type="number"
              step="0.05"
              min="20"
              max="350"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              placeholder="e.g. 64.2"
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Waist (cm)"
                type="number"
                step="0.1"
                value={waistCm}
                onChange={(e) => setWaistCm(e.target.value)}
              />
              <Input
                label="Hip (cm)"
                type="number"
                step="0.1"
                value={hipCm}
                onChange={(e) => setHipCm(e.target.value)}
              />
              <Input
                label="Thigh (cm)"
                type="number"
                step="0.1"
                value={thighCm}
                onChange={(e) => setThighCm(e.target.value)}
              />
              <Input
                label="Arm (cm)"
                type="number"
                step="0.1"
                value={armCm}
                onChange={(e) => setArmCm(e.target.value)}
              />
            </div>
            <Input
              label="Notes (Optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Fasted morning check"
            />
            <Button type="submit" loading={saving} className="w-full">
              <Plus className="h-4 w-4" />
              Save Entry
            </Button>
          </form>
        </Card>

        <div className="lg:col-span-8 space-y-5">
          <Card>
            <h2 className="text-base font-semibold text-[#1D2420] mb-1">
              Weight Trend Chart
            </h2>
            <p className="text-xs text-[#6A766F] mb-4">Daily weigh-ins (kg)</p>
            {dailyChart.length === 0 ? (
              <div className="h-52 flex items-center justify-center text-sm text-[#7D8982]">
                Log your first weight entry to visualize the trend.
              </div>
            ) : (
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={dailyChart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF0EA" />
                    <XAxis
                      dataKey="log_date"
                      tickFormatter={formatShortDate}
                      tick={{ fontSize: 11, fill: '#6A766F' }}
                    />
                    <YAxis
                      domain={['dataMin - 1', 'dataMax + 1']}
                      tick={{ fontSize: 11, fill: '#6A766F' }}
                      width={44}
                    />
                    <Tooltip
                      formatter={(v: any) => [`${v} kg`, 'Weight']}
                      labelFormatter={(l: any) => formatDisplayDate(String(l))}
                    />
                    <Line
                      type="monotone"
                      dataKey="weight_kg"
                      stroke="#3D6B57"
                      strokeWidth={2.5}
                      dot={{ r: 3.5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <Card>
            <h2 className="text-base font-semibold text-[#1D2420] mb-1">
              Weekly Average Weight
            </h2>
            <p className="text-xs text-[#6A766F] mb-4">
              Smoothed week-by-week averages
            </p>
            {data.weekly_averages.length === 0 ? (
              <p className="text-sm text-[#7D8982]">
                Weekly averages appear as you log weight entries.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {data.weekly_averages.slice(-8).map((wa) => (
                  <div
                    key={wa.week_start}
                    className="rounded-xl border border-[#EEF0EA] bg-[#FAFBF8] p-3"
                  >
                    <p className="text-[11px] text-[#6A766F]">
                      Week of {formatShortDate(wa.week_start)}
                    </p>
                    <p className="text-base font-bold text-[#1D2420] tabular-nums mt-0.5">
                      {wa.avg_weight_kg} kg
                    </p>
                    <Badge tone="neutral">{wa.entries_count} entries</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* History Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <h2 className="text-base font-semibold text-[#1D2420] mb-3">
            Weight History ({data.weights.length})
          </h2>
          {data.weights.length === 0 ? (
            <p className="text-sm text-[#7D8982]">No weight logs yet.</p>
          ) : (
            <div className="divide-y divide-[#F0F2EC]">
              {data.weights.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between py-2.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#1D2420] tabular-nums">
                      {w.weight_kg} kg{' '}
                      <span className="text-xs font-normal text-[#6A766F]">
                        • {w.log_date}
                      </span>
                    </p>
                    {w.notes && (
                      <p className="text-xs text-[#7D8982]">{w.notes}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingWeight(w);
                        setEditWDate(w.log_date);
                        setEditWVal(String(w.weight_kg));
                        setEditWNotes(w.notes || '');
                      }}
                      className="rounded-lg p-1.5 text-[#5A655E] hover:bg-[#EFF2EB] cursor-pointer"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteWeight(w)}
                      className="rounded-lg p-1.5 text-[#5A655E] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-[#1D2420] mb-3">
            Body Measurements History ({data.measurements.length})
          </h2>
          {data.measurements.length === 0 ? (
            <p className="text-sm text-[#7D8982]">
              No body measurements recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-[#F0F2EC]">
              {data.measurements.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between py-2.5"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#6A766F]">
                      {m.log_date}
                    </p>
                    <p className="text-xs text-[#1D2420] tabular-nums mt-0.5">
                      Waist: {m.waist_cm ?? '—'} cm • Hip: {m.hip_cm ?? '—'} cm
                      • Thigh: {m.thigh_cm ?? '—'} cm • Arm: {m.arm_cm ?? '—'}{' '}
                      cm
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMeas(m);
                        setEditMDate(m.log_date);
                        setEditWaist(m.waist_cm !== null ? String(m.waist_cm) : '');
                        setEditHip(m.hip_cm !== null ? String(m.hip_cm) : '');
                        setEditThigh(m.thigh_cm !== null ? String(m.thigh_cm) : '');
                        setEditArm(m.arm_cm !== null ? String(m.arm_cm) : '');
                      }}
                      className="rounded-lg p-1.5 text-[#5A655E] hover:bg-[#EFF2EB] cursor-pointer"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMeasurement(m)}
                      className="rounded-lg p-1.5 text-[#5A655E] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Edit Weight Modal */}
      <Modal
        open={Boolean(editingWeight)}
        onClose={() => setEditingWeight(null)}
        title="Edit Weight Entry"
      >
        <form onSubmit={handleUpdateWeight} className="space-y-4">
          <Input
            label="Date"
            type="date"
            value={editWDate}
            onChange={(e) => setEditWDate(e.target.value)}
            required
          />
          <Input
            label="Weight (kg)"
            type="number"
            step="0.05"
            min="20"
            max="350"
            value={editWVal}
            onChange={(e) => setEditWVal(e.target.value)}
            required
          />
          <Input
            label="Notes"
            value={editWNotes}
            onChange={(e) => setEditWNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingWeight(null)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Changes</Button>
          </div>
        </form>
      </Modal>

      {/* Edit Measurements Modal */}
      <Modal
        open={Boolean(editingMeas)}
        onClose={() => setEditingMeas(null)}
        title="Edit Body Measurements"
      >
        <form onSubmit={handleUpdateMeasurement} className="space-y-4">
          <Input
            label="Date"
            type="date"
            value={editMDate}
            onChange={(e) => setEditMDate(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Waist (cm)"
              type="number"
              step="0.1"
              value={editWaist}
              onChange={(e) => setEditWaist(e.target.value)}
            />
            <Input
              label="Hip (cm)"
              type="number"
              step="0.1"
              value={editHip}
              onChange={(e) => setEditHip(e.target.value)}
            />
            <Input
              label="Thigh (cm)"
              type="number"
              step="0.1"
              value={editThigh}
              onChange={(e) => setEditThigh(e.target.value)}
            />
            <Input
              label="Arm (cm)"
              type="number"
              step="0.1"
              value={editArm}
              onChange={(e) => setEditArm(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingMeas(null)}
            >
              Cancel
            </Button>
            <Button type="submit">Save Changes</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
