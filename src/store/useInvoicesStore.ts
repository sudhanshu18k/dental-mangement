import { create } from 'zustand';
import { collection, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Invoice } from '@/types';
import { stripUndefined } from './helpers';
import { useClinicStore } from './useClinicStore';

export interface InvoicesState {
  invoices: Invoice[];
  setInvoices: (invoices: Invoice[]) => void;
  addInvoice: (i: Invoice) => void;
  updateInvoice: (id: string, i: Partial<Invoice>) => void;
  deleteInvoice: (id: string) => void;
  reset: () => void;
}

const initialState = {
  invoices: [] as Invoice[],
};

export const useInvoicesStore = create<InvoicesState>((set) => ({
  ...initialState,
  setInvoices: (invoices) => set({ invoices }),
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
