import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Edit3,
  Flame,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { habitsApi, ApiError } from '../services/api';
import { useConfirm } from '../hooks/useConfirm';
import { useToast } from '../hooks/useToast';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageLoader,
  ProgressBar,
} from '../components/ui';
import { HabitWithStatus } from '../types';
import { addDaysLocalISO, todayLocalISO } from '../utils/format';

export function HabitsPage() {
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [date, setDate] = useState(todayLocalISO());
  const [habits, setHabits] = useState<HabitWithStatus[]>([]);
  const [completedCount, setCompletedCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [weeklyPct, setWeeklyPct] = useState(0);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitWithStatus | null>(
    null
  );
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Wellness');
  const [description, setDescription] = useState('');

  const loadData = useCallback(async () => {
    try {
      const res = await habitsApi.list(date);
      setHabits(res.habits);
      setCompletedCount(res.completed_today_count);
      setTotalCount(res.total_active_count);
      setWeeklyPct(res.weekly_overall_pct);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to load habits',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [date, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggle = async (habit: HabitWithStatus) => {
    try {
      await habitsApi.toggle(habit.id, date);
      loadData();
    } catch {
      showToast('Failed to update habit', 'error');
    }
  };

  const handleAddStarterPack = async () => {
    try {
      const res = await habitsApi.createStarterPack();
      showToast(`Added ${res.created.length} daily wellness habits!`);
      loadData();
    } catch {
      showToast('Failed to add starter habits', 'error');
    }
  };

  const openCreateModal = () => {
    setEditingHabit(null);
    setTitle('');
    setCategory('Wellness');
    setDescription('');
    setModalOpen(true);
  };

  const openEditModal = (habit: HabitWithStatus) => {
    setEditingHabit(habit);
    setTitle(habit.title);
    setCategory(habit.category);
    setDescription(habit.description || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingHabit) {
        await habitsApi.update(editingHabit.id, {
          title,
          category,
          description: description || null,
        });
        showToast('Habit updated.');
      } else {
        await habitsApi.create({
          title,
          category,
          description: description || null,
        });
        showToast('Habit added.');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to save habit',
        'error'
      );
    }
  };

  const handleDelete = async (habit: HabitWithStatus) => {
    const ok = await confirm({
      title: 'Delete Habit',
      message: `Delete "${habit.title}" and its completion history?`,
    });
    if (!ok) return;
    try {
      await habitsApi.delete(habit.id);
      showToast('Habit deleted.');
      loadData();
    } catch {
      showToast('Failed to delete habit', 'error');
    }
  };

  if (loading) {
    return <PageLoader label="Loading Habits Tracker..." />;
  }

  const last7Days = Array.from({ length: 7 }, (_, i) =>
    addDaysLocalISO(date, i - 6)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1D2420]">
            Daily Habits Tracker
          </h1>
          <p className="text-sm text-[#6A766F]">
            Build consistent wellness routines with streaks and weekly completion
            tracking.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="rounded-xl border border-[#DCE0D6] bg-white px-3 py-2 text-xs font-medium"
          />
          <Button size="sm" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Habit
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-[#6A766F]">
            Completed on {date}
          </p>
          <p className="mt-1 text-2xl font-bold text-[#1D2420] tabular-nums">
            {completedCount} / {totalCount}
          </p>
          <div className="mt-2">
            <ProgressBar value={completedCount} max={Math.max(1, totalCount)} />
          </div>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-[#6A766F]">
            7-Day Completion Rate
          </p>
          <p className="mt-1 text-2xl font-bold text-[#3D6B57] tabular-nums">
            {weeklyPct}%
          </p>
          <p className="text-xs text-[#7D8982] mt-1">
            Across all active habits
          </p>
        </Card>

        <Card className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#6A766F]">Top Streak</p>
            <p className="mt-1 text-2xl font-bold text-[#1D2420] tabular-nums">
              {habits.length > 0
                ? Math.max(...habits.map((h) => h.current_streak))
                : 0}{' '}
              days
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <Flame className="h-5 w-5" />
          </div>
        </Card>
      </div>

      {habits.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="h-6 w-6" />}
          title="No Habits Yet"
          description="Create your own daily habits or add our recommended wellness starter checklist (Morning walk, Workout, Drink enough water, Eat planned meals, Sleep on time, Stretching, Meditation)."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="secondary" onClick={handleAddStarterPack}>
                <Sparkles className="h-4 w-4" />
                Add Starter Wellness Habits
              </Button>
              <Button onClick={openCreateModal}>
                <Plus className="h-4 w-4" />
                Create Custom Habit
              </Button>
            </div>
          }
        />
      ) : (
        <Card className="divide-y divide-[#F0F2EC]">
          {habits.map((habit) => (
            <div
              key={habit.id}
              className="flex flex-col md:flex-row md:items-center justify-between gap-4 py-4 first:pt-1 last:pb-1"
            >
              <div className="flex items-start gap-3 flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => handleToggle(habit)}
                  className="mt-0.5 cursor-pointer shrink-0"
                  aria-label={`Toggle ${habit.title}`}
                >
                  {habit.completed_today ? (
                    <CheckCircle2 className="h-6 w-6 text-[#3D6B57]" />
                  ) : (
                    <Circle className="h-6 w-6 text-[#A3AEA7] hover:text-[#3D6B57]" />
                  )}
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`font-semibold text-sm ${
                        habit.completed_today
                          ? 'line-through text-[#7D8982]'
                          : 'text-[#1D2420]'
                      }`}
                    >
                      {habit.title}
                    </span>
                    <Badge tone="neutral">{habit.category}</Badge>
                    <Badge tone="sage">
                      {habit.current_streak}d streak (best {habit.best_streak}d)
                    </Badge>
                  </div>
                  {habit.description && (
                    <p className="text-xs text-[#6A766F] mt-0.5">
                      {habit.description}
                    </p>
                  )}
                </div>
              </div>

              {/* 7-day history dots + actions */}
              <div className="flex items-center justify-between md:justify-end gap-4 shrink-0">
                <div className="flex items-center gap-1.5">
                  {last7Days.map((d) => {
                    const done = Boolean(habit.recent_dates[d]);
                    return (
                      <div
                        key={d}
                        title={`${d}: ${done ? 'Completed' : 'Not completed'}`}
                        className={`h-6 w-6 rounded-md text-[10px] font-semibold flex items-center justify-center ${
                          done
                            ? 'bg-[#3D6B57] text-white'
                            : 'bg-[#EFF2EB] text-[#7D8982]'
                        }`}
                      >
                        {d.slice(8)}
                      </div>
                    );
                  })}
                  <span className="ml-2 text-xs font-semibold text-[#5A655E] tabular-nums w-9 text-right">
                    {habit.weekly_completion_pct}%
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(habit)}
                    className="rounded-lg p-1.5 text-[#5A655E] hover:bg-[#EFF2EB] cursor-pointer"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(habit)}
                    className="rounded-lg p-1.5 text-[#5A655E] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingHabit ? 'Edit Habit' : 'Create New Habit'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Input
            label="Habit Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Morning walk"
            required
          />
          <Input
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="e.g. Movement, Hydration, Sleep"
          />
          <Input
            label="Description / Cue (Optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. 20 minutes after waking up"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">
              {editingHabit ? 'Save Changes' : 'Add Habit'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
