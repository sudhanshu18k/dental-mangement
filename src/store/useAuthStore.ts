import { create } from 'zustand';
import { UserData } from '@/types';

export interface AuthState {
  userId: string | null;
  userData: UserData | null;
  isLoading: boolean;
  setUserId: (id: string | null) => void;
  setUserData: (data: UserData | null) => void;
  setIsLoading: (loading: boolean) => void;
  reset: () => void;
}

const initialState = {
  userId: null,
  userData: null,
  isLoading: true,
};

export const useAuthStore = create<AuthState>((set) => ({
  ...initialState,
  setUserId: (userId) => set({ userId }),
  setUserData: (userData) => set({ userData }),
  setIsLoading: (isLoading) => set({ isLoading }),
  reset: () => set(initialState),
}));
