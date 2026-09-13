import { create } from 'zustand';
import { collection, doc, setDoc, deleteDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Appointment, FollowUp } from '@/types';
import { stripUndefined, getFollowUpRules } from './helpers';
import { useClinicStore } from './useClinicStore';

export interface AppointmentsState {
  appointments: Appointment[];
  isLoading: boolean;
  lastSyncedClinicId: string | null;
  setAppointments: (appointments: Appointment[]) => void;
  setIsLoading: (isLoading: boolean) => void;
  clearStaleData: (newClinicId: string | null) => void;
  addAppointment: (a: Appointment) => void;
  updateAppointment: (id: string, a: Partial<Appointment>) => void;
  deleteAppointment: (id: string) => void;
  generateFollowUpsForAppointment: (appt: Appointment) => Promise<void>;
  reset: () => void;
}

const initialState = {
  appointments: [] as Appointment[],
  isLoading: false,
  lastSyncedClinicId: null as string | null,
};

export const useAppointmentsStore = create<AppointmentsState>((set, get) => ({
  ...initialState,
  setAppointments: (appointments) => set({ appointments, isLoading: false }),
  setIsLoading: (isLoading) => set({ isLoading }),
  clearStaleData: (newClinicId) => {
    if (get().lastSyncedClinicId !== newClinicId) {
      set({ appointments: [], lastSyncedClinicId: newClinicId, isLoading: true });
    }
  },
  addAppointment: (a: Appointment) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return;
    if (isReadOnly) {
      showReadOnlyToast();
      return;
    }
    const ref = doc(collection(db, 'clinics', activeClinicId, 'appointments'));
    setDoc(ref, stripUndefined({ ...a, id: ref.id }));
  },
  updateAppointment: (id: string, a: Partial<Appointment>) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return;
    if (isReadOnly) {
      showReadOnlyToast();
      return;
    }
    setDoc(doc(db, 'clinics', activeClinicId, 'appointments', id), stripUndefined(a), { merge: true });
  },
  deleteAppointment: (id: string) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return;
    if (isReadOnly) {
      showReadOnlyToast();
      return;
    }
    deleteDoc(doc(db, 'clinics', activeClinicId, 'appointments', id));
  },
  generateFollowUpsForAppointment: async (appt: Appointment) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return;
    if (isReadOnly) {
      showReadOnlyToast();
      return;
    }

    // Check if follow-ups already exist for this appointment
    const existingSnap = await getDocs(
      query(collection(db, 'clinics', activeClinicId, 'followUps'), where('appointmentId', '==', appt.id))
    );
    const existingLabels = existingSnap.docs.map((d) => (d.data() as FollowUp).notes || '');

    const now = new Date();

    if (appt.status === 'Completed') {
      const rules = getFollowUpRules(appt.treatmentType || 'general');

      if (appt.followUpDate) {
        const rule = rules[0] || { type: 'post_treatment', label: 'Follow-up' };
        if (!existingLabels.includes(rule.label)) {
          const ref = doc(collection(db, 'clinics', activeClinicId, 'followUps'));
          await setDoc(ref, {
            id: ref.id,
            patientId: appt.patientId,
            appointmentId: appt.id,
            type: rule.type,
            dueDate: appt.followUpDate,
            status: 'pending',
            treatmentType: appt.treatmentType || '',
            notes: rule.label,
            createdAt: now.toISOString(),
          });
        }
      } else {
        for (const rule of rules) {
          if (existingLabels.includes(rule.label)) continue;

          const dueDate = new Date(now);
          dueDate.setDate(dueDate.getDate() + rule.daysAfter);
          const ref = doc(collection(db, 'clinics', activeClinicId, 'followUps'));
          await setDoc(ref, {
            id: ref.id,
            patientId: appt.patientId,
            appointmentId: appt.id,
            type: rule.type,
            dueDate: dueDate.toISOString().split('T')[0],
            status: 'pending',
            treatmentType: appt.treatmentType || '',
            notes: rule.label,
            createdAt: now.toISOString(),
          });
        }
      }
    } else if (appt.status === 'Cancelled') {
      // Missed appointment follow-up (1 day later)
      if (!existingLabels.includes('Missed Appointment')) {
        const dueDate = new Date(now);
        dueDate.setDate(dueDate.getDate() + 1);
        const ref = doc(collection(db, 'clinics', activeClinicId, 'followUps'));
        await setDoc(ref, {
          id: ref.id,
          patientId: appt.patientId,
          appointmentId: appt.id,
          type: 'missed_appointment',
          dueDate: dueDate.toISOString().split('T')[0],
          status: 'pending',
          treatmentType: appt.treatmentType || '',
          notes: 'Missed Appointment',
          createdAt: now.toISOString(),
        });
      }
    }
  },
  reset: () => set(initialState),
}));
