import { doc, collection, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { FollowUp, Clinic, UserData } from '@/types';
import { isSuperAdminEmail } from '@/lib/admin';

// Helper: calculate days left until a date
export function calcDaysLeft(endDateStr?: string): number | null {
  if (!endDateStr) return null;
  const end = new Date(endDateStr);
  const now = new Date();
  const diff = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  return diff;
}

// Helper: recursively strip undefined fields so Firestore setDoc never throws Unsupported field value: undefined
export function stripUndefined<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) {
    return obj.map(item => stripUndefined(item)) as unknown as T;
  }
  if (typeof obj === 'object' && !(obj instanceof Date)) {
    const cleaned: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(obj)) {
      if (val !== undefined) {
        cleaned[key] = stripUndefined(val);
      }
    }
    return cleaned as T;
  }
  return obj;
}

// ── Smart Treatment → Follow-Up Interval Map ──
export const TREATMENT_FOLLOWUP_MAP: Record<string, { type: FollowUp['type']; daysAfter: number; label: string }[]> = {
  // Surgical / Invasive
  'root canal':       [{ type: 'post_treatment', daysAfter: 7, label: 'Post Root Canal Check' }],
  'extraction':       [{ type: 'post_treatment', daysAfter: 1, label: 'Post Extraction Check' }, { type: 'post_treatment', daysAfter: 7, label: '1-Week Healing Check' }],
  'surgery':          [{ type: 'post_treatment', daysAfter: 1, label: 'Post Surgery Check' }, { type: 'post_treatment', daysAfter: 14, label: '2-Week Healing Review' }],
  'implant':          [{ type: 'post_treatment', daysAfter: 7, label: 'Post Implant Check' }, { type: 'post_treatment', daysAfter: 90, label: '3-Month Implant Review' }],
  'wisdom tooth':     [{ type: 'post_treatment', daysAfter: 2, label: 'Post Wisdom Tooth Extraction' }, { type: 'post_treatment', daysAfter: 7, label: '1-Week Healing Check' }],

  // Restorative
  'filling':          [{ type: 'post_treatment', daysAfter: 14, label: 'Post Filling Sensitivity Check' }],
  'crown':            [{ type: 'post_treatment', daysAfter: 7, label: 'Crown Fit Check' }, { type: 'routine_checkup', daysAfter: 180, label: '6-Month Crown Review' }],
  'bridge':           [{ type: 'post_treatment', daysAfter: 7, label: 'Bridge Fit Check' }, { type: 'routine_checkup', daysAfter: 180, label: '6-Month Bridge Review' }],
  'veneer':           [{ type: 'post_treatment', daysAfter: 7, label: 'Veneer Check' }],
  'denture':          [{ type: 'post_treatment', daysAfter: 3, label: 'Denture Adjustment' }, { type: 'post_treatment', daysAfter: 14, label: '2-Week Denture Review' }],
  'inlay':            [{ type: 'post_treatment', daysAfter: 14, label: 'Inlay/Onlay Check' }],
  'onlay':            [{ type: 'post_treatment', daysAfter: 14, label: 'Inlay/Onlay Check' }],

  // Orthodontics
  'braces':           [{ type: 'post_treatment', daysAfter: 30, label: 'Monthly Braces Adjustment' }],
  'orthodontic':      [{ type: 'post_treatment', daysAfter: 30, label: 'Monthly Orthodontic Check' }],
  'aligner':          [{ type: 'post_treatment', daysAfter: 14, label: 'Aligner Progress Check' }],
  'retainer':         [{ type: 'post_treatment', daysAfter: 90, label: '3-Month Retainer Check' }],

  // Periodontal
  'scaling':          [{ type: 'routine_checkup', daysAfter: 180, label: '6-Month Cleaning Recall' }],
  'cleaning':         [{ type: 'routine_checkup', daysAfter: 180, label: '6-Month Cleaning Recall' }],
  'polishing':        [{ type: 'routine_checkup', daysAfter: 180, label: '6-Month Cleaning Recall' }],
  'deep cleaning':    [{ type: 'post_treatment', daysAfter: 30, label: '1-Month Perio Re-evaluation' }, { type: 'routine_checkup', daysAfter: 90, label: '3-Month Perio Maintenance' }],
  'gum treatment':    [{ type: 'post_treatment', daysAfter: 14, label: '2-Week Gum Check' }, { type: 'routine_checkup', daysAfter: 90, label: '3-Month Perio Review' }],
  'gum surgery':      [{ type: 'post_treatment', daysAfter: 7, label: 'Post Gum Surgery Check' }],

  // Cosmetic
  'whitening':        [{ type: 'routine_checkup', daysAfter: 180, label: '6-Month Whitening Touch-up' }],
  'bleaching':        [{ type: 'routine_checkup', daysAfter: 180, label: '6-Month Bleaching Review' }],
  'bonding':          [{ type: 'post_treatment', daysAfter: 14, label: 'Bonding Check' }],

  // Pediatric
  'sealant':          [{ type: 'routine_checkup', daysAfter: 180, label: '6-Month Sealant Check' }],
  'fluoride':         [{ type: 'routine_checkup', daysAfter: 180, label: '6-Month Fluoride Application' }],
  'space maintainer': [{ type: 'post_treatment', daysAfter: 30, label: 'Space Maintainer Check' }],

  // General
  'consultation':     [{ type: 'routine_checkup', daysAfter: 7, label: 'Follow-up Consultation' }],
  'checkup':          [{ type: 'routine_checkup', daysAfter: 180, label: '6-Month Routine Checkup' }],
  'check-up':         [{ type: 'routine_checkup', daysAfter: 180, label: '6-Month Routine Checkup' }],
  'routine':          [{ type: 'routine_checkup', daysAfter: 180, label: '6-Month Routine Checkup' }],
  'x-ray':            [],
  'xray':             [],
};

