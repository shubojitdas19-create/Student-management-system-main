"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Eye,
  IndianRupee,
  Layers,
  MapPin,
  Package,
  Pencil,
  Plus,
  ShieldCheck,
  Tag,
  Trash2,
  UserCheck,
  Wrench,
  X,
} from "lucide-react";
import {
  ActionButton,
  AdaptiveSheet,
  AdminLoadingSkeleton,
  AdminTabPanel,
  AdminWorkspace,
  EmptyState,
  FilterBar,
  KpiStrip,
  PageToolbar,
  SegmentedTabs,
  StatusIndicator,
  UnderlineTabs,
  useAdminConfirm,
  useAdminToast,
} from "@/components/admin/ui";
import type { KpiItem, TabOption } from "@/components/admin/ui";

type InventoryItem = {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  purchasePrice: number;
  supplier: string;
  purchaseDate: string;
  condition: string;
  location: string;
  notes: string;
  createdAt: string;
};

type AssetItem = {
  id: string;
  assetCode: string;
  name: string;
  category: string;
  location: string;
  purchaseCost: number;
  purchaseDate: string;
  supplier: string;
  assignedTo: string;
  condition: string;
  status: string;
  warranty: string;
  notes: string;
  createdAt: string;
};

type Tab = "inventory" | "assets";
type StockFilter = "all" | "in-stock" | "low-stock";
type AssetStatusFilter = "all" | "Available" | "In Use" | "Maintenance";

const INVENTORY_CATEGORIES = [
  "Stationery",
  "Teaching Materials",
  "Sports Equipment",
  "Art & Craft",
  "Cleaning Supplies",
  "Electrical",
  "Laboratory",
  "Other",
];

const INVENTORY_UNITS = [
  "Pieces",
  "Packets",
  "Boxes",
  "Reams",
  "Sets",
  "Bottles",
  "Kg",
  "Litres",
  "Other",
];

const ASSET_CATEGORIES = [
  "Computer & IT",
  "Furniture",
  "Electrical Equipment",
  "Classroom Equipment",
  "Sports Equipment",
  "Laboratory Equipment",
  "Vehicle",
  "Other",
];

const CONDITIONS = ["New", "Good", "Fair", "Damaged"];
const ASSET_STATUSES = ["Available", "In Use", "Maintenance", "Retired"];

const INPUT_CLASS =
  "h-[42px] w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[13.5px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)] md:h-[38px]";

const TEXTAREA_CLASS =
  "w-full rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 py-2 text-[13.5px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-muted)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] focus:ring-2 focus:ring-[var(--sa-accent-ring)]";

const LABEL_CLASS =
  "mb-1.5 block text-[12px] font-medium text-[var(--sa-text-secondary)]";

const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(n || 0));

const today = () => new Date().toISOString().slice(0, 10);

const emptyInventory = {
  name: "",
  category: "Stationery",
  quantity: "1",
  unit: "Pieces",
  purchasePrice: "",
  supplier: "",
  purchaseDate: today(),
  condition: "New",
  location: "",
  notes: "",
};

const emptyAsset = {
  assetCode: "",
  name: "",
  category: "Computer & IT",
  location: "",
  purchaseCost: "",
  purchaseDate: today(),
  supplier: "",
  assignedTo: "",
  condition: "Good",
  status: "Available",
  warranty: "",
  notes: "",
};

function isInventoryItem(item: InventoryItem | AssetItem): item is InventoryItem {
  return "quantity" in item;
}

function assetStatusTone(status: string) {
  if (status === "Available") return "success";
  if (status === "In Use") return "info";
  if (status === "Maintenance") return "warning";
  return "neutral";
}

