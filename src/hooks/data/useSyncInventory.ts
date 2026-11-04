'use client';

import { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { InventoryItem, InventoryBatch, InventoryMovement } from '@/types';
import { useInventoryStore } from '@/store';

interface SyncListenerEntry {
  unsub: () => void;
  subscribers: number;
}

const activeItemListeners = new Map<string, SyncListenerEntry>();
const activeBatchListeners = new Map<string, SyncListenerEntry>();
const activeMovementListeners = new Map<string, SyncListenerEntry>();

export interface UseSyncInventoryOptions {
  syncBatches?: boolean;
  syncMovements?: boolean;
  enabled?: boolean;
}

export function useSyncInventory(
  clinicId: string | null,
  options?: UseSyncInventoryOptions
) {
  const enabled = options?.enabled ?? true;
  const syncBatches = options?.syncBatches ?? true;
  const syncMovements = options?.syncMovements ?? true;

  const [loading, setLoading] = useState(
    !useInventoryStore.getState().items.length
  );
  const [error, setError] = useState<Error | null>(null);

  // 1. Sync Inventory Items
  useEffect(() => {
    if (!clinicId || !enabled) {
      setLoading(false);
      return;
    }

    useInventoryStore.getState().clearStaleData(clinicId);

    const listenerKey = `inventory_items_${clinicId}`;
    const existing = activeItemListeners.get(listenerKey);

    if (existing) {
      existing.subscribers += 1;
      setLoading(false);
    } else {
      useInventoryStore.getState().setIsLoading(true);
      setLoading(true);

      const colRef = collection(db, 'clinics', clinicId, 'inventory');
      const q = query(colRef, orderBy('name', 'asc'));

      const unsub = onSnapshot(
        q,
        (snapshot) => {
          const items: InventoryItem[] = snapshot.docs.map((d) => ({
            ...(d.data() as InventoryItem),
            id: d.id,
          }));
          useInventoryStore.getState().setItems(items);
          setLoading(false);
          setError(null);
        },
        (err) => {
          console.error(`Error in useSyncInventory items (${clinicId}):`, err);
          setError(err);
          setLoading(false);
          useInventoryStore.getState().setIsLoading(false);
        }
      );

      activeItemListeners.set(listenerKey, { unsub, subscribers: 1 });
    }

    return () => {
      const entry = activeItemListeners.get(listenerKey);
      if (entry) {
        entry.subscribers -= 1;
        if (entry.subscribers <= 0) {
          entry.unsub();
          activeItemListeners.delete(listenerKey);
        }
      }
    };
  }, [clinicId, enabled]);

  // 2. Sync Batches
  useEffect(() => {
    if (!clinicId || !enabled || !syncBatches) return;

    const listenerKey = `inventory_batches_${clinicId}`;
    const existing = activeBatchListeners.get(listenerKey);

    if (existing) {
      existing.subscribers += 1;
    } else {
      const colRef = collection(db, 'clinics', clinicId, 'inventoryBatches');
      const q = query(colRef, orderBy('expiryDate', 'asc'));

      const unsub = onSnapshot(
        q,
        (snapshot) => {
          const batches: InventoryBatch[] = snapshot.docs.map((d) => ({
            ...(d.data() as InventoryBatch),
            id: d.id,
          }));
          useInventoryStore.getState().setBatches(batches);
        },
        (err) => {
          console.error(`Error in useSyncInventory batches (${clinicId}):`, err);
        }
      );

      activeBatchListeners.set(listenerKey, { unsub, subscribers: 1 });
    }

    return () => {
      const entry = activeBatchListeners.get(listenerKey);
      if (entry) {
        entry.subscribers -= 1;
        if (entry.subscribers <= 0) {
          entry.unsub();
          activeBatchListeners.delete(listenerKey);
        }
      }
    };
  }, [clinicId, enabled, syncBatches]);

  // 3. Sync Recent Movements (last 100)
  useEffect(() => {
    if (!clinicId || !enabled || !syncMovements) return;

    const listenerKey = `inventory_movements_${clinicId}`;
    const existing = activeMovementListeners.get(listenerKey);

    if (existing) {
      existing.subscribers += 1;
    } else {
      const colRef = collection(db, 'clinics', clinicId, 'inventoryMovements');
      const q = query(colRef, orderBy('createdAt', 'desc'), limit(100));

      const unsub = onSnapshot(
        q,
        (snapshot) => {
          const movements: InventoryMovement[] = snapshot.docs.map((d) => ({
            ...(d.data() as InventoryMovement),
            id: d.id,
          }));
          useInventoryStore.getState().setMovements(movements);
        },
        (err) => {
          console.error(`Error in useSyncInventory movements (${clinicId}):`, err);
        }
      );

      activeMovementListeners.set(listenerKey, { unsub, subscribers: 1 });
    }

    return () => {
      const entry = activeMovementListeners.get(listenerKey);
      if (entry) {
        entry.subscribers -= 1;
        if (entry.subscribers <= 0) {
          entry.unsub();
          activeMovementListeners.delete(listenerKey);
        }
      }
    };
  }, [clinicId, enabled, syncMovements]);

  return { loading, error };
}

