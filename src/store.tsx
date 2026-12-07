/* eslint-disable react-hooks/set-state-in-effect */
'use client';

import React, { useEffect } from 'react';
import { Patient, Appointment, Invoice, UserData, Clinic, FollowUp, FollowUpTemplate } from '@/types';
import { useAuth, useUser } from '@clerk/nextjs';
import { collection, doc, setDoc, onSnapshot, updateDoc, getDocs, query, where, getDoc, orderBy, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { isSuperAdminEmail } from '@/lib/admin';
import { useRouter } from 'next/navigation';

import {
  calcDaysLeft,
  createNewClinicForUser,
  createDefaultUserAndClinic,
} from './store/helpers';
import { useAuthStore } from './store/useAuthStore';
import { useClinicStore } from './store/useClinicStore';
import { usePatientsStore } from './store/usePatientsStore';
import { useAppointmentsStore } from './store/useAppointmentsStore';
import { useInvoicesStore } from './store/useInvoicesStore';
import { useFollowUpsStore } from './store/useFollowUpsStore';
import { useLabOrdersStore } from './store/useLabOrdersStore';
import { useInventoryStore } from './store/useInventoryStore';
import { useProcurementStore } from './store/useProcurementStore';

export {
  useAuthStore,
  useClinicStore,
  usePatientsStore,
  useAppointmentsStore,
  useInvoicesStore,
  useFollowUpsStore,
  useLabOrdersStore,
  useInventoryStore,
  useProcurementStore,
};
export * from './store/helpers';
export type { AuthState } from './store/useAuthStore';
export type { ClinicState } from './store/useClinicStore';
export type { PatientsState } from './store/usePatientsStore';
export type { AppointmentsState } from './store/useAppointmentsStore';
export type { InvoicesState } from './store/useInvoicesStore';
export type { FollowUpsState } from './store/useFollowUpsStore';
export type { LabOrdersState } from './store/useLabOrdersStore';
export type { InventoryState } from './store/useInventoryStore';
export type { ProcurementState } from './store/useProcurementStore';

export interface StoreState {
  patients: Patient[];
  appointments: Appointment[];
  invoices: Invoice[];
  followUps: FollowUp[];
  followUpTemplates: FollowUpTemplate[];
  userData: UserData | null;
  activeClinic: Clinic | null;
  activeClinicId: string | null;
  setActiveClinicId: (id: string | null) => void;
  isLoading: boolean;
  isReadOnly: boolean;
  subscriptionDaysLeft: number | null;
  addPatient: (p: Patient) => void;
  updatePatient: (id: string, p: Partial<Patient>) => void;
  deletePatient: (id: string) => void;
  addAppointment: (a: Appointment) => void;
  updateAppointment: (id: string, a: Partial<Appointment>) => void;
  deleteAppointment: (id: string) => void;
  addInvoice: (i: Invoice) => void;
  updateInvoice: (id: string, i: Partial<Invoice>) => void;
  deleteInvoice: (id: string) => void;
  addFollowUp: (f: FollowUp) => void;
  updateFollowUp: (id: string, f: Partial<FollowUp>) => void;
  deleteFollowUp: (id: string) => void;
  addFollowUpTemplate: (t: FollowUpTemplate) => void;
  updateFollowUpTemplate: (id: string, t: Partial<FollowUpTemplate>) => void;
  deleteFollowUpTemplate: (id: string) => void;
  generateFollowUpsForAppointment: (appt: Appointment) => Promise<void>;
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { userId } = useAuth();
  const { user } = useUser();
  const router = useRouter();

  const activeClinicId = useClinicStore((s) => s.activeClinicId);
  const activeClinic = useClinicStore((s) => s.activeClinic);
  const userData = useAuthStore((s) => s.userData);
  const toastMessage = useClinicStore((s) => s.toastMessage);

  // Sync userId to auth store
  useEffect(() => {
    useAuthStore.getState().setUserId(userId || null);
  }, [userId]);

  // Derived subscription state (isReadOnly & subscriptionDaysLeft)
  useEffect(() => {
    if (!activeClinic) {
      useClinicStore.getState().setIsReadOnly(false);
      useClinicStore.getState().setSubscriptionDaysLeft(null);
      return;
    }
    // Super admins are never read-only and never show trial countdown
    const verifiedEmail = user?.primaryEmailAddress?.emailAddress || userData?.email;
    const superAdmin = isSuperAdminEmail(verifiedEmail);
    let ro = false;
    if (!superAdmin) {
      const status = activeClinic.subscriptionStatus;
      if (status === 'expired' || status === 'locked' || status === 'pending') {
        ro = true;
      } else if (activeClinic.subscriptionEndDate) {
        const daysLeft = calcDaysLeft(activeClinic.subscriptionEndDate);
        if (daysLeft !== null && daysLeft < 0) {
          ro = true;
        }
      }
    }
    const daysLeft = superAdmin ? null : (activeClinic.subscriptionEndDate ? calcDaysLeft(activeClinic.subscriptionEndDate) : null);
    useClinicStore.getState().setIsReadOnly(ro);
    useClinicStore.getState().setSubscriptionDaysLeft(daysLeft);
  }, [activeClinic, userData, user]);

  // 1. Fetch UserData and handle Onboarding
  useEffect(() => {
    if (!userId) {
      useAuthStore.getState().setUserData(null);
      useClinicStore.getState().setActiveClinicId(null);
      useClinicStore.getState().setActiveClinic(null);
      usePatientsStore.getState().reset();
      useAppointmentsStore.getState().reset();
      useInvoicesStore.getState().reset();
      useFollowUpsStore.getState().reset();
      useLabOrdersStore.getState().reset();
      useInventoryStore.getState().reset();
      useProcurementStore.getState().reset();
      useAuthStore.getState().setIsLoading(false);
      return;
    }

    useAuthStore.getState().setIsLoading(true);

    const unsubUser = onSnapshot(doc(db, 'users', userId), async (snap) => {
      if (snap.exists()) {
        const data = snap.data() as UserData;
        const clerkEmail = user?.primaryEmailAddress?.emailAddress || user?.emailAddresses?.[0]?.emailAddress;

        // Compute super admin status dynamically from verified email (NEVER trust or write database flag)
        data.isSuperAdmin = isSuperAdminEmail(clerkEmail) || isSuperAdminEmail(data.email);

        let needsUpdate = false;
        const updatePayload: Record<string, unknown> = {};
        if (user) {
          if (clerkEmail && (!data.email || data.email !== clerkEmail)) {
            data.email = clerkEmail;
            updatePayload.email = clerkEmail;
            needsUpdate = true;
          }
          if (!data.name && user.fullName) {
            data.name = user.fullName;
            updatePayload.name = data.name;
            needsUpdate = true;
          }
          if (!data.phone && user.primaryPhoneNumber?.phoneNumber) {
            data.phone = user.primaryPhoneNumber.phoneNumber;
            updatePayload.phone = data.phone;
            needsUpdate = true;
          }
        }

        if (needsUpdate && Object.keys(updatePayload).length > 0) {
          await updateDoc(doc(db, 'users', userId), updatePayload);
        }

        useAuthStore.getState().setUserData(data);

        // If user is super admin, guarantee their clinic has manual lifetime access
        const currentActiveId = useClinicStore.getState().activeClinicId;
        if (data.isSuperAdmin && currentActiveId) {
          try {
            const currentClinicSnap = await getDoc(doc(db, 'clinics', currentActiveId));
            if (currentClinicSnap.exists()) {
              const cData = currentClinicSnap.data() as Clinic;
              if (cData.subscriptionStatus !== 'manual' || cData.subscriptionEndDate !== '-') {
                await updateDoc(doc(db, 'clinics', currentActiveId), {
                  subscriptionStatus: 'manual',
                  subscriptionPlan: 'Admin Lifetime Access',
                  subscriptionEndDate: '-',
                  trialStartDate: ''
                });
              }
            }
          } catch (e) {
            console.error('Failed to ensure super admin clinic status:', e);
          }
        }

        // Filter out corrupted clinic IDs (like literal 'null' strings)
        const validClinics = data.clinics?.filter((c) => c.clinicId && c.clinicId !== 'null') || [];

        if (validClinics.length === 0) {
          // SAFETY: Before creating a new clinic, check if the user has an orphaned clinic in Firestore
          try {
            const orphanedQuery = query(
              collection(db, 'clinics'),
              where('ownerId', '==', userId)
            );
            const orphanedSnap = await getDocs(orphanedQuery);
            if (!orphanedSnap.empty) {
              const restoredClinics = orphanedSnap.docs.map((cDoc) => {
                const cData = cDoc.data() as Clinic;
                return {
                  clinicId: cDoc.id,
                  name: cData.name || 'Restored Clinic',
                  role: 'owner' as const,
                };
              });
              await updateDoc(doc(db, 'users', userId), { clinics: restoredClinics });
              useAuthStore.getState().setUserData({ ...data, clinics: restoredClinics });
              useClinicStore.getState().setActiveClinicId(restoredClinics[0].clinicId);
              console.info(`Recovered ${restoredClinics.length} orphaned clinic(s) for user ${userId}`);
              router.push('/dashboard');
              useAuthStore.getState().setIsLoading(false);
              return;
            }
          } catch (e) {
            console.error('Failed to check for orphaned clinics (network/rules error):', e);
            // Halt without creating duplicate empty clinics if query fails
            useAuthStore.getState().setIsLoading(false);
            return;
          }

          // No existing clinic found — create a default clinic with platformSettings check
          let trialDays = 7;
          let isTrialActive = true;
          try {
            const globalSnap = await getDoc(doc(db, 'platformSettings', 'global'));
            if (globalSnap.exists()) {
              const globalData = globalSnap.data();
              if (globalData.trialDays !== undefined) trialDays = Number(globalData.trialDays);
              if (globalData.trialEnabled !== undefined) isTrialActive = !!globalData.trialEnabled;
            }
          } catch (e) {
            console.error('Failed to fetch trial details:', e);
          }

          const { clinicId, updatedUser } = await createNewClinicForUser(
            userId,
            user,
            data,
            trialDays,
            isTrialActive
          );

          useAuthStore.getState().setUserData(updatedUser);
          useClinicStore.getState().setActiveClinicId(clinicId);
          router.push('/dashboard');
          useAuthStore.getState().setIsLoading(false);
        } else {
          // If no active clinic selected, or current active is not in user's valid list, pick the first valid one
          const currentActive = useClinicStore.getState().activeClinicId;
          const isValid = currentActive && validClinics.some((c) => c.clinicId === currentActive);
          if (!isValid) {
            useClinicStore.getState().setActiveClinicId(validClinics[0].clinicId);
          }
          useAuthStore.getState().setIsLoading(false);
        }
      } else {
        // New user - auto create a default clinic
        if (user?.emailAddresses?.[0]?.emailAddress) {
          let trialDays = 7;
          let isTrialActive = true;
          try {
            const globalSnap = await getDoc(doc(db, 'platformSettings', 'global'));
            if (globalSnap.exists()) {
              const globalData = globalSnap.data();
              if (globalData.trialDays !== undefined) trialDays = Number(globalData.trialDays);
              if (globalData.trialEnabled !== undefined) isTrialActive = !!globalData.trialEnabled;
            }
          } catch (e) {
            console.error('Failed to fetch trial details:', e);
          }

          const { clinicId, newUserData } = await createDefaultUserAndClinic(
            userId,
            user,
            trialDays,
            isTrialActive
          );

          useAuthStore.getState().setUserData(newUserData);
          useClinicStore.getState().setActiveClinicId(clinicId);
          router.push('/dashboard');
        }
        useAuthStore.getState().setIsLoading(false);
      }
    }, (error) => {
      console.error('Database Error (users):', error);
      alert("Database Error: " + error.message + "\n\nThis usually means your Firestore 'Test Mode' security rules have expired after 30 days. Please update your Firebase Rules.");
      useAuthStore.getState().setIsLoading(false);
    });

    return () => unsubUser();
  }, [userId, user, router]);

  // Real-time activity heartbeat (updates lastSeenAt in Firestore every 5 minutes)
  useEffect(() => {
    if (!userId) return;
    const updateHeartbeat = async () => {
      try {
        await updateDoc(doc(db, 'users', userId), {
          lastSeenAt: new Date().toISOString()
        });
      } catch {
        // Ignore background errors
      }
    };
    updateHeartbeat();
    const interval = setInterval(updateHeartbeat, 300000);
    return () => clearInterval(interval);
  }, [userId]);

  // 2. Fetch Active Clinic details + auto-expire check
  useEffect(() => {
    if (!activeClinicId) {
      useClinicStore.getState().setActiveClinic(null);
      return;
    }

    const unsubClinic = onSnapshot(doc(db, 'clinics', activeClinicId), async (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Clinic;
        if (!data.joinCode) {
          const code = Math.random().toString(36).substring(2, 8).toUpperCase();
          await updateDoc(doc(db, 'clinics', activeClinicId), { joinCode: code });
        }

        // Auto-expire check: if endDate has passed and status is still trial/active (skip super admins)
        const isSuper = isSuperAdminEmail(user?.primaryEmailAddress?.emailAddress) || isSuperAdminEmail(userData?.email);
        if (!isSuper && data.subscriptionEndDate && (data.subscriptionStatus === 'trial' || data.subscriptionStatus === 'active')) {
          const daysLeft = calcDaysLeft(data.subscriptionEndDate);
          if (daysLeft !== null && daysLeft < 0) {
            await updateDoc(doc(db, 'clinics', activeClinicId), { subscriptionStatus: 'expired' });
            data.subscriptionStatus = 'expired';
          }
        }

        useClinicStore.getState().setActiveClinic({ ...data, id: snap.id });
      } else {
        useClinicStore.getState().setActiveClinic(null);
        console.warn(`Clinic document ${activeClinicId} snapshot empty or not found. Preserving user clinic references.`);
      }
    }, (error) => {
      console.error('Database Error (clinics):', error);
    });

    return () => unsubClinic();
  }, [activeClinicId, userId]);

  // 3. Clinic-switching cache management
  useEffect(() => {
    if (!activeClinicId) {
      usePatientsStore.getState().reset();
      useAppointmentsStore.getState().reset();
      useInvoicesStore.getState().reset();
      useFollowUpsStore.getState().reset();
      useLabOrdersStore.getState().reset();
      useInventoryStore.getState().reset();
      useProcurementStore.getState().reset();
      return;
    }

    // Isolate stores: reset if clinic switched
    usePatientsStore.getState().clearStaleData(activeClinicId);
    useAppointmentsStore.getState().clearStaleData(activeClinicId);
    useInvoicesStore.getState().clearStaleData(activeClinicId);
    useFollowUpsStore.getState().clearStaleData(activeClinicId);
    useProcurementStore.getState().clearStaleData(activeClinicId);
  }, [activeClinicId]);

  return (
    <>
      {children}
      {toastMessage && (
        <div className="readonly-toast" onClick={() => useClinicStore.getState().setToastMessage(null)}>
          {toastMessage}
        </div>
      )}
    </>
  );
};