export default function ResourcesAssetsPage() {
  const toast = useAdminToast();
  const confirmAction = useAdminConfirm();

  const [tab, setTab] = useState<Tab>("inventory");
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [ready, setReady] = useState(false);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [assetStatusFilter, setAssetStatusFilter] =
    useState<AssetStatusFilter>("all");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [detail, setDetail] = useState<InventoryItem | AssetItem | null>(null);
  const [inventoryForm, setInventoryForm] = useState(emptyInventory);
  const [assetForm, setAssetForm] = useState(emptyAsset);

  const loadResources = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/resources", {
        cache: "no-store",
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Failed to load resources.");
      }
      setInventory((json.inventory || []) as InventoryItem[]);
      setAssets((json.assets || []) as AssetItem[]);
    } catch (error) {
      toast.error(
        "Load failed",
        error instanceof Error ? error.message : "Failed to load inventory and assets."
      );
    } finally {
      setReady(true);
    }
  }, [toast]);

  useEffect(() => {
    void loadResources();
  }, [loadResources]);

  const categories = useMemo(
    () =>
      tab === "inventory"
        ? ["All", ...Array.from(new Set(inventory.map((x) => x.category))).sort()]
        : ["All", ...Array.from(new Set(assets.map((x) => x.category))).sort()],
    [tab, inventory, assets]
  );

  const filteredInventory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((x) => {
      const matchesCategory =
        categoryFilter === "All" || x.category === categoryFilter;
      const matchesStock =
        stockFilter === "all" ||
        (stockFilter === "low-stock" ? x.quantity <= 5 : x.quantity > 5);
      const matchesSearch =
        !q ||
        [x.name, x.category, x.supplier, x.location]
          .join(" ")
          .toLowerCase()
          .includes(q);
      return matchesCategory && matchesStock && matchesSearch;
    });
  }, [inventory, categoryFilter, stockFilter, search]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((x) => {
      const matchesCategory =
        categoryFilter === "All" || x.category === categoryFilter;
      const matchesStatus =
        assetStatusFilter === "all" || x.status === assetStatusFilter;
      const matchesSearch =
        !q ||
        [x.name, x.assetCode, x.category, x.supplier, x.location, x.assignedTo]
          .join(" ")
          .toLowerCase()
          .includes(q);
      return matchesCategory && matchesStatus && matchesSearch;
    });
  }, [assets, categoryFilter, assetStatusFilter, search]);

  const inventoryValue = useMemo(
    () => inventory.reduce((sum, x) => sum + x.quantity * x.purchasePrice, 0),
    [inventory]
  );
  const totalQuantity = useMemo(
    () => inventory.reduce((sum, x) => sum + x.quantity, 0),
    [inventory]
  );
  const lowStockCount = useMemo(
    () => inventory.filter((x) => x.quantity <= 5).length,
    [inventory]
  );

  const assetValue = useMemo(
    () => assets.reduce((sum, x) => sum + x.purchaseCost, 0),
    [assets]
  );
  const availableAssetsCount = useMemo(
    () => assets.filter((x) => x.status === "Available").length,
    [assets]
  );
  const maintenanceAssetsCount = useMemo(
    () => assets.filter((x) => x.status === "Maintenance").length,
    [assets]
  );
  const inUseAssetsCount = useMemo(
    () => assets.filter((x) => x.status === "In Use").length,
    [assets]
  );

  function openAdd() {
    setEditingId(null);
    setInventoryForm({ ...emptyInventory, purchaseDate: today() });
    setAssetForm({ ...emptyAsset, purchaseDate: today() });
    setShowForm(true);
  }

  function openEdit(item: InventoryItem | AssetItem) {
    setEditingId(item.id);
    if (isInventoryItem(item)) {
      setInventoryForm({
        name: item.name,
        category: item.category,
        quantity: String(item.quantity),
        unit: item.unit,
        purchasePrice: String(item.purchasePrice),
        supplier: item.supplier,
        purchaseDate: item.purchaseDate,
        condition: item.condition,
        location: item.location,
        notes: item.notes,
      });
    } else {
      setAssetForm({
        assetCode: item.assetCode,
        name: item.name,
        category: item.category,
        location: item.location,
        purchaseCost: String(item.purchaseCost),
        purchaseDate: item.purchaseDate,
        supplier: item.supplier,
        assignedTo: item.assignedTo,
        condition: item.condition,
        status: item.status,
        warranty: item.warranty,
        notes: item.notes,
      });
    }
    setDetail(null);
    setShowForm(true);
  }

  async function saveInventory(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      const payload = {
        ...inventoryForm,
        id: editingId ?? undefined,
        kind: "inventory",
        name: inventoryForm.name.trim(),
        quantity: Math.max(0, Number(inventoryForm.quantity)),
        purchasePrice: Math.max(0, Number(inventoryForm.purchasePrice)),
      };
      const response = await fetch("/api/admin/resources", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Failed to save inventory item.");
      }
      await loadResources();
      setShowForm(false);
      setEditingId(null);
      toast.success(
        editingId ? "Inventory item updated" : "Inventory item added",
        `${payload.name} · ${payload.quantity} ${inventoryForm.unit}`
      );
    } catch (error) {
      toast.error(
        "Save failed",
        error instanceof Error ? error.message : "Failed to save inventory item."
      );
    }
  }

  async function saveAsset(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      const payload = {
        ...assetForm,
        id: editingId ?? undefined,
        kind: "asset",
        name: assetForm.name.trim(),
        purchaseCost: Math.max(0, Number(assetForm.purchaseCost)),
      };
      const response = await fetch("/api/admin/resources", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Failed to save asset.");
      }
      await loadResources();
      setShowForm(false);
      setEditingId(null);
      toast.success(
        editingId ? "Asset updated" : "Asset registered",
        `${payload.name} · ${money(payload.purchaseCost)}`
      );
    } catch (error) {
      toast.error(
        "Save failed",
        error instanceof Error ? error.message : "Failed to save asset."
      );
    }
  }

  async function removeItem(item: InventoryItem | AssetItem) {
    const ok = await confirmAction({
      title: `Delete ${item.name}?`,
      description:
        "This record will be permanently removed from the database register.",
      confirmLabel: "Delete record",
      tone: "danger",
    });
    if (!ok) return;

    try {
      const kind = isInventoryItem(item) ? "inventory" : "asset";
      const response = await fetch(
        `/api/admin/resources?kind=${kind}&id=${encodeURIComponent(item.id)}`,
        { method: "DELETE" }
      );
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error || "Failed to delete record.");
      }
      await loadResources();
      setDetail(null);
      toast.success("Record deleted", item.name);
    } catch (error) {
      toast.error(
        "Delete failed",
        error instanceof Error ? error.message : "Failed to delete record."
      );
    }
  }

  function switchTab(next: Tab) {
    setTab(next);
    setSearch("");
    setCategoryFilter("All");
    setStockFilter("all");
    setAssetStatusFilter("all");
    setShowForm(false);
    setDetail(null);
  }

  function clearFilters() {
    setSearch("");
    setCategoryFilter("All");
    setStockFilter("all");
    setAssetStatusFilter("all");
  }

  const hasActiveFilters =
    Boolean(search.trim()) ||
    categoryFilter !== "All" ||
    (tab === "inventory" && stockFilter !== "all") ||
    (tab === "assets" && assetStatusFilter !== "all");

  const tabs: TabOption<Tab>[] = [
    {
      id: "inventory",
      label: "Inventory",
      count: inventory.length,
      icon: <Package className="h-4 w-4" />,
    },
    {
      id: "assets",
      label: "Assets",
      count: assets.length,
      icon: <Building2 className="h-4 w-4" />,
    },
  ];

  const kpiItems: KpiItem[] =
    tab === "inventory"
      ? [
          {
            id: "inv-items",
            label: "Inventory items",
            value: inventory.length,
            hint: "Distinct stock records",
            icon: <Package className="h-4 w-4" />,
            tone: "accent",
          },
          {
            id: "inv-qty",
            label: "Total quantity",
            value: totalQuantity.toLocaleString("en-IN"),
            hint: "Units across all items",
            icon: <Layers className="h-4 w-4" />,
            tone: "default",
          },
          {
            id: "inv-val",
            label: "Inventory value",
            value: money(inventoryValue),
            hint: "Quantity × unit price",
            icon: <IndianRupee className="h-4 w-4" />,
            tone: "success",
          },
          {
            id: "inv-low",
            label: "Low stock items",
            value: lowStockCount,
            hint: "Quantity of 5 or less",
            icon: <AlertTriangle className="h-4 w-4" />,
            tone: lowStockCount > 0 ? "warning" : "default",
          },
        ]
      : [
          {
            id: "ast-total",
            label: "Total assets",
            value: assets.length,
            hint: "Registered fixed assets",
            icon: <Building2 className="h-4 w-4" />,
            tone: "accent",
          },
          {
            id: "ast-val",
            label: "Total asset value",
            value: money(assetValue),
            hint: "Combined purchase cost",
            icon: <IndianRupee className="h-4 w-4" />,
            tone: "success",
          },
          {
            id: "ast-avail",
            label: "Available assets",
            value: availableAssetsCount,
            hint: `${inUseAssetsCount} currently in use`,
            icon: <CheckCircle2 className="h-4 w-4" />,
            tone: "default",
          },
          {
            id: "ast-maint",
            label: "Under maintenance",
            value: maintenanceAssetsCount,
            hint: "Requires servicing or repair",
            icon: <Wrench className="h-4 w-4" />,
            tone: maintenanceAssetsCount > 0 ? "warning" : "default",
          },
        ];

  if (!ready) {
    return <AdminLoadingSkeleton variant="cards" />;
  }

  return (
    <AdminWorkspace>
      {/* Top Flush Toolbar */}
      <PageToolbar
        title="Resources & Assets"
        subtitle="Track consumable inventory stock and fixed institutional assets in one register"
        actions={
          <ActionButton
            variant="primary"
            onClick={openAdd}
            icon={<Plus className="h-4 w-4" />}
          >
            Add {tab === "inventory" ? "inventory item" : "asset"}
          </ActionButton>
        }
      />

      {/* Flush 4-Metric KPI Strip */}
      <KpiStrip items={kpiItems} columns={4} />

      {/* Animated 2-Tab Switcher */}
      <UnderlineTabs
        tabs={tabs}
        active={tab}
        layoutId="resources-assets-tabs"
        onChange={switchTab}
      />

      {/* Flush Filter Bar */}
      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={
          tab === "inventory"
            ? "Search item name, category, supplier, or location..."
            : "Search asset name, code, category, location, or assignee..."
        }
        filters={
          <>
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-[40px] rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3 text-[13px] text-[var(--sa-text)] outline-none transition-all focus:border-[var(--sa-accent)] focus:bg-[var(--sa-surface)] md:h-[36px]"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === "All" ? "All categories" : cat}
                </option>
              ))}
            </select>

            {tab === "inventory" ? (
              <SegmentedTabs
                layoutId="resources-stock-filter"
                value={stockFilter}
                onChange={setStockFilter}
                options={[
                  { id: "all", label: "All", count: inventory.length },
                  {
                    id: "in-stock",
                    label: "In stock",
                    count: inventory.length - lowStockCount,
                  },
                  {
                    id: "low-stock",
                    label: "Low stock",
                    count: lowStockCount,
                  },
                ]}
              />
            ) : (
              <SegmentedTabs
                layoutId="resources-asset-status-filter"
                value={assetStatusFilter}
                onChange={setAssetStatusFilter}
                options={[
                  { id: "all", label: "All", count: assets.length },
                  {
                    id: "Available",
                    label: "Available",
                    count: availableAssetsCount,
                  },
                  { id: "In Use", label: "In use", count: inUseAssetsCount },
                  {
                    id: "Maintenance",
                    label: "Maintenance",
                    count: maintenanceAssetsCount,
                  },
                ]}
              />
            )}

            {hasActiveFilters && (
              <ActionButton
                variant="ghost"
                onClick={clearFilters}
                icon={<X className="h-3.5 w-3.5" />}
              >
                Clear
              </ActionButton>
            )}
          </>
        }
        rightSlot={
          <span className="sa-num">
            {tab === "inventory"
              ? `${filteredInventory.length} of ${inventory.length} items`
              : `${filteredAssets.length} of ${assets.length} assets`}
          </span>
        }
      />

      {/* Tab Content */}
      <AdminTabPanel tabKey={tab} className="flex flex-1 flex-col bg-[var(--sa-surface)]">
        {/* ================================================================
            TAB 1: INVENTORY REGISTER
            ================================================================ */}
        {tab === "inventory" && (
          <>
            {filteredInventory.length === 0 ? (
              <EmptyState
                icon={<Package className="h-5 w-5" />}
                title="No inventory items found"
                description={
                  hasActiveFilters
                    ? "Try clearing your search or category filter."
                    : "Add your first consumable stock item to track quantities and valuation."
                }
                action={
                  hasActiveFilters ? (
                    <ActionButton variant="secondary" onClick={clearFilters}>
                      Clear filters
                    </ActionButton>
                  ) : (
                    <ActionButton
                      variant="primary"
                      onClick={openAdd}
                      icon={<Plus className="h-4 w-4" />}
                    >
                      Add inventory item
                    </ActionButton>
                  )
                }
              />
            ) : (
              <>
                {/* Desktop Full-Width Inventory Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/70 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--sa-text-muted)]">
                        <th className="px-5 py-3">Item</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Location &amp; Supplier</th>
                        <th className="px-4 py-3 text-right">Quantity</th>
                        <th className="px-4 py-3 text-right">Unit price</th>
                        <th className="px-4 py-3 text-right">Total value</th>
                        <th className="px-4 py-3">Stock status</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--sa-border)] text-[13.5px]">
                      {filteredInventory.map((item) => {
                        const isLow = item.quantity <= 5;
                        return (
                          <tr
                            key={item.id}
                            className="transition-colors hover:bg-[var(--sa-surface-hover)]"
                          >
                            <td className="px-5 py-3">
                              <button
                                type="button"
                                onClick={() => setDetail(item)}
                                className="border-0 bg-transparent p-0 text-left font-semibold text-[var(--sa-text)] hover:text-[var(--sa-accent)]"
                              >
                                {item.name}
                              </button>
                              <div className="text-[12px] text-[var(--sa-text-muted)]">
                                {item.condition}
                                {item.purchaseDate
                                  ? ` · Purchased ${item.purchaseDate}`
                                  : ""}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-[var(--sa-text-secondary)]">
                              {item.category}
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-[var(--sa-text)]">
                                {item.location || "Unspecified location"}
                              </div>
                              <div className="text-[12px] text-[var(--sa-text-muted)]">
                                {item.supplier || "No supplier"}
                              </div>
                            </td>
                            <td className="sa-num px-4 py-3 text-right font-semibold text-[var(--sa-text)]">
                              {item.quantity} {item.unit}
                            </td>
                            <td className="sa-num px-4 py-3 text-right text-[var(--sa-text-secondary)]">
                              {money(item.purchasePrice)}
                            </td>
                            <td className="sa-num px-4 py-3 text-right font-semibold text-[var(--sa-text)]">
                              {money(item.quantity * item.purchasePrice)}
                            </td>
                            <td className="px-4 py-3">
                              <StatusIndicator
                                label={isLow ? "Low Stock" : "In Stock"}
                                tone={isLow ? "warning" : "success"}
                              />
                            </td>
                            <td className="px-5 py-3">
                              <div className="flex items-center justify-end gap-1.5">
                                <ActionButton
                                  variant="secondary"
                                  onClick={() => setDetail(item)}
                                  icon={<Eye className="h-3.5 w-3.5" />}
                                  className="px-2.5 text-[12px]"
                                >
                                  Details
                                </ActionButton>
                                <button
                                  type="button"
                                  onClick={() => openEdit(item)}
                                  title="Edit item"
                                  aria-label={`Edit ${item.name}`}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeItem(item)}
                                  title="Delete item"
                                  aria-label={`Delete ${item.name}`}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)]"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Full-Bleed Inventory Cards */}
                <div className="divide-y divide-[var(--sa-border)] md:hidden">
                  {filteredInventory.map((item) => {
                    const isLow = item.quantity <= 5;
                    return (
                      <article key={item.id} className="space-y-3 px-4 py-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="truncate text-[14.5px] font-semibold text-[var(--sa-text)]">
                              {item.name}
                            </h3>
                            <p className="mt-0.5 truncate text-[12px] text-[var(--sa-text-muted)]">
                              {item.category} · {item.location || "No location"}{" "}
                              · {item.condition}
                            </p>
                          </div>
                          <StatusIndicator
                            label={isLow ? "Low Stock" : "In Stock"}
                            tone={isLow ? "warning" : "success"}
                          />
                        </div>

                        <div className="grid grid-cols-3 divide-x divide-[var(--sa-border)] rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/60">
                          <div className="px-2.5 py-2">
                            <div className="text-[11px] text-[var(--sa-text-muted)]">
                              Quantity
                            </div>
                            <div className="sa-num text-[13px] font-semibold text-[var(--sa-text)]">
                              {item.quantity} {item.unit}
                            </div>
                          </div>
                          <div className="px-2.5 py-2">
                            <div className="text-[11px] text-[var(--sa-text-muted)]">
                              Unit price
                            </div>
                            <div className="sa-num text-[13px] font-medium text-[var(--sa-text-secondary)]">
                              {money(item.purchasePrice)}
                            </div>
                          </div>
                          <div className="px-2.5 py-2">
                            <div className="text-[11px] text-[var(--sa-text-muted)]">
                              Total value
                            </div>
                            <div className="sa-num text-[13px] font-semibold text-[var(--sa-text)]">
                              {money(item.quantity * item.purchasePrice)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--sa-text-muted)]">
                          <span className="truncate">
                            {item.supplier || "No supplier"}
                          </span>
                          <span className="sa-num shrink-0">
                            {item.purchaseDate || "—"}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <ActionButton
                            variant="secondary"
                            onClick={() => setDetail(item)}
                            icon={<Eye className="h-4 w-4" />}
                            className="min-h-[44px] flex-1"
                          >
                            View details
                          </ActionButton>
                          <ActionButton
                            variant="secondary"
                            onClick={() => openEdit(item)}
                            aria-label={`Edit ${item.name}`}
                            className="min-h-[44px] min-w-[44px] px-0"
                          >
                            <Pencil className="h-4 w-4" />
                          </ActionButton>
                          <ActionButton
                            variant="secondary"
                            onClick={() => removeItem(item)}
                            aria-label={`Delete ${item.name}`}
                            className="min-h-[44px] min-w-[44px] px-0 text-[var(--sa-danger)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </ActionButton>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}

        {/* ================================================================
            TAB 2: FIXED ASSETS REGISTER
            ================================================================ */}
        {tab === "assets" && (
          <>
            {filteredAssets.length === 0 ? (
              <EmptyState
                icon={<Building2 className="h-5 w-5" />}
                title="No assets found"
                description={
                  hasActiveFilters
                    ? "Try clearing your search or status filter."
                    : "Register institutional computers, furniture, lab equipment, or vehicles here."
                }
                action={
                  hasActiveFilters ? (
                    <ActionButton variant="secondary" onClick={clearFilters}>
                      Clear filters
                    </ActionButton>
                  ) : (
                    <ActionButton
                      variant="primary"
                      onClick={openAdd}
                      icon={<Plus className="h-4 w-4" />}
                    >
                      Add asset
                    </ActionButton>
                  )
                }
              />
            ) : (
              <>
                {/* Desktop Full-Width Asset Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/70 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--sa-text-muted)]">
                        <th className="px-5 py-3">Asset</th>
                        <th className="px-4 py-3">Category</th>
                        <th className="px-4 py-3">Location &amp; Assignee</th>
                        <th className="px-4 py-3 text-right">Purchase cost</th>
                        <th className="px-4 py-3">Condition &amp; Warranty</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--sa-border)] text-[13.5px]">
                      {filteredAssets.map((item) => (
                        <tr
                          key={item.id}
                          className="transition-colors hover:bg-[var(--sa-surface-hover)]"
                        >
                          <td className="px-5 py-3">
                            <button
                              type="button"
                              onClick={() => setDetail(item)}
                              className="border-0 bg-transparent p-0 text-left font-semibold text-[var(--sa-text)] hover:text-[var(--sa-accent)]"
                            >
                              {item.name}
                            </button>
                            <div className="sa-num text-[11.5px] text-[var(--sa-text-muted)]">
                              {item.assetCode || "No asset ID"}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-[var(--sa-text-secondary)]">
                            {item.category}
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-[var(--sa-text)]">
                              {item.location || "Unspecified location"}
                            </div>
                            <div className="text-[12px] text-[var(--sa-text-muted)]">
                              {item.assignedTo || "Unassigned"}
                            </div>
                          </td>
                          <td className="sa-num px-4 py-3 text-right font-semibold text-[var(--sa-text)]">
                            {money(item.purchaseCost)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-[var(--sa-text)]">
                              {item.condition}
                            </div>
                            <div className="text-[12px] text-[var(--sa-text-muted)]">
                              {item.warranty
                                ? `Warranty: ${item.warranty}`
                                : item.purchaseDate || "—"}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <StatusIndicator
                              label={item.status}
                              tone={assetStatusTone(item.status)}
                            />
                          </td>
                          <td className="px-5 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <ActionButton
                                variant="secondary"
                                onClick={() => setDetail(item)}
                                icon={<Eye className="h-3.5 w-3.5" />}
                                className="px-2.5 text-[12px]"
                              >
                                Details
                              </ActionButton>
                              <button
                                type="button"
                                onClick={() => openEdit(item)}
                                title="Edit asset"
                                aria-label={`Edit ${item.name}`}
                                className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-surface-hover)] hover:text-[var(--sa-text)]"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeItem(item)}
                                title="Delete asset"
                                aria-label={`Delete ${item.name}`}
                                className="flex h-8 w-8 items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sa-text-muted)] transition-colors hover:bg-[var(--sa-danger-soft)] hover:text-[var(--sa-danger)]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Full-Bleed Asset Cards */}
                <div className="divide-y divide-[var(--sa-border)] md:hidden">
                  {filteredAssets.map((item) => (
                    <article key={item.id} className="space-y-3 px-4 py-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-[14.5px] font-semibold text-[var(--sa-text)]">
                            {item.name}
                          </h3>
                          <p className="mt-0.5 truncate text-[12px] text-[var(--sa-text-muted)]">
                            <span className="sa-num">
                              {item.assetCode || "No ID"}
                            </span>{" "}
                            · {item.category} · {item.location || "No location"}
                          </p>
                        </div>
                        <StatusIndicator
                          label={item.status}
                          tone={assetStatusTone(item.status)}
                        />
                      </div>

                      <div className="grid grid-cols-3 divide-x divide-[var(--sa-border)] rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/60">
                        <div className="px-2.5 py-2">
                          <div className="text-[11px] text-[var(--sa-text-muted)]">
                            Cost
                          </div>
                          <div className="sa-num text-[13px] font-semibold text-[var(--sa-text)]">
                            {money(item.purchaseCost)}
                          </div>
                        </div>
                        <div className="px-2.5 py-2">
                          <div className="text-[11px] text-[var(--sa-text-muted)]">
                            Condition
                          </div>
                          <div className="truncate text-[13px] font-medium text-[var(--sa-text)]">
                            {item.condition}
                          </div>
                        </div>
                        <div className="px-2.5 py-2">
                          <div className="text-[11px] text-[var(--sa-text-muted)]">
                            Assigned
                          </div>
                          <div className="truncate text-[13px] font-medium text-[var(--sa-text)]">
                            {item.assignedTo || "Unassigned"}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--sa-text-muted)]">
                        <span className="truncate">
                          {item.warranty
                            ? `Warranty: ${item.warranty}`
                            : item.supplier || "No supplier"}
                        </span>
                        <span className="sa-num shrink-0">
                          {item.purchaseDate || "—"}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <ActionButton
                          variant="secondary"
                          onClick={() => setDetail(item)}
                          icon={<Eye className="h-4 w-4" />}
                          className="min-h-[44px] flex-1"
                        >
                          View details
                        </ActionButton>
                        <ActionButton
                          variant="secondary"
                          onClick={() => openEdit(item)}
                          aria-label={`Edit ${item.name}`}
                          className="min-h-[44px] min-w-[44px] px-0"
                        >
                          <Pencil className="h-4 w-4" />
                        </ActionButton>
                        <ActionButton
                          variant="secondary"
                          onClick={() => removeItem(item)}
                          aria-label={`Delete ${item.name}`}
                          className="min-h-[44px] min-w-[44px] px-0 text-[var(--sa-danger)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </ActionButton>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </AdminTabPanel>

      {/* ==================================================================
          SHEET 1: ADD / EDIT INVENTORY OR ASSET
          ================================================================== */}
      <AdaptiveSheet
        open={showForm}
        onClose={() => setShowForm(false)}
        title={`${editingId ? "Edit" : "Add"} ${
          tab === "inventory" ? "inventory item" : "asset"
        }`}
        subtitle={
          tab === "inventory"
            ? "Record consumable stock quantity, pricing, and storage location"
            : "Register a fixed asset with code, assignee, condition, and warranty"
        }
        footer={
          <div className="flex items-center justify-end gap-2">
            <ActionButton
              type="button"
              variant="secondary"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </ActionButton>
            <ActionButton
              type="submit"
              form="resources-record-form"
              variant="primary"
            >
              Save {tab === "inventory" ? "inventory" : "asset"}
            </ActionButton>
          </div>
        }
      >
        {tab === "inventory" ? (
          <form
            id="resources-record-form"
            onSubmit={saveInventory}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className={LABEL_CLASS}>Item name *</label>
                <input
                  required
                  className={INPUT_CLASS}
                  value={inventoryForm.name}
                  onChange={(e) =>
                    setInventoryForm({ ...inventoryForm, name: e.target.value })
                  }
                  placeholder="e.g. A4 Paper Ream"
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Category *</label>
                <select
                  className={INPUT_CLASS}
                  value={inventoryForm.category}
                  onChange={(e) =>
                    setInventoryForm({
                      ...inventoryForm,
                      category: e.target.value,
                    })
                  }
                >
                  {INVENTORY_CATEGORIES.map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL_CLASS}>Quantity *</label>
                <input
                  required
                  min="0"
                  type="number"
                  className={`${INPUT_CLASS} sa-num`}
                  value={inventoryForm.quantity}
                  onChange={(e) =>
                    setInventoryForm({
                      ...inventoryForm,
                      quantity: e.target.value,
                    })
                  }
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Unit</label>
                <select
                  className={INPUT_CLASS}
                  value={inventoryForm.unit}
                  onChange={(e) =>
                    setInventoryForm({ ...inventoryForm, unit: e.target.value })
                  }
                >
                  {INVENTORY_UNITS.map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL_CLASS}>Purchase price (₹) *</label>
                <input
                  required
                  min="0"
                  type="number"
                  className={`${INPUT_CLASS} sa-num`}
                  value={inventoryForm.purchasePrice}
                  onChange={(e) =>
                    setInventoryForm({
                      ...inventoryForm,
                      purchasePrice: e.target.value,
                    })
                  }
                  placeholder="0"
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Supplier</label>
                <input
                  className={INPUT_CLASS}
                  value={inventoryForm.supplier}
                  onChange={(e) =>
                    setInventoryForm({
                      ...inventoryForm,
                      supplier: e.target.value,
                    })
                  }
                  placeholder="Supplier / vendor name"
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Purchase date</label>
                <input
                  type="date"
                  className={`${INPUT_CLASS} sa-num`}
                  value={inventoryForm.purchaseDate}
                  onChange={(e) =>
                    setInventoryForm({
                      ...inventoryForm,
                      purchaseDate: e.target.value,
                    })
                  }
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Condition</label>
                <select
                  className={INPUT_CLASS}
                  value={inventoryForm.condition}
                  onChange={(e) =>
                    setInventoryForm({
                      ...inventoryForm,
                      condition: e.target.value,
                    })
                  }
                >
                  {CONDITIONS.map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={LABEL_CLASS}>Storage location</label>
                <input
                  className={INPUT_CLASS}
                  value={inventoryForm.location}
                  onChange={(e) =>
                    setInventoryForm({
                      ...inventoryForm,
                      location: e.target.value,
                    })
                  }
                  placeholder="e.g. Store Room 1"
                />
              </div>
            </div>

            <div>
              <label className={LABEL_CLASS}>Additional notes</label>
              <textarea
                rows={3}
                className={TEXTAREA_CLASS}
                value={inventoryForm.notes}
                onChange={(e) =>
                  setInventoryForm({ ...inventoryForm, notes: e.target.value })
                }
                placeholder="Any additional information..."
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)] px-3.5 py-2.5 text-[13px]">
              <span className="text-[var(--sa-text-muted)]">
                Calculated stock value
              </span>
              <strong className="sa-num text-[14.5px] text-[var(--sa-text)]">
                {money(
                  Math.max(0, Number(inventoryForm.quantity) || 0) *
                    Math.max(0, Number(inventoryForm.purchasePrice) || 0)
                )}
              </strong>
            </div>
          </form>
        ) : (
          <form
            id="resources-record-form"
            onSubmit={saveAsset}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className={LABEL_CLASS}>Asset name *</label>
                <input
                  required
                  className={INPUT_CLASS}
                  value={assetForm.name}
                  onChange={(e) =>
                    setAssetForm({ ...assetForm, name: e.target.value })
                  }
                  placeholder="e.g. Dell Desktop Computer"
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Asset ID / Code</label>
                <input
                  className={`${INPUT_CLASS} sa-num`}
                  value={assetForm.assetCode}
                  onChange={(e) =>
                    setAssetForm({ ...assetForm, assetCode: e.target.value })
                  }
                  placeholder="e.g. SA-IT-001"
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Category *</label>
                <select
                  className={INPUT_CLASS}
                  value={assetForm.category}
                  onChange={(e) =>
                    setAssetForm({ ...assetForm, category: e.target.value })
                  }
                >
                  {ASSET_CATEGORIES.map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL_CLASS}>Location</label>
                <input
                  className={INPUT_CLASS}
                  value={assetForm.location}
                  onChange={(e) =>
                    setAssetForm({ ...assetForm, location: e.target.value })
                  }
                  placeholder="e.g. Computer Lab"
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Purchase cost (₹) *</label>
                <input
                  required
                  min="0"
                  type="number"
                  className={`${INPUT_CLASS} sa-num`}
                  value={assetForm.purchaseCost}
                  onChange={(e) =>
                    setAssetForm({ ...assetForm, purchaseCost: e.target.value })
                  }
                  placeholder="0"
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Purchase date</label>
                <input
                  type="date"
                  className={`${INPUT_CLASS} sa-num`}
                  value={assetForm.purchaseDate}
                  onChange={(e) =>
                    setAssetForm({ ...assetForm, purchaseDate: e.target.value })
                  }
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Supplier</label>
                <input
                  className={INPUT_CLASS}
                  value={assetForm.supplier}
                  onChange={(e) =>
                    setAssetForm({ ...assetForm, supplier: e.target.value })
                  }
                  placeholder="Supplier / vendor name"
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Assigned to</label>
                <input
                  className={INPUT_CLASS}
                  value={assetForm.assignedTo}
                  onChange={(e) =>
                    setAssetForm({ ...assetForm, assignedTo: e.target.value })
                  }
                  placeholder="Staff / department"
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Condition</label>
                <select
                  className={INPUT_CLASS}
                  value={assetForm.condition}
                  onChange={(e) =>
                    setAssetForm({ ...assetForm, condition: e.target.value })
                  }
                >
                  {CONDITIONS.map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL_CLASS}>Asset status</label>
                <select
                  className={INPUT_CLASS}
                  value={assetForm.status}
                  onChange={(e) =>
                    setAssetForm({ ...assetForm, status: e.target.value })
                  }
                >
                  {ASSET_STATUSES.map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={LABEL_CLASS}>Warranty / Expiry</label>
                <input
                  className={INPUT_CLASS}
                  value={assetForm.warranty}
                  onChange={(e) =>
                    setAssetForm({ ...assetForm, warranty: e.target.value })
                  }
                  placeholder="e.g. 2 years / 2027-06-30"
                />
              </div>
            </div>

            <div>
              <label className={LABEL_CLASS}>Additional notes</label>
              <textarea
                rows={3}
                className={TEXTAREA_CLASS}
                value={assetForm.notes}
                onChange={(e) =>
                  setAssetForm({ ...assetForm, notes: e.target.value })
                }
                placeholder="Serial number, specifications, remarks..."
              />
            </div>
          </form>
        )}
      </AdaptiveSheet>

      {/* ==================================================================
          SHEET 2: RECORD INSPECTOR DRAWER
          ================================================================== */}
      <AdaptiveSheet
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.name || "Record details"}
        subtitle={
          detail
            ? isInventoryItem(detail)
              ? `Inventory · ${detail.category}`
              : `Fixed Asset · ${detail.assetCode || detail.category}`
            : undefined
        }
        footer={
          detail && (
            <div className="flex items-center justify-between gap-2">
              <ActionButton
                variant="secondary"
                onClick={() => removeItem(detail)}
                icon={<Trash2 className="h-3.5 w-3.5" />}
                className="text-[var(--sa-danger)]"
              >
                Delete
              </ActionButton>
              <div className="flex items-center gap-2">
                <ActionButton
                  variant="secondary"
                  onClick={() => setDetail(null)}
                >
                  Close
                </ActionButton>
                <ActionButton
                  variant="primary"
                  onClick={() => openEdit(detail)}
                  icon={<Pencil className="h-3.5 w-3.5" />}
                >
                  Edit record
                </ActionButton>
              </div>
            </div>
          )
        }
      >
        {detail &&
          (isInventoryItem(detail) ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/60 p-4">
                <div>
                  <div className="text-[11.5px] text-[var(--sa-text-muted)]">
                    Total stock valuation
                  </div>
                  <div className="sa-num mt-0.5 text-[22px] font-bold text-[var(--sa-text)]">
                    {money(detail.quantity * detail.purchasePrice)}
                  </div>
                </div>
                <StatusIndicator
                  label={detail.quantity <= 5 ? "Low Stock" : "In Stock"}
                  tone={detail.quantity <= 5 ? "warning" : "success"}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <DetailTile
                  icon={<Tag className="h-4 w-4" />}
                  label="Category"
                  value={detail.category}
                />
                <DetailTile
                  icon={<Layers className="h-4 w-4" />}
                  label="Quantity"
                  value={`${detail.quantity} ${detail.unit}`}
                  mono
                />
                <DetailTile
                  icon={<IndianRupee className="h-4 w-4" />}
                  label="Unit price"
                  value={money(detail.purchasePrice)}
                  mono
                />
                <DetailTile
                  icon={<ShieldCheck className="h-4 w-4" />}
                  label="Condition"
                  value={detail.condition}
                />
                <DetailTile
                  icon={<MapPin className="h-4 w-4" />}
                  label="Storage location"
                  value={detail.location}
                />
                <DetailTile
                  icon={<Calendar className="h-4 w-4" />}
                  label="Purchase date"
                  value={detail.purchaseDate}
                  mono
                />
                <DetailTile
                  icon={<Building2 className="h-4 w-4" />}
                  label="Supplier"
                  value={detail.supplier}
                  wide
                />
              </div>

              {detail.notes && (
                <div className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/40 p-3.5">
                  <div className="mb-1 text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                    Additional notes
                  </div>
                  <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--sa-text)]">
                    {detail.notes}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/60 p-4">
                <div>
                  <div className="text-[11.5px] text-[var(--sa-text-muted)]">
                    Purchase cost
                  </div>
                  <div className="sa-num mt-0.5 text-[22px] font-bold text-[var(--sa-text)]">
                    {money(detail.purchaseCost)}
                  </div>
                </div>
                <StatusIndicator
                  label={detail.status}
                  tone={assetStatusTone(detail.status)}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <DetailTile
                  icon={<Tag className="h-4 w-4" />}
                  label="Asset ID / Code"
                  value={detail.assetCode}
                  mono
                />
                <DetailTile
                  icon={<Building2 className="h-4 w-4" />}
                  label="Category"
                  value={detail.category}
                />
                <DetailTile
                  icon={<MapPin className="h-4 w-4" />}
                  label="Location"
                  value={detail.location}
                />
                <DetailTile
                  icon={<UserCheck className="h-4 w-4" />}
                  label="Assigned to"
                  value={detail.assignedTo}
                />
                <DetailTile
                  icon={<ShieldCheck className="h-4 w-4" />}
                  label="Condition"
                  value={detail.condition}
                />
                <DetailTile
                  icon={<Calendar className="h-4 w-4" />}
                  label="Purchase date"
                  value={detail.purchaseDate}
                  mono
                />
                <DetailTile
                  icon={<Building2 className="h-4 w-4" />}
                  label="Supplier"
                  value={detail.supplier}
                />
                <DetailTile
                  icon={<Wrench className="h-4 w-4" />}
                  label="Warranty / Expiry"
                  value={detail.warranty}
                />
              </div>

              {detail.notes && (
                <div className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/40 p-3.5">
                  <div className="mb-1 text-[11.5px] font-medium text-[var(--sa-text-muted)]">
                    Additional notes
                  </div>
                  <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--sa-text)]">
                    {detail.notes}
                  </p>
                </div>
              )}
            </div>
          ))}
      </AdaptiveSheet>
    </AdminWorkspace>
  );
}

function DetailTile({
  icon,
  label,
  value,
  mono = false,
  wide = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  mono?: boolean;
  wide?: boolean;
}) {
  return (
    <div
      className={`flex items-start gap-2.5 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-surface-subtle)]/40 px-3 py-2.5 ${
        wide ? "sm:col-span-2" : ""
      }`}
    >
      <span className="mt-0.5 shrink-0 text-[var(--sa-text-muted)]">
        {icon}
      </span>
      <div className="min-w-0">
        <div className="text-[11px] text-[var(--sa-text-muted)]">{label}</div>
        <div
          className={`mt-0.5 break-words text-[13px] font-medium text-[var(--sa-text)] ${
            mono ? "sa-num" : ""
          }`}
        >
          {value || "—"}
        </div>
      </div>
    </div>
  );
}
