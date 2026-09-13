import { create } from 'zustand';
import { collection, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { FollowUp, FollowUpTemplate } from '@/types';
import { stripUndefined } from './helpers';
import { useClinicStore } from './useClinicStore';

export interface FollowUpsState {
  followUps: FollowUp[];
  followUpTemplates: FollowUpTemplate[];
  isLoading: boolean;
  lastSyncedClinicId: string | null;
  setFollowUps: (followUps: FollowUp[]) => void;
  setFollowUpTemplates: (templates: FollowUpTemplate[]) => void;
  setIsLoading: (isLoading: boolean) => void;
  clearStaleData: (newClinicId: string | null) => void;
  addFollowUp: (f: FollowUp) => void;
  updateFollowUp: (id: string, f: Partial<FollowUp>) => void;
  deleteFollowUp: (id: string) => void;
  addFollowUpTemplate: (t: FollowUpTemplate) => void;
  updateFollowUpTemplate: (id: string, t: Partial<FollowUpTemplate>) => void;
  deleteFollowUpTemplate: (id: string) => void;
  reset: () => void;
}

const initialState = {
  followUps: [] as FollowUp[],
  followUpTemplates: [] as FollowUpTemplate[],
  isLoading: false,
  lastSyncedClinicId: null as string | null,
};

export const useFollowUpsStore = create<FollowUpsState>((set, get) => ({
  ...initialState,
  setFollowUps: (followUps) => set({ followUps, isLoading: false }),
  setFollowUpTemplates: (followUpTemplates) => set({ followUpTemplates }),
  setIsLoading: (isLoading) => set({ isLoading }),
  clearStaleData: (newClinicId) => {
    if (get().lastSyncedClinicId !== newClinicId) {
      set({ followUps: [], followUpTemplates: [], lastSyncedClinicId: newClinicId, isLoading: true });
    }
  },
  addFollowUp: (f: FollowUp) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return;
    if (isReadOnly) {
      showReadOnlyToast();
      return;
    }
    const ref = doc(collection(db, 'clinics', activeClinicId, 'followUps'));
    setDoc(ref, stripUndefined({ ...f, id: ref.id }));
  },
  updateFollowUp: (id: string, f: Partial<FollowUp>) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return;
    if (isReadOnly) {
      showReadOnlyToast();
      return;
    }
    setDoc(doc(db, 'clinics', activeClinicId, 'followUps', id), stripUndefined(f), { merge: true });
  },
  deleteFollowUp: (id: string) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return;
    if (isReadOnly) {
      showReadOnlyToast();
      return;
    }
    deleteDoc(doc(db, 'clinics', activeClinicId, 'followUps', id));
  },
  addFollowUpTemplate: (t: FollowUpTemplate) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return;
    if (isReadOnly) {
      showReadOnlyToast();
      return;
    }
    const ref = doc(collection(db, 'clinics', activeClinicId, 'followUpTemplates'));
    setDoc(ref, stripUndefined({ ...t, id: ref.id }));
  },
  updateFollowUpTemplate: (id: string, t: Partial<FollowUpTemplate>) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return;
    if (isReadOnly) {
      showReadOnlyToast();
      return;
    }
    setDoc(doc(db, 'clinics', activeClinicId, 'followUpTemplates', id), stripUndefined(t), { merge: true });
  },
  deleteFollowUpTemplate: (id: string) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return;
    if (isReadOnly) {
      showReadOnlyToast();
      return;
    }
    deleteDoc(doc(db, 'clinics', activeClinicId, 'followUpTemplates', id));
  },
  reset: () => set(initialState),
}));
