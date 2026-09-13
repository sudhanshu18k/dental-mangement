'use client';

import { useState, useEffect } from 'react';
import { collection, query, where, orderBy, onSnapshot, QueryConstraint } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Appointment } from '@/types';
import { useAppointmentsStore } from '@/store';

interface SyncListenerEntry {
  unsub: () => void;
  subscribers: number;
}

const activeListeners = new Map<string, SyncListenerEntry>();

export interface UseSyncAppointmentsOptions {
  startDate?: string;
  endDate?: string;
  enabled?: boolean;
}

export function useSyncAppointments(
  clinicId: string | null,
  options?: UseSyncAppointmentsOptions
) {
  const enabled = options?.enabled ?? true;
  const startDate = options?.startDate;
  const endDate = options?.endDate;

  const [loading, setLoading] = useState(!useAppointmentsStore.getState().appointments.length);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!clinicId || !enabled) {
      setLoading(false);
      return;
    }

    // Clear stale data if clinic changed
    useAppointmentsStore.getState().clearStaleData(clinicId);

    const listenerKey = `appointments_${clinicId}_${startDate || 'min'}_${endDate || 'max'}`;
    const existing = activeListeners.get(listenerKey);

    if (existing) {
      existing.subscribers += 1;
      setLoading(false);
    } else {
      useAppointmentsStore.getState().setIsLoading(true);
      setLoading(true);

      const colRef = collection(db, 'clinics', clinicId, 'appointments');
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
          const appointments = snap.docs.map((d) => ({
            ...(d.data() as Appointment),
            id: d.id,
          }));
          useAppointmentsStore.getState().setAppointments(appointments);
          setLoading(false);
          setError(null);
        },
        (err) => {
          console.error(`Error syncing appointments for clinic ${clinicId}:`, err);
          setError(err);
          setLoading(false);
          useAppointmentsStore.getState().setIsLoading(false);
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
