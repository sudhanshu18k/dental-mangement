'use client';

import { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { LabOrder } from '@/types';
import { useLabOrdersStore } from '@/store';

interface SyncListenerEntry {
  unsub: () => void;
  subscribers: number;
}

const activeLabOrderListeners = new Map<string, SyncListenerEntry>();

export interface UseSyncLabOrdersOptions {
  enabled?: boolean;
}

export function useSyncLabOrders(
  clinicId: string | null,
  options?: UseSyncLabOrdersOptions
) {
  const enabled = options?.enabled ?? true;
  const [loading, setLoading] = useState(
    !useLabOrdersStore.getState().labOrders.length
  );
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!clinicId || !enabled) {
      setLoading(false);
      return;
    }

    useLabOrdersStore.getState().clearStaleData(clinicId);

    const listenerKey = `labOrders_${clinicId}`;
    const existing = activeLabOrderListeners.get(listenerKey);

    if (existing) {
      existing.subscribers += 1;
      setLoading(false);
    } else {
      useLabOrdersStore.getState().setIsLoading(true);
      setLoading(true);

      const colRef = collection(db, 'clinics', clinicId, 'labOrders');
      const q = query(colRef, orderBy('createdAt', 'desc'));

      const unsub = onSnapshot(
        q,
        (snapshot) => {
          const orders: LabOrder[] = snapshot.docs.map((d) => ({
            ...(d.data() as LabOrder),
            id: d.id,
          }));
          useLabOrdersStore.getState().setLabOrders(orders);
          setLoading(false);
          setError(null);
        },
        (err) => {
          console.error(`Error in useSyncLabOrders (${clinicId}):`, err);
          setError(err);
          setLoading(false);
          useLabOrdersStore.getState().setIsLoading(false);
        }
      );

      activeLabOrderListeners.set(listenerKey, { unsub, subscribers: 1 });
    }

    return () => {
      const entry = activeLabOrderListeners.get(listenerKey);
      if (entry) {
        entry.subscribers -= 1;
        if (entry.subscribers <= 0) {
          entry.unsub();
          activeLabOrderListeners.delete(listenerKey);
        }
      }
    };
  }, [clinicId, enabled]);

  return { loading, error };
}

