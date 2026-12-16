import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Download,
  Edit3,
  Plus,
  Printer,
  RefreshCw,
  ShoppingBasket,
  Trash2,
} from 'lucide-react';
import { groceryApi, mealPlanApi, ApiError } from '../services/api';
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
  Select,
} from '../components/ui';
import {
  GROCERY_CATEGORIES,
  GroceryCategory,
  GroceryItem,
  GroceryList,
  WeeklyMealPlan,
} from '../types';
import { formatGroceryQuantity } from '../utils/format';

export function GroceryListPage() {
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [lists, setLists] = useState<GroceryList[]>([]);
  const [plans, setPlans] = useState<WeeklyMealPlan[]>([]);
  const [selectedListId, setSelectedListId] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const [addItemOpen, setAddItemOpen] = useState(false);
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] =
    useState<GroceryCategory>('Vegetables');
  const [itemQty, setItemQty] = useState('500');
  const [itemUnit, setItemUnit] = useState('g');
  const [itemNotes, setItemNotes] = useState('');

  const [editingItem, setEditingItem] = useState<GroceryItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] =
    useState<GroceryCategory>('Vegetables');
  const [editQty, setEditQty] = useState('');
  const [editUnit, setEditUnit] = useState('g');

  const [selectedPlanToGenerate, setSelectedPlanToGenerate] = useState('');

  const loadData = useCallback(async (preferId?: string) => {
    try {
      const [gRes, pRes] = await Promise.all([
        groceryApi.list(),
        mealPlanApi.list(),
      ]);
      setLists(gRes.lists);
      setPlans(pRes.plans);
      if (pRes.plans.length > 0 && !selectedPlanToGenerate) {
        const active = pRes.plans.find((p) => p.is_active) || pRes.plans[0];
        setSelectedPlanToGenerate(active.id);
      }
      if (preferId && gRes.lists.some((l) => l.id === preferId)) {
        setSelectedListId(preferId);
      } else if (
        !selectedListId ||
        !gRes.lists.some((l) => l.id === selectedListId)
      ) {
        setSelectedListId(gRes.lists[0]?.id || '');
      }
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to load grocery lists',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [selectedListId, selectedPlanToGenerate, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const currentList = useMemo(
    () => lists.find((l) => l.id === selectedListId) || null,
    [lists, selectedListId]
  );

  const updateListInState = (updated: GroceryList) => {
    setLists((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
  };

  const pendingItems = useMemo(
    () => (currentList ? currentList.items.filter((i) => !i.is_purchased) : []),
    [currentList]
  );

  const purchasedItems = useMemo(
    () => (currentList ? currentList.items.filter((i) => i.is_purchased) : []),
    [currentList]
  );

  const groupedPending = useMemo(() => {
    const map = new Map<GroceryCategory, GroceryItem[]>();
    for (const cat of GROCERY_CATEGORIES) {
      const items = pendingItems.filter((i) => i.category === cat);
      if (items.length > 0) map.set(cat, items);
    }
    return map;
  }, [pendingItems]);

  const handleGenerate = async (planId: string) => {
    if (!planId) return;
    try {
      const res = await groceryApi.generate(planId);
      showToast(
        'Grocery list generated from meal plan (manual items preserved).'
      );
      await loadData(res.list.id);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to generate list',
        'error'
      );
    }
  };

  const handleTogglePurchased = async (item: GroceryItem) => {
    if (!currentList) return;
    try {
      const res = await groceryApi.updateItem(currentList.id, item.id, {
        is_purchased: !item.is_purchased,
      });
      updateListInState(res.list);
    } catch {
      showToast('Failed to update item', 'error');
    }
  };

  const handleAddManualItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentList) return;
    try {
      const res = await groceryApi.addItem(currentList.id, {
        item_name: itemName,
        category: itemCategory,
        quantity_value: Number(itemQty),
        unit: itemUnit,
        notes: itemNotes || null,
      });
      updateListInState(res.list);
      showToast('Manual grocery item added.');
      setAddItemOpen(false);
      setItemName('');
      setItemQty('500');
      setItemNotes('');
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to add item',
        'error'
      );
    }
  };

  const openEditItem = (item: GroceryItem) => {
    setEditingItem(item);
    setEditName(item.item_name);
    setEditCategory(item.category);
    setEditQty(String(item.quantity_value));
    setEditUnit(item.unit);
  };

  const handleSaveEditItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentList || !editingItem) return;
    try {
      const res = await groceryApi.updateItem(currentList.id, editingItem.id, {
        item_name: editName,
        category: editCategory,
        quantity_value: Number(editQty),
        unit: editUnit,
      });
      updateListInState(res.list);
      showToast('Grocery item updated.');
      setEditingItem(null);
    } catch {
      showToast('Failed to update item', 'error');
    }
  };

  const handleDeleteItem = async (item: GroceryItem) => {
    if (!currentList) return;
    const ok = await confirm({
      title: 'Delete Grocery Item',
      message: `Remove "${item.item_name}" from this grocery list?`,
    });
    if (!ok) return;
    try {
      const res = await groceryApi.deleteItem(currentList.id, item.id);
      updateListInState(res.list);
      showToast('Item removed.');
    } catch {
      showToast('Failed to delete item', 'error');
    }
  };

  const handleExportText = () => {
    if (!currentList) return;
    const lines: string[] = [
      currentList.title,
      currentList.week_start_date
        ? `Week starting: ${currentList.week_start_date}`
        : '',
      '',
      '=== TO BUY ===',
    ];
    for (const [cat, items] of groupedPending.entries()) {
      lines.push(`\n[${cat}]`);
      for (const item of items) {
        lines.push(
          `- [ ] ${item.item_name} – ${formatGroceryQuantity(
            item.quantity_value,
            item.unit
          )}`
        );
      }
    }
    if (purchasedItems.length > 0) {
      lines.push('\n=== PURCHASED ===');
      for (const item of purchasedItems) {
        lines.push(
          `- [x] ${item.item_name} – ${formatGroceryQuantity(
            item.quantity_value,
            item.unit
          )}`
        );
      }
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentList.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Grocery list exported as text file.');
  };

  if (loading) {
    return <PageLoader label="Loading your Grocery Lists..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between no-print">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1D2420]">
            Weekly Grocery List
          </h1>
          <p className="text-sm text-[#6A766F]">
            Automatically combines duplicate ingredients from your saved weekly
            meal plan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {plans.length > 0 && (
            <>
              <select
                value={selectedPlanToGenerate}
                onChange={(e) => setSelectedPlanToGenerate(e.target.value)}
                className="rounded-xl border border-[#DCE0D6] bg-white px-3 py-2 text-xs font-medium"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    Plan: {p.title}
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => handleGenerate(selectedPlanToGenerate)}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Generate / Sync from Plan
              </Button>
            </>
          )}
        </div>
      </div>

      {!currentList ? (
        <EmptyState
          icon={<ShoppingBasket className="h-6 w-6" />}
          title="No Grocery List Generated Yet"
          description="Create a weekly meal plan with ingredients in My Weekly Meal Planner, then generate your combined grocery list here."
          action={
            plans.length > 0 ? (
              <Button onClick={() => handleGenerate(selectedPlanToGenerate)}>
                Generate from {plans[0].title}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Toolbar */}
          <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
            <div className="flex flex-wrap items-center gap-3">
              {lists.length > 1 && (
                <select
                  value={currentList.id}
                  onChange={(e) => setSelectedListId(e.target.value)}
                  className="rounded-xl border border-[#DCE0D6] bg-white px-3 py-2 text-sm font-medium"
                >
                  {lists.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title}
                    </option>
                  ))}
                </select>
              )}
              <div>
                <h2 className="text-base font-semibold text-[#1D2420]">
                  {currentList.title}
                </h2>
                <p className="text-xs text-[#6A766F]">
                  {pendingItems.length} pending • {purchasedItems.length}{' '}
                  purchased
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {currentList.plan_id && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleGenerate(currentList.plan_id!)}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Regenerate (Keep Manual)
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={handleExportText}
              >
                <Download className="h-3.5 w-3.5" />
                Export
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => window.print()}
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </Button>
              <Button size="sm" onClick={() => setAddItemOpen(true)}>
                <Plus className="h-4 w-4" />
                Add Item
              </Button>
            </div>
          </Card>

          {/* Pending Items by Category */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#5A655E]">
              Pending Items ({pendingItems.length})
            </h3>
            {pendingItems.length === 0 ? (
              <Card className="p-6 text-center text-sm text-[#6A766F]">
                All items on this list are checked off!
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {Array.from(groupedPending.entries()).map(([cat, items]) => (
                  <Card key={cat} className="space-y-3">
                    <div className="flex items-center justify-between border-b border-[#EEF0EA] pb-2">
                      <h4 className="text-sm font-semibold text-[#1D2420]">
                        {cat}
                      </h4>
                      <Badge tone="neutral">{items.length}</Badge>
                    </div>
                    <div className="divide-y divide-[#F0F2EC]">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 py-2.5"
                        >
                          <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                            <input
                              type="checkbox"
                              checked={item.is_purchased}
                              onChange={() => handleTogglePurchased(item)}
                              className="h-4 w-4 rounded border-[#C5CCC0] text-[#3D6B57]"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-medium text-[#1D2420]">
                                  {item.item_name}
                                </span>
                                {item.is_manual && (
                                  <Badge tone="blue">Manual</Badge>
                                )}
                              </div>
                              <p className="text-xs font-semibold text-[#3D6B57] tabular-nums">
                                {formatGroceryQuantity(
                                  item.quantity_value,
                                  item.unit
                                )}
                              </p>
                            </div>
                          </label>
                          <div className="flex items-center gap-1 no-print">
                            <button
                              type="button"
                              onClick={() => openEditItem(item)}
                              className="rounded-lg p-1.5 text-[#5A655E] hover:bg-[#EFF2EB] cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item)}
                              className="rounded-lg p-1.5 text-[#5A655E] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* Purchased Items Section */}
          {purchasedItems.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-[#5A655E]">
                Purchased Items ({purchasedItems.length})
              </h3>
              <Card className="divide-y divide-[#F0F2EC]">
                {purchasedItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => handleTogglePurchased(item)}
                        className="flex h-4 w-4 items-center justify-center rounded bg-[#3D6B57] text-white cursor-pointer"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                      <span className="text-sm text-[#7D8982] line-through">
                        {item.item_name} —{' '}
                        {formatGroceryQuantity(item.quantity_value, item.unit)}
                      </span>
                      <Badge tone="neutral">{item.category}</Badge>
                    </label>
                    <button
                      type="button"
                      onClick={() => handleDeleteItem(item)}
                      className="rounded-lg p-1.5 text-[#7D8982] hover:bg-red-50 hover:text-red-600 cursor-pointer no-print"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </Card>
            </div>
          )}
        </>
      )}

      {/* Add Manual Item Modal */}
      <Modal
        open={addItemOpen}
        onClose={() => setAddItemOpen(false)}
        title="Add Manual Grocery Item"
        subtitle="Manually added items are preserved if you regenerate from your meal plan."
      >
        <form onSubmit={handleAddManualItem} className="space-y-4">
          <Input
            label="Item Name"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            placeholder="e.g. Coriander & Green Chillies"
            required
          />
          <Select
            label="Category"
            value={itemCategory}
            onChange={(e) =>
              setItemCategory(e.target.value as GroceryCategory)
            }
          >
            {GROCERY_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Quantity"
              type="number"
              step="0.1"
              min="0.1"
              value={itemQty}
              onChange={(e) => setItemQty(e.target.value)}
              required
            />
            <Input
              label="Unit"
              value={itemUnit}
              onChange={(e) => setItemUnit(e.target.value)}
              placeholder="g, kg, ml, pcs"
              required
            />
          </div>
          <Input
            label="Notes (Optional)"
            value={itemNotes}
            onChange={(e) => setItemNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAddItemOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">Add Grocery Item</Button>
          </div>
        </form>
      </Modal>

      {/* Edit Item Modal */}
      <Modal
        open={Boolean(editingItem)}
        onClose={() => setEditingItem(null)}
        title="Edit Grocery Item"
      >
        <form onSubmit={handleSaveEditItem} className="space-y-4">
          <Input
            label="Item Name"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            required
          />
          <Select
            label="Category"
            value={editCategory}
            onChange={(e) =>
              setEditCategory(e.target.value as GroceryCategory)
            }
          >
            {GROCERY_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Quantity"
              type="number"
              step="0.1"
              min="0.1"
              value={editQty}
              onChange={(e) => setEditQty(e.target.value)}
              required
            />
            <Input
              label="Unit"
              value={editUnit}
              onChange={(e) => setEditUnit(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingItem(null)}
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
