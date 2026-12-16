import React, { useCallback, useEffect, useState } from 'react';
import { Droplets, Edit3, Plus, Trash2 } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { settingsApi, trackingApi, ApiError } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useConfirm } from '../hooks/useConfirm';
import { useToast } from '../hooks/useToast';
import {
  Button,
  Card,
  Input,
  Modal,
  PageLoader,
  ProgressBar,
  ProgressRing,
} from '../components/ui';
import { WaterLog } from '../types';
import {
  formatDisplayDate,
  formatShortDate,
  todayLocalISO,
} from '../utils/format';

export function WaterTrackerPage() {
  const { refreshMe } = useAuth();
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [date, setDate] = useState(todayLocalISO());
  const [targetMl, setTargetMl] = useState(2500);
  const [targetInput, setTargetInput] = useState('2500');
  const [totalMl, setTotalMl] = useState(0);
  const [entries, setEntries] = useState<WaterLog[]>([]);
  const [weeklyChart, setWeeklyChart] = useState<
    Array<{ date: string; total_ml: number; target_ml: number }>
  >([]);
  const [history, setHistory] = useState<WaterLog[]>([]);
  const [loading, setLoading] = useState(true);

  const [customMl, setCustomMl] = useState('300');
  const [notes, setNotes] = useState('');
  const [editingEntry, setEditingEntry] = useState<WaterLog | null>(null);
  const [editMl, setEditMl] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const loadData = useCallback(async () => {
    try {
      const res = await trackingApi.getWater(date);
      setTargetMl(res.target_ml);
      setTargetInput(String(res.target_ml));
      setTotalMl(res.total_ml);
      setEntries(res.entries);
      setWeeklyChart(res.weekly_chart);
      setHistory(res.history);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to load water logs',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [date, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddWater = async (amountMl: number, noteText?: string) => {
    try {
      await trackingApi.addWater({
        log_date: date,
        amount_ml: amountMl,
        notes: noteText || null,
      });
      showToast(`Added ${amountMl} ml water.`);
      loadData();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to add water',
        'error'
      );
    }
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleAddWater(Number(customMl), notes);
    setNotes('');
  };

  const handleUpdateTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await settingsApi.updateTargets({ water_target_ml: Number(targetInput) });
      await refreshMe();
      showToast('Daily water target updated.');
      loadData();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to update target',
        'error'
      );
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    try {
      await trackingApi.updateWater(editingEntry.id, {
        amount_ml: Number(editMl),
        log_date: editDate,
        notes: editNotes || null,
      });
      showToast('Water entry updated.');
      setEditingEntry(null);
      loadData();
    } catch {
      showToast('Failed to update entry', 'error');
    }
  };

  const handleDelete = async (entry: WaterLog) => {
    const ok = await confirm({
      title: 'Delete Water Entry',
      message: `Remove ${entry.amount_ml} ml entry from ${entry.log_date}?`,
    });
    if (!ok) return;
    try {
      await trackingApi.deleteWater(entry.id);
      showToast('Water entry deleted.');
      loadData();
    } catch {
      showToast('Failed to delete entry', 'error');
    }
  };

  if (loading) {
    return <PageLoader label="Loading Water Tracker..." />;
  }

  const pct = targetMl > 0 ? Math.min(100, Math.round((totalMl / targetMl) * 100)) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1D2420]">
            Water Tracker
          </h1>
          <p className="text-sm text-[#6A766F]">
            Stay hydrated with quick logging and customizable daily targets.
          </p>
        </div>
        <input
          type="date"
          value={date}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          className="rounded-xl border border-[#DCE0D6] bg-white px-3 py-2 text-xs font-medium self-start"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#1D2420]">
                {formatDisplayDate(date)}
              </h2>
              <p className="text-xs text-[#6A766F]">
                Target: {targetMl} ml ({pct}%)
              </p>
            </div>
            <Droplets className="h-5 w-5 text-[#4A8594]" />
          </div>

          <div className="flex justify-center py-2">
            <ProgressRing
              value={totalMl}
              max={targetMl}
              size={140}
              strokeWidth={11}
              color="#4A8594"
              centerLabel={`${totalMl} ml`}
              centerSub={`of ${targetMl} ml`}
            />
          </div>

          <ProgressBar value={totalMl} max={targetMl} color="#4A8594" />

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#5A655E]">
              Quick Add
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[100, 250, 500].map((ml) => (
                <Button
                  key={ml}
                  variant="secondary"
                  onClick={() => handleAddWater(ml)}
                >
                  +{ml} ml
                </Button>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleCustomSubmit}
            className="space-y-3 pt-3 border-t border-[#EEF0EA]"
          >
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Custom Amount (ml)"
                type="number"
                min="1"
                max="5000"
                value={customMl}
                onChange={(e) => setCustomMl(e.target.value)}
                required
              />
              <Input
                label="Notes (Optional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Copper bottle"
              />
            </div>
            <Button type="submit" className="w-full">
              <Plus className="h-4 w-4" />
              Add Custom Water Entry
            </Button>
          </form>
        </Card>

        <div className="lg:col-span-7 space-y-5">
          <Card>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-semibold text-[#1D2420]">
                  Weekly Water Intake
                </h2>
                <p className="text-xs text-[#6A766F]">Last 7 days (ml)</p>
              </div>
              <form
                onSubmit={handleUpdateTarget}
                className="flex items-center gap-2"
              >
                <input
                  type="number"
                  min="500"
                  max="10000"
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                  className="w-24 rounded-xl border border-[#DCE0D6] px-2.5 py-1.5 text-xs tabular-nums"
                  aria-label="Daily water target in ml"
                />
                <Button type="submit" size="sm" variant="outline">
                  Set Target
                </Button>
              </form>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EEF0EA" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={formatShortDate}
                    tick={{ fontSize: 11, fill: '#6A766F' }}
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#6A766F' }} width={46} />
                  <Tooltip
                    formatter={(v: any) => [`${v} ml`, 'Water']}
                    labelFormatter={(l: any) => formatDisplayDate(String(l))}
                  />
                  <ReferenceLine
                    y={targetMl}
                    stroke="#3D6B57"
                    strokeDasharray="4 4"
                  />
                  <Bar
                    dataKey="total_ml"
                    fill="#4A8594"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card>
            <h2 className="text-base font-semibold text-[#1D2420] mb-3">
              Entries for {date} ({entries.length})
            </h2>
            {entries.length === 0 ? (
              <p className="text-sm text-[#7D8982]">
                No water logged for {date} yet.
              </p>
            ) : (
              <div className="divide-y divide-[#F0F2EC]">
                {entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between py-2.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#1D2420] tabular-nums">
                        {entry.amount_ml} ml
                      </p>
                      <p className="text-xs text-[#6A766F]">
                        {new Date(entry.logged_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {entry.notes ? ` • ${entry.notes}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEntry(entry);
                          setEditMl(String(entry.amount_ml));
                          setEditDate(entry.log_date);
                          setEditNotes(entry.notes || '');
                        }}
                        className="rounded-lg p-1.5 text-[#5A655E] hover:bg-[#EFF2EB] cursor-pointer"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(entry)}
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
      </div>

      {/* Recent Water History */}
      <Card>
        <h2 className="text-base font-semibold text-[#1D2420] mb-3">
          Recent Water History
        </h2>
        {history.length === 0 ? (
          <p className="text-sm text-[#7D8982]">No water history recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E3E7DE] text-xs uppercase text-[#6A766F]">
                <tr>
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Amount</th>
                  <th className="py-2 pr-4">Notes</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F2EC]">
                {history.slice(0, 20).map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-4 text-xs text-[#5A655E]">
                      {item.log_date}
                    </td>
                    <td className="py-2.5 pr-4 font-semibold tabular-nums">
                      {item.amount_ml} ml
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-[#6A766F]">
                      {item.notes || '—'}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="text-xs text-red-600 hover:underline cursor-pointer"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(editingEntry)}
        onClose={() => setEditingEntry(null)}
        title="Edit Water Entry"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <Input
            label="Date"
            type="date"
            value={editDate}
            onChange={(e) => setEditDate(e.target.value)}
            required
          />
          <Input
            label="Amount (ml)"
            type="number"
            min="1"
            max="5000"
            value={editMl}
            onChange={(e) => setEditMl(e.target.value)}
            required
          />
          <Input
            label="Notes"
            value={editNotes}
            onChange={(e) => setEditNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingEntry(null)}
            >
              Cancel
            </Button>
            <Button type="submit">Update Entry</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
