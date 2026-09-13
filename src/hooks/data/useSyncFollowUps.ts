'use client';

import { useState, useEffect } from 'react';
import { collection, doc, setDoc, query, where, orderBy, onSnapshot, QueryConstraint } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { FollowUp, FollowUpTemplate, FollowUpStatus } from '@/types';
import { useFollowUpsStore } from '@/store';

interface SyncListenerEntry {
  unsub: () => void;
  subscribers: number;
}

const activeFollowUpListeners = new Map<string, SyncListenerEntry>();
const activeTemplateListeners = new Map<string, SyncListenerEntry>();

export interface UseSyncFollowUpsOptions {
  status?: FollowUpStatus | 'all';
  syncTemplates?: boolean;
  enabled?: boolean;
}

export function useSyncFollowUps(
  clinicId: string | null,
  options?: UseSyncFollowUpsOptions
) {
  const enabled = options?.enabled ?? true;
  const status = options?.status ?? 'all';
  const syncTemplates = options?.syncTemplates ?? true;

  const [loading, setLoading] = useState(
    !useFollowUpsStore.getState().followUps.length
  );
  const [error, setError] = useState<Error | null>(null);

  // 1. Sync FollowUps
  useEffect(() => {
    if (!clinicId || !enabled) {
      setLoading(false);
      return;
    }

    useFollowUpsStore.getState().clearStaleData(clinicId);

    const listenerKey = `followUps_${clinicId}_${status}`;
    const existing = activeFollowUpListeners.get(listenerKey);

    if (existing) {
      existing.subscribers += 1;
      setLoading(false);
    } else {
      useFollowUpsStore.getState().setIsLoading(true);
      setLoading(true);

      const colRef = collection(db, 'clinics', clinicId, 'followUps');
      const constraints: QueryConstraint[] = [];

      if (status && status !== 'all') {
        constraints.push(where('status', '==', status));
      }
      constraints.push(orderBy('dueDate', 'desc'));

      const q = query(colRef, ...constraints);

      const unsub = onSnapshot(
        q,
        (snap) => {
          const followUps = snap.docs.map((d) => ({
            ...(d.data() as FollowUp),
            id: d.id,
          }));
          useFollowUpsStore.getState().setFollowUps(followUps);
          setLoading(false);
          setError(null);
        },
        (err) => {
          console.error(`Error syncing follow-ups for clinic ${clinicId}:`, err);
          setError(err);
          setLoading(false);
          useFollowUpsStore.getState().setIsLoading(false);
        }
      );

      activeFollowUpListeners.set(listenerKey, { unsub, subscribers: 1 });
    }

    return () => {
      const entry = activeFollowUpListeners.get(listenerKey);
      if (entry) {
        entry.subscribers -= 1;
        if (entry.subscribers <= 0) {
          entry.unsub();
          activeFollowUpListeners.delete(listenerKey);
        }
      }
    };
  }, [clinicId, status, enabled]);

  // 2. Sync FollowUpTemplates
  useEffect(() => {
    if (!clinicId || !enabled || !syncTemplates) {
      return;
    }

    const templateKey = `templates_${clinicId}`;
    const existing = activeTemplateListeners.get(templateKey);

    if (existing) {
      existing.subscribers += 1;
    } else {
      const colRef = collection(db, 'clinics', clinicId, 'followUpTemplates');
      const unsub = onSnapshot(
        colRef,
        async (snap) => {
          const templates = snap.docs.map((d) => ({
            ...(d.data() as FollowUpTemplate),
            id: d.id,
          }));
          if (templates.length === 0) {
            const defaults: Omit<FollowUpTemplate, 'id'>[] = [
              {
                name: 'Post Treatment Follow-up',
                type: 'post_treatment',
                message: "Hello {{patientName}}, this is a follow-up from *{{clinicName}}*. It's been *{{timeSinceVisit}}* since your *{{treatmentType}}*. How are you feeling? Please let us know if you have any pain or concerns.\n\n📅 *Your next visit is scheduled for:* {{followUpDate}}\n\nPlease reply to confirm or reschedule. 🙏",
                isDefault: true,
                createdAt: new Date().toISOString(),
              },
              {
                name: 'Routine Checkup Reminder',
                type: 'routine_checkup',
                message: "Hello {{patientName}}, it's been *{{timeSinceVisit}}* since your last visit at *{{clinicName}}*. Time for your routine dental checkup! 😊\n\n📅 *Suggested visit date:* {{followUpDate}}\n\nRegular checkups help keep your smile healthy. Please reply to book your appointment!",
                isDefault: true,
                createdAt: new Date().toISOString(),
              },
              {
                name: 'Missed Appointment',
                type: 'missed_appointment',
                message: "Hello {{patientName}}, we noticed you missed your appointment at *{{clinicName}}* on *{{appointmentDate}}*. It's been *{{timeSinceVisit}}* — we'd love to reschedule at your convenience!\n\n📅 *We suggest visiting on:* {{followUpDate}}\n\nPlease reply or call us to confirm. 📞",
                isDefault: true,
                createdAt: new Date().toISOString(),
              },
            ];
            for (const t of defaults) {
              const ref = doc(collection(db, 'clinics', clinicId, 'followUpTemplates'));
              await setDoc(ref, { ...t, id: ref.id });
            }
          } else {
            useFollowUpsStore.getState().setFollowUpTemplates(templates);
          }
        },
        (err) => {
          console.error(`Error syncing follow-up templates for clinic ${clinicId}:`, err);
        }
      );

      activeTemplateListeners.set(templateKey, { unsub, subscribers: 1 });
    }

    return () => {
      const entry = activeTemplateListeners.get(templateKey);
      if (entry) {
        entry.subscribers -= 1;
        if (entry.subscribers <= 0) {
          entry.unsub();
          activeTemplateListeners.delete(templateKey);
        }
      }
    };
  }, [clinicId, enabled, syncTemplates]);

  return { isLoading: loading, error };
}
