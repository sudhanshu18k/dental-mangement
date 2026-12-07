'use client';

import React, { useState, useMemo } from 'react';
import {
  useProcurementStore,
  useInventoryStore,
  useClinicStore
} from '@/store';
import {
  Supplier,
  SupplierCatalogItem,
  InventoryCategory
} from '@/types';
import { PreFillPOData } from './PurchaseOrdersTab';
import { fieldInputStyle, fieldSelectStyle, fieldLabelStyle } from './procurementStyles';
import {
  Building2,
  Plus,
  Search,
  Phone,
  Mail,
  MapPin,
  Edit2,
  Trash2,
  X,
  Tag,
  ShoppingCart,
  ArrowLeftRight,
  Award,
  MessageCircle,
  Clock,
  CheckCircle2
} from 'lucide-react';

interface SuppliersTabProps {
  onCreatePOFromSupplier: (data: PreFillPOData) => void;
}

const CATEGORIES: InventoryCategory[] = [
  'Anesthetics',
  'Composites & Bonding',
  'PPE & Sterilization',
  'Endodontics',
  'Surgical & Implants',
  'Impression & Lab',
  'General',
];

function formatWhatsAppPhone(phone: string): string {
  const cleanPhone = phone.replace(/[^0-9+]/g, '');
  return cleanPhone.startsWith('+')
    ? cleanPhone.slice(1)
    : cleanPhone.startsWith('91')
    ? cleanPhone
    : '91' + cleanPhone;
}