// Helper: match treatment to follow-up rules
export const getFollowUpRules = (treatmentType: string) => {
  const lower = treatmentType.toLowerCase().trim();
  // Try exact match first
  if (TREATMENT_FOLLOWUP_MAP[lower]) return TREATMENT_FOLLOWUP_MAP[lower];
  // Try partial match
  for (const [key, rules] of Object.entries(TREATMENT_FOLLOWUP_MAP)) {
    if (lower.includes(key) || key.includes(lower)) return rules;
  }
  // Fallback: generic post-treatment at 7 days
  return [{ type: 'post_treatment' as const, daysAfter: 7, label: 'Post Treatment Follow-up' }];
};

export interface ClerkUserLike {
  fullName?: string | null;
  emailAddresses?: { emailAddress: string }[];
  primaryPhoneNumber?: { phoneNumber?: string } | null;
}

// Deduplicated helper to create clinic doc & link to user
export async function createNewClinicForUser(
  userId: string,
  user: ClerkUserLike | null | undefined,
  existingUserData: UserData,
  trialDays: number,
  isTrialActive: boolean
): Promise<{ clinicId: string; clinicName: string; updatedUser: UserData }> {
  const userEmail = existingUserData.email || user?.emailAddresses?.[0]?.emailAddress || '';
  const isSuper = isSuperAdminEmail(userEmail);

  const clinicRef = doc(collection(db, 'clinics'));
  const now = new Date().toISOString();
  const endDate = new Date();
  endDate.setDate(endDate.getDate() + trialDays);

  const clinicName = `${user?.fullName || 'My'} Clinic`;
  const newClinic: Clinic = {
    id: clinicRef.id,
    name: clinicName,
    ownerId: userId,
    joinCode: Math.random().toString(36).substring(2, 8).toUpperCase(),
    subscriptionStatus: isSuper ? 'manual' : (isTrialActive ? 'trial' : 'pending'),
    subscriptionPlan: isSuper ? 'Admin Lifetime Access' : (isTrialActive ? 'Free Trial' : 'Pending Approval'),
    subscriptionStartDate: now,
    subscriptionEndDate: isSuper ? '-' : (isTrialActive ? endDate.toISOString() : undefined),
    ...(isTrialActive && !isSuper ? {
      trialStartDate: now,
    } : {})
  };
  await setDoc(clinicRef, newClinic);

  const existingClinics = existingUserData.clinics || [];
  const updatedClinics = [
    ...existingClinics.filter(c => c.clinicId !== clinicRef.id),
    { clinicId: clinicRef.id, name: clinicName, role: 'owner' as const }
  ];

  const updatedUser: UserData = {
    ...existingUserData,
    email: userEmail || existingUserData.email,
    isSuperAdmin: isSuper,
    clinics: updatedClinics
  };
  await setDoc(doc(db, 'users', userId), updatedUser);

  return { clinicId: clinicRef.id, clinicName, updatedUser };
}

// Deduplicated helper to create a brand new user and clinic doc
export async function createDefaultUserAndClinic(
  userId: string,
  user: ClerkUserLike,
  trialDays: number,
  isTrialActive: boolean
): Promise<{ clinicId: string; clinicName: string; newUserData: UserData }> {
  const newEmail = user.emailAddresses?.[0]?.emailAddress || '';
  const isSuper = isSuperAdminEmail(newEmail);

  const clinicRef = doc(collection(db, 'clinics'));
  const now = new Date().toISOString();
  const endDate = new Date();
  endDate.setDate(endDate.getDate() + trialDays);

  const clinicName = `${user.fullName || 'My'} Clinic`;
  const newClinic: Clinic = {
    id: clinicRef.id,
    name: clinicName,
    ownerId: userId,
    joinCode: Math.random().toString(36).substring(2, 8).toUpperCase(),
    subscriptionStatus: isSuper ? 'manual' : (isTrialActive ? 'trial' : 'pending'),
    subscriptionPlan: isSuper ? 'Admin Lifetime Access' : (isTrialActive ? 'Free Trial' : 'Pending Approval'),
    subscriptionStartDate: now,
    subscriptionEndDate: isSuper ? '-' : (isTrialActive ? endDate.toISOString() : undefined),
    ...(isTrialActive && !isSuper ? {
      trialStartDate: now,
    } : {})
  };
  await setDoc(clinicRef, newClinic);

  const newUserData: UserData = {
    id: userId,
    email: newEmail,
    clinics: [{ clinicId: clinicRef.id, name: clinicName, role: 'owner' }],
    isSuperAdmin: isSuper
  };
  if (user.fullName) newUserData.name = user.fullName;
  if (user.primaryPhoneNumber?.phoneNumber) newUserData.phone = user.primaryPhoneNumber.phoneNumber;

  await setDoc(doc(db, 'users', userId), newUserData);

  return { clinicId: clinicRef.id, clinicName, newUserData };
}
