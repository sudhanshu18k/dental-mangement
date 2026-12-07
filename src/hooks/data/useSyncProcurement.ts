'use client';

import { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Supplier, PurchaseOrder } from '@/types';
import { useProcurementStore } from '@/store/useProcurementStore';

interface SyncListenerEntry {
  unsub: () => void;
  subscribers: number;
}

const activeSupplierListeners = new Map<string, SyncListenerEntry>();
const activePOListeners = new Map<string, SyncListenerEntry>();

export interface UseSyncProcurementOptions {
  syncSuppliers?: boolean;
  syncPurchaseOrders?: boolean;
  enabled?: boolean;
}

export function useSyncProcurement(
  clinicId: string | null,
  options?: UseSyncProcurementOptions
) {
  const enabled = options?.enabled ?? true;
  const syncSuppliers = options?.syncSuppliers ?? true;
  const syncPurchaseOrders = options?.syncPurchaseOrders ?? true;

  const [loading, setLoading] = useState(
    !useProcurementStore.getState().suppliers.length &&
      !useProcurementStore.getState().purchaseOrders.length
  );
  const [error, setError] = useState<Error | null>(null);

  // 1. Sync Suppliers
  useEffect(() => {
    if (!clinicId || !enabled || !syncSuppliers) {
      setLoading(false);
      return;
    }

    useProcurementStore.getState().clearStaleData(clinicId);

    const listenerKey = `suppliers_${clinicId}`;
    const existing = activeSupplierListeners.get(listenerKey);

    if (existing) {
      existing.subscribers += 1;
      setLoading(false);
    } else {
      useProcurementStore.getState().setIsLoading(true);
      setLoading(true);

      const colRef = collection(db, 'clinics', clinicId, 'suppliers');
      const q = query(colRef, orderBy('name', 'asc'));

      const unsub = onSnapshot(
        q,
        (snapshot) => {
          const suppliers: Supplier[] = snapshot.docs.map((d) => ({
            ...(d.data() as Supplier),
            id: d.id,
            catalog: (d.data() as Supplier).catalog || [],
          }));
          useProcurementStore.getState().setSuppliers(suppliers);
          useProcurementStore.getState().setError(null);
          setLoading(false);
          setError(null);
        },
        (err) => {
          const isPermError = err?.code === 'permission-denied';
          if (isPermError) {
            console.warn(`Firestore permission denied for suppliers (${clinicId}). Deploy firestore.rules to fix.`);
            useProcurementStore
              .getState()
              .setError('Missing Firestore permissions for suppliers & purchaseOrders. Please publish firestore.rules in Firebase Console.');
          } else {
            console.error(`Error in useSyncProcurement suppliers (${clinicId}):`, err);
            useProcurementStore.getState().setError(err.message);
          }
          setError(err);
          setLoading(false);
          useProcurementStore.getState().setIsLoading(false);
        }
      );

      activeSupplierListeners.set(listenerKey, { unsub, subscribers: 1 });
    }

    return () => {
      const entry = activeSupplierListeners.get(listenerKey);
      if (entry) {
        entry.subscribers -= 1;
        if (entry.subscribers <= 0) {
          entry.unsub();
          activeSupplierListeners.delete(listenerKey);
        }
      }
    };
  }, [clinicId, enabled, syncSuppliers]);

  // 2. Sync Purchase Orders
  useEffect(() => {
    if (!clinicId || !enabled || !syncPurchaseOrders) return;

    const listenerKey = `purchaseOrders_${clinicId}`;
    const existing = activePOListeners.get(listenerKey);

    if (existing) {
      existing.subscribers += 1;
    } else {
      const colRef = collection(db, 'clinics', clinicId, 'purchaseOrders');
      const q = query(colRef, orderBy('createdAt', 'desc'));

      const unsub = onSnapshot(
        q,
        (snapshot) => {
          const purchaseOrders: PurchaseOrder[] = snapshot.docs.map((d) => ({
            ...(d.data() as PurchaseOrder),
            id: d.id,
          }));
          useProcurementStore.getState().setPurchaseOrders(purchaseOrders);
          useProcurementStore.getState().setError(null);
        },
        (err) => {
          const isPermError = err?.code === 'permission-denied';
          if (isPermError) {
            console.warn(`Firestore permission denied for purchaseOrders (${clinicId}). Deploy firestore.rules to fix.`);
            useProcurementStore
              .getState()
              .setError('Missing Firestore permissions for suppliers & purchaseOrders. Please publish firestore.rules in Firebase Console.');
          } else {
            console.error(`Error in useSyncProcurement purchaseOrders (${clinicId}):`, err);
            useProcurementStore.getState().setError(err.message);
          }
          setError(err);
        }
      );

      activePOListeners.set(listenerKey, { unsub, subscribers: 1 });
    }

    return () => {
      const entry = activePOListeners.get(listenerKey);
      if (entry) {
        entry.subscribers -= 1;
        if (entry.subscribers <= 0) {
          entry.unsub();
          activePOListeners.delete(listenerKey);
        }
      }
    };
  }, [clinicId, enabled, syncPurchaseOrders]);

  return { loading, error };
}
