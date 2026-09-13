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

export {
  useAuthStore,
  useClinicStore,
  usePatientsStore,
  useAppointmentsStore,
  useInvoicesStore,
  useFollowUpsStore,
};
export * from './store/helpers';
export type { AuthState } from './store/useAuthStore';
export type { ClinicState } from './store/useClinicStore';
export type { PatientsState } from './store/usePatientsStore';
export type { AppointmentsState } from './store/useAppointmentsStore';
export type { InvoicesState } from './store/useInvoicesStore';
export type { FollowUpsState } from './store/useFollowUpsStore';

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
    // Super admins are never read-only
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
    const daysLeft = activeClinic.subscriptionEndDate ? calcDaysLeft(activeClinic.subscriptionEndDate) : null;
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
      useAuthStore.getState().setIsLoading(false);
      return;
    }

    useAuthStore.getState().setIsLoading(true);

    const unsubUser = onSnapshot(doc(db, 'users', userId), async (snap) => {
      if (snap.exists()) {
        const data = snap.data() as UserData;
        // Compute super admin status dynamically from verified email (NEVER trust or write database flag)
        data.isSuperAdmin = isSuperAdminEmail(user?.primaryEmailAddress?.emailAddress) || isSuperAdminEmail(data.email);

        let needsUpdate = false;
        const updatePayload: Record<string, string | null> = {};
        if (user) {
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

        // Filter out corrupted clinic IDs (like literal 'null' strings)
        const validClinics = data.clinics?.filter((c) => c.clinicId && c.clinicId !== 'null') || [];

        if (validClinics.length === 0) {
          // SAFETY: Before creating a new clinic, check if the user has an orphaned clinic in Firestore
          try {
            const orphanedQuery = query(
              collection(db, 'clinics'),
              where('ownerId', '==', userId),
              limit(1)
            );
            const orphanedSnap = await getDocs(orphanedQuery);
            if (!orphanedSnap.empty) {
              const orphanedClinic = orphanedSnap.docs[0];
              const orphanedData = orphanedClinic.data();
              const restoredClinics = [{ clinicId: orphanedClinic.id, name: orphanedData.name || 'Restored Clinic', role: 'owner' as const }];
              await updateDoc(doc(db, 'users', userId), { clinics: restoredClinics });
              useAuthStore.getState().setUserData({ ...data, clinics: restoredClinics });
              useClinicStore.getState().setActiveClinicId(orphanedClinic.id);
              console.info(`Recovered orphaned clinic ${orphanedClinic.id} for user ${userId}`);
              router.push('/dashboard');
              useAuthStore.getState().setIsLoading(false);
              return;
            }
          } catch (e) {
            console.error('Failed to check for orphaned clinics:', e);
          }

          // No orphaned clinic found — create a new one with platformSettings check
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
          // If no active clinic selected, pick the first valid one
          const currentActive = useClinicStore.getState().activeClinicId;
          if (!currentActive || currentActive === 'null') {
            useClinicStore.getState().setActiveClinicId(validClinics[0].clinicId);
          }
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

        // Auto-expire check: if endDate has passed and status is still trial/active
        if (data.subscriptionEndDate && (data.subscriptionStatus === 'trial' || data.subscriptionStatus === 'active')) {
          const daysLeft = calcDaysLeft(data.subscriptionEndDate);
          if (daysLeft !== null && daysLeft < 0) {
            await updateDoc(doc(db, 'clinics', activeClinicId), { subscriptionStatus: 'expired' });
            data.subscriptionStatus = 'expired';
          }
        }

        useClinicStore.getState().setActiveClinic({ ...data, id: snap.id });
      } else {
        useClinicStore.getState().setActiveClinic(null);
        if (userId) {
          try {
            const confirmSnap = await getDoc(doc(db, 'clinics', activeClinicId));
            if (!confirmSnap.exists()) {
              const userDocRef = doc(db, 'users', userId);
              const uSnap = await getDoc(userDocRef);
              if (uSnap.exists()) {
                const uData = uSnap.data();
                const otherClinics = (uData.clinics || []).filter((c: { clinicId: string }) => c.clinicId !== activeClinicId);
                if (otherClinics.length > 0) {
                  await updateDoc(userDocRef, { clinics: otherClinics });
                  useClinicStore.getState().setActiveClinicId(otherClinics[0].clinicId);
                } else {
                  console.warn(`Clinic ${activeClinicId} not found but it is the user's only clinic. NOT removing to prevent data loss.`);
                }
              }
            } else {
              const data = confirmSnap.data() as Clinic;
              useClinicStore.getState().setActiveClinic({ ...data, id: confirmSnap.id });
            }
          } catch (e) {
            console.warn(`Could not verify clinic ${activeClinicId} existence. Keeping reference to prevent data loss.`, e);
          }
        }
      }
    }, (error) => {
      console.error('Database Error (clinics):', error);
    });

    return () => unsubClinic();
  }, [activeClinicId, userId]);

  // 3. Sync Clinic Data with filtered queries and explicit cleanup
  useEffect(() => {
    if (!activeClinicId) {
      usePatientsStore.getState().reset();
      useAppointmentsStore.getState().reset();
      useInvoicesStore.getState().reset();
      useFollowUpsStore.getState().reset();
      return;
    }

    const now = new Date();
    const sixtyDaysAgo = new Date(now);
    sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);
    const sixtyDaysAgoStr = sixtyDaysAgo.toISOString().split('T')[0];
    const ninetyDaysAgo = new Date(now);
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
    const ninetyDaysAgoStr = ninetyDaysAgo.toISOString().split('T')[0];

    // Patients
    const unsubPatients = onSnapshot(collection(db, 'clinics', activeClinicId, 'patients'), (snap) => {
      usePatientsStore.getState().setPatients(snap.docs.map((d) => ({ ...(d.data() as Patient), id: d.id })));
    });

    // Appointments (last 60 days + future)
    const apptQuery = query(
      collection(db, 'clinics', activeClinicId, 'appointments'),
      where('date', '>=', sixtyDaysAgoStr),
      orderBy('date', 'desc')
    );
    const unsubAppointments = onSnapshot(apptQuery, (snap) => {
      useAppointmentsStore.getState().setAppointments(snap.docs.map((d) => ({ ...(d.data() as Appointment), id: d.id })));
    });

    // Invoices (last 90 days)
    const invQuery = query(
      collection(db, 'clinics', activeClinicId, 'invoices'),
      where('date', '>=', ninetyDaysAgoStr),
      orderBy('date', 'desc')
    );
    const unsubInvoices = onSnapshot(invQuery, (snap) => {
      useInvoicesStore.getState().setInvoices(snap.docs.map((d) => ({ ...(d.data() as Invoice), id: d.id })));
      useAuthStore.getState().setIsLoading(false);
    });

    // Follow-ups (pending)
    const followUpQuery = query(
      collection(db, 'clinics', activeClinicId, 'followUps'),
      where('status', '==', 'pending')
    );
    const unsubFollowUps = onSnapshot(followUpQuery, (snap) => {
      useFollowUpsStore.getState().setFollowUps(snap.docs.map((d) => ({ ...(d.data() as FollowUp), id: d.id })));
    });

    // Templates
    const unsubTemplates = onSnapshot(collection(db, 'clinics', activeClinicId, 'followUpTemplates'), async (snap) => {
      const templates = snap.docs.map((d) => ({ ...(d.data() as FollowUpTemplate), id: d.id }));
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
          const ref = doc(collection(db, 'clinics', activeClinicId, 'followUpTemplates'));
          await setDoc(ref, { ...t, id: ref.id });
        }
      } else {
        useFollowUpsStore.getState().setFollowUpTemplates(templates);
      }
    });

    return () => {
      unsubPatients();
      unsubAppointments();
      unsubInvoices();
      unsubFollowUps();
      unsubTemplates();
    };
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
