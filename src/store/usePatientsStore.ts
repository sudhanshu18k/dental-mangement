import { create } from 'zustand';
import { collection, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Patient } from '@/types';
import { stripUndefined } from './helpers';
import { useClinicStore } from './useClinicStore';

export interface PatientsState {
  patients: Patient[];
  setPatients: (patients: Patient[]) => void;
  addPatient: (p: Patient) => void;
  updatePatient: (id: string, p: Partial<Patient>) => void;
  deletePatient: (id: string) => void;
  reset: () => void;
}

const initialState = {
  patients: [] as Patient[],
};

export const usePatientsStore = create<PatientsState>((set) => ({
  ...initialState,
  setPatients: (patients) => set({ patients }),
  addPatient: (p: Patient) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return;
    if (isReadOnly) {
      showReadOnlyToast();
      return;
    }
    // Use the patient's own id as the Firestore doc ID so that references stay in sync.
    if (p.id) {
      const ref = doc(db, 'clinics', activeClinicId, 'patients', p.id);
      setDoc(ref, stripUndefined({ ...p }));
    } else {
      const ref = doc(collection(db, 'clinics', activeClinicId, 'patients'));
      setDoc(ref, stripUndefined({ ...p, id: ref.id }));
    }
  },
  updatePatient: (id: string, p: Partial<Patient>) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return;
    if (isReadOnly) {
      showReadOnlyToast();
      return;
    }
    setDoc(doc(db, 'clinics', activeClinicId, 'patients', id), stripUndefined(p), { merge: true });
  },
  deletePatient: (id: string) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return;
    if (isReadOnly) {
      showReadOnlyToast();
      return;
    }
    deleteDoc(doc(db, 'clinics', activeClinicId, 'patients', id));
  },
  reset: () => set(initialState),
}));
