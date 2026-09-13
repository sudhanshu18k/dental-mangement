'use client';

import { useState, useEffect } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Patient } from '@/types';
import { usePatientsStore } from '@/store';

interface SyncListenerEntry {
  unsub: () => void;
  subscribers: number;
}

const activeListeners = new Map<string, SyncListenerEntry>();

interface UseSyncPatientsOptions {
  enabled?: boolean;
}

export function useSyncPatients(
  clinicId: string | null,
  options?: UseSyncPatientsOptions
) {
  const enabled = options?.enabled ?? true;
  const [loading, setLoading] = useState(!usePatientsStore.getState().patients.length);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!clinicId || !enabled) {
      setLoading(false);
      return;
    }

    // Clear stale data if clinic changed
    usePatientsStore.getState().clearStaleData(clinicId);

    const listenerKey = `patients_${clinicId}`;
    const existing = activeListeners.get(listenerKey);

    if (existing) {
      existing.subscribers += 1;
      setLoading(false);
    } else {
      usePatientsStore.getState().setIsLoading(true);
      setLoading(true);

      const colRef = collection(db, 'clinics', clinicId, 'patients');
      const unsub = onSnapshot(
        colRef,
        (snap) => {
          const patients = snap.docs.map((d) => ({
            ...(d.data() as Patient),
            id: d.id,
          }));
          usePatientsStore.getState().setPatients(patients);
          setLoading(false);
          setError(null);
        },
        (err) => {
          console.error(`Error syncing patients for clinic ${clinicId}:`, err);
          setError(err);
          setLoading(false);
          usePatientsStore.getState().setIsLoading(false);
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
  }, [clinicId, enabled]);

  return { isLoading: loading, error };
}
