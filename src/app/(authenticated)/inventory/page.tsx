'use client';

import React, { useState, useMemo } from 'react';
import { useInventoryStore, useProcurementStore, useClinicStore, useAuthStore } from '@/store';
import { useSyncInventory, useSyncProcurement } from '@/hooks/data';
import PurchaseOrdersTab, { PreFillPOData } from './components/PurchaseOrdersTab';
import SuppliersTab from './components/SuppliersTab';
import LowStockPOModal from './components/LowStockPOModal';
import {
  Boxes,
  Plus,
  Minus,
  Search,
  Filter,
  History,
  AlertTriangle,
  AlertOctagon,
  Calendar,
  CheckCircle2,
  Trash2,
  Edit2,
  PackagePlus,
  Sparkles,
  X,
  Save,
  ArrowDownRight,
  ArrowUpRight,
  RefreshCw,
  Phone,
  ShieldCheck,
  Tag,
  Clock,
  Layers,
  ClipboardList,
  ArrowUpDown,
  MapPin,
  ShoppingCart,
  Building2
} from 'lucide-react';
import {
  InventoryItem,
  InventoryBatch,
  InventoryMovement,
  InventoryCategory,
  InventoryMovementType
} from '@/types';

const CATEGORIES: InventoryCategory[] = [
  'Anesthetics',
  'Composites & Bonding',
  'PPE & Sterilization',
  'Endodontics',
  'Surgical & Implants',
  'Impression & Lab',
  'General'
];

