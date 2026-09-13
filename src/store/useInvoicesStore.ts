import { create } from 'zustand';
import { collection, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Invoice } from '@/types';
import { stripUndefined } from './helpers';
import { useClinicStore } from './useClinicStore';

export interface InvoicesState {
  invoices: Invoice[];
  isLoading: boolean;
  lastSyncedClinicId: string | null;
  setInvoices: (invoices: Invoice[]) => void;
  setIsLoading: (isLoading: boolean) => void;
  clearStaleData: (newClinicId: string | null) => void;
  addInvoice: (i: Invoice) => void;
  updateInvoice: (id: string, i: Partial<Invoice>) => void;
  deleteInvoice: (id: string) => void;
  reset: () => void;
}

const initialState = {
  invoices: [] as Invoice[],
  isLoading: false,
  lastSyncedClinicId: null as string | null,
};

export const useInvoicesStore = create<InvoicesState>((set, get) => ({
  ...initialState,
  setInvoices: (invoices) => set({ invoices, isLoading: false }),
  setIsLoading: (isLoading) => set({ isLoading }),
  clearStaleData: (newClinicId) => {
    if (get().lastSyncedClinicId !== newClinicId) {
      set({ invoices: [], lastSyncedClinicId: newClinicId, isLoading: true });
    }
  },
  addInvoice: (i: Invoice) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return;
    if (isReadOnly) {
      showReadOnlyToast();
      return;
    }
    const ref = doc(collection(db, 'clinics', activeClinicId, 'invoices'));
    setDoc(ref, stripUndefined({ ...i, id: ref.id }));
  },
  updateInvoice: (id: string, i: Partial<Invoice>) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return;
    if (isReadOnly) {
      showReadOnlyToast();
      return;
    }
    setDoc(doc(db, 'clinics', activeClinicId, 'invoices', id), stripUndefined(i), { merge: true });
  },
  deleteInvoice: (id: string) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return;
    if (isReadOnly) {
      showReadOnlyToast();
      return;
    }
    deleteDoc(doc(db, 'clinics', activeClinicId, 'invoices', id));
  },
  reset: () => set(initialState),
}));
