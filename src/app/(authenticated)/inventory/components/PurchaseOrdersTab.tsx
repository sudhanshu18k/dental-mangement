'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  useProcurementStore,
  useInventoryStore,
  useClinicStore
} from '@/store';
import { ReceivePOItemInput } from '@/store/useProcurementStore';
import { generatePurchaseOrderPDF } from '@/lib/purchaseOrderPdf';
import { fieldInputStyle, fieldSelectStyle, fieldTextareaStyle } from './procurementStyles';
import {
  PurchaseOrder,
  PurchaseOrderItem,
  PurchaseOrderStatus,
  InventoryCategory,
  VALID_PO_STATUS_TRANSITIONS
} from '@/types';
import {
  FileText,
  Plus,
  Minus,
  Search,
  Truck,
  CheckCircle2,
  XCircle,
  PackageCheck,
  Send,
  Download,
  Trash2,
  Edit2,
  X,
  AlertTriangle,
  MessageCircle,
  ShoppingCart,
  Boxes,
  ArrowRight,
  Lock,
  Sparkles,
  Building2,
  Calendar,
  Tag
} from 'lucide-react';

export interface PreFillPOData {
  supplierId?: string;
  items?: {
    inventoryItemId?: string;
    itemName: string;
    category?: InventoryCategory;
    unit: string;
    quantityOrdered: number;
    unitPrice: number;
  }[];
  notes?: string;
}

interface PurchaseOrdersTabProps {
  preFillPO: PreFillPOData | null;
  onClearPreFill: () => void;
  onOpenLowStockWizard: () => void;
}

const PO_STATUS_CONFIG: Record<
  PurchaseOrderStatus,
  { label: string; bg: string; color: string; border: string; icon: React.ComponentType<{ size?: number }> }
> = {
  draft: {
    label: 'Draft',
    bg: '#f1f5f9',
    color: '#475569',
    border: '#cbd5e1',
    icon: FileText,
  },
  ordered: {
    label: 'Ordered',
    bg: '#eff6ff',
    color: '#1d4ed8',
    border: '#bfdbfe',
    icon: Send,
  },
  shipped: {
    label: 'Shipped',
    bg: '#fef3c7',
    color: '#b45309',
    border: '#fde68a',
    icon: Truck,
  },
  received: {
    label: 'Received',
    bg: '#ecfdf5',
    color: '#047857',
    border: '#a7f3d0',
    icon: PackageCheck,
  },
  closed: {
    label: 'Closed',
    bg: '#f0fdf4',
    color: '#15803d',
    border: '#bbf7d0',
    icon: Lock,
  },
  cancelled: {
    label: 'Cancelled',
    bg: '#fef2f2',
    color: '#b91c1c',
    border: '#fecaca',
    icon: XCircle,
  },
};

function formatWhatsAppPhone(phone: string): string {
  const cleanPhone = phone.replace(/[^0-9+]/g, '');
  return cleanPhone.startsWith('+')
    ? cleanPhone.slice(1)
    : cleanPhone.startsWith('91')
    ? cleanPhone
    : '91' + cleanPhone;
}

