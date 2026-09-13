'use client';

import { useState, useEffect } from 'react';
import { collection, query, where, orderBy, onSnapshot, QueryConstraint } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Invoice } from '@/types';
import { useInvoicesStore } from '@/store';

interface SyncListenerEntry {
  unsub: () => void;
  subscribers: number;
}

const activeListeners = new Map<string, SyncListenerEntry>();

export interface UseSyncInvoicesOptions {
  startDate?: string;
  endDate?: string;
  enabled?: boolean;
}

export function useSyncInvoices(
  clinicId: string | null,
  options?: UseSyncInvoicesOptions
) {
  const enabled = options?.enabled ?? true;
  const startDate = options?.startDate;
  const endDate = options?.endDate;

  const [loading, setLoading] = useState(!useInvoicesStore.getState().invoices.length);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!clinicId || !enabled) {
      setLoading(false);
      return;
    }

    // Clear stale data if clinic changed
    useInvoicesStore.getState().clearStaleData(clinicId);

    const listenerKey = `invoices_${clinicId}_${startDate || 'min'}_${endDate || 'max'}`;
    const existing = activeListeners.get(listenerKey);

    if (existing) {
      existing.subscribers += 1;
      setLoading(false);
    } else {
      useInvoicesStore.getState().setIsLoading(true);
      setLoading(true);

      const colRef = collection(db, 'clinics', clinicId, 'invoices');
      const constraints: QueryConstraint[] = [];

      if (startDate) {
        constraints.push(where('date', '>=', startDate));
      }
      if (endDate) {
        constraints.push(where('date', '<=', endDate));
      }
      constraints.push(orderBy('date', 'desc'));

      const q = query(colRef, ...constraints);

      const unsub = onSnapshot(
        q,
        (snap) => {
          const invoices = snap.docs.map((d) => ({
            ...(d.data() as Invoice),
            id: d.id,
          }));
          useInvoicesStore.getState().setInvoices(invoices);
          setLoading(false);
          setError(null);
        },
        (err) => {
          console.error(`Error syncing invoices for clinic ${clinicId}:`, err);
          setError(err);
          setLoading(false);
          useInvoicesStore.getState().setIsLoading(false);
        }
      );

      activeListeners.set(listenerKey, { unsub, subscribers: 1 });
    }

    return () => {
      const entry = activeListeners.get(listenerKey);
      if (entry) {
        entry.subscribers -= 1;
        if (entry.subscribers <= 0) {
          entry.unsub();
          activeListeners.delete(listenerKey);
        }
      }
    };
  }, [clinicId, startDate, endDate, enabled]);

  return { isLoading: loading, error };
}