const CATEGORY_STYLES: Record<string, { bg: string; color: string; border: string }> = {
  'Anesthetics': { bg: '#e0f2fe', color: '#0369a1', border: '#bae6fd' },
  'Composites & Bonding': { bg: '#eef2ff', color: '#4338ca', border: '#c7d2fe' },
  'PPE & Sterilization': { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' },
  'Endodontics': { bg: '#fef3c7', color: '#b45309', border: '#fde68a' },
  'Surgical & Implants': { bg: '#fff1f2', color: '#be123c', border: '#fecdd3' },
  'Impression & Lab': { bg: '#faf5ff', color: '#7e22ce', border: '#e9d5ff' },
  'General': { bg: '#f1f5f9', color: '#334155', border: '#cbd5e1' }
};

const STARTER_PRESETS: {
  name: string;
  category: InventoryCategory;
  unit: string;
  minThreshold: number;
  initialStock: number;
  defaultBatchNumber: string;
  expiryMonths: number;
  location?: string;
}[] = [
  {
    name: 'Lignox 2% Adrenaline (1:80000) Carpules',
    category: 'Anesthetics',
    unit: 'Carpules',
    minThreshold: 20,
    initialStock: 50,
    defaultBatchNumber: 'LIG-2026A',
    expiryMonths: 18,
    location: 'Operatory 1 • Drawer 1'
  },
  {
    name: '3M Filtek Z250 Universal Composite A2',
    category: 'Composites & Bonding',
    unit: 'Syringes',
    minThreshold: 2,
    initialStock: 5,
    defaultBatchNumber: 'FLT-8812',
    expiryMonths: 24,
    location: 'Cabinet A • Shelf 2'
  },
  {
    name: '3M Single Bond Universal Adhesive',
    category: 'Composites & Bonding',
    unit: 'Bottles (5ml)',
    minThreshold: 1,
    initialStock: 3,
    defaultBatchNumber: 'SBU-4401',
    expiryMonths: 20,
    location: 'Cabinet A • Shelf 1'
  },
  {
    name: '37% Phosphoric Acid Etchant Gel',
    category: 'Composites & Bonding',
    unit: 'Syringes',
    minThreshold: 2,
    initialStock: 6,
    defaultBatchNumber: 'ETC-1029',
    expiryMonths: 18,
    location: 'Cabinet A • Shelf 1'
  },
  {
    name: 'Latex Dental Examination Gloves (Medium)',
    category: 'PPE & Sterilization',
    unit: 'Boxes (100 pcs)',
    minThreshold: 3,
    initialStock: 10,
    defaultBatchNumber: 'GLV-26M',
    expiryMonths: 36,
    location: 'Sterilization Bay'
  },
  {
    name: '3-Ply Surgical Medical Masks',
    category: 'PPE & Sterilization',
    unit: 'Boxes (50 pcs)',
    minThreshold: 2,
    initialStock: 8,
    defaultBatchNumber: 'MSK-7710',
    expiryMonths: 36,
    location: 'Sterilization Bay'
  },
  {
    name: 'AH Plus Root Canal Sealer',
    category: 'Endodontics',
    unit: 'Tube Sets',
    minThreshold: 1,
    initialStock: 3,
    defaultBatchNumber: 'AHP-9921',
    expiryMonths: 24,
    location: 'Endo Cart • Drawer 3'
  },
  {
    name: 'Sterile Cotton Gauze Swabs (2x2 inch)',
    category: 'PPE & Sterilization',
    unit: 'Packs (100 pcs)',
    minThreshold: 5,
    initialStock: 15,
    defaultBatchNumber: 'GAU-3012',
    expiryMonths: 48,
    location: 'Cabinet B • Shelf 2'
  }
];

export default function InventoryPage() {
  const activeClinicId = useClinicStore((s) => s.activeClinicId);
  const activeClinic = useClinicStore((s) => s.activeClinic);
  const isReadOnly = useClinicStore((s) => s.isReadOnly);

  // Scoped Real-time Listeners
  useSyncInventory(activeClinicId, { syncBatches: true, syncMovements: true });
  useSyncProcurement(activeClinicId);

  const items = useInventoryStore((s) => s.items);
  const batches = useInventoryStore((s) => s.batches);
  const movements = useInventoryStore((s) => s.movements);
  const suppliers = useProcurementStore((s) => s.suppliers);
  const purchaseOrders = useProcurementStore((s) => s.purchaseOrders);
  const procurementError = useProcurementStore((s) => s.error);

  // Page Tab & Procurement Orchestration
  const [activeTab, setActiveTab] = useState<'stock' | 'purchase_orders' | 'suppliers'>('stock');
  const [preFillPO, setPreFillPO] = useState<PreFillPOData | null>(null);
  const [lowStockModalOpen, setLowStockModalOpen] = useState(false);

  const openPOCount = useMemo(
    () => purchaseOrders.filter((p) => p.status === 'draft' || p.status === 'ordered' || p.status === 'shipped').length,
    [purchaseOrders]
  );

  const handleTriggerPO = (data: PreFillPOData) => {
    setPreFillPO(data);
    setActiveTab('purchase_orders');
  };

  const addItem = useInventoryStore((s) => s.addItem);
  const updateItem = useInventoryStore((s) => s.updateItem);
  const deleteItem = useInventoryStore((s) => s.deleteItem);
  const restockItem = useInventoryStore((s) => s.restockItem);
  const consumeStockFEFO = useInventoryStore((s) => s.consumeStockFEFO);
  const adjustStock = useInventoryStore((s) => s.adjustStock);
  const importStarterPresets = useInventoryStore((s) => s.importStarterPresets);

  // Filter, Sort & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | InventoryCategory>('all');
  const [locationFilter, setLocationFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_stock' | 'low_stock' | 'out_of_stock' | 'expiring'>('all');
  const [sortBy, setSortBy] = useState<'name' | 'stock_asc' | 'stock_desc' | 'expiry_soonest'>('name');

  // Modal states
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);

  // Form Fields for Add / Edit
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState<InventoryCategory>('Anesthetics');
  const [formUnit, setFormUnit] = useState('Boxes');
  const [formMinThreshold, setFormMinThreshold] = useState(5);
  const [formLocation, setFormLocation] = useState('');
  const [formSupplierName, setFormSupplierName] = useState('');
  const [formSupplierPhone, setFormSupplierPhone] = useState('');
  // Initial batch fields
  const [formInitialQty, setFormInitialQty] = useState(10);
  const [formBatchNumber, setFormBatchNumber] = useState('');
  const [formExpiryDate, setFormExpiryDate] = useState(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 2);
    return d.toISOString().split('T')[0];
  });
  const [formCostPerUnit, setFormCostPerUnit] = useState<number | ''>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Restock Modal state
  const [restockModalItem, setRestockModalItem] = useState<InventoryItem | null>(null);
  const [restockQty, setRestockQty] = useState(10);
  const [restockBatchNum, setRestockBatchNum] = useState('');
  const [restockExpiry, setRestockExpiry] = useState(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 2);
    return d.toISOString().split('T')[0];
  });
  const [restockCost, setRestockCost] = useState<number | ''>('');
  const [restockSupplier, setRestockSupplier] = useState('');
  const [restockNotes, setRestockNotes] = useState('');

  // Stock Adjustment / Audit Modal state
  const [adjustModalItem, setAdjustModalItem] = useState<InventoryItem | null>(null);
  const [adjustReason, setAdjustReason] = useState<InventoryMovementType>('adjustment');
  const [adjustNewStock, setAdjustNewStock] = useState<number>(0);
  const [adjustNotes, setAdjustNotes] = useState<string>('');

  // Movement Ledger Drawer / Modal
  const [movementItem, setMovementItem] = useState<InventoryItem | null>(null);
  const [movementFilter, setMovementFilter] = useState<'all' | InventoryMovementType>('all');

  // Preset Import Modal
  const [presetModalOpen, setPresetModalOpen] = useState(false);
  const [customizedPresets, setCustomizedPresets] = useState(STARTER_PRESETS);

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const thirtyDaysAheadStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  }, []);

  // Unique Storage Locations
  const uniqueLocations = useMemo(() => {
    const locs = new Set<string>();
    items.forEach((item) => {
      if (item.location && item.location.trim()) {
        locs.add(item.location.trim());
      }
    });
    return Array.from(locs).sort();
  }, [items]);

  // Filtered & Sorted Items
  const filteredItems = useMemo(() => {
    const res = items.filter((item) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.location?.toLowerCase().includes(q) ||
          item.supplierName?.toLowerCase().includes(q);
        if (!match) return false;
      }

      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }

      if (locationFilter !== 'all' && item.location !== locationFilter) {
        return false;
      }

      const isOut = item.currentStock === 0;
      const isLow = item.currentStock > 0 && item.currentStock <= item.minThreshold;
      const isExpiring = item.earliestExpiryDate && item.earliestExpiryDate <= thirtyDaysAheadStr;

      if (statusFilter === 'out_of_stock' && !isOut) return false;
      if (statusFilter === 'low_stock' && !isLow) return false;
      if (statusFilter === 'in_stock' && (isOut || isLow)) return false;
      if (statusFilter === 'expiring' && !isExpiring) return false;

      return true;
    });

    return res.sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'stock_asc') {
        return a.currentStock - b.currentStock;
      }
      if (sortBy === 'stock_desc') {
        return b.currentStock - a.currentStock;
      }
      if (sortBy === 'expiry_soonest') {
        const dateA = a.earliestExpiryDate || '9999-99-99';
        const dateB = b.earliestExpiryDate || '9999-99-99';
        return dateA.localeCompare(dateB);
      }
      return 0;
    });
  }, [items, searchQuery, categoryFilter, locationFilter, statusFilter, sortBy, thirtyDaysAheadStr]);

  // Derived KPI Stats
  const stats = useMemo(() => {
    const totalItems = items.length;
    const lowStock = items.filter((i) => i.currentStock > 0 && i.currentStock <= i.minThreshold).length;
    const outOfStock = items.filter((i) => i.currentStock === 0).length;
    const nearExpiry = items.filter((i) => i.earliestExpiryDate && i.earliestExpiryDate <= thirtyDaysAheadStr).length;
    return { totalItems, lowStock, outOfStock, nearExpiry };
  }, [items, thirtyDaysAheadStr]);

  // Open Add Modal
  const openAddModal = () => {
    setEditingItemId(null);
    setFormName('');
    setFormCategory('Anesthetics');
    setFormUnit('Boxes');
    setFormMinThreshold(5);
    setFormLocation('');
    setFormSupplierName('');
    setFormSupplierPhone('');
    setFormInitialQty(10);
    setFormBatchNumber(`LOT-${Date.now().toString().slice(-4)}`);
    const d = new Date();
    d.setFullYear(d.getFullYear() + 2);
    setFormExpiryDate(d.toISOString().split('T')[0]);
    setFormCostPerUnit('');
    setAddModalOpen(true);
  };

  // Open Edit Modal
  const openEditModal = (item: InventoryItem) => {
    setEditingItemId(item.id);
    setFormName(item.name);
    setFormCategory(item.category);
    setFormUnit(item.unit);
    setFormMinThreshold(item.minThreshold);
    setFormLocation(item.location || '');
    setFormSupplierName(item.supplierName || '');
    setFormSupplierPhone(item.supplierPhone || '');
    setAddModalOpen(true);
  };

  // Save Item
  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      alert('Please enter consumable name.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingItemId) {
        await updateItem(editingItemId, {
          name: formName.trim(),
          category: formCategory,
          unit: formUnit.trim(),
          minThreshold: Number(formMinThreshold) || 1,
          location: formLocation.trim() || undefined,
          supplierName: formSupplierName.trim() || undefined,
          supplierPhone: formSupplierPhone.trim() || undefined,
        });
      } else {
        await addItem(
          {
            name: formName.trim(),
            category: formCategory,
            unit: formUnit.trim(),
            minThreshold: Number(formMinThreshold) || 1,
            location: formLocation.trim() || undefined,
            supplierName: formSupplierName.trim() || undefined,
            supplierPhone: formSupplierPhone.trim() || undefined,
          },
          formInitialQty > 0
            ? {
                batchNumber: formBatchNumber.trim(),
                quantity: Number(formInitialQty),
                expiryDate: formExpiryDate,
                costPerUnit: formCostPerUnit ? Number(formCostPerUnit) : undefined,
                supplierName: formSupplierName.trim() || undefined,
              }
            : undefined
        );
      }
      setAddModalOpen(false);
    } catch (err) {
      console.error('Failed to save inventory item:', err);
      alert('Failed to save consumable item.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Quick Minus (FEFO Consumption)
  const handleQuickMinus = async (item: InventoryItem) => {
    if (item.currentStock <= 0) {
      alert(`${item.name} is completely out of stock.`);
      return;
    }
    await consumeStockFEFO(item.id, 1, 'Quick clinical deduction');
  };

  // Open Restock Modal
  const openRestockModal = (item: InventoryItem) => {
    setRestockModalItem(item);
    setRestockQty(10);
    setRestockBatchNum(`LOT-${Date.now().toString().slice(-4)}`);
    const d = new Date();
    d.setFullYear(d.getFullYear() + 2);
    setRestockExpiry(d.toISOString().split('T')[0]);
    setRestockCost('');
    setRestockSupplier(item.supplierName || '');
    setRestockNotes('');
  };

  // Submit Restock
  const handleSaveRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockModalItem) return;
    if (restockQty <= 0) {
      alert('Quantity must be greater than 0.');
      return;
    }

    setIsSubmitting(true);
    try {
      await restockItem(restockModalItem.id, {
        batchNumber: restockBatchNum,
        quantity: Number(restockQty),
        expiryDate: restockExpiry,
        costPerUnit: restockCost ? Number(restockCost) : undefined,
        supplierName: restockSupplier.trim() || undefined,
        notes: restockNotes.trim() || 'Restock batch intake',
      });
      setRestockModalItem(null);
    } catch (err) {
      console.error('Failed to restock:', err);
      alert('Failed to record restock.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Adjust / Audit Modal
  const openAdjustModal = (item: InventoryItem) => {
    setAdjustModalItem(item);
    setAdjustReason('adjustment');
    setAdjustNewStock(item.currentStock);
    setAdjustNotes('');
  };

  // Submit Stock Adjustment / Write-off
  const handleSaveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustModalItem) return;
    if (adjustNewStock < 0) {
      alert('Stock cannot be negative.');
      return;
    }

    setIsSubmitting(true);
    try {
      const ok = await adjustStock(
        adjustModalItem.id,
        Number(adjustNewStock),
        adjustReason,
        adjustNotes.trim() || `Manual ${adjustReason} adjustment`
      );
      if (ok) {
        setAdjustModalItem(null);
      } else {
        alert('Failed to update stock adjustment.');
      }
    } catch (err) {
      console.error('Failed to adjust stock:', err);
      alert('Error updating stock adjustment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Confirm Import Starter Presets
  const handleConfirmPresets = async () => {
    setIsSubmitting(true);
    try {
      const now = new Date();
      const payload = customizedPresets.map((p) => {
        const d = new Date(now);
        d.setMonth(d.getMonth() + p.expiryMonths);
        return {
          name: p.name,
          category: p.category,
          unit: p.unit,
          minThreshold: p.minThreshold,
          initialStock: p.initialStock,
          defaultBatchNumber: p.defaultBatchNumber,
          expiryDate: d.toISOString().split('T')[0],
          location: p.location,
        };
      });

      const res = await importStarterPresets(payload);
      alert(`Import complete! Added ${res.added} new consumables (${res.skipped} existing items were safely skipped).`);
      setPresetModalOpen(false);
    } catch (err) {
      console.error('Preset import error:', err);
      alert('Error during preset import.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ padding: '0.25rem 0.5rem' }}>
      {/* ── Executive Header ── */}
      <div
        style={{
          marginBottom: '1.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '1.25rem'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontSize: '0.7rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: '#0284c7',
                background: '#e0f2fe',
                padding: '0.2rem 0.65rem',
                borderRadius: '2rem'
              }}
            >
              <Boxes size={12} /> Clinic Supply & Consumables
            </span>
            <span style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>•</span>
            <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>
              {activeClinic?.name || 'SmileSync Dental'}
            </span>
          </div>

          <h1
            style={{
              fontSize: '2rem',
              fontWeight: 900,
              letterSpacing: '-0.03em',
              margin: '0 0 0.35rem 0',
              color: '#0f172a'
            }}
          >
            Inventory & Procurement
          </h1>
          <p style={{ fontSize: '0.88rem', color: '#64748b', margin: 0, fontWeight: 500 }}>
            {activeTab === 'stock'
              ? 'FEFO batch tracking, low-stock threshold warnings, and atomic clinical consumption logs.'
              : activeTab === 'purchase_orders'
                ? 'Create purchase orders, track supplier dispatches, and auto-restock batches upon delivery.'
                : 'Manage dental vendors, priced catalogs, and compare rates across suppliers.'}
          </p>
        </div>

        {/* Header Action Buttons */}
        {activeTab === 'stock' && (
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
            {stats.lowStock + stats.outOfStock > 0 && (
              <button
                type="button"
                onClick={() => setLowStockModalOpen(true)}
                disabled={isReadOnly}
                className="btn"
                style={{
                  background: '#fffbeb',
                  border: '1px solid #fcd34d',
                  color: '#b45309',
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem'
                }}
              >
                <ShoppingCart size={16} /> Order Low Stock ({stats.lowStock + stats.outOfStock})
              </button>
            )}

            <button
              onClick={() => {
                setCustomizedPresets(STARTER_PRESETS);
                setPresetModalOpen(true);
              }}
              className="btn btn-secondary"
            >
              <Sparkles size={17} /> Dental Presets
            </button>

            <button
              className="btn btn-primary"
              onClick={openAddModal}
            >
              <Plus size={18} /> Add Consumable
            </button>
          </div>
        )}
      </div>

      {/* ── Segmented Tab Switcher ── */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          padding: '0.3rem',
          background: '#f1f5f9',
          borderRadius: '1.25rem',
          gap: '0.25rem',
          marginBottom: '1.5rem',
          border: '1px solid #e2e8f0',
          maxWidth: '100%',
          overflowX: 'auto'
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab('stock')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.55rem 1.15rem',
            borderRadius: '1rem',
            border: 'none',
            fontSize: '0.85rem',
            fontWeight: activeTab === 'stock' ? 800 : 600,
            background: activeTab === 'stock' ? '#ffffff' : 'transparent',
            color: activeTab === 'stock' ? '#0f172a' : '#64748b',
            boxShadow: activeTab === 'stock' ? '0 2px 8px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)' : 'none',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
            whiteSpace: 'nowrap'
          }}
        >
          <Boxes size={16} style={{ color: activeTab === 'stock' ? 'var(--primary, #0284c7)' : '#94a3b8' }} />
          <span>Stock & Batches</span>
          {stats.lowStock + stats.outOfStock > 0 && (
            <span style={{ fontSize: '0.7rem', fontWeight: 800, background: '#fef3c7', color: '#d97706', padding: '1px 7px', borderRadius: '999px' }}>
              {stats.lowStock + stats.outOfStock}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('purchase_orders')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.55rem 1.15rem',
            borderRadius: '1rem',
            border: 'none',
            fontSize: '0.85rem',
            fontWeight: activeTab === 'purchase_orders' ? 800 : 600,
            background: activeTab === 'purchase_orders' ? '#ffffff' : 'transparent',
            color: activeTab === 'purchase_orders' ? '#0f172a' : '#64748b',
            boxShadow: activeTab === 'purchase_orders' ? '0 2px 8px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)' : 'none',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
            whiteSpace: 'nowrap'
          }}
        >
          <ShoppingCart size={16} style={{ color: activeTab === 'purchase_orders' ? 'var(--primary, #0284c7)' : '#94a3b8' }} />
          <span>Purchase Orders</span>
          {openPOCount > 0 && (
            <span style={{ fontSize: '0.7rem', fontWeight: 800, background: 'rgba(var(--primary-rgb, 2, 132, 199), 0.12)', color: 'var(--primary, #0284c7)', padding: '1px 7px', borderRadius: '999px' }}>
              {openPOCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('suppliers')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.55rem 1.15rem',
            borderRadius: '1rem',
            border: 'none',
            fontSize: '0.85rem',
            fontWeight: activeTab === 'suppliers' ? 800 : 600,
            background: activeTab === 'suppliers' ? '#ffffff' : 'transparent',
            color: activeTab === 'suppliers' ? '#0f172a' : '#64748b',
            boxShadow: activeTab === 'suppliers' ? '0 2px 8px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)' : 'none',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
            whiteSpace: 'nowrap'
          }}
        >
          <Building2 size={16} style={{ color: activeTab === 'suppliers' ? 'var(--primary, #0284c7)' : '#94a3b8' }} />
          <span>Suppliers & Catalog</span>
          {suppliers.length > 0 && (
            <span style={{ fontSize: '0.7rem', fontWeight: 800, background: '#f1f5f9', color: '#475569', padding: '1px 7px', borderRadius: '999px' }}>
              {suppliers.length}
            </span>
          )}
        </button>
      </div>

      {procurementError && (activeTab === 'purchase_orders' || activeTab === 'suppliers') && (
        <div
          style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '14px',
            padding: '0.9rem 1.15rem',
            marginBottom: '1.15rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            color: '#991b1b',
            fontSize: '0.84rem',
            fontWeight: 600,
          }}
        >
          <AlertTriangle size={18} color="#dc2626" style={{ flexShrink: 0 }} />
          <div>
            <strong>Firebase Rules Deployment Required:</strong> {procurementError}
          </div>
        </div>
      )}

      {activeTab === 'purchase_orders' && (
        <PurchaseOrdersTab
          preFillPO={preFillPO}
          onClearPreFill={() => setPreFillPO(null)}
          onOpenLowStockWizard={() => setLowStockModalOpen(true)}
        />
      )}

      {activeTab === 'suppliers' && (
        <SuppliersTab onCreatePOFromSupplier={handleTriggerPO} />
      )}

      {activeTab === 'stock' && (
        <>

      {/* ── KPI Metric Cards ── */}
      <div className="grid grid-4 gap-4 mb-6">
        {/* Total Catalog */}
        <div
          style={{
            background: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '1.25rem 1.35rem',
            boxShadow: '0 1px 3px rgba(0,0,0,0.03), 0 4px 12px rgba(0,0,0,0.02)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative',
            overflow: 'hidden',
            minHeight: '128px'
          }}
        >
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: 'var(--primary, #0284c7)' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#64748b' }}>
                Total Catalog
              </span>
              <div style={{ fontSize: '2.1rem', fontWeight: 900, color: '#0f172a', lineHeight: 1.1, marginTop: '0.35rem', letterSpacing: '-0.02em' }}>
                {stats.totalItems}
              </div>
            </div>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: 'rgba(2, 132, 199, 0.08)',
                color: '#0284c7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Boxes size={22} strokeWidth={2.2} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.65rem', fontSize: '0.76rem', color: '#64748b', fontWeight: 600 }}>
            <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', background: '#0284c7' }} />
            Active clinic supplies
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div
          style={{
            background: stats.lowStock > 0 ? '#fffbeb' : '#ffffff',
            borderRadius: '16px',
            border: `1px solid ${stats.lowStock > 0 ? '#fde68a' : '#e2e8f0'}`,
            padding: '1.25rem 1.35rem',
            boxShadow: '0 1px 3px rgba(0,0,0,0.03), 0 4px 12px rgba(0,0,0,0.02)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative',
            overflow: 'hidden',
            minHeight: '128px'
          }}
        >
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: stats.lowStock > 0 ? '#f59e0b' : '#e2e8f0' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: stats.lowStock > 0 ? '#b45309' : '#64748b' }}>
                Low Stock Alerts
              </span>
              <div style={{ fontSize: '2.1rem', fontWeight: 900, color: stats.lowStock > 0 ? '#d97706' : '#0f172a', lineHeight: 1.1, marginTop: '0.35rem', letterSpacing: '-0.02em' }}>
                {stats.lowStock}
              </div>
            </div>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: stats.lowStock > 0 ? '#fef3c7' : '#f1f5f9',
                color: stats.lowStock > 0 ? '#d97706' : '#64748b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <AlertTriangle size={22} strokeWidth={2.2} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.65rem', fontSize: '0.76rem', color: stats.lowStock > 0 ? '#b45309' : '#64748b', fontWeight: 600 }}>
            <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', background: stats.lowStock > 0 ? '#f59e0b' : '#10b981' }} />
            {stats.lowStock > 0 ? 'Below safety threshold' : 'All items at healthy stock'}
          </div>
        </div>

        {/* Out of Stock */}
        <div
          style={{
            background: stats.outOfStock > 0 ? '#fff1f2' : '#ffffff',
            borderRadius: '16px',
            border: `1px solid ${stats.outOfStock > 0 ? '#fecdd3' : '#e2e8f0'}`,
            padding: '1.25rem 1.35rem',
            boxShadow: '0 1px 3px rgba(0,0,0,0.03), 0 4px 12px rgba(0,0,0,0.02)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative',
            overflow: 'hidden',
            minHeight: '128px'
          }}
        >
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: stats.outOfStock > 0 ? '#ef4444' : '#e2e8f0' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: stats.outOfStock > 0 ? '#be123c' : '#64748b' }}>
                Out of Stock
              </span>
              <div style={{ fontSize: '2.1rem', fontWeight: 900, color: stats.outOfStock > 0 ? '#e11d48' : '#0f172a', lineHeight: 1.1, marginTop: '0.35rem', letterSpacing: '-0.02em' }}>
                {stats.outOfStock}
              </div>
            </div>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: stats.outOfStock > 0 ? '#ffe4e6' : '#f1f5f9',
                color: stats.outOfStock > 0 ? '#e11d48' : '#64748b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <AlertOctagon size={22} strokeWidth={2.2} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.65rem', fontSize: '0.76rem', color: stats.outOfStock > 0 ? '#e11d48' : '#64748b', fontWeight: 600 }}>
            <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', background: stats.outOfStock > 0 ? '#ef4444' : '#10b981' }} />
            {stats.outOfStock > 0 ? 'Requires immediate reorder' : 'Zero inventory stockouts'}
          </div>
        </div>

        {/* Near Expiry */}
        <div
          style={{
            background: stats.nearExpiry > 0 ? '#fff7ed' : '#ffffff',
            borderRadius: '16px',
            border: `1px solid ${stats.nearExpiry > 0 ? '#fed7aa' : '#e2e8f0'}`,
            padding: '1.25rem 1.35rem',
            boxShadow: '0 1px 3px rgba(0,0,0,0.03), 0 4px 12px rgba(0,0,0,0.02)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative',
            overflow: 'hidden',
            minHeight: '128px'
          }}
        >
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: stats.nearExpiry > 0 ? '#ea580c' : '#e2e8f0' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: stats.nearExpiry > 0 ? '#c2410c' : '#64748b' }}>
                Near Expiry (&lt;30d)
              </span>
              <div style={{ fontSize: '2.1rem', fontWeight: 900, color: stats.nearExpiry > 0 ? '#ea580c' : '#0f172a', lineHeight: 1.1, marginTop: '0.35rem', letterSpacing: '-0.02em' }}>
                {stats.nearExpiry}
              </div>
            </div>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: stats.nearExpiry > 0 ? '#ffedd5' : '#f1f5f9',
                color: stats.nearExpiry > 0 ? '#ea580c' : '#64748b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Clock size={22} strokeWidth={2.2} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.65rem', fontSize: '0.76rem', color: stats.nearExpiry > 0 ? '#ea580c' : '#64748b', fontWeight: 600 }}>
            <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', background: stats.nearExpiry > 0 ? '#ea580c' : '#10b981' }} />
            {stats.nearExpiry > 0 ? 'Prioritize for FEFO use' : 'All batches fully fresh'}
          </div>
        </div>
      </div>

      {/* ── Search & Filter Ribbon ── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          marginBottom: '1.25rem',
          flexWrap: 'wrap'
        }}
      >
        <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '380px' }}>
          <Search size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input
            className="form-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search consumable name, category, location, supplier..."
            style={{ padding: '0 0.9rem 0 2.4rem', height: '42px', borderRadius: 'var(--radius-lg)', fontSize: '0.86rem' }}
          />
        </div>

        {/* Category Filter */}
        <select
          className="filter-select"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as any)}
          style={{ width: 'auto', minWidth: '170px' }}
        >
          <option value="all">All Categories ({CATEGORIES.length})</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        {/* Storage Location Filter */}
        {uniqueLocations.length > 0 && (
          <select
            className="filter-select"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            style={{ width: 'auto', minWidth: '165px' }}
          >
            <option value="all">📍 All Locations ({uniqueLocations.length})</option>
            {uniqueLocations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        )}

        {/* Stock Status Pills */}
        <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
          {[
            { id: 'all', label: 'All Stock' },
            { id: 'low_stock', label: '🟡 Low Stock' },
            { id: 'out_of_stock', label: '🔴 Out of Stock' },
            { id: 'expiring', label: '⚠️ Near Expiry' }
          ].map((pill) => (
            <button
              key={pill.id}
              onClick={() => setStatusFilter(pill.id as any)}
              style={{
                padding: '0.45rem 0.8rem',
                borderRadius: 'var(--radius-lg)',
                border: '1px solid',
                borderColor: statusFilter === pill.id ? 'var(--primary, #0284c7)' : '#e2e8f0',
                background: statusFilter === pill.id ? 'rgba(14, 165, 233, 0.08)' : '#ffffff',
                color: statusFilter === pill.id ? 'var(--primary, #0369a1)' : '#64748b',
                fontWeight: 600,
                fontSize: '0.8rem',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {/* Sort Dropdown */}
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <ArrowUpDown size={14} color="#64748b" />
          <select
            className="filter-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            style={{ width: 'auto' }}
          >
            <option value="name">Sort: Name (A-Z)</option>
            <option value="stock_asc">Sort: Stock (Low to High)</option>
            <option value="stock_desc">Sort: Stock (High to Low)</option>
            <option value="expiry_soonest">Sort: Expiry (Soonest first)</option>
          </select>
        </div>
      </div>

      {/* ── Consumables Cards Grid ── */}
      {filteredItems.length === 0 ? (
        <div
          style={{
            background: '#ffffff',
            borderRadius: '20px',
            border: '1.5px dashed #e2e8f0',
            padding: '4rem 2rem',
            textAlign: 'center'
          }}
        >
          <div
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '20px',
              background: '#f0f9ff',
              color: '#0284c7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1rem'
            }}
          >
            <Boxes size={32} />
          </div>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.5rem' }}>
            No Consumables Found
          </h3>
          <p style={{ fontSize: '0.88rem', color: '#64748b', maxWidth: '420px', margin: '0 auto 1.5rem' }}>
            Start tracking your clinic supplies with FEFO batch expiration or load standard dental presets.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem' }}>
            <button
              onClick={() => setPresetModalOpen(true)}
              className="btn btn-secondary"
            >
              <Sparkles size={16} /> Load Dental Presets
            </button>
            <button
              onClick={openAddModal}
              className="btn btn-primary"
            >
              <Plus size={16} /> Add Consumable
            </button>
          </div>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))',
            gap: '1rem'
          }}
        >
          {filteredItems.map((item) => {
            const isOut = item.currentStock === 0;
            const isLow = item.currentStock > 0 && item.currentStock <= item.minThreshold;
            const isNearExpiry =
              item.earliestExpiryDate && item.earliestExpiryDate <= thirtyDaysAheadStr;

            const statusBadge = isOut
              ? { label: 'Out of Stock', bg: '#fee2e2', color: '#dc2626', dot: '#ef4444' }
              : isLow
              ? { label: 'Low Stock', bg: '#fef3c7', color: '#b45309', dot: '#f59e0b' }
              : { label: 'In Stock', bg: '#dcfce7', color: '#16a34a', dot: '#10b981' };

            const catStyle = CATEGORY_STYLES[item.category] || { bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' };
            const itemBatches = batches.filter((b) => b.itemId === item.id && b.quantityRemaining > 0);
            const stockRatio = item.minThreshold > 0 ? Math.min(100, Math.round((item.currentStock / (item.minThreshold * 2)) * 100)) : 100;
            const healthColor = isOut ? '#ef4444' : isLow ? '#f59e0b' : '#10b981';

            return (
              <div
                key={item.id}
                style={{
                  background: '#ffffff',
                  borderRadius: '16px',
                  border: `1px solid ${isOut ? '#fecdd3' : isLow ? '#fde68a' : '#e2e8f0'}`,
                  padding: '1.2rem',
                  boxShadow: '0 2px 10px rgba(0,0,0,0.03)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.8rem',
                  position: 'relative',
                  transition: 'transform 0.15s ease, box-shadow 0.15s ease'
                }}
              >
                {/* Header: Category Pill & Live Status Badge */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: catStyle.color,
                      background: catStyle.bg,
                      border: `1px solid ${catStyle.border}`,
                      padding: '2px 9px',
                      borderRadius: '12px'
                    }}
                  >
                    {item.category}
                  </span>

                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      background: statusBadge.bg,
                      color: statusBadge.color,
                      padding: '2px 8px',
                      borderRadius: '12px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: statusBadge.dot }} />
                    {statusBadge.label}
                  </span>
                </div>

                {/* Name & Unit Specs */}
                <div>
                  <h4
                    style={{
                      margin: 0,
                      fontSize: '1rem',
                      fontWeight: 800,
                      color: '#0f172a',
                      lineHeight: 1.35,
                      minHeight: '2.6rem',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden'
                    }}
                    title={item.name}
                  >
                    {item.name}
                  </h4>
                  <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '0.2rem', fontWeight: 600, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
                    <span>{item.unit}</span>
                    <span style={{ color: '#cbd5e1' }}>•</span>
                    <span>Alert below {item.minThreshold}</span>
                    {item.location && (
                      <>
                        <span style={{ color: '#cbd5e1' }}>•</span>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                            color: '#0369a1',
                            background: '#f0f9ff',
                            padding: '1px 6px',
                            borderRadius: '6px',
                            border: '1px solid #bae6fd',
                            fontWeight: 600,
                            fontSize: '0.72rem'
                          }}
                          title={`Storage Location: ${item.location}`}
                        >
                          <MapPin size={11} /> {item.location}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Stock Level & Quick Consumption / Restock */}
                <div
                  style={{
                    background: isOut ? '#fff1f2' : isLow ? '#fffbeb' : '#f8fafc',
                    borderRadius: '12px',
                    padding: '0.8rem 0.95rem',
                    border: `1px solid ${isOut ? '#fecdd3' : isLow ? '#fde68a' : '#f1f5f9'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.55rem'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <span style={{ fontSize: '0.66rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        In Stock
                      </span>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.35rem' }}>
                        <span
                          style={{
                            fontSize: '1.9rem',
                            fontWeight: 900,
                            color: isOut ? '#e11d48' : isLow ? '#d97706' : '#0f172a',
                            lineHeight: 1,
                            letterSpacing: '-0.02em'
                          }}
                        >
                          {item.currentStock}
                        </span>
                        <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#64748b' }}>
                          {item.unit}
                        </span>
                      </div>
                    </div>

                    {/* Action Buttons: Minus 1 + Restock */}
                    <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                      <button
                        onClick={() => handleQuickMinus(item)}
                        disabled={isReadOnly || item.currentStock <= 0}
                        title="Quick 1-Click Consumption (FEFO)"
                        style={{
                          width: '34px',
                          height: '34px',
                          borderRadius: '8px',
                          border: '1px solid #e2e8f0',
                          background: '#ffffff',
                          color: '#dc2626',
                          cursor: item.currentStock > 0 ? 'pointer' : 'not-allowed',
                          opacity: item.currentStock > 0 ? 1 : 0.4,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <Minus size={15} strokeWidth={2.5} />
                      </button>

                      <button
                        onClick={() => openRestockModal(item)}
                        disabled={isReadOnly}
                        title="Intake new restock batch"
                        style={{
                          padding: '0.45rem 0.8rem',
                          borderRadius: '8px',
                          border: 'none',
                          background: 'var(--primary, #0284c7)',
                          color: '#ffffff',
                          fontWeight: 700,
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          boxShadow: '0 2px 6px rgba(2, 132, 199, 0.25)',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <Plus size={14} strokeWidth={2.5} /> Restock
                      </button>
                    </div>
                  </div>

                  {/* Stock Health Mini Bar */}
                  <div style={{ width: '100%', height: '4px', background: 'rgba(0,0,0,0.06)', borderRadius: '999px', overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${isOut ? 0 : Math.max(8, stockRatio)}%`,
                        background: healthColor,
                        borderRadius: '999px',
                        transition: 'width 0.3s ease'
                      }}
                    />
                  </div>
                </div>

                {/* Batch & Earliest Expiry Context Box */}
                <div
                  style={{
                    background: '#f8fafc',
                    borderRadius: '10px',
                    border: '1px solid #f1f5f9',
                    padding: '0.55rem 0.75rem',
                    fontSize: '0.74rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.25rem'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#64748b' }}>
                    <span>Batches: <strong style={{ color: '#334155' }}>{itemBatches.length}</strong></span>
                    {item.supplierName && (
                      <span style={{ color: '#0284c7', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '140px' }} title={item.supplierName}>
                        {item.supplierName}
                      </span>
                    )}
                  </div>

                  {item.earliestExpiryDate ? (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', color: isNearExpiry ? '#ea580c' : '#64748b', fontWeight: isNearExpiry ? 700 : 500 }}>
                        <Clock size={12} /> Expiry: {item.earliestExpiryDate}
                      </span>
                      {isNearExpiry && (
                        <span style={{ fontSize: '0.64rem', fontWeight: 800, color: '#c2410c', background: '#ffedd5', padding: '1px 5px', borderRadius: '4px' }}>
                          &lt;30d FEFO
                        </span>
                      )}
                    </div>
                  ) : (
                    <div style={{ color: '#94a3b8', fontSize: '0.72rem' }}>No batch expiry recorded</div>
                  )}
                </div>

                {/* Card Action Footer */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '0.4rem',
                    borderTop: '1px solid #f1f5f9'
                  }}
                >
                  <button
                    onClick={() => setMovementItem(item)}
                    style={{
                      background: '#f0f9ff',
                      border: '1px solid rgba(2, 132, 199, 0.15)',
                      padding: '0.35rem 0.65rem',
                      borderRadius: '8px',
                      color: '#0284c7',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      transition: 'all 0.15s ease'
                    }}
                    title="Inspect stock intake & deduction ledger"
                  >
                    <History size={13} /> Movement Log
                  </button>

                  <div style={{ display: 'flex', gap: '0.3rem', alignItems: 'center' }}>
                    <button
                      onClick={() => openAdjustModal(item)}
                      disabled={isReadOnly}
                      style={{
                        padding: '0.35rem 0.6rem',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                        background: '#ffffff',
                        color: '#475569',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.25rem'
                      }}
                      title="Manual stock count audit or write-off"
                    >
                      <ClipboardList size={13} /> Adjust
                    </button>
                    <button
                      onClick={() => openEditModal(item)}
                      style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                        background: '#ffffff',
                        color: '#64748b',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                      title="Edit product details"
                    >
                      <Edit2 size={13} />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Delete ${item.name} and its batch history?`)) {
                          deleteItem(item.id);
                        }
                      }}
                      style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '8px',
                        border: '1px solid #fee2e2',
                        background: '#fff1f2',
                        color: '#dc2626',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                      title="Delete product"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* ── Low Stock → Purchase Order Wizard ── */}
      <LowStockPOModal
        open={lowStockModalOpen}
        onClose={() => setLowStockModalOpen(false)}
        onGeneratePO={handleTriggerPO}
      />

      {/* ── Add / Edit Item Modal ── */}
      {addModalOpen && (
        <div
          onClick={() => setAddModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(10px)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#ffffff',
              borderRadius: '22px',
              width: '100%',
              maxWidth: '560px',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 25px 60px rgba(0,0,0,0.25)',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <Boxes size={20} color="#0284c7" />
                <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.15rem' }}>
                  {editingItemId ? 'Edit Consumable Item' : 'Add New Supply / Consumable'}
                </h3>
              </div>
              <button onClick={() => setAddModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveItem} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label className="form-label">Consumable Product Name *</label>
                <input
                  className="form-input"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Lignox 2% Adrenaline, Composite Syringe A2"
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label className="form-label">Category *</label>
                  <select
                    className="form-input"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as any)}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="form-label">Unit of Measure *</label>
                  <input
                    className="form-input"
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    placeholder="e.g. Carpules, Boxes, Syringes"
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label className="form-label">Low Stock Threshold *</label>
                  <input
                    type="number"
                    min="1"
                    className="form-input"
                    value={formMinThreshold}
                    onChange={(e) => setFormMinThreshold(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  />
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Alert triggers when stock drops to or below this</span>
                </div>
                <div>
                  <label className="form-label">Supplier Contact</label>
                  <input
                    className="form-input"
                    value={formSupplierName}
                    onChange={(e) => setFormSupplierName(e.target.value)}
                    placeholder="e.g. Metro Dental Supplies"
                  />
                </div>
              </div>

              <div>
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <MapPin size={13} color="#0284c7" /> Storage Bin / Operatory Location
                </label>
                <input
                  className="form-input"
                  value={formLocation}
                  onChange={(e) => setFormLocation(e.target.value)}
                  placeholder="e.g. Cabinet B • Drawer 2, Operatory 1 Shelf, Cold Storage"
                />
                {/* 1-Click Clinical Quick Suggestions */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.45rem', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 600 }}>Quick tags:</span>
                  {[
                    'Cabinet A',
                    'Cabinet B',
                    'Drawer 1',
                    'Drawer 2',
                    'Operatory 1',
                    'Sterilization Bay',
                    'Cold Storage / Fridge'
                  ].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        if (!formLocation) {
                          setFormLocation(chip);
                        } else if (!formLocation.includes(chip)) {
                          setFormLocation(`${formLocation} • ${chip}`);
                        }
                      }}
                      style={{
                        padding: '2px 8px',
                        borderRadius: '6px',
                        border: '1px solid #e2e8f0',
                        background: '#f8fafc',
                        color: '#475569',
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      + {chip}
                    </button>
                  ))}
                  {formLocation && (
                    <button
                      type="button"
                      onClick={() => setFormLocation('')}
                      style={{
                        padding: '2px 6px',
                        borderRadius: '6px',
                        border: 'none',
                        background: 'transparent',
                        color: '#dc2626',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Initial Batch Intake (Only for brand new item) */}
              {!editingItemId && (
                <div style={{ border: '1px solid #e2e8f0', borderRadius: '14px', padding: '1rem', background: '#f8fafc' }}>
                  <div style={{ fontWeight: 800, fontSize: '0.85rem', color: '#1e293b', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <PackagePlus size={16} color="#0284c7" /> Initial Batch Intake
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: '0.75rem' }}>
                    <div>
                      <label className="form-label">Opening Qty</label>
                      <input
                        type="number"
                        min="0"
                        className="form-input"
                        value={formInitialQty}
                        onChange={(e) => setFormInitialQty(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      />
                    </div>
                    <div>
                      <label className="form-label">Batch/Lot #</label>
                      <input
                        className="form-input"
                        value={formBatchNumber}
                        onChange={(e) => setFormBatchNumber(e.target.value)}
                        placeholder="LOT-102"
                      />
                    </div>
                    <div>
                      <label className="form-label">Expiry Date</label>
                      <input
                        type="date"
                        className="form-input"
                        value={formExpiryDate}
                        onChange={(e) => setFormExpiryDate(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button type="button" className="btn" onClick={() => setAddModalOpen(false)}>
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isReadOnly}
                  className="btn btn-primary"
                  style={{ fontWeight: 800 }}
                >
                  {isSubmitting ? 'Saving...' : editingItemId ? 'Update Item' : 'Save Consumable'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Restock Batch Modal ── */}
      {restockModalItem && (
        <div
          onClick={() => setRestockModalItem(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(10px)',
            zIndex: 1150,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#ffffff',
              borderRadius: '22px',
              width: '100%',
              maxWidth: '520px',
              boxShadow: '0 25px 60px rgba(0,0,0,0.25)',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <PackagePlus size={20} color="#0284c7" />
                <div>
                  <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.1rem' }}>Restock Consumable</h3>
                  <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>
                    {restockModalItem.name}
                  </p>
                </div>
              </div>
              <button onClick={() => setRestockModalItem(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveRestock} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: '0.75rem' }}>
                <div>
                  <label className="form-label">Quantity Received ({restockModalItem.unit}) *</label>
                  <input
                    type="number"
                    min="1"
                    className="form-input"
                    value={restockQty}
                    onChange={(e) => setRestockQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    required
                  />
                </div>
                <div>
                  <label className="form-label">Lot / Batch # *</label>
                  <input
                    className="form-input"
                    value={restockBatchNum}
                    onChange={(e) => setRestockBatchNum(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label className="form-label">Batch Expiration Date *</label>
                  <input
                    type="date"
                    className="form-input"
                    value={restockExpiry}
                    onChange={(e) => setRestockExpiry(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="form-label">Cost per {restockModalItem.unit} (₹)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={restockCost}
                    onChange={(e) => setRestockCost(e.target.value === '' ? '' : Number(e.target.value))}
                    placeholder="e.g. 450"
                  />
                </div>
              </div>

              <div>
                <label className="form-label">Supplier / Distributor</label>
                <input
                  className="form-input"
                  value={restockSupplier}
                  onChange={(e) => setRestockSupplier(e.target.value)}
                  placeholder="Supplier name"
                />
              </div>

              <div>
                <label className="form-label">Intake Notes</label>
                <input
                  className="form-input"
                  value={restockNotes}
                  onChange={(e) => setRestockNotes(e.target.value)}
                  placeholder="e.g. Invoice #9021 from Metro Dental"
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button type="button" className="btn" onClick={() => setRestockModalItem(null)}>
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isReadOnly}
                  className="btn btn-primary"
                  style={{ fontWeight: 800 }}
                >
                  {isSubmitting ? 'Logging...' : 'Confirm Restock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Movement History Drawer ── */}
      {movementItem && (
        <div
          onClick={() => setMovementItem(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(10px)',
            zIndex: 1200,
            display: 'flex',
            justifyContent: 'flex-end'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#ffffff',
              width: '100%',
              maxWidth: '540px',
              height: '100vh',
              overflowY: 'auto',
              boxShadow: '-10px 0 40px rgba(0,0,0,0.15)',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            {/* Drawer Header */}
            <div style={{ padding: '1.5rem', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#0284c7', textTransform: 'uppercase' }}>
                  Movement Audit Ledger
                </div>
                <h3 style={{ margin: '0.2rem 0 0', fontWeight: 900, fontSize: '1.25rem', color: '#0f172a' }}>
                  {movementItem.name}
                </h3>
              </div>
              <button onClick={() => setMovementItem(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                <X size={20} />
              </button>
            </div>

            {/* Active Batches Section */}
            <div style={{ padding: '1.25rem 1.5rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
              <div style={{ fontWeight: 800, fontSize: '0.82rem', color: '#1e293b', marginBottom: '0.65rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Layers size={14} color="#0284c7" /> Active Batches (FEFO Expiry Order)
              </div>
              {batches.filter((b) => b.itemId === movementItem.id).length === 0 ? (
                <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>No recorded batches for this item.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  {batches
                    .filter((b) => b.itemId === movementItem.id)
                    .map((b) => {
                      const isExpired = b.expiryDate < todayStr;
                      const isSoon = !isExpired && b.expiryDate <= thirtyDaysAheadStr;
                      return (
                        <div
                          key={b.id}
                          style={{
                            background: '#ffffff',
                            borderRadius: '10px',
                            border: `1px solid ${isExpired ? '#fecdd3' : isSoon ? '#fed7aa' : '#e2e8f0'}`,
                            padding: '0.6rem 0.85rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: '0.78rem'
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                              <strong style={{ color: '#0f172a' }}>{b.batchNumber}</strong>
                              {isExpired ? (
                                <span style={{ fontSize: '0.65rem', fontWeight: 800, color: '#dc2626', background: '#fee2e2', padding: '1px 6px', borderRadius: '4px' }}>
                                  EXPIRED
                                </span>
                              ) : isSoon ? (
                                <span style={{ fontSize: '0.65rem', fontWeight: 800, color: '#ea580c', background: '#ffedd5', padding: '1px 6px', borderRadius: '4px' }}>
                                  EXPIRING SOON
                                </span>
                              ) : (
                                <span style={{ fontSize: '0.65rem', fontWeight: 800, color: '#16a34a', background: '#dcfce7', padding: '1px 6px', borderRadius: '4px' }}>
                                  VALID
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                              Expiry: <strong>{b.expiryDate}</strong>
                              {b.costPerUnit ? ` • ₹${b.costPerUnit}/${movementItem.unit}` : ''}
                              {b.supplierName ? ` • ${b.supplierName}` : ''}
                            </div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <span style={{ fontWeight: 900, color: '#0f172a', fontSize: '0.9rem' }}>
                              {b.quantityRemaining}
                            </span>
                            <span style={{ color: '#94a3b8', fontSize: '0.72rem' }}> / {b.quantityReceived}</span>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            {/* Movements List with Filter */}
            <div style={{ padding: '1.5rem', flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ fontWeight: 800, fontSize: '0.85rem', color: '#1e293b' }}>
                  Historical Stock Transactions
                </div>
                {/* Movement Filter Chips */}
                <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                  {(['all', 'restock', 'consumption', 'adjustment', 'damaged', 'expired'] as const).map((mf) => (
                    <button
                      key={mf}
                      onClick={() => setMovementFilter(mf)}
                      style={{
                        padding: '0.2rem 0.5rem',
                        borderRadius: '6px',
                        border: '1px solid',
                        borderColor: movementFilter === mf ? '#0284c7' : '#e2e8f0',
                        background: movementFilter === mf ? '#f0f9ff' : '#ffffff',
                        color: movementFilter === mf ? '#0369a1' : '#64748b',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        textTransform: 'capitalize'
                      }}
                    >
                      {mf}
                    </button>
                  ))}
                </div>
              </div>

              {movements.filter((m) => m.itemId === movementItem.id && (movementFilter === 'all' || m.type === movementFilter)).length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#94a3b8', fontSize: '0.85rem' }}>
                  No stock transactions matching filter.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {movements
                    .filter((m) => m.itemId === movementItem.id && (movementFilter === 'all' || m.type === movementFilter))
                    .map((m) => {
                      const isPositive = m.quantity > 0;
                      return (
                        <div
                          key={m.id}
                          style={{
                            padding: '0.85rem 1rem',
                            borderRadius: '12px',
                            border: '1px solid #f1f5f9',
                            background: '#ffffff',
                            boxShadow: '0 1px 4px rgba(0,0,0,0.02)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <div
                              style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '8px',
                                background: isPositive ? '#ecfdf5' : '#fef2f2',
                                color: isPositive ? '#047857' : '#b91c1c',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                              }}
                            >
                              {isPositive ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                            </div>
                            <div>
                              <div style={{ fontWeight: 800, fontSize: '0.85rem', color: '#0f172a', textTransform: 'capitalize' }}>
                                {m.type} {m.notes ? `(${m.notes})` : ''}
                              </div>
                              <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                                {m.createdAt.slice(0, 16).replace('T', ' ')} • By {m.createdBy}
                              </div>
                            </div>
                          </div>

                          <div style={{ textAlign: 'right' }}>
                            <div
                              style={{
                                fontWeight: 900,
                                fontSize: '0.95rem',
                                color: isPositive ? '#059669' : '#dc2626'
                              }}
                            >
                              {isPositive ? `+${m.quantity}` : m.quantity} {movementItem.unit}
                            </div>
                            <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                              Balance: {m.newStock}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Stock Adjustment / Audit Modal ── */}
      {adjustModalItem && (
        <div
          onClick={() => setAdjustModalItem(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(10px)',
            zIndex: 1160,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#ffffff',
              borderRadius: '22px',
              width: '100%',
              maxWidth: '500px',
              boxShadow: '0 25px 60px rgba(0,0,0,0.25)',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <ClipboardList size={20} color="#0284c7" />
                <div>
                  <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.1rem' }}>Stock Count & Audit Adjustment</h3>
                  <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>
                    {adjustModalItem.name}
                  </p>
                </div>
              </div>
              <button onClick={() => setAdjustModalItem(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveAdjustment} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ background: '#f8fafc', padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 600 }}>System Recorded Balance</span>
                <span style={{ fontSize: '1.1rem', fontWeight: 900, color: '#0f172a' }}>{adjustModalItem.currentStock} {adjustModalItem.unit}</span>
              </div>

              <div>
                <label className="form-label">Adjustment Reason *</label>
                <select
                  className="form-input"
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value as any)}
                  required
                >
                  <option value="adjustment">Physical Inventory Count Correction</option>
                  <option value="damaged">Damaged / Broken / Dropped Item</option>
                  <option value="expired">Expired Stock Disposal</option>
                  <option value="consumption">Clinical Usage Manual Deduction</option>
                </select>
              </div>

              <div>
                <label className="form-label">New Actual Physical Stock ({adjustModalItem.unit}) *</label>
                <input
                  type="number"
                  min="0"
                  className="form-input"
                  value={adjustNewStock}
                  onChange={(e) => setAdjustNewStock(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  required
                  style={{ fontSize: '1.1rem', fontWeight: 800 }}
                />
                <div style={{ fontSize: '0.75rem', marginTop: '0.3rem', color: adjustNewStock - adjustModalItem.currentStock >= 0 ? '#059669' : '#dc2626', fontWeight: 700 }}>
                  Stock Net Change: {adjustNewStock - adjustModalItem.currentStock >= 0 ? `+${adjustNewStock - adjustModalItem.currentStock}` : adjustNewStock - adjustModalItem.currentStock} {adjustModalItem.unit}
                </div>
              </div>

              <div>
                <label className="form-label">Audit Notes & Clinical Explanation *</label>
                <input
                  className="form-input"
                  value={adjustNotes}
                  onChange={(e) => setAdjustNotes(e.target.value)}
                  placeholder="e.g. Discarded 2 cracked vials during operatory setup"
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button type="button" className="btn" onClick={() => setAdjustModalItem(null)}>
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isReadOnly}
                  className="btn btn-primary"
                  style={{ fontWeight: 800 }}
                >
                  {isSubmitting ? 'Recording...' : 'Save Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Starter Presets Review & Import Modal ── */}
      {presetModalOpen && (
        <div
          onClick={() => setPresetModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(10px)',
            zIndex: 1250,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#ffffff',
              borderRadius: '24px',
              width: '100%',
              maxWidth: '640px',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '1.75rem',
              boxShadow: '0 25px 60px rgba(0,0,0,0.22)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.1rem'
            }}
          >
            {/* Modal Header */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '12px',
                    background: 'linear-gradient(135deg, rgba(2, 132, 199, 0.15), rgba(14, 165, 233, 0.05))',
                    color: '#0284c7',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  <Sparkles size={22} strokeWidth={2.2} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontWeight: 900, fontSize: '1.25rem', color: '#0f172a', letterSpacing: '-0.02em' }}>
                    Dental Starter Presets Catalog
                  </h3>
                  <p style={{ margin: '0.15rem 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                    Pre-configured dental consumables with standard clinical stocking quantities.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPresetModalOpen(false)}
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                  background: '#ffffff',
                  color: '#64748b',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Non-destructive Merge Guarantee Banner */}
            <div
              style={{
                background: '#f0fdf4',
                border: '1px solid #bbf7d0',
                borderRadius: '12px',
                padding: '0.65rem 0.95rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.55rem',
                fontSize: '0.78rem',
                color: '#15803d'
              }}
            >
              <ShieldCheck size={17} style={{ flexShrink: 0 }} />
              <div>
                <strong>Safe Non-Destructive Merge:</strong> Any consumable matching an existing product name is automatically skipped without duplicates or overwrites.
              </div>
            </div>

            {/* Presets List */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.65rem',
                maxHeight: '380px',
                overflowY: 'auto',
                paddingRight: '0.25rem'
              }}
            >
              {customizedPresets.map((p, idx) => {
                const catStyle = CATEGORY_STYLES[p.category] || { bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' };

                return (
                  <div
                    key={p.name}
                    style={{
                      padding: '0.85rem 1rem',
                      borderRadius: '14px',
                      border: '1px solid #e2e8f0',
                      background: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '1rem',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                      transition: 'border-color 0.15s ease'
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 800,
                          color: '#0f172a',
                          fontSize: '0.88rem',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}
                        title={p.name}
                      >
                        {p.name}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.25rem' }}>
                        <span
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            color: catStyle.color,
                            background: catStyle.bg,
                            border: `1px solid ${catStyle.border}`,
                            padding: '1px 7px',
                            borderRadius: '10px'
                          }}
                        >
                          {p.category}
                        </span>
                        <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                          Unit: {p.unit}
                        </span>
                        {p.location && (
                          <span style={{ fontSize: '0.72rem', color: '#0369a1', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            • <MapPin size={10} /> {p.location}
                          </span>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center', flexShrink: 0 }}>
                      <div style={{ textAlign: 'center' }}>
                        <span style={{ fontSize: '0.66rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>
                          Initial Qty
                        </span>
                        <input
                          type="number"
                          min="0"
                          value={p.initialStock}
                          onChange={(e) => {
                            const copy = [...customizedPresets];
                            copy[idx].initialStock = Math.max(0, parseInt(e.target.value, 10) || 0);
                            setCustomizedPresets(copy);
                          }}
                          style={{
                            width: '65px',
                            height: '34px',
                            padding: '0.2rem',
                            borderRadius: '8px',
                            border: '1px solid #cbd5e1',
                            background: '#f8fafc',
                            fontSize: '0.86rem',
                            fontWeight: 800,
                            textAlign: 'center',
                            color: '#0f172a'
                          }}
                        />
                      </div>

                      <div style={{ textAlign: 'center' }}>
                        <span style={{ fontSize: '0.66rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '2px' }}>
                          Min Alert
                        </span>
                        <input
                          type="number"
                          min="1"
                          value={p.minThreshold}
                          onChange={(e) => {
                            const copy = [...customizedPresets];
                            copy[idx].minThreshold = Math.max(1, parseInt(e.target.value, 10) || 1);
                            setCustomizedPresets(copy);
                          }}
                          style={{
                            width: '65px',
                            height: '34px',
                            padding: '0.2rem',
                            borderRadius: '8px',
                            border: '1px solid #cbd5e1',
                            background: '#f8fafc',
                            fontSize: '0.86rem',
                            fontWeight: 800,
                            textAlign: 'center',
                            color: '#0f172a'
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Modal Actions */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingTop: '0.75rem',
                borderTop: '1px solid #f1f5f9'
              }}
            >
              <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>
                {customizedPresets.length} standard presets ready
              </span>
              <div style={{ display: 'flex', gap: '0.65rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setPresetModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPresets}
                  disabled={isSubmitting || isReadOnly}
                  className="btn btn-primary"
                  style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                >
                  <Plus size={16} strokeWidth={2.5} />
                  {isSubmitting ? 'Importing...' : `Import ${customizedPresets.length} Presets`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

