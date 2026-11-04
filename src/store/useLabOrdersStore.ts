import { create } from 'zustand';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  updateDoc,
  getDocs,
  query,
  orderBy,
  limit,
  runTransaction
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { LabOrder, LabOrderStatus, isValidLabStatusTransition } from '@/types';
import { stripUndefined } from './helpers';
import { useClinicStore } from './useClinicStore';
import { useAuthStore } from './useAuthStore';

export interface LabOrdersState {
  labOrders: LabOrder[];
  isLoading: boolean;
  error: string | null;
  lastSyncedClinicId: string | null;
  setLabOrders: (orders: LabOrder[]) => void;
  setIsLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
  clearStaleData: (newClinicId: string | null) => void;
  addLabOrder: (order: Omit<LabOrder, 'id' | 'labOrderNumber' | 'createdAt' | 'updatedAt' | 'clinicId' | 'createdBy'>) => Promise<string | null>;
  updateLabOrder: (id: string, updates: Partial<LabOrder>) => Promise<boolean>;
  updateStatus: (id: string, nextStatus: LabOrderStatus, reworkReason?: string) => Promise<boolean>;
  deleteLabOrder: (id: string) => Promise<boolean>;
  reset: () => void;
}

const initialState = {
  labOrders: [] as LabOrder[],
  isLoading: false,
  error: null as string | null,
  lastSyncedClinicId: null as string | null,
};

export const useLabOrdersStore = create<LabOrdersState>((set, get) => ({
  ...initialState,

  setLabOrders: (labOrders) => set({ labOrders, isLoading: false }),
  setIsLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),

  clearStaleData: (newClinicId) => {
    if (get().lastSyncedClinicId !== newClinicId) {
      set({ labOrders: [], lastSyncedClinicId: newClinicId, isLoading: true });
    }
  },

  addLabOrder: async (orderInput) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    const { userData } = useAuthStore.getState();
    if (!activeClinicId) return null;
    if (isReadOnly) {
      showReadOnlyToast();
      return null;
    }

    try {
      const clinicRef = doc(db, 'clinics', activeClinicId);
      const ordersColRef = collection(db, 'clinics', activeClinicId, 'labOrders');
      const newOrderRef = doc(ordersColRef);
      const now = new Date().toISOString();
      const currentUserName = userData?.name || 'Clinic Staff';

      let nextOrderNumber = 'LAB-1001';

      // Use a Firestore transaction on the clinic doc to guarantee unique sequential numbers
      await runTransaction(db, async (transaction) => {
        const clinicSnap = await transaction.get(clinicRef);
        let currentSequence = 1000;
        if (clinicSnap.exists()) {
          const data = clinicSnap.data();
          if (typeof data.lastLabOrderNumber === 'number') {
            currentSequence = data.lastLabOrderNumber;
          }
        }
        currentSequence += 1;
        nextOrderNumber = `LAB-${currentSequence}`;

        transaction.update(clinicRef, { lastLabOrderNumber: currentSequence });
      });

      const fullOrder: LabOrder = {
        ...orderInput,
        id: newOrderRef.id,
        clinicId: activeClinicId,
        labOrderNumber: nextOrderNumber,
        status: orderInput.status || 'impression_sent',
        createdBy: currentUserName,
        createdAt: now,
        updatedAt: now,
      };

      await setDoc(newOrderRef, stripUndefined(fullOrder));
      return newOrderRef.id;
    } catch (err) {
      console.error('Failed to create lab order:', err);
      // Fallback without transaction if clinic update is restricted
      try {
        const ordersColRef = collection(db, 'clinics', activeClinicId, 'labOrders');
        const fallbackRef = doc(ordersColRef);
        const fallbackNum = `LAB-${Date.now().toString().slice(-4)}`;
        const now = new Date().toISOString();
        const currentUserName = userData?.name || 'Clinic Staff';

        const fullOrder: LabOrder = {
          ...orderInput,
          id: fallbackRef.id,
          clinicId: activeClinicId,
          labOrderNumber: fallbackNum,
          status: orderInput.status || 'impression_sent',
          createdBy: currentUserName,
          createdAt: now,
          updatedAt: now,
        };

        await setDoc(fallbackRef, stripUndefined(fullOrder));
        return fallbackRef.id;
      } catch (innerErr) {
        console.error('Fallback lab order creation failed:', innerErr);
        return null;
      }
    }
  },

  updateLabOrder: async (id: string, updates: Partial<LabOrder>) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    const { userData } = useAuthStore.getState();
    if (!activeClinicId) return false;
    if (isReadOnly) {
      showReadOnlyToast();
      return false;
    }

    try {
      const orderRef = doc(db, 'clinics', activeClinicId, 'labOrders', id);
      const payload = {
        ...updates,
        updatedBy: userData?.name || 'Clinic Staff',
        updatedAt: new Date().toISOString(),
      };
      await updateDoc(orderRef, stripUndefined(payload));
      return true;
    } catch (err) {
      console.error('Failed to update lab order:', err);
      return false;
    }
  },

  updateStatus: async (id: string, nextStatus: LabOrderStatus, reworkReason?: string) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    const { userData } = useAuthStore.getState();
    if (!activeClinicId) return false;
    if (isReadOnly) {
      showReadOnlyToast();
      return false;
    }

    const currentOrder = get().labOrders.find((o) => o.id === id);
    if (!currentOrder) return false;

    // Validate transition
    if (!isValidLabStatusTransition(currentOrder.status, nextStatus)) {
      console.warn(`Invalid lab order transition from ${currentOrder.status} to ${nextStatus}`);
    }

    try {
      const orderRef = doc(db, 'clinics', activeClinicId, 'labOrders', id);
      const now = new Date().toISOString();
      const todayDate = now.split('T')[0];

      const updates: Partial<LabOrder> = {
        status: nextStatus,
        updatedBy: userData?.name || 'Clinic Staff',
        updatedAt: now,
      };

      if (nextStatus === 'received' && !currentOrder.receivedDate) {
        updates.receivedDate = todayDate;
      }
      if (nextStatus === 'completed' && !currentOrder.completedDate) {
        updates.completedDate = todayDate;
      }
      if (nextStatus === 'rework_needed') {
        const historyEntry = {
          date: todayDate,
          reason: reworkReason || 'Rework requested by clinician',
          previousStatus: currentOrder.status,
        };
        updates.reworkReason = reworkReason || currentOrder.reworkReason;
        updates.reworkHistory = [...(currentOrder.reworkHistory || []), historyEntry];
      }

      await updateDoc(orderRef, stripUndefined(updates));
      return true;
    } catch (err) {
      console.error('Failed to update lab order status:', err);
      return false;
    }
  },

  deleteLabOrder: async (id: string) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return false;
    if (isReadOnly) {
      showReadOnlyToast();
      return false;
    }

    try {
      await deleteDoc(doc(db, 'clinics', activeClinicId, 'labOrders', id));
      return true;
    } catch (err) {
      console.error('Failed to delete lab order:', err);
      return false;
    }
  },

  reset: () => set(initialState),
}));

