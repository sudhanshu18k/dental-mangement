import { create } from 'zustand';
import { Clinic } from '@/types';

let toastTimer: NodeJS.Timeout | null = null;

export interface ClinicState {
  activeClinicId: string | null;
  activeClinic: Clinic | null;
  isReadOnly: boolean;
  subscriptionDaysLeft: number | null;
  toastMessage: string | null;
  setActiveClinicId: (id: string | null) => void;
  setActiveClinic: (clinic: Clinic | null) => void;
  setIsReadOnly: (isReadOnly: boolean) => void;
  setSubscriptionDaysLeft: (days: number | null) => void;
  setToastMessage: (msg: string | null) => void;
  showReadOnlyToast: () => void;
  reset: () => void;
}

const initialState = {
  activeClinicId: null,
  activeClinic: null,
  isReadOnly: false,
  subscriptionDaysLeft: null,
  toastMessage: null,
};

export const useClinicStore = create<ClinicState>((set, get) => ({
  ...initialState,
  setActiveClinicId: (activeClinicId) => set({ activeClinicId }),
  setActiveClinic: (activeClinic) => set({ activeClinic }),
  setIsReadOnly: (isReadOnly) => set({ isReadOnly }),
  setSubscriptionDaysLeft: (subscriptionDaysLeft) => set({ subscriptionDaysLeft }),
  setToastMessage: (toastMessage) => set({ toastMessage }),
  showReadOnlyToast: () => {
    if (toastTimer) clearTimeout(toastTimer);
    const activeClinic = get().activeClinic;
    const isPending = activeClinic?.subscriptionStatus === 'pending';
    const msg = isPending
      ? '⏳ Your account is pending admin approval. Please wait for activation.'
      : '🔒 Subscription expired — app is in read-only mode. Contact admin to renew.';
    set({ toastMessage: msg });
    toastTimer = setTimeout(() => {
      set({ toastMessage: null });
    }, 4000);
  },
  reset: () => {
    if (toastTimer) clearTimeout(toastTimer);
    set(initialState);
  },
}));