export default function PurchaseOrdersTab({
  preFillPO,
  onClearPreFill,
  onOpenLowStockWizard,
}: PurchaseOrdersTabProps) {
  const activeClinic = useClinicStore((s) => s.activeClinic);
  const isReadOnly = useClinicStore((s) => s.isReadOnly);

  const suppliers = useProcurementStore((s) => s.suppliers);
  const purchaseOrders = useProcurementStore((s) => s.purchaseOrders);
  const addSupplier = useProcurementStore((s) => s.addSupplier);
  const addPurchaseOrder = useProcurementStore((s) => s.addPurchaseOrder);
  const updatePurchaseOrder = useProcurementStore((s) => s.updatePurchaseOrder);
  const updatePOStatus = useProcurementStore((s) => s.updatePOStatus);
  const receivePurchaseOrder = useProcurementStore((s) => s.receivePurchaseOrder);
  const deletePurchaseOrder = useProcurementStore((s) => s.deletePurchaseOrder);

  const inventoryItems = useInventoryStore((s) => s.items);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PurchaseOrderStatus>('all');

  // Create / Edit PO Modal
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [editingPOId, setEditingPOId] = useState<string | null>(null);
  const [formSupplierId, setFormSupplierId] = useState('');
  const [formStatus, setFormStatus] = useState<'draft' | 'ordered'>('ordered');
  const [formExpectedDate, setFormExpectedDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().split('T')[0];
  });
  const [formTax, setFormTax] = useState<number | ''>(0);
  const [formShipping, setFormShipping] = useState<number | ''>(0);
  const [formNotes, setFormNotes] = useState('');
  const [formItems, setFormItems] = useState<PurchaseOrderItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Inline Quick Add Supplier inside PO Modal
  const [quickSupplierOpen, setQuickSupplierOpen] = useState(false);
  const [qsName, setQsName] = useState('');
  const [qsPhone, setQsPhone] = useState('');
  const [qsEmail, setQsEmail] = useState('');

  // Receive & Auto-Restock Modal
  const [receiveModalPO, setReceiveModalPO] = useState<PurchaseOrder | null>(null);
  const [receiveInputs, setReceiveInputs] = useState<
    Record<
      string,
      {
        quantityReceived: number;
        batchNumber: string;
        expiryDate: string;
        unitPrice: number;
        createIfMissing: boolean;
      }
    >
  >({});
  const [receiveNotes, setReceiveNotes] = useState('');

  // Handle incoming Pre-Fill trigger
  useEffect(() => {
    if (!preFillPO) return;
    setEditingPOId(null);
    const supId = preFillPO.supplierId || suppliers[0]?.id || '';
    setFormSupplierId(supId);
    setFormStatus('ordered');
    const d = new Date();
    d.setDate(d.getDate() + 3);
    setFormExpectedDate(d.toISOString().split('T')[0]);
    setFormTax(0);
    setFormShipping(0);
    setFormNotes(preFillPO.notes || '');

    const mappedItems: PurchaseOrderItem[] = (preFillPO.items || []).map((it, idx) => ({
      id: `POI-${Date.now()}-${idx}`,
      inventoryItemId: it.inventoryItemId,
      itemName: it.itemName,
      category: it.category || 'General',
      unit: it.unit || 'Units',
      quantityOrdered: Math.max(1, it.quantityOrdered || 1),
      unitPrice: Number(it.unitPrice) || 0,
      totalPrice: Math.max(1, it.quantityOrdered || 1) * (Number(it.unitPrice) || 0),
    }));
    setFormItems(mappedItems);
    setQuickSupplierOpen(suppliers.length === 0);
    setPoModalOpen(true);
    onClearPreFill();
  }, [preFillPO, suppliers, onClearPreFill]);

  const lowStockCount = useMemo(
    () => inventoryItems.filter((i) => i.currentStock <= i.minThreshold).length,
    [inventoryItems]
  );

  const stats = useMemo(() => {
    const total = purchaseOrders.length;
    const active = purchaseOrders.filter(
      (p) => p.status === 'draft' || p.status === 'ordered' || p.status === 'shipped'
    ).length;
    const inTransit = purchaseOrders.filter(
      (p) => p.status === 'ordered' || p.status === 'shipped'
    ).length;
    const receivedCount = purchaseOrders.filter(
      (p) => p.status === 'received' || p.status === 'closed'
    ).length;
    const receivedTotal = purchaseOrders
      .filter((p) => p.status === 'received' || p.status === 'closed')
      .reduce((sum, p) => sum + (p.totalAmount || 0), 0);
    return { total, active, inTransit, receivedCount, receivedTotal };
  }, [purchaseOrders]);

  const filteredPOs = useMemo(() => {
    return purchaseOrders.filter((po) => {
      if (statusFilter !== 'all' && po.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          po.poNumber.toLowerCase().includes(q) ||
          po.supplierName.toLowerCase().includes(q) ||
          po.items.some((it) => it.itemName.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [purchaseOrders, statusFilter, searchQuery]);

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => s.id === formSupplierId),
    [suppliers, formSupplierId]
  );

  const openNewPOModal = () => {
    setEditingPOId(null);
    setFormSupplierId(suppliers[0]?.id || '');
    setFormStatus('ordered');
    const d = new Date();
    d.setDate(d.getDate() + 3);
    setFormExpectedDate(d.toISOString().split('T')[0]);
    setFormTax(0);
    setFormShipping(0);
    setFormNotes('');
    setFormItems([]);
    setQuickSupplierOpen(suppliers.length === 0);
    setPoModalOpen(true);
  };

  const openEditPOModal = (po: PurchaseOrder) => {
    setEditingPOId(po.id);
    setFormSupplierId(po.supplierId);
    setFormStatus(po.status === 'draft' ? 'draft' : 'ordered');
    setFormExpectedDate(po.expectedDeliveryDate || '');
    setFormTax(po.tax ?? 0);
    setFormShipping(po.shippingCost ?? 0);
    setFormNotes(po.notes || '');
    setFormItems(po.items.map((it) => ({ ...it })));
    setQuickSupplierOpen(false);
    setPoModalOpen(true);
  };

  const handleAddFromCatalog = (catalogItemId: string) => {
    if (!catalogItemId || !selectedSupplier) return;
    const catItem = selectedSupplier.catalog.find((c) => c.id === catalogItemId);
    if (!catItem) return;

    const existingIdx = formItems.findIndex(
      (fi) =>
        (catItem.inventoryItemId && fi.inventoryItemId === catItem.inventoryItemId) ||
        fi.itemName.toLowerCase() === catItem.itemName.toLowerCase()
    );

    if (existingIdx >= 0) {
      const updated = [...formItems];
      const nextQty = updated[existingIdx].quantityOrdered + 1;
      updated[existingIdx] = {
        ...updated[existingIdx],
        quantityOrdered: nextQty,
        unitPrice: catItem.unitPrice,
        totalPrice: nextQty * catItem.unitPrice,
      };
      setFormItems(updated);
      return;
    }

    setFormItems([
      ...formItems,
      {
        id: `POI-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        inventoryItemId: catItem.inventoryItemId,
        itemName: catItem.itemName,
        category: catItem.category || 'General',
        unit: catItem.unit,
        quantityOrdered: 1,
        unitPrice: catItem.unitPrice,
        totalPrice: catItem.unitPrice,
      },
    ]);
  };

  const handleAddFromInventory = (invId: string) => {
    if (!invId) return;
    const invItem = inventoryItems.find((i) => i.id === invId);
    if (!invItem) return;

    const catalogMatch = selectedSupplier?.catalog.find(
      (c) =>
        c.inventoryItemId === invItem.id ||
        c.itemName.trim().toLowerCase() === invItem.name.trim().toLowerCase()
    );
    const unitPrice = catalogMatch?.unitPrice ?? 0;
    const suggestedQty =
      invItem.currentStock <= invItem.minThreshold
        ? Math.max(1, invItem.minThreshold * 2 - invItem.currentStock)
        : 1;

    const existingIdx = formItems.findIndex((fi) => fi.inventoryItemId === invItem.id);
    if (existingIdx >= 0) {
      const updated = [...formItems];
      const nextQty = updated[existingIdx].quantityOrdered + 1;
      updated[existingIdx] = {
        ...updated[existingIdx],
        quantityOrdered: nextQty,
        totalPrice: nextQty * updated[existingIdx].unitPrice,
      };
      setFormItems(updated);
      return;
    }

    setFormItems([
      ...formItems,
      {
        id: `POI-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        inventoryItemId: invItem.id,
        itemName: invItem.name,
        category: invItem.category,
        unit: invItem.unit,
        quantityOrdered: suggestedQty,
        unitPrice,
        totalPrice: suggestedQty * unitPrice,
      },
    ]);
  };

  const handleAddCustomLine = () => {
    setFormItems([
      ...formItems,
      {
        id: `POI-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        itemName: '',
        category: 'General',
        unit: 'Boxes',
        quantityOrdered: 1,
        unitPrice: 0,
        totalPrice: 0,
      },
    ]);
  };

  const handleLoadLowStockIntoForm = () => {
    const lowItems = inventoryItems.filter((i) => i.currentStock <= i.minThreshold);
    if (lowItems.length === 0) {
      alert('No low-stock or out-of-stock items right now.');
      return;
    }
    const additions: PurchaseOrderItem[] = [];
    lowItems.forEach((inv, idx) => {
      const already = formItems.some((fi) => fi.inventoryItemId === inv.id);
      if (already) return;
      const catalogMatch = selectedSupplier?.catalog.find(
        (c) =>
          c.inventoryItemId === inv.id ||
          c.itemName.trim().toLowerCase() === inv.name.trim().toLowerCase()
      );
      const qty = Math.max(1, inv.minThreshold * 2 - inv.currentStock);
      const price = catalogMatch?.unitPrice ?? 0;
      additions.push({
        id: `POI-${Date.now()}-${idx}`,
        inventoryItemId: inv.id,
        itemName: inv.name,
        category: inv.category,
        unit: inv.unit,
        quantityOrdered: qty,
        unitPrice: price,
        totalPrice: qty * price,
      });
    });
    setFormItems([...formItems, ...additions]);
  };

  const formSubtotal = useMemo(
    () => formItems.reduce((sum, it) => sum + (Number(it.totalPrice) || 0), 0),
    [formItems]
  );
  const formGrandTotal =
    formSubtotal + (Number(formTax) || 0) + (Number(formShipping) || 0);

  const handleQuickCreateSupplier = async () => {
    if (!qsName.trim() || !qsPhone.trim()) {
      alert('Please enter supplier name and phone number.');
      return;
    }
    const newId = await addSupplier({
      name: qsName.trim(),
      phone: qsPhone.trim(),
      email: qsEmail.trim() || undefined,
    });
    if (newId) {
      setFormSupplierId(newId);
      setQuickSupplierOpen(false);
      setQsName('');
      setQsPhone('');
      setQsEmail('');
    }
  };

  const handleSavePO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formSupplierId) {
      alert('Please select or add a supplier first.');
      return;
    }
    const validItems = formItems.filter((it) => it.itemName.trim() && it.quantityOrdered > 0);
    if (validItems.length === 0) {
      alert('Please add at least one item with a valid name and quantity.');
      return;
    }

    const sup = suppliers.find((s) => s.id === formSupplierId);
    if (!sup) {
      alert('Selected supplier not found.');
      return;
    }

    setIsSubmitting(true);
    try {
      const normalizedItems = validItems.map((it) => ({
        ...it,
        itemName: it.itemName.trim(),
        unit: it.unit.trim() || 'Units',
        quantityOrdered: Math.max(1, Number(it.quantityOrdered)),
        unitPrice: Math.max(0, Number(it.unitPrice) || 0),
        totalPrice: Math.max(1, Number(it.quantityOrdered)) * Math.max(0, Number(it.unitPrice) || 0),
      }));

      const subtotal = normalizedItems.reduce((sum, i) => sum + i.totalPrice, 0);
      const taxVal = Math.max(0, Number(formTax) || 0);
      const shipVal = Math.max(0, Number(formShipping) || 0);

      if (editingPOId) {
        await updatePurchaseOrder(editingPOId, {
          supplierId: sup.id,
          supplierName: sup.name,
          supplierPhone: sup.phone,
          supplierEmail: sup.email,
          status: formStatus,
          items: normalizedItems,
          subtotal,
          tax: taxVal,
          shippingCost: shipVal,
          totalAmount: subtotal + taxVal + shipVal,
          expectedDeliveryDate: formExpectedDate || undefined,
          notes: formNotes.trim() || undefined,
        });
      } else {
        await addPurchaseOrder({
          supplierId: sup.id,
          supplierName: sup.name,
          supplierPhone: sup.phone,
          supplierEmail: sup.email,
          status: formStatus,
          items: normalizedItems,
          subtotal,
          tax: taxVal,
          shippingCost: shipVal,
          totalAmount: subtotal + taxVal + shipVal,
          expectedDeliveryDate: formExpectedDate || undefined,
          notes: formNotes.trim() || undefined,
        });
      }
      setPoModalOpen(false);
    } catch (err) {
      console.error('Failed to save PO:', err);
      alert('Failed to save purchase order.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openReceiveModal = (po: PurchaseOrder) => {
    const defaultExpiry = (() => {
      const d = new Date();
      d.setFullYear(d.getFullYear() + 2);
      return d.toISOString().split('T')[0];
    })();

    const map: Record<
      string,
      {
        quantityReceived: number;
        batchNumber: string;
        expiryDate: string;
        unitPrice: number;
        createIfMissing: boolean;
      }
    > = {};

    po.items.forEach((item, idx) => {
      map[item.id] = {
        quantityReceived: item.quantityOrdered,
        batchNumber: item.batchNumber || `${po.poNumber}-${idx + 1}`,
        expiryDate: item.expiryDate || defaultExpiry,
        unitPrice: item.unitPrice,
        createIfMissing: true,
      };
    });

    setReceiveInputs(map);
    setReceiveNotes('');
    setReceiveModalPO(po);
  };

  const handleConfirmReceive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiveModalPO) return;

    setIsSubmitting(true);
    try {
      const payload: ReceivePOItemInput[] = receiveModalPO.items.map((item) => {
        const entry = receiveInputs[item.id];
        return {
          poItemId: item.id,
          quantityReceived: entry ? Number(entry.quantityReceived) : item.quantityOrdered,
          batchNumber: entry?.batchNumber || `${receiveModalPO.poNumber}-LOT`,
          expiryDate: entry?.expiryDate || '',
          unitPrice: entry?.unitPrice ?? item.unitPrice,
          createIfMissing: entry?.createIfMissing ?? true,
        };
      });

      const res = await receivePurchaseOrder(
        receiveModalPO.id,
        payload,
        receiveNotes.trim() || undefined
      );

      if (res.success) {
        setReceiveModalPO(null);
        alert(
          `✅ ${receiveModalPO.poNumber} received!\n• ${res.restockedCount} inventory item(s) auto-restocked with batch tracking.${
            res.createdItemsCount > 0 ? `\n• ${res.createdItemsCount} new item(s) added to inventory catalog.` : ''
          }`
        );
      } else {
        alert(`Failed to receive PO: ${res.error || 'Unknown error'}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendWhatsAppToSupplier = (po: PurchaseOrder) => {
    const supplier = suppliers.find((s) => s.id === po.supplierId);
    const phone = po.supplierPhone || supplier?.phone;
    if (!phone) {
      alert(`No phone number saved for supplier "${po.supplierName}".`);
      return;
    }

    const clinicName = activeClinic?.name || 'SmileSync Dental Clinic';
    const itemLines = po.items.map(
      (it, idx) =>
        `${idx + 1}. *${it.itemName}* — ${it.quantityOrdered} ${it.unit}${
          it.unitPrice > 0 ? ` @ ₹${it.unitPrice.toLocaleString('en-IN')} = ₹${it.totalPrice.toLocaleString('en-IN')}` : ''
        }`
    );

    const message = [
      `*PURCHASE ORDER: ${po.poNumber}*`,
      `---------------------------------`,
      `Hello *${po.supplierName}*,`,
      ``,
      `Please process the following supply order for *${clinicName}*:`,
      ``,
      ...itemLines,
      ``,
      po.totalAmount > 0 ? `💰 *Order Total:* ₹${po.totalAmount.toLocaleString('en-IN')}` : '',
      po.expectedDeliveryDate ? `📅 *Expected Delivery:* ${po.expectedDeliveryDate}` : '',
      activeClinic?.address ? `📍 *Delivery Address:* ${activeClinic.address}` : '',
      po.notes ? `📝 *Notes:* ${po.notes}` : '',
      ``,
      `Kindly confirm availability and dispatch timeline. Thank you!`,
    ]
      .filter((l) => l !== '')
      .join('\n');

    window.open(
      `https://wa.me/${formatWhatsAppPhone(phone)}?text=${encodeURIComponent(message)}`,
      '_blank'
    );
  };

  const handleDownloadPDF = (po: PurchaseOrder) => {
    const supplier = suppliers.find((s) => s.id === po.supplierId);
    generatePurchaseOrderPDF(po, supplier, activeClinic);
  };

  return (
    <div>
      {/* ── Low Stock Procurement Suggestion Banner ── */}
      {lowStockCount > 0 && (
        <div
          style={{
            background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
            border: '1px solid #fcd34d',
            borderRadius: '16px',
            padding: '0.95rem 1.25rem',
            marginBottom: '1.25rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: '#f59e0b',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <AlertTriangle size={20} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#92400e' }}>
                {lowStockCount} {lowStockCount === 1 ? 'item is' : 'items are'} at or below minimum stock threshold
              </div>
              <div style={{ fontSize: '0.78rem', color: '#b45309', fontWeight: 500 }}>
                Generate a Purchase Order in 1 click using preferred or lowest-price suppliers.
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenLowStockWizard}
            disabled={isReadOnly}
            style={{
              padding: '0.55rem 1.05rem',
              borderRadius: '10px',
              border: 'none',
              background: '#d97706',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: '0.82rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              boxShadow: '0 2px 8px rgba(217, 119, 6, 0.25)',
            }}
          >
            <Sparkles size={15} /> Create PO from Low Stock
          </button>
        </div>
      )}

      {/* ── KPI Summary Row ── */}
      <div className="grid grid-4 gap-4 mb-6">
        <div
          style={{
            background: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '1.15rem 1.3rem',
            position: 'relative',
            overflow: 'hidden',
            boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
          }}
        >
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: 'var(--primary, #0284c7)' }} />
          <span style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#64748b' }}>
            Total Orders
          </span>
          <div style={{ fontSize: '1.9rem', fontWeight: 900, color: '#0f172a', marginTop: '0.3rem' }}>
            {stats.total}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.35rem', fontWeight: 600 }}>
            All-time purchase orders
          </div>
        </div>

        <div
          style={{
            background: stats.active > 0 ? 'rgba(var(--primary-rgb, 2, 132, 199), 0.04)' : '#ffffff',
            borderRadius: '16px',
            border: `1px solid ${stats.active > 0 ? 'rgba(var(--primary-rgb, 2, 132, 199), 0.25)' : '#e2e8f0'}`,
            padding: '1.15rem 1.3rem',
            position: 'relative',
            overflow: 'hidden',
            boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
          }}
        >
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: 'var(--primary, #2563eb)' }} />
          <span style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--primary, #1e40af)' }}>
            Open / Active
          </span>
          <div style={{ fontSize: '1.9rem', fontWeight: 900, color: 'var(--primary, #1d4ed8)', marginTop: '0.3rem' }}>
            {stats.active}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.35rem', fontWeight: 600 }}>
            {stats.inTransit} ordered or in transit
          </div>
        </div>

        <div
          style={{
            background: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '1.15rem 1.3rem',
            position: 'relative',
            overflow: 'hidden',
            boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
          }}
        >
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: '#10b981' }} />
          <span style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#64748b' }}>
            Received & Stocked
          </span>
          <div style={{ fontSize: '1.9rem', fontWeight: 900, color: '#059669', marginTop: '0.3rem' }}>
            {stats.receivedCount}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.35rem', fontWeight: 600 }}>
            Auto-synced to inventory batches
          </div>
        </div>

        <div
          style={{
            background: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '1.15rem 1.3rem',
            position: 'relative',
            overflow: 'hidden',
            boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
          }}
        >
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: '#10b981' }} />
          <span style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#64748b' }}>
            Received Spend
          </span>
          <div style={{ fontSize: '1.9rem', fontWeight: 900, color: '#0f172a', marginTop: '0.3rem' }}>
            ₹{stats.receivedTotal.toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.35rem', fontWeight: 600 }}>
            Total fulfilled procurement
          </div>
        </div>
      </div>

      {/* ── Search, Status Pills & New PO Button ── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          marginBottom: '1.25rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '340px' }}>
          <Search
            size={16}
            style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
          />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search PO#, supplier, or item..."
            style={{ ...fieldInputStyle, paddingLeft: '2.4rem', height: '42px', borderRadius: 'var(--radius-lg, 12px)' }}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' }}>
          {(['all', 'draft', 'ordered', 'shipped', 'received', 'closed', 'cancelled'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              style={{
                padding: '0.45rem 0.85rem',
                borderRadius: '10px',
                border: '1px solid',
                borderColor: statusFilter === st ? 'var(--primary, #0284c7)' : '#e2e8f0',
                background: statusFilter === st ? 'rgba(var(--primary-rgb, 2, 132, 199), 0.1)' : '#ffffff',
                color: statusFilter === st ? 'var(--primary, #0369a1)' : '#64748b',
                fontWeight: 700,
                fontSize: '0.78rem',
                cursor: 'pointer',
                textTransform: 'capitalize',
                transition: 'all 0.15s ease',
              }}
            >
              {st === 'all' ? `All (${purchaseOrders.length})` : PO_STATUS_CONFIG[st].label}
            </button>
          ))}
        </div>

        <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.6rem' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={openNewPOModal}
            disabled={isReadOnly}
            style={{ padding: '0.65rem 1.25rem', borderRadius: '14px', fontSize: '0.88rem' }}
          >
            <Plus size={17} /> New Purchase Order
          </button>
        </div>
      </div>

      {/* ── Purchase Orders List ── */}
      {filteredPOs.length === 0 ? (
        <div
          style={{
            background: '#ffffff',
            borderRadius: '20px',
            border: '1.5px dashed #cbd5e1',
            padding: '4rem 2rem',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '20px',
              background: 'rgba(var(--primary-rgb, 2, 132, 199), 0.1)',
              color: 'var(--primary, #0284c7)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1rem',
            }}
          >
            <ShoppingCart size={30} />
          </div>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.5rem' }}>
            No Purchase Orders Yet
          </h3>
          <p style={{ fontSize: '0.88rem', color: '#64748b', maxWidth: '440px', margin: '0 auto 1.5rem' }}>
            Create purchase orders manually or from low-stock alerts, send them via WhatsApp or PDF, and auto-restock your inventory when deliveries arrive.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {lowStockCount > 0 && (
              <button
                type="button"
                onClick={onOpenLowStockWizard}
                className="btn btn-secondary"
                style={{ padding: '0.65rem 1.2rem', borderRadius: '14px', fontSize: '0.86rem' }}
              >
                <Sparkles size={16} /> Order {lowStockCount} Low-Stock Items
              </button>
            )}
            <button
              type="button"
              onClick={openNewPOModal}
              className="btn btn-primary"
              disabled={isReadOnly}
              style={{ padding: '0.65rem 1.25rem', borderRadius: '14px', fontSize: '0.86rem' }}
            >
              <Plus size={16} /> Create Purchase Order
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {filteredPOs.map((po) => {
            const stCfg = PO_STATUS_CONFIG[po.status] || PO_STATUS_CONFIG.draft;
            const StatusIcon = stCfg.icon;
            const allowedNext = VALID_PO_STATUS_TRANSITIONS[po.status] || [];
            const canReceive = allowedNext.includes('received');
            const canEdit = po.status === 'draft' || po.status === 'ordered';
            const canDelete = po.status === 'draft' || po.status === 'cancelled';

            return (
              <div
                key={po.id}
                style={{
                  background: '#ffffff',
                  borderRadius: '18px',
                  border: '1px solid #e2e8f0',
                  padding: '1.25rem 1.4rem',
                  boxShadow: '0 2px 10px rgba(0,0,0,0.03)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1rem',
                }}
              >
                {/* Top Row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '1.15rem', fontWeight: 900, color: '#0f172a', letterSpacing: '-0.02em' }}>
                        {po.poNumber}
                      </span>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          background: stCfg.bg,
                          color: stCfg.color,
                          border: `1px solid ${stCfg.border}`,
                          padding: '3px 10px',
                          borderRadius: '999px',
                        }}
                      >
                        <StatusIcon size={12} /> {stCfg.label}
                      </span>
                      {(po.status === 'received' || po.status === 'closed') && (
                        <span
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            color: '#047857',
                            background: '#d1fae5',
                            padding: '2px 8px',
                            borderRadius: '6px',
                          }}
                        >
                          ✅ Auto-Restocked
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginTop: '0.35rem', fontSize: '0.84rem', color: '#475569', flexWrap: 'wrap' }}>
                      <strong style={{ color: 'var(--primary, #0284c7)' }}>{po.supplierName}</strong>
                      {po.supplierPhone && <span>• {po.supplierPhone}</span>}
                      <span>• {po.items.length} item{po.items.length !== 1 ? 's' : ''}</span>
                      <span>• Created {po.createdAt.split('T')[0]}</span>
                      {po.expectedDeliveryDate && (
                        <span>• Expected: <strong>{po.expectedDeliveryDate}</strong></span>
                      )}
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' }}>
                      Order Total
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#0f172a', letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>
                      ₹{Number(po.totalAmount || 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                {/* Progress Stepper */}
                {po.status !== 'cancelled' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', background: '#f8fafc', padding: '0.55rem 0.85rem', borderRadius: '10px', border: '1px solid #f1f5f9' }}>
                    {(['draft', 'ordered', 'shipped', 'received', 'closed'] as PurchaseOrderStatus[]).map((step, i, arr) => {
                      const orderIdx = ['draft', 'ordered', 'shipped', 'received', 'closed'].indexOf(po.status);
                      const isDone = i <= orderIdx;
                      const isCurrent = i === orderIdx;
                      return (
                        <React.Fragment key={step}>
                          <span
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: isCurrent ? 800 : 600,
                              color: isCurrent ? 'var(--primary, #0284c7)' : isDone ? '#059669' : '#94a3b8',
                              background: isCurrent ? 'rgba(var(--primary-rgb, 2, 132, 199), 0.1)' : isDone ? '#dcfce7' : 'transparent',
                              padding: '2px 8px',
                              borderRadius: '6px',
                              textTransform: 'capitalize',
                            }}
                          >
                            {isDone && !isCurrent ? '✓ ' : ''}{step}
                          </span>
                          {i < arr.length - 1 && <ArrowRight size={12} color="#cbd5e1" />}
                        </React.Fragment>
                      );
                    })}
                  </div>
                )}

                {/* Line Items Table */}
                <div style={{ overflowX: 'auto', border: '1px solid #f1f5f9', borderRadius: '12px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', color: '#64748b', textAlign: 'left', fontSize: '0.72rem', textTransform: 'uppercase' }}>
                        <th style={{ padding: '0.55rem 0.8rem' }}>Item</th>
                        <th style={{ padding: '0.55rem 0.6rem', textAlign: 'center' }}>Ordered</th>
                        {(po.status === 'received' || po.status === 'closed') && (
                          <th style={{ padding: '0.55rem 0.6rem', textAlign: 'center' }}>Received</th>
                        )}
                        <th style={{ padding: '0.55rem 0.6rem', textAlign: 'right' }}>Unit Price</th>
                        <th style={{ padding: '0.55rem 0.8rem', textAlign: 'right' }}>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {po.items.map((item) => (
                        <tr key={item.id} style={{ borderTop: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '0.55rem 0.8rem', fontWeight: 700, color: '#0f172a' }}>
                            {item.itemName}
                            <span style={{ fontWeight: 500, color: '#64748b', marginLeft: '0.4rem', fontSize: '0.74rem' }}>
                              ({item.unit})
                            </span>
                            {item.batchNumber && (
                              <span style={{ marginLeft: '0.4rem', fontSize: '0.68rem', color: 'var(--primary, #0284c7)', background: 'rgba(var(--primary-rgb, 2, 132, 199), 0.08)', padding: '1px 5px', borderRadius: '4px' }}>
                                Lot: {item.batchNumber}
                              </span>
                            )}
                          </td>
                          <td style={{ padding: '0.55rem 0.6rem', textAlign: 'center', fontWeight: 700 }}>
                            {item.quantityOrdered}
                          </td>
                          {(po.status === 'received' || po.status === 'closed') && (
                            <td style={{ padding: '0.55rem 0.6rem', textAlign: 'center', fontWeight: 800, color: '#059669' }}>
                              {item.quantityReceived ?? item.quantityOrdered}
                            </td>
                          )}
                          <td style={{ padding: '0.55rem 0.6rem', textAlign: 'right', color: '#475569', fontVariantNumeric: 'tabular-nums' }}>
                            ₹{Number(item.unitPrice || 0).toLocaleString('en-IN')}
                          </td>
                          <td style={{ padding: '0.55rem 0.8rem', textAlign: 'right', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                            ₹{Number(item.totalPrice || 0).toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {po.notes && (
                  <div style={{ fontSize: '0.78rem', color: '#64748b', background: '#f8fafc', padding: '0.55rem 0.8rem', borderRadius: '8px', whiteSpace: 'pre-line' }}>
                    {po.notes}
                  </div>
                )}

                {/* Action Footer */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', paddingTop: '0.35rem', borderTop: '1px solid #f1f5f9' }}>
                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => handleSendWhatsAppToSupplier(po)}
                      style={{
                        padding: '0.42rem 0.85rem',
                        borderRadius: '9px',
                        border: '1px solid #bbf7d0',
                        background: '#f0fdf4',
                        color: '#15803d',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                      }}
                    >
                      <MessageCircle size={14} /> Send to Supplier
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadPDF(po)}
                      style={{
                        padding: '0.42rem 0.85rem',
                        borderRadius: '9px',
                        border: '1px solid #e2e8f0',
                        background: '#ffffff',
                        color: '#334155',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                      }}
                    >
                      <Download size={14} /> PO PDF
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    {allowedNext.includes('ordered') && (
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => updatePOStatus(po.id, 'ordered')}
                        style={{
                          padding: '0.45rem 0.85rem',
                          borderRadius: '9px',
                          border: 'none',
                          background: 'var(--primary, #0284c7)',
                          color: '#ffffff',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                        }}
                      >
                        <Send size={13} /> Mark Ordered
                      </button>
                    )}

                    {allowedNext.includes('shipped') && (
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => updatePOStatus(po.id, 'shipped')}
                        style={{
                          padding: '0.45rem 0.85rem',
                          borderRadius: '9px',
                          border: '1px solid #fde68a',
                          background: '#fef3c7',
                          color: '#b45309',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                        }}
                      >
                        <Truck size={13} /> Mark Shipped
                      </button>
                    )}

                    {canReceive && (
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => openReceiveModal(po)}
                        style={{
                          padding: '0.45rem 0.9rem',
                          borderRadius: '9px',
                          border: 'none',
                          background: '#059669',
                          color: '#ffffff',
                          fontSize: '0.78rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          boxShadow: '0 2px 6px rgba(5, 150, 105, 0.25)',
                        }}
                      >
                        <PackageCheck size={14} /> Receive & Auto-Restock
                      </button>
                    )}

                    {allowedNext.includes('closed') && (
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => updatePOStatus(po.id, 'closed')}
                        style={{
                          padding: '0.45rem 0.85rem',
                          borderRadius: '9px',
                          border: '1px solid #cbd5e1',
                          background: '#f8fafc',
                          color: '#334155',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                        }}
                      >
                        <CheckCircle2 size={13} /> Close PO
                      </button>
                    )}

                    {allowedNext.includes('draft') && (
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => updatePOStatus(po.id, 'draft')}
                        style={{
                          padding: '0.42rem 0.75rem',
                          borderRadius: '9px',
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          color: '#475569',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Reopen as Draft
                      </button>
                    )}

                    {canEdit && (
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => openEditPOModal(po)}
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '8px',
                          border: '1px solid #e2e8f0',
                          background: '#ffffff',
                          color: '#64748b',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                        title="Edit PO"
                      >
                        <Edit2 size={14} />
                      </button>
                    )}

                    {allowedNext.includes('cancelled') && (
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => {
                          if (confirm(`Cancel Purchase Order ${po.poNumber}?`)) {
                            updatePOStatus(po.id, 'cancelled');
                          }
                        }}
                        style={{
                          padding: '0.42rem 0.7rem',
                          borderRadius: '9px',
                          border: '1px solid #fecaca',
                          background: '#fff1f2',
                          color: '#dc2626',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Cancel
                      </button>
                    )}

                    {canDelete && (
                      <button
                        type="button"
                        disabled={isReadOnly}
                        onClick={() => {
                          if (confirm(`Permanently delete ${po.poNumber}?`)) {
                            deletePurchaseOrder(po.id);
                          }
                        }}
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '8px',
                          border: '1px solid #fee2e2',
                          background: '#fff1f2',
                          color: '#dc2626',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                        title="Delete PO"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Create / Edit Purchase Order Modal (Refined UI/UX) ── */}
      {poModalOpen && (
        <div
          onClick={() => setPoModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(10px)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#ffffff',
              borderRadius: '24px',
              width: '100%',
              maxWidth: '840px',
              maxHeight: '92vh',
              boxShadow: '0 25px 70px rgba(15, 23, 42, 0.28)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              border: '1px solid #e2e8f0',
            }}
          >
            {/* Sticky Modal Header */}
            <div
              style={{
                padding: '1.2rem 1.5rem',
                borderBottom: '1px solid #f1f5f9',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: '#ffffff',
                flexShrink: 0,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                <div
                  style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: '13px',
                    background: 'rgba(var(--primary-rgb, 2, 132, 199), 0.1)',
                    color: 'var(--primary, #0284c7)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <ShoppingCart size={20} strokeWidth={2.2} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontWeight: 900, fontSize: '1.18rem', color: '#0f172a', letterSpacing: '-0.02em' }}>
                    {editingPOId ? 'Edit Purchase Order' : 'Create Purchase Order'}
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: '#64748b', fontWeight: 500 }}>
                    Select a vendor, add dental supplies, and track delivery through auto-restock.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPoModalOpen(false)}
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '10px',
                  border: '1px solid #e2e8f0',
                  background: '#f8fafc',
                  color: '#64748b',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={17} />
              </button>
            </div>

            {/* Scrollable Body */}
            <form
              id="purchase-order-form"
              onSubmit={handleSavePO}
              style={{
                padding: '1.35rem 1.5rem',
                overflowY: 'auto',
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                gap: '1.15rem',
                background: '#fcfcfd',
              }}
            >
              {/* Section 1: Vendor, Status & Expected Delivery Card */}
              <div
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '16px',
                  padding: '1rem 1.15rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem',
                }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr', gap: '0.9rem', alignItems: 'end' }}>
                  {/* Supplier Selector */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                      <label style={{ fontSize: '0.78rem', fontWeight: 800, color: '#334155', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <Building2 size={13} style={{ color: 'var(--primary, #0284c7)' }} /> Supplier *
                      </label>
                      <button
                        type="button"
                        onClick={() => setQuickSupplierOpen(!quickSupplierOpen)}
                        style={{
                          padding: '2px 8px',
                          borderRadius: '6px',
                          border: '1px solid rgba(var(--primary-rgb, 2, 132, 199), 0.25)',
                          background: 'rgba(var(--primary-rgb, 2, 132, 199), 0.08)',
                          color: 'var(--primary, #0284c7)',
                          fontSize: '0.7rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        {quickSupplierOpen ? 'Close' : '+ New Supplier'}
                      </button>
                    </div>
                    <select
                      value={formSupplierId}
                      onChange={(e) => setFormSupplierId(e.target.value)}
                      required={!quickSupplierOpen}
                      style={{ ...fieldSelectStyle, height: '42px', borderRadius: '11px' }}
                    >
                      <option value="">
                        {suppliers.length === 0 ? 'No suppliers yet — add below' : 'Select a supplier...'}
                      </option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.phone})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Initial Status Pill Toggle */}
                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: 800, color: '#334155', display: 'block', marginBottom: '0.4rem' }}>
                      Order Status
                    </label>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        padding: '3px',
                        background: '#f1f5f9',
                        borderRadius: '11px',
                        border: '1px solid #cbd5e1',
                        height: '42px',
                      }}
                    >
                      {(['ordered', 'draft'] as const).map((st) => {
                        const active = formStatus === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setFormStatus(st)}
                            style={{
                              border: 'none',
                              borderRadius: '8px',
                              background: active ? '#ffffff' : 'transparent',
                              color: active ? 'var(--primary, #0284c7)' : '#64748b',
                              fontWeight: active ? 800 : 600,
                              fontSize: '0.8rem',
                              cursor: 'pointer',
                              boxShadow: active ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                              textTransform: 'capitalize',
                              transition: 'all 0.15s ease',
                            }}
                          >
                            {st}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Expected Delivery Date */}
                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: 800, color: '#334155', display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.4rem' }}>
                      <Calendar size={13} style={{ color: '#64748b' }} /> Expected By
                    </label>
                    <input
                      type="date"
                      value={formExpectedDate}
                      onChange={(e) => setFormExpectedDate(e.target.value)}
                      style={{ ...fieldInputStyle, height: '42px', fontSize: '0.85rem', borderRadius: '11px' }}
                    />
                  </div>
                </div>

                {/* Inline Quick-Add Supplier Panel */}
                {quickSupplierOpen && (
                  <div
                    style={{
                      background: 'rgba(var(--primary-rgb, 2, 132, 199), 0.05)',
                      border: '1px dashed rgba(var(--primary-rgb, 2, 132, 199), 0.35)',
                      borderRadius: '12px',
                      padding: '0.85rem 1rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.6rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--primary, #0369a1)' }}>
                        ⚡ Quick Add Dental Supplier
                      </span>
                      <span style={{ fontSize: '0.72rem', color: '#64748b' }}>Saved immediately to your vendor directory</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 1fr auto', gap: '0.55rem', alignItems: 'center' }}>
                      <input
                        placeholder="Supplier Name *"
                        value={qsName}
                        onChange={(e) => setQsName(e.target.value)}
                        style={{ ...fieldInputStyle, height: '38px', fontSize: '0.83rem', borderRadius: '9px' }}
                      />
                      <input
                        placeholder="Phone / WhatsApp *"
                        value={qsPhone}
                        onChange={(e) => setQsPhone(e.target.value)}
                        style={{ ...fieldInputStyle, height: '38px', fontSize: '0.83rem', borderRadius: '9px' }}
                      />
                      <input
                        placeholder="Email (optional)"
                        value={qsEmail}
                        onChange={(e) => setQsEmail(e.target.value)}
                        style={{ ...fieldInputStyle, height: '38px', fontSize: '0.83rem', borderRadius: '9px' }}
                      />
                      <button
                        type="button"
                        onClick={handleQuickCreateSupplier}
                        className="btn btn-primary"
                        style={{ height: '38px', padding: '0 1rem', borderRadius: '9px', fontSize: '0.8rem' }}
                      >
                        Add
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Section 2: Order Items Card */}
              <div
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '16px',
                  padding: '1rem 1.15rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem',
                }}
              >
                {/* Header & Quick Add Actions */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '0.86rem', fontWeight: 900, color: '#0f172a' }}>
                      Order Items
                    </span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 800, background: '#f1f5f9', color: '#475569', padding: '2px 8px', borderRadius: '999px' }}>
                      {formItems.length}
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {lowStockCount > 0 && (
                      <button
                        type="button"
                        onClick={handleLoadLowStockIntoForm}
                        style={{
                          padding: '0.38rem 0.75rem',
                          borderRadius: '9px',
                          border: '1px solid #fde68a',
                          background: '#fffbeb',
                          color: '#b45309',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                        }}
                      >
                        <Sparkles size={13} /> Load Low Stock ({lowStockCount})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleAddCustomLine}
                      style={{
                        padding: '0.38rem 0.75rem',
                        borderRadius: '9px',
                        border: '1px solid #e2e8f0',
                        background: '#f8fafc',
                        color: '#334155',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                      }}
                    >
                      <Plus size={13} /> Custom Item
                    </button>
                  </div>
                </div>

                {/* Quick Pickers Bar */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', background: '#f8fafc', padding: '0.75rem 0.85rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                  <div>
                    <label style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.3rem' }}>
                      <Tag size={11} /> From Supplier Catalog
                    </label>
                    <select
                      value=""
                      onChange={(e) => handleAddFromCatalog(e.target.value)}
                      disabled={!selectedSupplier || (selectedSupplier.catalog?.length || 0) === 0}
                      style={{
                        ...fieldSelectStyle,
                        height: '38px',
                        fontSize: '0.82rem',
                        borderRadius: '9px',
                        backgroundColor: !selectedSupplier || (selectedSupplier.catalog?.length || 0) === 0 ? '#f1f5f9' : '#ffffff',
                        color: !selectedSupplier || (selectedSupplier.catalog?.length || 0) === 0 ? '#64748b' : '#0f172a',
                        cursor: !selectedSupplier || (selectedSupplier.catalog?.length || 0) === 0 ? 'not-allowed' : 'pointer',
                      }}
                    >
                      <option value="">
                        {selectedSupplier
                          ? selectedSupplier.catalog?.length
                            ? `Choose priced item (${selectedSupplier.catalog.length})...`
                            : `No catalog items on ${selectedSupplier.name}`
                          : 'Select a supplier first'}
                      </option>
                      {selectedSupplier?.catalog?.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.itemName} — ₹{c.unitPrice}/{c.unit}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.3rem' }}>
                      <Boxes size={11} /> From Clinic Inventory
                    </label>
                    <select
                      value=""
                      onChange={(e) => handleAddFromInventory(e.target.value)}
                      style={{ ...fieldSelectStyle, height: '38px', fontSize: '0.82rem', borderRadius: '9px' }}
                    >
                      <option value="">Add existing supply ({inventoryItems.length})...</option>
                      {inventoryItems.map((inv) => (
                        <option key={inv.id} value={inv.id}>
                          {inv.name} (Stock: {inv.currentStock} {inv.unit})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Structured Line Items Table */}
                {formItems.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '1.75rem 1rem', border: '1.5px dashed #e2e8f0', borderRadius: '12px', color: '#64748b', fontSize: '0.84rem' }}>
                    No items added yet. Pick from <strong>Clinic Inventory</strong>, <strong>Supplier Catalog</strong>, or click <strong>+ Custom Item</strong>.
                  </div>
                ) : (
                  <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden' }}>
                    {/* Table Header */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '2.2fr 1fr 112px 115px 95px 36px',
                        gap: '0.6rem',
                        padding: '0.55rem 0.75rem',
                        background: '#f8fafc',
                        borderBottom: '1px solid #e2e8f0',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        color: '#64748b',
                        alignItems: 'center',
                      }}
                    >
                      <span>Product / Item</span>
                      <span>Unit</span>
                      <span style={{ textAlign: 'center' }}>Qty</span>
                      <span style={{ textAlign: 'right' }}>Unit Price</span>
                      <span style={{ textAlign: 'right' }}>Total</span>
                      <span />
                    </div>

                    {/* Table Rows */}
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      {formItems.map((item, idx) => (
                        <div
                          key={item.id}
                          style={{
                            display: 'grid',
                            gridTemplateColumns: '2.2fr 1fr 112px 115px 95px 36px',
                            gap: '0.6rem',
                            padding: '0.6rem 0.75rem',
                            alignItems: 'center',
                            borderTop: idx > 0 ? '1px solid #f1f5f9' : 'none',
                            background: '#ffffff',
                          }}
                        >
                          <input
                            value={item.itemName}
                            onChange={(e) => {
                              const copy = [...formItems];
                              copy[idx].itemName = e.target.value;
                              setFormItems(copy);
                            }}
                            placeholder="Product name"
                            style={{ ...fieldInputStyle, height: '36px', fontSize: '0.83rem', borderRadius: '8px', padding: '0 0.65rem' }}
                            required
                          />

                          <input
                            value={item.unit}
                            onChange={(e) => {
                              const copy = [...formItems];
                              copy[idx].unit = e.target.value;
                              setFormItems(copy);
                            }}
                            placeholder="Boxes"
                            style={{ ...fieldInputStyle, height: '36px', fontSize: '0.82rem', borderRadius: '8px', padding: '0 0.65rem' }}
                            required
                          />

                          {/* Qty Stepper */}
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              border: '1px solid #e2e8f0',
                              borderRadius: '8px',
                              height: '36px',
                              overflow: 'hidden',
                              background: '#f8fafc',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                const copy = [...formItems];
                                const q = Math.max(1, copy[idx].quantityOrdered - 1);
                                copy[idx].quantityOrdered = q;
                                copy[idx].totalPrice = q * copy[idx].unitPrice;
                                setFormItems(copy);
                              }}
                              style={{
                                width: '28px',
                                height: '100%',
                                border: 'none',
                                background: 'transparent',
                                color: '#64748b',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Minus size={12} />
                            </button>
                            <input
                              type="number"
                              min="1"
                              value={item.quantityOrdered}
                              onChange={(e) => {
                                const copy = [...formItems];
                                const q = Math.max(1, parseInt(e.target.value, 10) || 1);
                                copy[idx].quantityOrdered = q;
                                copy[idx].totalPrice = q * copy[idx].unitPrice;
                                setFormItems(copy);
                              }}
                              style={{
                                width: '100%',
                                border: 'none',
                                background: '#ffffff',
                                textAlign: 'center',
                                fontWeight: 800,
                                fontSize: '0.84rem',
                                height: '100%',
                                outline: 'none',
                                color: '#0f172a',
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const copy = [...formItems];
                                const q = copy[idx].quantityOrdered + 1;
                                copy[idx].quantityOrdered = q;
                                copy[idx].totalPrice = q * copy[idx].unitPrice;
                                setFormItems(copy);
                              }}
                              style={{
                                width: '28px',
                                height: '100%',
                                border: 'none',
                                background: 'transparent',
                                color: '#64748b',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}
                            >
                              <Plus size={12} />
                            </button>
                          </div>

                          {/* Unit Price with ₹ Adornment */}
                          <div style={{ position: 'relative' }}>
                            <span
                              style={{
                                position: 'absolute',
                                left: '0.55rem',
                                top: '50%',
                                transform: 'translateY(-50%)',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                color: '#94a3b8',
                                pointerEvents: 'none',
                              }}
                            >
                              ₹
                            </span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.unitPrice}
                              onChange={(e) => {
                                const copy = [...formItems];
                                const p = Math.max(0, parseFloat(e.target.value) || 0);
                                copy[idx].unitPrice = p;
                                copy[idx].totalPrice = copy[idx].quantityOrdered * p;
                                setFormItems(copy);
                              }}
                              style={{
                                ...fieldInputStyle,
                                height: '36px',
                                fontSize: '0.83rem',
                                borderRadius: '8px',
                                padding: '0 0.55rem 0 1.3rem',
                                textAlign: 'right',
                                fontWeight: 700,
                                fontVariantNumeric: 'tabular-nums',
                              }}
                            />
                          </div>

                          {/* Line Total */}
                          <div
                            style={{
                              textAlign: 'right',
                              fontWeight: 800,
                              fontSize: '0.88rem',
                              color: '#0f172a',
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            ₹{item.totalPrice.toLocaleString('en-IN')}
                          </div>

                          {/* Delete */}
                          <button
                            type="button"
                            onClick={() => setFormItems(formItems.filter((_, i) => i !== idx))}
                            style={{
                              width: '32px',
                              height: '32px',
                              borderRadius: '8px',
                              border: '1px solid #fee2e2',
                              background: '#fff1f2',
                              color: '#dc2626',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                            title="Remove line item"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Section 3: Equal-Height Notes & Cost Summary */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: '1rem', alignItems: 'stretch' }}>
                <div
                  style={{
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '16px',
                    padding: '0.95rem 1.1rem',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <label style={{ fontSize: '0.78rem', fontWeight: 800, color: '#334155', marginBottom: '0.45rem' }}>
                    Order Notes / Delivery Instructions
                  </label>
                  <textarea
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="e.g. Need batch expiry >= 2028, deliver before 4 PM"
                    style={{
                      ...fieldTextareaStyle,
                      flex: 1,
                      minHeight: '96px',
                      resize: 'none',
                    }}
                  />
                </div>

                <div
                  style={{
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '16px',
                    padding: '0.95rem 1.1rem',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '0.55rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', color: '#475569' }}>
                    <span>Subtotal</span>
                    <strong style={{ color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                      ₹{formSubtotal.toLocaleString('en-IN')}
                    </strong>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', color: '#475569' }}>
                    <span>Tax / GST</span>
                    <div style={{ position: 'relative', width: '110px' }}>
                      <span style={{ position: 'absolute', left: '0.55rem', top: '50%', transform: 'translateY(-50%)', fontSize: '0.76rem', color: '#94a3b8', fontWeight: 700 }}>
                        ₹
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={formTax}
                        onChange={(e) => setFormTax(e.target.value === '' ? '' : Number(e.target.value))}
                        style={{ ...fieldInputStyle, height: '32px', textAlign: 'right', fontSize: '0.83rem', borderRadius: '8px', padding: '0 0.55rem 0 1.3rem', fontWeight: 700 }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', color: '#475569' }}>
                    <span>Shipping</span>
                    <div style={{ position: 'relative', width: '110px' }}>
                      <span style={{ position: 'absolute', left: '0.55rem', top: '50%', transform: 'translateY(-50%)', fontSize: '0.76rem', color: '#94a3b8', fontWeight: 700 }}>
                        ₹
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={formShipping}
                        onChange={(e) => setFormShipping(e.target.value === '' ? '' : Number(e.target.value))}
                        style={{ ...fieldInputStyle, height: '32px', textAlign: 'right', fontSize: '0.83rem', borderRadius: '8px', padding: '0 0.55rem 0 1.3rem', fontWeight: 700 }}
                      />
                    </div>
                  </div>

                  <div
                    style={{
                      marginTop: '0.2rem',
                      padding: '0.6rem 0.75rem',
                      borderRadius: '10px',
                      background: 'rgba(var(--primary-rgb, 2, 132, 199), 0.08)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: '1.02rem',
                      fontWeight: 900,
                      color: 'var(--primary, #0284c7)',
                    }}
                  >
                    <span>Grand Total</span>
                    <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                      ₹{formGrandTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>
            </form>

            {/* Sticky Footer */}
            <div
              style={{
                padding: '1rem 1.5rem',
                borderTop: '1px solid #f1f5f9',
                background: '#ffffff',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '1rem',
                flexShrink: 0,
              }}
            >
              <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>
                {formItems.length} line item{formItems.length !== 1 ? 's' : ''} •{' '}
                <strong style={{ color: '#0f172a' }}>₹{formGrandTotal.toLocaleString('en-IN')}</strong>
              </div>

              <div style={{ display: 'flex', gap: '0.65rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setPoModalOpen(false)}
                  style={{ padding: '0.6rem 1.15rem', borderRadius: '12px', fontSize: '0.86rem' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="purchase-order-form"
                  disabled={isSubmitting || isReadOnly}
                  className="btn btn-primary"
                  style={{ padding: '0.6rem 1.35rem', borderRadius: '12px', fontSize: '0.86rem', fontWeight: 800 }}
                >
                  {isSubmitting ? 'Saving...' : editingPOId ? 'Update Purchase Order' : 'Save Purchase Order'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Receive PO & Auto-Restock Modal ── */}
      {receiveModalPO && (
        <div
          onClick={() => setReceiveModalPO(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(10px)',
            zIndex: 1250,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#ffffff',
              borderRadius: '24px',
              width: '100%',
              maxWidth: '780px',
              maxHeight: '92vh',
              overflow: 'hidden',
              boxShadow: '0 25px 70px rgba(15, 23, 42, 0.28)',
              display: 'flex',
              flexDirection: 'column',
              border: '1px solid #e2e8f0',
            }}
          >
            <div style={{ padding: '1.2rem 1.5rem', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <PackageCheck size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontWeight: 900, fontSize: '1.15rem', color: '#0f172a' }}>
                    Receive {receiveModalPO.poNumber} & Auto-Restock
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: '#64748b' }}>
                    Supplier: {receiveModalPO.supplierName} • Adjust quantities below for partial deliveries
                  </p>
                </div>
              </div>
              <button
                onClick={() => setReceiveModalPO(null)}
                style={{
                  width: '34px',
                  height: '34px',
                  borderRadius: '10px',
                  border: '1px solid #e2e8f0',
                  background: '#f8fafc',
                  color: '#64748b',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={17} />
              </button>
            </div>

            <form
              id="receive-po-form"
              onSubmit={handleConfirmReceive}
              style={{ padding: '1.35rem 1.5rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.95rem', background: '#fcfcfd' }}
            >
              <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '12px', padding: '0.7rem 0.95rem', fontSize: '0.78rem', color: '#065f46', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Boxes size={16} />
                <span>
                  Confirming receipt automatically creates <strong>FEFO Inventory Batches</strong>, updates stock counts, and logs restock movements.
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {receiveModalPO.items.map((item) => {
                  const entry = receiveInputs[item.id] || {
                    quantityReceived: item.quantityOrdered,
                    batchNumber: `${receiveModalPO.poNumber}-LOT`,
                    expiryDate: '',
                    unitPrice: item.unitPrice,
                    createIfMissing: true,
                  };
                  const matchedInv =
                    inventoryItems.find((i) => i.id === item.inventoryItemId) ||
                    inventoryItems.find((i) => i.name.trim().toLowerCase() === item.itemName.trim().toLowerCase());

                  return (
                    <div
                      key={item.id}
                      style={{
                        border: '1px solid #e2e8f0',
                        borderRadius: '14px',
                        padding: '0.95rem 1.05rem',
                        background: '#ffffff',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.65rem',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div>
                          <strong style={{ fontSize: '0.92rem', color: '#0f172a' }}>{item.itemName}</strong>
                          <span style={{ fontSize: '0.76rem', color: '#64748b', marginLeft: '0.5rem' }}>
                            Ordered: {item.quantityOrdered} {item.unit}
                          </span>
                        </div>
                        {matchedInv ? (
                          <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#047857', background: '#ecfdf5', border: '1px solid #a7f3d0', padding: '2px 8px', borderRadius: '6px' }}>
                            Stock: {matchedInv.currentStock} → {matchedInv.currentStock + entry.quantityReceived} {matchedInv.unit}
                          </span>
                        ) : (
                          <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--primary, #7c3aed)', background: 'rgba(var(--primary-rgb, 124, 58, 237), 0.1)', padding: '2px 8px', borderRadius: '6px' }}>
                            + New Inventory Item will be created
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr 1.2fr 1fr', gap: '0.6rem' }}>
                        <div>
                          <label style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748b', display: 'block', marginBottom: '0.25rem' }}>Qty Received *</label>
                          <input
                            type="number"
                            min="0"
                            value={entry.quantityReceived}
                            onChange={(e) =>
                              setReceiveInputs({
                                ...receiveInputs,
                                [item.id]: {
                                  ...entry,
                                  quantityReceived: Math.max(0, parseInt(e.target.value, 10) || 0),
                                },
                              })
                            }
                            style={{ ...fieldInputStyle, height: '38px', fontWeight: 800, borderRadius: '9px' }}
                          />
                        </div>

                        <div>
                          <label style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748b', display: 'block', marginBottom: '0.25rem' }}>Batch / Lot # *</label>
                          <input
                            value={entry.batchNumber}
                            onChange={(e) =>
                              setReceiveInputs({
                                ...receiveInputs,
                                [item.id]: { ...entry, batchNumber: e.target.value },
                              })
                            }
                            style={{ ...fieldInputStyle, height: '38px', borderRadius: '9px' }}
                            required={entry.quantityReceived > 0}
                          />
                        </div>

                        <div>
                          <label style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748b', display: 'block', marginBottom: '0.25rem' }}>Expiry Date *</label>
                          <input
                            type="date"
                            value={entry.expiryDate}
                            onChange={(e) =>
                              setReceiveInputs({
                                ...receiveInputs,
                                [item.id]: { ...entry, expiryDate: e.target.value },
                              })
                            }
                            style={{ ...fieldInputStyle, height: '38px', borderRadius: '9px' }}
                            required={entry.quantityReceived > 0}
                          />
                        </div>

                        <div>
                          <label style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748b', display: 'block', marginBottom: '0.25rem' }}>Unit Cost (₹)</label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={entry.unitPrice}
                            onChange={(e) =>
                              setReceiveInputs({
                                ...receiveInputs,
                                [item.id]: {
                                  ...entry,
                                  unitPrice: Math.max(0, parseFloat(e.target.value) || 0),
                                },
                              })
                            }
                            style={{ ...fieldInputStyle, height: '38px', borderRadius: '9px' }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div>
                <label style={{ fontSize: '0.76rem', fontWeight: 800, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
                  Receiving / Inspection Notes (Optional)
                </label>
                <input
                  value={receiveNotes}
                  onChange={(e) => setReceiveNotes(e.target.value)}
                  placeholder="e.g. All boxes intact, invoice #442 verified"
                  style={{ ...fieldInputStyle, height: '40px', borderRadius: '10px' }}
                />
              </div>
            </form>

            <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid #f1f5f9', background: '#ffffff', display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', flexShrink: 0 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setReceiveModalPO(null)}
                style={{ padding: '0.6rem 1.15rem', borderRadius: '12px', fontSize: '0.86rem' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="receive-po-form"
                disabled={isSubmitting || isReadOnly}
                className="btn btn-primary"
                style={{ background: '#059669', padding: '0.6rem 1.35rem', borderRadius: '12px', fontSize: '0.86rem', fontWeight: 800 }}
              >
                {isSubmitting ? 'Restocking Inventory...' : 'Confirm Receipt & Restock'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