// Backward-compatible useStore hook for temporary compatibility
export function useStore(): StoreState;
export function useStore<T>(selector: (state: StoreState) => T): T;
export function useStore<T>(selector?: (state: StoreState) => T): T | StoreState {
  const auth = useAuthStore();
  const clinic = useClinicStore();
  const patients = usePatientsStore();
  const appointments = useAppointmentsStore();
  const invoices = useInvoicesStore();
  const followUps = useFollowUpsStore();

  const composite: StoreState = {
    patients: patients.patients,
    appointments: appointments.appointments,
    invoices: invoices.invoices,
    followUps: followUps.followUps,
    followUpTemplates: followUps.followUpTemplates,
    userData: auth.userData,
    activeClinic: clinic.activeClinic,
    activeClinicId: clinic.activeClinicId,
    setActiveClinicId: clinic.setActiveClinicId,
    isLoading: auth.isLoading,
    isReadOnly: clinic.isReadOnly,
    subscriptionDaysLeft: clinic.subscriptionDaysLeft,
    addPatient: patients.addPatient,
    updatePatient: patients.updatePatient,
    deletePatient: patients.deletePatient,
    addAppointment: appointments.addAppointment,
    updateAppointment: appointments.updateAppointment,
    deleteAppointment: appointments.deleteAppointment,
    addInvoice: invoices.addInvoice,
    updateInvoice: invoices.updateInvoice,
    deleteInvoice: invoices.deleteInvoice,
    addFollowUp: followUps.addFollowUp,
    updateFollowUp: followUps.updateFollowUp,
    deleteFollowUp: followUps.deleteFollowUp,
    addFollowUpTemplate: followUps.addFollowUpTemplate,
    updateFollowUpTemplate: followUps.updateFollowUpTemplate,
    deleteFollowUpTemplate: followUps.deleteFollowUpTemplate,
    generateFollowUpsForAppointment: appointments.generateFollowUpsForAppointment,
  };

  if (selector) {
    return selector(composite);
  }
  return composite;
}
