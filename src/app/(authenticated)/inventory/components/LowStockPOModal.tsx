'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useInventoryStore, useProcurementStore } from '@/store';
import { PreFillPOData } from './PurchaseOrdersTab';
import { fieldSelectStyle } from './procurementStyles';
import { X, Sparkles, Award, ShoppingCart, CheckSquare, Square, Plus, Minus } from 'lucide-react';

interface LowStockPOModalProps {
  open: boolean;
  onClose: () => void;
  onGeneratePO: (data: PreFillPOData) => void;
}

export default function LowStockPOModal({
  open,
  onClose,
  onGeneratePO,
}: LowStockPOModalProps) {
  const items = useInventoryStore((s) => s.items);
  const suppliers = useProcurementStore((s) => s.suppliers);

  const lowStockItems = useMemo(
    () =>
      items
        .filter((i) => i.currentStock <= i.minThreshold)
        .sort((a, b) => a.currentStock - b.currentStock),
    [items]
  );

  const bestOfferByItemId = useMemo(() => {
    const map = new Map<string, { supplierId: string; supplierName: string; unitPrice: number }>();
    lowStockItems.forEach((inv) => {
      let best: { supplierId: string; supplierName: string; unitPrice: number } | null = null;
      suppliers.forEach((sup) => {
        const match = (sup.catalog || []).find(
          (c) =>
            c.inventoryItemId === inv.id ||
            c.itemName.trim().toLowerCase() === inv.name.trim().toLowerCase()
        );
        if (match && (!best || match.unitPrice < best.unitPrice)) {
          best = {
            supplierId: sup.id,
            supplierName: sup.name,
            unitPrice: match.unitPrice,
          };
        }
      });
      if (best) {
        map.set(inv.id, best);
      }
    });
    return map;
  }, [lowStockItems, suppliers]);

  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [selectedMap, setSelectedMap] = useState<Record<string, boolean>>({});
  const [qtyMap, setQtyMap] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!open) return;
    const initSel: Record<string, boolean> = {};
    const initQty: Record<string, number> = {};
    lowStockItems.forEach((item) => {
      initSel[item.id] = true;
      initQty[item.id] = Math.max(1, item.minThreshold * 2 - item.currentStock);
    });
    setSelectedMap(initSel);
    setQtyMap(initQty);

    if (suppliers.length > 0) {
      const counts = new Map<string, number>();
      bestOfferByItemId.forEach((offer) => {
        counts.set(offer.supplierId, (counts.get(offer.supplierId) || 0) + 1);
      });
      let topSupId = suppliers[0].id;
      let topCount = 0;
      counts.forEach((cnt, supId) => {
        if (cnt > topCount) {
          topCount = cnt;
          topSupId = supId;
        }
      });
      setSelectedSupplierId(topSupId);
    } else {
      setSelectedSupplierId('');
    }
  }, [open, lowStockItems, suppliers, bestOfferByItemId]);

  if (!open) return null;

  const activeSupplier = suppliers.find((s) => s.id === selectedSupplierId);
  const selectedItemsList = lowStockItems.filter((i) => selectedMap[i.id]);

  const estimatedTotal = selectedItemsList.reduce((sum, item) => {
    const qty = qtyMap[item.id] || 1;
    const catMatch = activeSupplier?.catalog?.find(
      (c) =>
        c.inventoryItemId === item.id ||
        c.itemName.trim().toLowerCase() === item.name.trim().toLowerCase()
    );
    return sum + qty * (catMatch?.unitPrice ?? 0);
  }, 0);

  const handleProceed = () => {
    if (selectedItemsList.length === 0) {
      alert('Please select at least one low-stock item.');
      return;
    }

    const poItems = selectedItemsList.map((item) => {
      const catMatch = activeSupplier?.catalog?.find(
        (c) =>
          c.inventoryItemId === item.id ||
          c.itemName.trim().toLowerCase() === item.name.trim().toLowerCase()
      );
      return {
        inventoryItemId: item.id,
        itemName: item.name,
        category: item.category,
        unit: item.unit,
        quantityOrdered: Math.max(1, qtyMap[item.id] || 1),
        unitPrice: catMatch?.unitPrice ?? 0,
      };
    });

    onGeneratePO({
      supplierId: selectedSupplierId || undefined,
      items: poItems,
      notes: `Auto-generated from low-stock alert (${selectedItemsList.length} item${selectedItemsList.length > 1 ? 's' : ''})`,
    });
    onClose();
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(10px)',
        zIndex: 1260,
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
          maxWidth: '700px',
          maxHeight: '90vh',
          overflow: 'hidden',
          boxShadow: '0 25px 70px rgba(15, 23, 42, 0.28)',
          display: 'flex',
          flexDirection: 'column',
          border: '1px solid #e2e8f0',
        }}
      >
        {/* Sticky Header */}
        <div style={{ padding: '1.2rem 1.5rem', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: '#fef3c7', color: '#d97706', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Sparkles size={20} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontWeight: 900, fontSize: '1.15rem', color: '#0f172a' }}>
                Smart Reorder from Low-Stock Alerts
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: '#64748b' }}>
                {lowStockItems.length} item{lowStockItems.length !== 1 ? 's' : ''} currently at or below threshold
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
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

        {/* Body */}
        <div style={{ padding: '1.35rem 1.5rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1rem', background: '#fcfcfd' }}>
          <div>
            <label style={{ fontSize: '0.78rem', fontWeight: 800, color: '#334155', display: 'block', marginBottom: '0.35rem' }}>
              Select Supplier for this Purchase Order
            </label>
            <select
              value={selectedSupplierId}
              onChange={(e) => setSelectedSupplierId(e.target.value)}
              style={{ ...fieldSelectStyle, height: '42px', borderRadius: '11px', fontSize: '0.85rem' }}
            >
              <option value="">-- Choose or create supplier inside PO editor --</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.catalog?.length || 0} catalog items • {s.phone})
                </option>
              ))}
            </select>
          </div>

          {lowStockItems.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
              All inventory items are currently above their minimum thresholds!
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {lowStockItems.map((item) => {
                const isSelected = Boolean(selectedMap[item.id]);
                const isOut = item.currentStock === 0;
                const best = bestOfferByItemId.get(item.id);
                const selectedSupOffer = activeSupplier?.catalog?.find(
                  (c) =>
                    c.inventoryItemId === item.id ||
                    c.itemName.trim().toLowerCase() === item.name.trim().toLowerCase()
                );

                return (
                  <div
                    key={item.id}
                    style={{
                      padding: '0.8rem 0.95rem',
                      borderRadius: '13px',
                      border: isSelected
                        ? '1.5px solid var(--primary, #0284c7)'
                        : '1px solid #e2e8f0',
                      background: isSelected
                        ? 'rgba(var(--primary-rgb, 2, 132, 199), 0.04)'
                        : '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                    }}
                  >
                    <div
                      onClick={() => setSelectedMap({ ...selectedMap, [item.id]: !isSelected })}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', cursor: 'pointer', flex: 1, minWidth: 0 }}
                    >
                      {isSelected ? (
                        <CheckSquare size={19} style={{ color: 'var(--primary, #0284c7)', flexShrink: 0 }} />
                      ) : (
                        <Square size={19} color="#94a3b8" style={{ flexShrink: 0 }} />
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.name}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', fontSize: '0.72rem', marginTop: '3px' }}>
                          <span
                            style={{
                              fontWeight: 800,
                              color: isOut ? '#dc2626' : '#b45309',
                              background: isOut ? '#fee2e2' : '#fef3c7',
                              padding: '1px 7px',
                              borderRadius: '6px',
                            }}
                          >
                            Stock: {item.currentStock} / Min: {item.minThreshold} {item.unit}
                          </span>
                          {selectedSupOffer ? (
                            <span style={{ color: 'var(--primary, #0369a1)', fontWeight: 700 }}>
                              Catalog: ₹{selectedSupOffer.unitPrice}/{item.unit}
                            </span>
                          ) : best ? (
                            <span style={{ color: '#059669', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                              <Award size={11} /> Best: ₹{best.unitPrice} ({best.supplierName})
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        border: '1px solid #e2e8f0',
                        borderRadius: '9px',
                        height: '36px',
                        overflow: 'hidden',
                        background: '#f8fafc',
                        opacity: isSelected ? 1 : 0.45,
                        flexShrink: 0,
                      }}
                    >
                      <button
                        type="button"
                        disabled={!isSelected}
                        onClick={() =>
                          setQtyMap({ ...qtyMap, [item.id]: Math.max(1, (qtyMap[item.id] ?? 1) - 1) })
                        }
                        style={{ width: '28px', height: '100%', border: 'none', background: 'transparent', color: '#64748b', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Minus size={12} />
                      </button>
                      <input
                        type="number"
                        min="1"
                        disabled={!isSelected}
                        value={qtyMap[item.id] ?? 1}
                        onChange={(e) =>
                          setQtyMap({
                            ...qtyMap,
                            [item.id]: Math.max(1, parseInt(e.target.value, 10) || 1),
                          })
                        }
                        style={{
                          width: '48px',
                          height: '100%',
                          textAlign: 'center',
                          fontWeight: 800,
                          fontSize: '0.84rem',
                          border: 'none',
                          background: '#ffffff',
                          outline: 'none',
                        }}
                      />
                      <button
                        type="button"
                        disabled={!isSelected}
                        onClick={() =>
                          setQtyMap({ ...qtyMap, [item.id]: (qtyMap[item.id] ?? 1) + 1 })
                        }
                        style={{ width: '28px', height: '100%', border: 'none', background: 'transparent', color: '#64748b', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid #f1f5f9', background: '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', flexShrink: 0 }}>
          <div style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 600 }}>
            Selected: <strong>{selectedItemsList.length}</strong> item{selectedItemsList.length !== 1 ? 's' : ''}
            {estimatedTotal > 0 && (
              <span>
                {' '}• Est. Total: <strong style={{ color: 'var(--primary, #0284c7)' }}>₹{estimatedTotal.toLocaleString('en-IN')}</strong>
              </span>
            )}
          </div>
          <div style={{ display: 'flex', gap: '0.65rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              style={{ padding: '0.6rem 1.15rem', borderRadius: '12px', fontSize: '0.86rem' }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleProceed}
              disabled={selectedItemsList.length === 0}
              className="btn btn-primary"
              style={{ padding: '0.6rem 1.35rem', borderRadius: '12px', fontSize: '0.86rem', fontWeight: 800 }}
            >
              <ShoppingCart size={16} /> Review & Create PO
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