export default function SuppliersTab({ onCreatePOFromSupplier }: SuppliersTabProps) {
  const isReadOnly = useClinicStore((s) => s.isReadOnly);

  const suppliers = useProcurementStore((s) => s.suppliers);
  const purchaseOrders = useProcurementStore((s) => s.purchaseOrders);
  const addSupplier = useProcurementStore((s) => s.addSupplier);
  const updateSupplier = useProcurementStore((s) => s.updateSupplier);
  const deleteSupplier = useProcurementStore((s) => s.deleteSupplier);
  const upsertCatalogItem = useProcurementStore((s) => s.upsertCatalogItem);
  const removeCatalogItem = useProcurementStore((s) => s.removeCatalogItem);

  const inventoryItems = useInventoryStore((s) => s.items);

  // Sub-view: directory vs price_comparison
  const [subView, setSubView] = useState<'directory' | 'price_comparison'>('directory');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyMultiSupplier, setOnlyMultiSupplier] = useState(false);

  // Supplier Add/Edit Modal
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [editingSupplierId, setEditingSupplierId] = useState<string | null>(null);
  const [supName, setSupName] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supAddress, setSupAddress] = useState('');
  const [supGstin, setSupGstin] = useState('');
  const [supTerms, setSupTerms] = useState('Net 15');
  const [supNotes, setSupNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Catalog Drawer / Modal for a specific Supplier
  const [catalogSupplierId, setCatalogSupplierId] = useState<string | null>(null);
  const catalogSupplier = useMemo(
    () => suppliers.find((s) => s.id === catalogSupplierId) || null,
    [suppliers, catalogSupplierId]
  );

  // Catalog Item Form
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catInventoryId, setCatInventoryId] = useState('');
  const [catName, setCatName] = useState('');
  const [catCategory, setCatCategory] = useState<InventoryCategory>('Anesthetics');
  const [catUnit, setCatUnit] = useState('Boxes');
  const [catPrice, setCatPrice] = useState<number | ''>('');
  const [catSku, setCatSku] = useState('');
  const [catLeadDays, setCatLeadDays] = useState<number | ''>(2);
  const [catNotes, setCatNotes] = useState('');

  const totalCatalogEntries = useMemo(
    () => suppliers.reduce((sum, s) => sum + (s.catalog?.length || 0), 0),
    [suppliers]
  );

  const filteredSuppliers = useMemo(() => {
    if (!searchQuery.trim()) return suppliers;
    const q = searchQuery.toLowerCase();
    return suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.contactPerson?.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.catalog?.some((c) => c.itemName.toLowerCase().includes(q))
    );
  }, [suppliers, searchQuery]);

  const comparisonRows = useMemo(() => {
    type Offer = {
      supplierId: string;
      supplierName: string;
      supplierPhone: string;
      catalogItem: SupplierCatalogItem;
    };

    const groups = new Map<
      string,
      {
        key: string;
        inventoryItemId?: string;
        itemName: string;
        category?: InventoryCategory;
        unit: string;
        offers: Offer[];
      }
    >();

    suppliers.forEach((sup) => {
      (sup.catalog || []).forEach((cat) => {
        const key = cat.inventoryItemId
          ? `inv:${cat.inventoryItemId}`
          : `name:${cat.itemName.trim().toLowerCase()}`;

        const existing = groups.get(key);
        const offer: Offer = {
          supplierId: sup.id,
          supplierName: sup.name,
          supplierPhone: sup.phone,
          catalogItem: cat,
        };

        if (existing) {
          existing.offers.push(offer);
        } else {
          groups.set(key, {
            key,
            inventoryItemId: cat.inventoryItemId,
            itemName: cat.itemName,
            category: cat.category,
            unit: cat.unit,
            offers: [offer],
          });
        }
      });
    });

    let rows = Array.from(groups.values()).map((g) => {
      const sortedOffers = [...g.offers].sort(
        (a, b) => a.catalogItem.unitPrice - b.catalogItem.unitPrice
      );
      const lowestPrice = sortedOffers[0]?.catalogItem.unitPrice ?? 0;
      const highestPrice = sortedOffers[sortedOffers.length - 1]?.catalogItem.unitPrice ?? 0;
      const maxSavings = highestPrice - lowestPrice;
      return {
        ...g,
        offers: sortedOffers,
        lowestPrice,
        highestPrice,
        maxSavings,
      };
    });

    if (onlyMultiSupplier) {
      rows = rows.filter((r) => r.offers.length >= 2);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      rows = rows.filter(
        (r) =>
          r.itemName.toLowerCase().includes(q) ||
          r.offers.some((o) => o.supplierName.toLowerCase().includes(q))
      );
    }

    return rows.sort((a, b) => b.offers.length - a.offers.length || a.itemName.localeCompare(b.itemName));
  }, [suppliers, onlyMultiSupplier, searchQuery]);

  const openAddSupplier = () => {
    setEditingSupplierId(null);
    setSupName('');
    setSupContact('');
    setSupPhone('');
    setSupEmail('');
    setSupAddress('');
    setSupGstin('');
    setSupTerms('Net 15');
    setSupNotes('');
    setSupplierModalOpen(true);
  };

  const openEditSupplier = (s: Supplier) => {
    setEditingSupplierId(s.id);
    setSupName(s.name);
    setSupContact(s.contactPerson || '');
    setSupPhone(s.phone);
    setSupEmail(s.email || '');
    setSupAddress(s.address || '');
    setSupGstin(s.gstin || '');
    setSupTerms(s.paymentTerms || 'Net 15');
    setSupNotes(s.notes || '');
    setSupplierModalOpen(true);
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim() || !supPhone.trim()) {
      alert('Supplier name and phone are required.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        name: supName.trim(),
        contactPerson: supContact.trim() || undefined,
        phone: supPhone.trim(),
        email: supEmail.trim() || undefined,
        address: supAddress.trim() || undefined,
        gstin: supGstin.trim() || undefined,
        paymentTerms: supTerms.trim() || undefined,
        notes: supNotes.trim() || undefined,
      };

      if (editingSupplierId) {
        await updateSupplier(editingSupplierId, payload);
      } else {
        await addSupplier(payload);
      }
      setSupplierModalOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetCatalogForm = () => {
    setEditingCatId(null);
    setCatInventoryId('');
    setCatName('');
    setCatCategory('Anesthetics');
    setCatUnit('Boxes');
    setCatPrice('');
    setCatSku('');
    setCatLeadDays(2);
    setCatNotes('');
  };

  const handleSelectInventoryLink = (invId: string) => {
    setCatInventoryId(invId);
    if (!invId) return;
    const inv = inventoryItems.find((i) => i.id === invId);
    if (inv) {
      setCatName(inv.name);
      setCatCategory(inv.category);
      setCatUnit(inv.unit);
    }
  };

  const handleEditCatalogItem = (item: SupplierCatalogItem) => {
    setEditingCatId(item.id);
    setCatInventoryId(item.inventoryItemId || '');
    setCatName(item.itemName);
    setCatCategory(item.category || 'General');
    setCatUnit(item.unit);
    setCatPrice(item.unitPrice);
    setCatSku(item.sku || '');
    setCatLeadDays(item.leadTimeDays ?? '');
    setCatNotes(item.notes || '');
  };

  const handleSaveCatalogItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catalogSupplierId || !catName.trim() || catPrice === '') {
      alert('Please enter product name and unit price.');
      return;
    }

    setIsSubmitting(true);
    try {
      await upsertCatalogItem(catalogSupplierId, {
        id: editingCatId || undefined,
        inventoryItemId: catInventoryId || undefined,
        itemName: catName.trim(),
        category: catCategory,
        unit: catUnit.trim() || 'Units',
        unitPrice: Math.max(0, Number(catPrice) || 0),
        sku: catSku.trim() || undefined,
        leadTimeDays: catLeadDays !== '' ? Math.max(0, Number(catLeadDays)) : undefined,
        notes: catNotes.trim() || undefined,
      });
      resetCatalogForm();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      {/* ── Top Action & Sub-View Switcher ── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
          marginBottom: '1.25rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', flex: 1 }}>
          <div
            style={{
              display: 'inline-flex',
              padding: '0.25rem',
              background: '#f1f5f9',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              gap: '0.2rem',
            }}
          >
            <button
              type="button"
              onClick={() => setSubView('directory')}
              style={{
                padding: '0.45rem 0.9rem',
                borderRadius: '9px',
                border: 'none',
                background: subView === 'directory' ? '#ffffff' : 'transparent',
                color: subView === 'directory' ? 'var(--primary, #0f172a)' : '#64748b',
                fontWeight: subView === 'directory' ? 800 : 600,
                fontSize: '0.8rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                boxShadow: subView === 'directory' ? '0 1px 4px rgba(0,0,0,0.06)' : 'none',
              }}
            >
              <Building2 size={14} /> Directory ({suppliers.length})
            </button>
            <button
              type="button"
              onClick={() => setSubView('price_comparison')}
              style={{
                padding: '0.45rem 0.9rem',
                borderRadius: '9px',
                border: 'none',
                background: subView === 'price_comparison' ? '#ffffff' : 'transparent',
                color: subView === 'price_comparison' ? 'var(--primary, #0f172a)' : '#64748b',
                fontWeight: subView === 'price_comparison' ? 800 : 600,
                fontSize: '0.8rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                boxShadow: subView === 'price_comparison' ? '0 1px 4px rgba(0,0,0,0.06)' : 'none',
              }}
            >
              <ArrowLeftRight size={14} /> Price Comparison ({totalCatalogEntries})
            </button>
          </div>

          <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: '340px' }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
            />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={subView === 'directory' ? 'Search supplier, phone, catalog item...' : 'Search item to compare prices...'}
              style={{ ...fieldInputStyle, paddingLeft: '2.4rem', height: '40px', borderRadius: 'var(--radius-lg, 12px)', fontSize: '0.85rem' }}
            />
          </div>

          {subView === 'price_comparison' && (
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.8rem', fontWeight: 700, color: '#475569', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={onlyMultiSupplier}
                onChange={(e) => setOnlyMultiSupplier(e.target.checked)}
              />
              Only items with 2+ suppliers
            </label>
          )}
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={openAddSupplier}
          disabled={isReadOnly}
          style={{ padding: '0.65rem 1.25rem', borderRadius: '14px', fontSize: '0.88rem' }}
        >
          <Plus size={17} /> Add Supplier
        </button>
      </div>

      {/* ── VIEW 1: SUPPLIER DIRECTORY ── */}
      {subView === 'directory' && (
        <>
          {filteredSuppliers.length === 0 ? (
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
                <Building2 size={30} />
              </div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.5rem' }}>
                No Suppliers Added Yet
              </h3>
              <p style={{ fontSize: '0.88rem', color: '#64748b', maxWidth: '440px', margin: '0 auto 1.5rem' }}>
                Build your dental vendor directory, maintain per-supplier product pricing catalogs, and compare rates across suppliers.
              </p>
              <button
                type="button"
                onClick={openAddSupplier}
                className="btn btn-primary"
                disabled={isReadOnly}
                style={{ padding: '0.65rem 1.25rem', borderRadius: '14px', fontSize: '0.86rem' }}
              >
                <Plus size={16} /> Add First Supplier
              </button>
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))',
                gap: '1rem',
              }}
            >
              {filteredSuppliers.map((sup) => {
                const supPOs = purchaseOrders.filter((po) => po.supplierId === sup.id);
                const supSpend = supPOs
                  .filter((po) => po.status === 'received' || po.status === 'closed')
                  .reduce((sum, po) => sum + (po.totalAmount || 0), 0);
                const initials = sup.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((w) => w[0]?.toUpperCase() || '')
                  .join('');

                return (
                  <div
                    key={sup.id}
                    style={{
                      background: '#ffffff',
                      borderRadius: '18px',
                      border: '1px solid #e2e8f0',
                      padding: '1.25rem',
                      boxShadow: '0 2px 10px rgba(0,0,0,0.03)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.9rem',
                    }}
                  >
                    {/* Header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                        <div
                          style={{
                            width: '42px',
                            height: '42px',
                            borderRadius: '12px',
                            background: 'rgba(var(--primary-rgb, 2, 132, 199), 0.1)',
                            color: 'var(--primary, #0284c7)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 900,
                            fontSize: '0.95rem',
                            flexShrink: 0,
                          }}
                        >
                          {initials || 'SP'}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <h4 style={{ margin: 0, fontSize: '1.04rem', fontWeight: 900, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {sup.name}
                          </h4>
                          {sup.contactPerson && (
                            <div style={{ fontSize: '0.76rem', color: '#64748b', fontWeight: 600, marginTop: '2px' }}>
                              Attn: {sup.contactPerson}
                            </div>
                          )}
                        </div>
                      </div>
                      {sup.paymentTerms && (
                        <span
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 800,
                            background: '#f1f5f9',
                            color: '#475569',
                            padding: '3px 9px',
                            borderRadius: '8px',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {sup.paymentTerms}
                        </span>
                      )}
                    </div>

                    {/* Contact Info */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.8rem', color: '#475569' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <Phone size={13} style={{ color: 'var(--primary, #0284c7)' }} />
                        <span style={{ fontWeight: 600 }}>{sup.phone}</span>
                      </div>
                      {sup.email && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          <Mail size={13} color="#64748b" />
                          <span>{sup.email}</span>
                        </div>
                      )}
                      {sup.address && (
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.45rem' }}>
                          <MapPin size={13} color="#64748b" style={{ marginTop: '2px', flexShrink: 0 }} />
                          <span>{sup.address}</span>
                        </div>
                      )}
                      {sup.gstin && (
                        <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 600 }}>
                          GSTIN: {sup.gstin}
                        </div>
                      )}
                    </div>

                    {/* Catalog & PO Metrics */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr 1fr',
                        gap: '0.5rem',
                        background: '#f8fafc',
                        borderRadius: '12px',
                        padding: '0.65rem',
                        border: '1px solid #f1f5f9',
                        textAlign: 'center',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.66rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Catalog</div>
                        <div style={{ fontSize: '1rem', fontWeight: 900, color: 'var(--primary, #0284c7)' }}>{sup.catalog?.length || 0}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.66rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Orders</div>
                        <div style={{ fontSize: '1rem', fontWeight: 900, color: '#0f172a' }}>{supPOs.length}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.66rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Spend</div>
                        <div style={{ fontSize: '0.95rem', fontWeight: 900, color: '#059669' }}>₹{supSpend.toLocaleString('en-IN')}</div>
                      </div>
                    </div>

                    {/* Footer Actions */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem', paddingTop: '0.4rem', borderTop: '1px solid #f1f5f9', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', gap: '0.45rem' }}>
                        <button
                          type="button"
                          onClick={() => {
                            resetCatalogForm();
                            setCatalogSupplierId(sup.id);
                          }}
                          style={{
                            padding: '0.42rem 0.78rem',
                            borderRadius: '9px',
                            border: '1px solid rgba(var(--primary-rgb, 2, 132, 199), 0.25)',
                            background: 'rgba(var(--primary-rgb, 2, 132, 199), 0.08)',
                            color: 'var(--primary, #0369a1)',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.32rem',
                          }}
                        >
                          <Tag size={13} /> Catalog ({sup.catalog?.length || 0})
                        </button>
                        <button
                          type="button"
                          disabled={isReadOnly}
                          onClick={() => onCreatePOFromSupplier({ supplierId: sup.id, items: [] })}
                          style={{
                            padding: '0.42rem 0.78rem',
                            borderRadius: '9px',
                            border: 'none',
                            background: 'var(--primary, #0284c7)',
                            color: '#ffffff',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.32rem',
                          }}
                        >
                          <ShoppingCart size={13} /> New PO
                        </button>
                      </div>

                      <div style={{ display: 'flex', gap: '0.3rem' }}>
                        <button
                          type="button"
                          onClick={() =>
                            window.open(`https://wa.me/${formatWhatsAppPhone(sup.phone)}`, '_blank')
                          }
                          style={{
                            width: '30px',
                            height: '30px',
                            borderRadius: '8px',
                            border: '1px solid #bbf7d0',
                            background: '#f0fdf4',
                            color: '#15803d',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                          title="Message on WhatsApp"
                        >
                          <MessageCircle size={13} />
                        </button>
                        <button
                          type="button"
                          disabled={isReadOnly}
                          onClick={() => openEditSupplier(sup)}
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
                            justifyContent: 'center',
                          }}
                          title="Edit supplier"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          disabled={isReadOnly}
                          onClick={() => {
                            if (confirm(`Delete supplier "${sup.name}"? Existing Purchase Orders will keep their snapshot.`)) {
                              deleteSupplier(sup.id);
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
                            justifyContent: 'center',
                          }}
                          title="Delete supplier"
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

      {/* ── VIEW 2: PRICE COMPARISON MATRIX ── */}
      {subView === 'price_comparison' && (
        <>
          {comparisonRows.length === 0 ? (
            <div
              style={{
                background: '#ffffff',
                borderRadius: '20px',
                border: '1.5px dashed #cbd5e1',
                padding: '3.5rem 2rem',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '18px',
                  background: 'rgba(var(--primary-rgb, 2, 132, 199), 0.1)',
                  color: 'var(--primary, #0284c7)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 1rem',
                }}
              >
                <ArrowLeftRight size={28} />
              </div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.45rem' }}>
                {onlyMultiSupplier ? 'No Multi-Supplier Matches Yet' : 'No Catalog Prices Recorded Yet'}
              </h3>
              <p style={{ fontSize: '0.86rem', color: '#64748b', maxWidth: '460px', margin: '0 auto 1.25rem' }}>
                Open any supplier&apos;s <strong>Catalog</strong> in the Directory tab and add items with their unit prices. Link items to your inventory to compare quotes side-by-side!
              </p>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSubView('directory')}
                style={{ padding: '0.6rem 1.15rem', borderRadius: '12px', fontSize: '0.85rem' }}
              >
                Go to Supplier Directory
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              {comparisonRows.map((row) => (
                <div
                  key={row.key}
                  style={{
                    background: '#ffffff',
                    borderRadius: '16px',
                    border: '1px solid #e2e8f0',
                    padding: '1.15rem 1.25rem',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.02)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.85rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
                        {row.itemName}
                      </h4>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', background: '#f1f5f9', padding: '2px 8px', borderRadius: '6px' }}>
                        per {row.unit}
                      </span>
                      {row.offers.length >= 2 && row.maxSavings > 0 && (
                        <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#047857', background: '#dcfce7', padding: '2px 8px', borderRadius: '6px' }}>
                          Save up to ₹{row.maxSavings.toLocaleString('en-IN')}/{row.unit}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isReadOnly}
                      onClick={() => {
                        const best = row.offers[0];
                        onCreatePOFromSupplier({
                          supplierId: best.supplierId,
                          items: [
                            {
                              inventoryItemId: row.inventoryItemId,
                              itemName: row.itemName,
                              category: row.category,
                              unit: best.catalogItem.unit,
                              quantityOrdered: 1,
                              unitPrice: best.catalogItem.unitPrice,
                            },
                          ],
                        });
                      }}
                      style={{
                        padding: '0.42rem 0.85rem',
                        borderRadius: '9px',
                        border: 'none',
                        background: '#059669',
                        color: '#ffffff',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                      }}
                    >
                      <ShoppingCart size={13} /> Order Best Price (₹{row.lowestPrice.toLocaleString('en-IN')})
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.65rem' }}>
                    {row.offers.map((offer, idx) => {
                      const isBest = idx === 0;
                      const pctDiff =
                        row.lowestPrice > 0 && !isBest
                          ? Math.round(((offer.catalogItem.unitPrice - row.lowestPrice) / row.lowestPrice) * 100)
                          : 0;

                      return (
                        <div
                          key={`${offer.supplierId}-${offer.catalogItem.id}`}
                          style={{
                            borderRadius: '12px',
                            border: isBest ? '1.5px solid #10b981' : '1px solid #e2e8f0',
                            background: isBest ? '#f0fdf4' : '#f8fafc',
                            padding: '0.8rem 0.9rem',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.35rem',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <strong style={{ fontSize: '0.84rem', color: '#0f172a' }}>{offer.supplierName}</strong>
                            {isBest ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.66rem', fontWeight: 800, color: '#047857', background: '#bbf7d0', padding: '1px 6px', borderRadius: '6px' }}>
                                <Award size={11} /> BEST
                              </span>
                            ) : pctDiff > 0 ? (
                              <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#dc2626', background: '#fee2e2', padding: '1px 6px', borderRadius: '6px' }}>
                                +{pctDiff}%
                              </span>
                            ) : null}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                            <span style={{ fontSize: '1.25rem', fontWeight: 900, color: isBest ? '#059669' : '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                              ₹{offer.catalogItem.unitPrice.toLocaleString('en-IN')}
                            </span>
                            {offer.catalogItem.leadTimeDays !== undefined && (
                              <span style={{ fontSize: '0.72rem', color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <Clock size={11} /> {offer.catalogItem.leadTimeDays}d lead
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={isReadOnly}
                            onClick={() =>
                              onCreatePOFromSupplier({
                                supplierId: offer.supplierId,
                                items: [
                                  {
                                    inventoryItemId: row.inventoryItemId,
                                    itemName: row.itemName,
                                    category: row.category,
                                    unit: offer.catalogItem.unit,
                                    quantityOrdered: 1,
                                    unitPrice: offer.catalogItem.unitPrice,
                                  },
                                ],
                              })
                            }
                            style={{
                              marginTop: '0.2rem',
                              padding: '0.35rem 0.65rem',
                              borderRadius: '8px',
                              border: '1px solid #cbd5e1',
                              background: '#ffffff',
                              color: '#334155',
                              fontSize: '0.73rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            Order from {offer.supplierName}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ── Add / Edit Supplier Modal (Polished) ── */}
      {supplierModalOpen && (
        <div
          onClick={() => setSupplierModalOpen(false)}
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
              maxWidth: '580px',
              maxHeight: '90vh',
              overflow: 'hidden',
              boxShadow: '0 25px 70px rgba(15, 23, 42, 0.28)',
              display: 'flex',
              flexDirection: 'column',
              border: '1px solid #e2e8f0',
            }}
          >
            <div style={{ padding: '1.2rem 1.5rem', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'rgba(var(--primary-rgb, 2, 132, 199), 0.1)', color: 'var(--primary, #0284c7)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Building2 size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontWeight: 900, fontSize: '1.15rem', color: '#0f172a' }}>
                    {editingSupplierId ? 'Edit Supplier' : 'Add Dental Supplier'}
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: '#64748b' }}>
                    Store contact info, GSTIN, and payment terms for quick ordering.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSupplierModalOpen(false)}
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
              id="supplier-form"
              onSubmit={handleSaveSupplier}
              style={{ padding: '1.35rem 1.5rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.95rem', background: '#fcfcfd' }}
            >
              <div>
                <label style={fieldLabelStyle}>Supplier / Company Name *</label>
                <input
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  placeholder="e.g. Metro Dental Supplies Pvt Ltd"
                  style={{ ...fieldInputStyle, height: '42px', borderRadius: '11px' }}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={fieldLabelStyle}>Contact Person</label>
                  <input
                    value={supContact}
                    onChange={(e) => setSupContact(e.target.value)}
                    placeholder="e.g. Rajesh Sharma"
                    style={{ ...fieldInputStyle, height: '42px', borderRadius: '11px' }}
                  />
                </div>
                <div>
                  <label style={fieldLabelStyle}>Phone / WhatsApp *</label>
                  <input
                    value={supPhone}
                    onChange={(e) => setSupPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    style={{ ...fieldInputStyle, height: '42px', borderRadius: '11px' }}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={fieldLabelStyle}>Email</label>
                  <input
                    type="text"
                    inputMode="email"
                    autoComplete="off"
                    value={supEmail}
                    onChange={(e) => setSupEmail(e.target.value)}
                    placeholder="orders@vendor.com"
                    style={{ ...fieldInputStyle, height: '42px', borderRadius: '11px' }}
                  />
                </div>
                <div>
                  <label style={fieldLabelStyle}>Payment Terms</label>
                  <select
                    value={supTerms}
                    onChange={(e) => setSupTerms(e.target.value)}
                    style={{ ...fieldSelectStyle, height: '42px', borderRadius: '11px' }}
                  >
                    <option value="COD">Cash on Delivery (COD)</option>
                    <option value="Advance">100% Advance</option>
                    <option value="Net 7">Net 7 Days</option>
                    <option value="Net 15">Net 15 Days</option>
                    <option value="Net 30">Net 30 Days</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={fieldLabelStyle}>Address</label>
                  <input
                    value={supAddress}
                    onChange={(e) => setSupAddress(e.target.value)}
                    placeholder="Warehouse / city address"
                    style={{ ...fieldInputStyle, height: '42px', borderRadius: '11px' }}
                  />
                </div>
                <div>
                  <label style={fieldLabelStyle}>GSTIN</label>
                  <input
                    value={supGstin}
                    onChange={(e) => setSupGstin(e.target.value)}
                    placeholder="Optional GST number"
                    style={{ ...fieldInputStyle, height: '42px', borderRadius: '11px' }}
                  />
                </div>
              </div>

              <div>
                <label style={fieldLabelStyle}>Notes</label>
                <input
                  value={supNotes}
                  onChange={(e) => setSupNotes(e.target.value)}
                  placeholder="e.g. Free delivery above ₹3000"
                  style={{ ...fieldInputStyle, height: '42px', borderRadius: '11px' }}
                />
              </div>
            </form>

            <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid #f1f5f9', background: '#ffffff', display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', flexShrink: 0 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSupplierModalOpen(false)}
                style={{ padding: '0.6rem 1.15rem', borderRadius: '12px', fontSize: '0.86rem' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="supplier-form"
                disabled={isSubmitting || isReadOnly}
                className="btn btn-primary"
                style={{ padding: '0.6rem 1.35rem', borderRadius: '12px', fontSize: '0.86rem', fontWeight: 800 }}
              >
                {isSubmitting ? 'Saving...' : editingSupplierId ? 'Update Supplier' : 'Save Supplier'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Supplier Catalog & Pricing Drawer ── */}
      {catalogSupplier && (
        <div
          onClick={() => setCatalogSupplierId(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(10px)',
            zIndex: 1220,
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#ffffff',
              width: '100%',
              maxWidth: '620px',
              height: '100vh',
              overflowY: 'auto',
              boxShadow: '-10px 0 40px rgba(0,0,0,0.18)',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div style={{ padding: '1.35rem 1.5rem', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--primary, #0284c7)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Supplier Product Catalog & Pricing
                </div>
                <h3 style={{ margin: '0.2rem 0 0', fontWeight: 900, fontSize: '1.25rem', color: '#0f172a' }}>
                  {catalogSupplier.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCatalogSupplierId(null)}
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
              onSubmit={handleSaveCatalogItem}
              style={{
                padding: '1.25rem 1.5rem',
                background: '#f8fafc',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 800, fontSize: '0.85rem', color: '#1e293b' }}>
                  {editingCatId ? 'Edit Catalog Item' : 'Add Item to Supplier Catalog'}
                </span>
                {editingCatId && (
                  <button
                    type="button"
                    onClick={resetCatalogForm}
                    style={{ background: 'none', border: 'none', color: '#64748b', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div>
                <label style={{ fontSize: '0.73rem', fontWeight: 800, color: '#475569', display: 'block', marginBottom: '0.3rem' }}>
                  Link to Clinic Inventory Item (for Price Comparison & Auto-Restock)
                </label>
                <select
                  value={catInventoryId}
                  onChange={(e) => handleSelectInventoryLink(e.target.value)}
                  style={{ ...fieldSelectStyle, height: '38px', fontSize: '0.83rem', borderRadius: '9px' }}
                >
                  <option value="">-- Optional: Link existing inventory item --</option>
                  {inventoryItems.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.name} ({inv.unit})
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '0.6rem' }}>
                <div>
                  <label style={{ fontSize: '0.73rem', fontWeight: 800, color: '#475569', display: 'block', marginBottom: '0.25rem' }}>Item Name *</label>
                  <input
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="Product name"
                    style={{ ...fieldInputStyle, height: '38px', fontSize: '0.83rem', borderRadius: '9px' }}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.73rem', fontWeight: 800, color: '#475569', display: 'block', marginBottom: '0.25rem' }}>Category</label>
                  <select
                    value={catCategory}
                    onChange={(e) => setCatCategory(e.target.value as InventoryCategory)}
                    style={{ ...fieldSelectStyle, height: '38px', fontSize: '0.83rem', borderRadius: '9px' }}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 0.9fr 0.8fr', gap: '0.6rem' }}>
                <div>
                  <label style={{ fontSize: '0.73rem', fontWeight: 800, color: '#475569', display: 'block', marginBottom: '0.25rem' }}>Unit *</label>
                  <input
                    value={catUnit}
                    onChange={(e) => setCatUnit(e.target.value)}
                    placeholder="Boxes"
                    style={{ ...fieldInputStyle, height: '38px', fontSize: '0.83rem', borderRadius: '9px' }}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.73rem', fontWeight: 800, color: '#475569', display: 'block', marginBottom: '0.25rem' }}>Unit Price *</label>
                  <div style={{ position: 'relative' }}>
                    <span style={{ position: 'absolute', left: '0.6rem', top: '50%', transform: 'translateY(-50%)', fontSize: '0.78rem', fontWeight: 700, color: '#94a3b8' }}>₹</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={catPrice}
                      onChange={(e) => setCatPrice(e.target.value === '' ? '' : Number(e.target.value))}
                      placeholder="450"
                      style={{ ...fieldInputStyle, height: '38px', fontSize: '0.83rem', fontWeight: 800, borderRadius: '9px', paddingLeft: '1.35rem' }}
                      required
                    />
                  </div>
                </div>
                <div>
                  <label style={{ fontSize: '0.73rem', fontWeight: 800, color: '#475569', display: 'block', marginBottom: '0.25rem' }}>SKU</label>
                  <input
                    value={catSku}
                    onChange={(e) => setCatSku(e.target.value)}
                    placeholder="SKU-12"
                    style={{ ...fieldInputStyle, height: '38px', fontSize: '0.83rem', borderRadius: '9px' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.73rem', fontWeight: 800, color: '#475569', display: 'block', marginBottom: '0.25rem' }}>Lead (Days)</label>
                  <input
                    type="number"
                    min="0"
                    value={catLeadDays}
                    onChange={(e) => setCatLeadDays(e.target.value === '' ? '' : Number(e.target.value))}
                    style={{ ...fieldInputStyle, height: '38px', fontSize: '0.83rem', borderRadius: '9px' }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="submit"
                  disabled={isSubmitting || isReadOnly}
                  className="btn btn-primary"
                  style={{ padding: '0.52rem 1.05rem', borderRadius: '10px', fontSize: '0.82rem' }}
                >
                  {isSubmitting ? 'Saving...' : editingCatId ? 'Update Price' : '+ Add to Catalog'}
                </button>
              </div>
            </form>

            <div style={{ padding: '1.25rem 1.5rem', flex: 1 }}>
              <div style={{ fontWeight: 800, fontSize: '0.85rem', color: '#1e293b', marginBottom: '0.75rem' }}>
                Priced Items ({catalogSupplier.catalog?.length || 0})
              </div>

              {!catalogSupplier.catalog || catalogSupplier.catalog.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: '#94a3b8', fontSize: '0.84rem' }}>
                  No products in {catalogSupplier.name}&apos;s catalog yet. Add items above to enable 1-click PO pricing and supplier price comparison.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  {catalogSupplier.catalog.map((cat) => (
                    <div
                      key={cat.id}
                      style={{
                        padding: '0.8rem 0.95rem',
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        background: '#ffffff',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.75rem',
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#0f172a' }}>
                          {cat.itemName}
                        </div>
                        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                          <span>Unit: {cat.unit}</span>
                          {cat.sku && <span>• SKU: {cat.sku}</span>}
                          {cat.leadTimeDays !== undefined && <span>• {cat.leadTimeDays}d lead</span>}
                          {cat.inventoryItemId && (
                            <span style={{ color: '#059669', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                              • <CheckCircle2 size={11} /> Linked to Stock
                            </span>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <div style={{ fontWeight: 900, fontSize: '1rem', color: 'var(--primary, #0284c7)', marginRight: '0.25rem', fontVariantNumeric: 'tabular-nums' }}>
                          ₹{cat.unitPrice.toLocaleString('en-IN')}
                        </div>
                        <button
                          type="button"
                          disabled={isReadOnly}
                          onClick={() => handleEditCatalogItem(cat)}
                          style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '7px',
                            border: '1px solid #e2e8f0',
                            background: '#ffffff',
                            color: '#64748b',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                          title="Edit"
                        >
                          <Edit2 size={12} />
                        </button>
                        <button
                          type="button"
                          disabled={isReadOnly}
                          onClick={() => {
                            if (confirm(`Remove "${cat.itemName}" from ${catalogSupplier.name}'s catalog?`)) {
                              removeCatalogItem(catalogSupplier.id, cat.id);
                            }
                          }}
                          style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '7px',
                            border: '1px solid #fee2e2',
                            background: '#fff1f2',
                            color: '#dc2626',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                          title="Remove"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
