'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useAuthStore } from '@/store';
import { 
  collection, 
  getDocs, 
  doc, 
  deleteDoc, 
  getCountFromServer, 
  getDoc, 
  setDoc, 
  updateDoc, 
  onSnapshot 
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useRouter } from 'next/navigation';
import { 
  UserData, 
  Clinic, 
  SubscriptionPlan, 
  SubscriptionHistoryEntry, 
  SupportTicket, 
  BroadcastNotification, 
  PaymentRecord, 
  PromoCode 
} from '@/types';
import { isSuperAdminEmail } from '@/lib/admin';
import { useUser } from '@clerk/nextjs';
import { 
  Shield, 
  Loader2, 
  Users, 
  CheckCircle, 
  AlertTriangle, 
  Lock, 
  List, 
  History, 
  Headset, 
  Settings, 
  CalendarDays, 
  CreditCard, 
  MessageCircle, 
  Tag, 
  BarChart3, 
  Activity 
} from 'lucide-react';

import { AdminStats } from './types';
import { AdminUsersTab } from './components/AdminUsersTab';
import { AdminExpiringTab } from './components/AdminExpiringTab';
import { AdminPlansTab } from './components/AdminPlansTab';
import { AdminSettingsTab } from './components/AdminSettingsTab';
import { AdminEngagementTab } from './components/AdminEngagementTab';
import { AdminAnalyticsTab } from './components/AdminAnalyticsTab';
import { AdminCalendarTab } from './components/AdminCalendarTab';
import { AdminPaymentsTab } from './components/AdminPaymentsTab';
import { AdminBroadcastsTab } from './components/AdminBroadcastsTab';
import { AdminPromosTab } from './components/AdminPromosTab';
import { AdminHistoryTab } from './components/AdminHistoryTab';
import { AdminSupportTab } from './components/AdminSupportTab';
import { AdminAssignPlanModal } from './components/AdminAssignPlanModal';
import { AdminStatCard } from './components/AdminStatCard';
import { AdminTabItem } from './components/AdminTabItem';

export default function AdminPage() {
  const { user } = useUser();
  const userData = useAuthStore((s) => s.userData);
  const isLoading = useAuthStore((s) => s.isLoading);
  const router = useRouter();

  const [stats, setStats] = useState<AdminStats[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [activeTab, setActiveTab] = useState('users');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPill, setFilterPill] = useState('All');

  // Subscription Plans state
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);
  const [planName, setPlanName] = useState('');
  const [planPrice, setPlanPrice] = useState('');
  const [planDuration, setPlanDuration] = useState('30');

  // Assign plan modal state
  const [assignModal, setAssignModal] = useState<{ userId: string; clinicId: string; email: string; name?: string } | null>(null);
  const [assignPlanId, setAssignPlanId] = useState('');
  const [assignCycle, setAssignCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [assignPaymentAmount, setAssignPaymentAmount] = useState('');
  const [assignUpiRef, setAssignUpiRef] = useState('');
  const [assignPaymentDate, setAssignPaymentDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [assignPaymentMethod, setAssignPaymentMethod] = useState<'upi' | 'cash'>('upi');
  const [savingAssign, setSavingAssign] = useState(false);

  // History state
  const [history, setHistory] = useState<SubscriptionHistoryEntry[]>([]);
  const [historyFilter, setHistoryFilter] = useState('');

  // Platform Settings state
  const [trialEnabled, setTrialEnabled] = useState(true);
  const [trialDays, setTrialDays] = useState(7);
  const [adminUpi, setAdminUpi] = useState('smilesync@upi');
  const [waPhone, setWaPhone] = useState('');
  const [waMessage, setWaMessage] = useState('Hi, I would like to renew my SmileSync subscription.');
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState('We are currently upgrading the system. We\'ll be back shortly!');
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Support Tickets state
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  // Broadcasts state
  const [broadcastAudience, setBroadcastAudience] = useState('All');
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastShowAsPopup, setBroadcastShowAsPopup] = useState(false);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [broadcastHistory, setBroadcastHistory] = useState<BroadcastNotification[]>([]);

  // Payments state
  const [payments, setPayments] = useState<PaymentRecord[]>([]);

  // Promo Codes state
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
  const [promoCodeName, setPromoCodeName] = useState('');
  const [promoDiscount, setPromoDiscount] = useState('10');
  const [promoMaxUses, setPromoMaxUses] = useState('');
  const [promoValidUntil, setPromoValidUntil] = useState('');
  const [promoApplicableCycles, setPromoApplicableCycles] = useState<('monthly' | 'yearly')[]>(['monthly', 'yearly']);

  // Calendar state (Current month starts at 01)
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  // Realtime subscription plans
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'subscriptionPlans'), (snap) => {
      const fetchedPlans: SubscriptionPlan[] = snap.docs.map(d => ({ ...(d.data() as SubscriptionPlan), id: d.id }));
      setPlans(fetchedPlans.sort((a, b) => a.monthlyPrice - b.monthlyPrice));
    });
    return () => unsub();
  }, []);

  // Realtime subscription history
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'subscriptionHistory'), (snap) => {
      const entries: SubscriptionHistoryEntry[] = snap.docs.map(d => ({ ...(d.data() as SubscriptionHistoryEntry), id: d.id }));
      setHistory(entries.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
    });
    return () => unsub();
  }, []);

  // Load platform settings from Firestore
  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'platformSettings', 'global'), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data.trialEnabled !== undefined) setTrialEnabled(data.trialEnabled);
        if (data.trialDays) setTrialDays(Number(data.trialDays));
        if (data.waPhone) setWaPhone(data.waPhone);
        if (data.waMessage) setWaMessage(data.waMessage);
        if (data.maintenanceMode !== undefined) setMaintenanceMode(data.maintenanceMode);
        if (data.maintenanceMessage) setMaintenanceMessage(data.maintenanceMessage);
        if (data.adminUpi) setAdminUpi(data.adminUpi);
      }
    });
    return () => unsub();
  }, []);

  // Realtime support tickets
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'support_tickets'), (snap) => {
      const fetchedTickets: SupportTicket[] = snap.docs.map(d => ({ ...(d.data() as SupportTicket), id: d.id }));
      setTickets(fetchedTickets.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
    });
    return () => unsub();
  }, []);

  // Realtime broadcasts
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'broadcastNotifications'), (snap) => {
      const bs: BroadcastNotification[] = snap.docs.map(d => ({ ...(d.data() as BroadcastNotification), id: d.id }));
      setBroadcastHistory(bs.sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime()));
    });
    return () => unsub();
  }, []);

  // Realtime payments
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'subscriptionPayments'), (snap) => {
      const ps: PaymentRecord[] = snap.docs.map(d => ({ ...(d.data() as PaymentRecord), id: d.id }));
      setPayments(ps.sort((a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime()));
    });
    return () => unsub();
  }, []);

  // Realtime promo codes
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'promoCodes'), (snap) => {
      const pc: PromoCode[] = snap.docs.map(d => ({ ...(d.data() as PromoCode), id: d.id }));
      setPromoCodes(pc.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
    });
    return () => unsub();
  }, []);

  // Helper: log a subscription history entry
  const logHistory = async (entry: Omit<SubscriptionHistoryEntry, 'id' | 'timestamp' | 'performedBy'>) => {
    const ref = doc(collection(db, 'subscriptionHistory'));
    await setDoc(ref, {
      ...entry,
      id: ref.id,
      timestamp: new Date().toISOString(),
      performedBy: userData?.email || 'system',
    });
  };

  // Fetch complete admin stats
  const fetchAdminData = useCallback(async () => {
    setLoadingData(true);
    try {
      const usersSnap = await getDocs(collection(db, 'users'));
      const tasks: Promise<AdminStats | null>[] = [];

      for (const userDoc of usersSnap.docs) {
        const uData = userDoc.data() as UserData;
        if (!uData.clinics || uData.clinics.length === 0) continue;

        for (const clinicRef of uData.clinics) {
          if (clinicRef.role !== 'owner') continue;

          tasks.push((async () => {
            let pCount = 0, aCount = 0, iCount = 0;
            let subStatus = 'active', subPlan = 'manual', subEndDate = '-', subPlanId = '', clinicPhone = '';
            let paymentDetailsSubmitted = false;
            let submittedUpiRef = '';
            let submittedPaymentMethod: 'upi' | 'cash' = 'upi';
            let submittedPaymentAmount = 0;
            let submittedPaymentDate = '';
            let submittedPromoCode = '';
            let subscriptionPlanName = '';
            let subscriptionPlanCycle: 'monthly' | 'yearly' = 'monthly';
            let subscriptionPlanPrice = 0;
            let clinicCreatedAt = '';
            let subStartDate = '';

            try {
              const [clinicSnap, pSnap, aSnap, iSnap] = await Promise.all([
                getDoc(doc(db, 'clinics', clinicRef.clinicId)),
                getCountFromServer(collection(db, 'clinics', clinicRef.clinicId, 'patients')).catch(() => null),
                getCountFromServer(collection(db, 'clinics', clinicRef.clinicId, 'appointments')).catch(() => null),
                getCountFromServer(collection(db, 'clinics', clinicRef.clinicId, 'invoices')).catch(() => null),
              ]);

              if (clinicSnap.exists()) {
                const cData = clinicSnap.data() as Clinic & { phone?: string };
                subStatus = cData.subscriptionStatus || 'active';
                subPlan = cData.subscriptionPlan || 'manual';
                subEndDate = cData.subscriptionEndDate || '-';
                subPlanId = cData.subscriptionPlanId || '';
                clinicPhone = cData.phone || '';
                paymentDetailsSubmitted = cData.paymentDetailsSubmitted || false;
                submittedUpiRef = cData.submittedUpiRef || '';
                submittedPaymentMethod = cData.submittedPaymentMethod || 'upi';
                submittedPaymentAmount = cData.submittedPaymentAmount || 0;
                submittedPaymentDate = cData.submittedPaymentDate || '';
                submittedPromoCode = cData.submittedPromoCode || '';
                subscriptionPlanName = cData.subscriptionPlanName || '';
                subscriptionPlanCycle = cData.subscriptionPlanCycle || 'monthly';
                subscriptionPlanPrice = cData.subscriptionPlanPrice || 0;
                clinicCreatedAt = cData.createdAt || '';
                subStartDate = cData.subscriptionStartDate || '';
              }
              pCount = pSnap?.data().count ?? 0;
              aCount = aSnap?.data().count ?? 0;
              iCount = iSnap?.data().count ?? 0;
            } catch (e) {
              console.error('Error fetching clinic data', clinicRef.clinicId, e);
            }

            const isSuper = isSuperAdminEmail(uData.email);
            if (isSuper) {
              subStatus = 'manual';
              subPlan = 'Admin Lifetime Access';
              subEndDate = '-';
            } else if (subEndDate && subEndDate !== '-' && (subStatus === 'trial' || subStatus === 'active')) {
              const endMs = new Date(subEndDate).getTime();
              if (!isNaN(endMs) && endMs < Date.now()) {
                subStatus = 'expired';
                // Asynchronously sync Firestore in background
                updateDoc(doc(db, 'clinics', clinicRef.clinicId), { subscriptionStatus: 'expired' }).catch(() => {});
              }
            }

            return {
              userId: userDoc.id,
              email: uData.email,
              isSuperAdmin: isSuper,
              clinicId: clinicRef.clinicId,
              clinicName: clinicRef.name,
              patientCount: pCount,
              appointmentCount: aCount,
              invoiceCount: iCount,
              subStatus,
              subPlan,
              subPlanId,
              subEndDate,
              isLocked: !!uData.isLocked,
              name: uData.name,
              phone: uData.phone || clinicPhone,
              paymentDetailsSubmitted,
              submittedUpiRef,
              submittedPaymentMethod,
              submittedPaymentAmount,
              submittedPaymentDate,
              submittedPromoCode,
              subscriptionPlanName,
              subscriptionPlanCycle,
              subscriptionPlanPrice,
              lastSeenAt: uData.lastSeenAt,
              clinicCreatedAt,
              subStartDate,
            };
          })());
        }
      }

      const results = await Promise.all(tasks);
      const validResults = results.filter((r): r is AdminStats => r !== null);

      const emailMap = new Map<string, AdminStats>();
      for (const stat of validResults) {
        const key = stat.email || stat.userId;
        const existing = emailMap.get(key);
        if (!existing) {
          emailMap.set(key, stat);
        } else {
          const existingTotal = existing.patientCount + existing.appointmentCount + existing.invoiceCount;
          const currentTotal = stat.patientCount + stat.appointmentCount + stat.invoiceCount;
          if (currentTotal > existingTotal) {
            emailMap.set(key, stat);
          }
        }
      }
      setStats(Array.from(emailMap.values()));
    } catch (error) {
      console.error("Error fetching admin stats:", error);
    } finally {
      setLoadingData(false);
    }
  }, []);

  // Superadmin guard & data initialization
  useEffect(() => {
    if (isLoading) return;
    const adminEmail = user?.primaryEmailAddress?.emailAddress || userData?.email;
    const isSuperAdmin = isSuperAdminEmail(adminEmail);

    if (!isSuperAdmin) {
      router.push('/dashboard');
      return;
    }
    fetchAdminData();

    const unsub = onSnapshot(collection(db, 'clinics'), (snap) => {
      setStats(prev => {
        let changed = false;
        const copy = prev.map(s => {
          const docChange = snap.docs.find(d => d.id === s.clinicId);
          if (docChange) {
            const cData = docChange.data() as Clinic;
            const isSuper = isSuperAdminEmail(s.email);
            let dynamicStatus = cData.subscriptionStatus || 'active';
            let dynamicPlan = cData.subscriptionPlan || 'manual';
            let dynamicEndDate = cData.subscriptionEndDate || '-';

            if (isSuper) {
              dynamicStatus = 'manual';
              dynamicPlan = 'Admin Lifetime Access';
              dynamicEndDate = '-';
            } else if (dynamicEndDate && dynamicEndDate !== '-' && (dynamicStatus === 'trial' || dynamicStatus === 'active')) {
              const endMs = new Date(dynamicEndDate).getTime();
              if (!isNaN(endMs) && endMs < Date.now()) {
                dynamicStatus = 'expired';
              }
            }

            if (
              dynamicStatus !== s.subStatus ||
              dynamicPlan !== s.subPlan ||
              cData.subscriptionPlanId !== s.subPlanId ||
              dynamicEndDate !== s.subEndDate ||
              cData.paymentDetailsSubmitted !== s.paymentDetailsSubmitted ||
              cData.submittedPaymentAmount !== s.submittedPaymentAmount ||
              cData.submittedUpiRef !== s.submittedUpiRef
            ) {
              changed = true;
              return {
                ...s,
                subStatus: dynamicStatus,
                subPlan: dynamicPlan,
                subPlanId: cData.subscriptionPlanId || '',
                subEndDate: dynamicEndDate,
                paymentDetailsSubmitted: cData.paymentDetailsSubmitted || false,
                submittedUpiRef: cData.submittedUpiRef || '',
                submittedPaymentMethod: cData.submittedPaymentMethod || 'upi',
                submittedPaymentAmount: cData.submittedPaymentAmount || 0,
                submittedPaymentDate: cData.submittedPaymentDate || '',
                submittedPromoCode: cData.submittedPromoCode || '',
                subscriptionPlanName: cData.subscriptionPlanName || '',
                subscriptionPlanCycle: cData.subscriptionPlanCycle || 'monthly',
                subscriptionPlanPrice: cData.subscriptionPlanPrice || 0,
                subStartDate: cData.subscriptionStartDate || '',
              };
            }
          }
          return s;
        });
        return changed ? copy : prev;
      });
    });

    const unsubUsers = onSnapshot(collection(db, 'users'), (snap) => {
      setStats(prev => {
        let changed = false;
        const copy = prev.map(s => {
          const userDoc = snap.docs.find(d => d.id === s.userId);
          if (userDoc) {
            const uData = userDoc.data() as UserData;
            if (uData.lastSeenAt && uData.lastSeenAt !== s.lastSeenAt) {
              changed = true;
              return { ...s, lastSeenAt: uData.lastSeenAt };
            }
          }
          return s;
        });
        return changed ? copy : prev;
      });
    });

    return () => {
      unsub();
      unsubUsers();
    };
  }, [userData, isLoading, router, user, fetchAdminData]);

  // Plan CRUD Handlers
  const handleCreateOrUpdatePlan = async () => {
    if (!planName.trim() || !planPrice) return;
    const price = Number(planPrice) || 0;
    const duration = parseInt(planDuration) || 30;
    const planData = {
      name: planName.trim(),
      monthlyPrice: price,
      yearlyPrice: price * (duration > 30 ? 1 : 12),
      features: [] as string[],
      isActive: true,
      duration,
      createdAt: editingPlan?.createdAt || new Date().toISOString(),
    };

    if (editingPlan) {
      await updateDoc(doc(db, 'subscriptionPlans', editingPlan.id), planData);
      setEditingPlan(null);
    } else {
      const ref = doc(collection(db, 'subscriptionPlans'));
      await setDoc(ref, { ...planData, id: ref.id });
    }
    setPlanName('');
    setPlanPrice('');
    setPlanDuration('30');
  };

  const startEditPlan = (plan: SubscriptionPlan) => {
    setPlanName(plan.name);
    setPlanPrice(plan.monthlyPrice.toString());
    setPlanDuration(plan.duration.toString());
  };

  const cancelEdit = () => {
    setEditingPlan(null);
    setPlanName('');
    setPlanPrice('');
    setPlanDuration('30');
  };

  const handleDeletePlan = async (planId: string) => {
    const isUsed = stats.some(s => s.subPlanId === planId);
    if (isUsed) {
      alert('This plan is currently assigned to one or more clinics and cannot be deleted.');
      return;
    }
    if (!window.confirm('Delete this plan?')) return;
    await deleteDoc(doc(db, 'subscriptionPlans', planId));
  };

  const handleTogglePlanActive = async (plan: SubscriptionPlan) => {
    await updateDoc(doc(db, 'subscriptionPlans', plan.id), { isActive: !plan.isActive });
  };

  // Support Handlers
  const handleResolveTicket = async (id: string) => {
    setResolvingId(id);
    try {
      await updateDoc(doc(db, 'support_tickets', id), {
        status: 'resolved',
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Error resolving ticket:", err);
    }
    setResolvingId(null);
  };

  const handleUpdateTicketStatus = async (id: string, status: 'open' | 'in_progress' | 'resolved') => {
    try {
      await updateDoc(doc(db, 'support_tickets', id), {
        status,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Error updating ticket status:", err);
    }
  };

  const handleDeleteTicket = async (id: string) => {
    if (!window.confirm('Are you sure you want to permanently delete this support ticket?')) return;
    try {
      await deleteDoc(doc(db, 'support_tickets', id));
    } catch (err) {
      console.error("Error deleting ticket:", err);
      alert("Failed to delete support ticket.");
    }
  };

  const handleClearAllTickets = async () => {
    if (tickets.length === 0) return;
    if (!window.confirm('Are you sure you want to permanently delete all support tickets? This action cannot be undone.')) return;
    try {
      const deletePromises = tickets.map(t => deleteDoc(doc(db, 'support_tickets', t.id)));
      await Promise.all(deletePromises);
      alert('All support tickets cleared successfully.');
    } catch (err) {
      console.error("Error clearing tickets:", err);
      alert("Failed to clear support tickets.");
    }
  };

  // History Clear Handler
  const handleClearHistory = async () => {
    if (history.length === 0) return;
    if (!window.confirm('Are you sure you want to permanently delete all subscription history records? This action cannot be undone.')) return;
    try {
      const deletePromises = history.map(h => deleteDoc(doc(db, 'subscriptionHistory', h.id)));
      await Promise.all(deletePromises);
      alert('Subscription history cleared successfully.');
    } catch (err) {
      console.error("Error clearing history:", err);
      alert("Failed to clear subscription history.");
    }
  };

  // User Action Handlers
  const handleDeleteUserClinic = async (userId: string, clinicId: string) => {
    const confirmDelete = window.confirm(`Are you sure you want to delete clinic ${clinicId}? This cannot be undone.`);
    if (!confirmDelete) return;

    try {
      await deleteDoc(doc(db, 'clinics', clinicId));
      const confirmUserDelete = window.confirm(`Would you also like to delete User Account: ${userId}?`);
      if (confirmUserDelete) {
        await deleteDoc(doc(db, 'users', userId));
      }
      fetchAdminData();
    } catch (error) {
      console.error("Error deleting user/clinic", error);
      alert('Failed to delete user.');
    }
  };

  const handleToggleUserLock = async (userId: string, currentLockState: boolean) => {
    const action = currentLockState ? 'unlock' : 'lock';
    if (!window.confirm(`Are you sure you want to ${action} this user? ${!currentLockState ? 'They will be unable to sign in.' : 'They will regain access.'}`)) return;
    
    try {
      await updateDoc(doc(db, 'users', userId), { isLocked: !currentLockState });
      fetchAdminData();
    } catch (err) {
      console.error('Failed to toggle user lock:', err);
      alert('Failed to update user status.');
    }
  };

  const handleApproveTrial = async (clinicId: string, days: number = 7) => {
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + days);
    await updateDoc(doc(db, 'clinics', clinicId), {
      subscriptionStatus: 'trial',
      subscriptionPlan: 'Free Trial',
      trialStartDate: new Date().toISOString(),
      subscriptionStartDate: new Date().toISOString(),
      subscriptionEndDate: endDate.toISOString(),
    });
    const stat = stats.find(s => s.clinicId === clinicId);
    await logHistory({ clinicId, email: stat?.email || '', action: 'trial_started', planName: 'Free Trial', note: `Admin approved ${days}-day trial` });
    fetchAdminData();
  };

  const handleDeactivatePlan = async (clinicId: string) => {
    if (!window.confirm('Deactivate this user\'s plan? They will enter read-only mode.')) return;
    await updateDoc(doc(db, 'clinics', clinicId), {
      subscriptionStatus: 'expired',
      subscriptionPlan: '',
      subscriptionPlanId: '',
    });
    const stat = stats.find(s => s.clinicId === clinicId);
    await logHistory({ clinicId, email: stat?.email || '', action: 'deactivated', planName: stat?.subPlan || '', note: 'Admin deactivated plan' });
    fetchAdminData();
  };

  // Assign Plan Modal Triggers & Execution
  const openAssignModal = (stat: AdminStats) => {
    setAssignModal({ userId: stat.userId, clinicId: stat.clinicId, email: stat.email, name: stat.name || stat.clinicName });
    const activePlans = plans.filter(p => p.isActive);
    const currentPlan = plans.find(p => p.id === stat.subPlanId);
    const defaultId = (currentPlan && currentPlan.isActive) ? stat.subPlanId : (activePlans.length > 0 ? activePlans[0].id : '');
    setAssignPlanId(defaultId);
    setAssignCycle('monthly');
    setAssignPaymentAmount(currentPlan ? String(currentPlan.monthlyPrice) : '');
    setAssignUpiRef('');
    setAssignPaymentMethod('upi');
    setAssignPaymentDate(new Date().toISOString().split('T')[0]);
  };

  const handleAssignPlan = useCallback(async () => {
    if (!assignModal || !assignPlanId) return;
    setSavingAssign(true);
    try {
      const plan = plans.find(p => p.id === assignPlanId);
      if (!plan) { setSavingAssign(false); return; }

      await updateDoc(doc(db, 'clinics', assignModal.clinicId), {
        subscriptionStatus: 'pending',
        subscriptionPlanId: plan.id,
        subscriptionPlanName: plan.name,
        subscriptionPlanCycle: assignCycle,
        subscriptionPlanPrice: assignCycle === 'monthly' ? plan.monthlyPrice : plan.yearlyPrice,
        subscriptionPlan: `${plan.name} (${assignCycle === 'monthly' ? 'Monthly' : 'Yearly'}) (Pending Payment)`,
        subscriptionStartDate: '',
        subscriptionEndDate: '',
        trialStartDate: '',
        paymentDetailsSubmitted: false,
      });

      await logHistory({
        clinicId: assignModal.clinicId,
        email: assignModal.email,
        action: 'plan_assigned',
        planName: plan.name,
        amount: assignCycle === 'monthly' ? plan.monthlyPrice : plan.yearlyPrice,
        cycle: assignCycle,
        note: `Assigned plan template ${plan.name} (${assignCycle}) — Clinic checkout required.`,
      });

      setAssignModal(null);
      fetchAdminData();
    } catch (error) {
      console.error('Failed to assign plan', error);
      alert('Failed to assign plan.');
    }
    setSavingAssign(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignModal, assignPlanId, assignCycle, plans]);

  const handleApprovePayment = async (stat: AdminStats) => {
    if (!stat.clinicId) return;
    
    const confirmApprove = window.confirm(`Approve payment of ₹${stat.submittedPaymentAmount} for ${stat.clinicName}?`);
    if (!confirmApprove) return;

    try {
      const now = new Date();
      const endDate = new Date();
      const plan = plans.find(p => p.id === stat.subPlanId);
      const durationDays = plan?.duration || 30;

      if (stat.subscriptionPlanCycle === 'monthly') {
        endDate.setDate(endDate.getDate() + durationDays);
      } else {
        const multiplier = durationDays > 30 ? 1 : 12;
        endDate.setDate(endDate.getDate() + (durationDays * multiplier));
      }

      await updateDoc(doc(db, 'clinics', stat.clinicId), {
        subscriptionStatus: 'active',
        subscriptionPlan: `${stat.subscriptionPlanName || 'Plan'} (${stat.subscriptionPlanCycle === 'monthly' ? 'Monthly' : 'Yearly'})`,
        subscriptionStartDate: now.toISOString(),
        subscriptionEndDate: endDate.toISOString(),
        trialStartDate: '',
        paymentDetailsSubmitted: false,
      });

      const paymentRef = doc(collection(db, 'subscriptionPayments'));
      await setDoc(paymentRef, {
        id: paymentRef.id,
        clinicId: stat.clinicId,
        clinicName: stat.clinicName,
        email: stat.email,
        amount: stat.submittedPaymentAmount || 0,
        paymentMethod: stat.submittedPaymentMethod || 'upi',
        transactionId: stat.submittedUpiRef || '',
        planName: `${stat.subscriptionPlanName || 'Plan'} (${stat.subscriptionPlanCycle === 'monthly' ? 'Monthly' : 'Yearly'})`,
        paidAt: stat.submittedPaymentDate ? new Date(stat.submittedPaymentDate).toISOString() : now.toISOString(),
        recordedBy: userData?.email || 'admin',
        cycle: stat.subscriptionPlanCycle || 'monthly'
      });

      await logHistory({
        clinicId: stat.clinicId,
        email: stat.email,
        action: 'activated',
        planName: stat.subscriptionPlanName || '',
        amount: stat.submittedPaymentAmount || 0,
        cycle: stat.subscriptionPlanCycle,
        note: `Approved payment & activated ${stat.subscriptionPlanName} (${stat.subscriptionPlanCycle}) — Transaction Ref: ${stat.submittedUpiRef}`,
      });

      const notifRef = doc(collection(db, 'clinics', stat.clinicId, 'notifications'));
      await setDoc(notifRef, {
        id: notifRef.id,
        broadcastId: 'payment_approved',
        title: 'Subscription Activated! 🎉',
        message: `Your payment of ₹${stat.submittedPaymentAmount} has been approved. The ${stat.subscriptionPlanName} plan is now active.`,
        sentAt: new Date().toISOString(),
        sentBy: 'System',
        isRead: false
      });

      alert('Subscription payment approved and plan activated successfully!');
      fetchAdminData();
    } catch (error) {
      console.error('Failed to approve payment', error);
      alert('Failed to approve payment.');
    }
  };

  // Promo Code Handlers
  const handleCreatePromoCode = async () => {
    if (!promoCodeName.trim() || !promoDiscount.trim()) return;
    try {
      const ref = doc(collection(db, 'promoCodes'));
      await setDoc(ref, {
        id: ref.id,
        code: promoCodeName.trim().toUpperCase(),
        discountPercentage: Number(promoDiscount),
        maxUses: promoMaxUses ? Number(promoMaxUses) : null,
        currentUses: 0,
        validUntil: promoValidUntil ? new Date(promoValidUntil).toISOString() : null,
        applicableCycles: promoApplicableCycles,
        isActive: true,
        createdAt: new Date().toISOString()
      });
      setPromoCodeName('');
      setPromoDiscount('10');
      setPromoMaxUses('');
      setPromoValidUntil('');
      setPromoApplicableCycles(['monthly', 'yearly']);
      alert('Promo code created successfully!');
    } catch (err) {
      console.error(err);
      alert('Failed to create promo code');
    }
  };

  const handleTogglePromoCode = async (id: string, current: boolean) => {
    try {
      await updateDoc(doc(db, 'promoCodes', id), { isActive: !current });
    } catch (err) {
      console.error(err);
      alert('Failed to update promo code');
    }
  };

  const handleDeletePromoCode = async (id: string) => {
    if (!window.confirm('Delete this promo code permanently?')) return;
    try {
      await deleteDoc(doc(db, 'promoCodes', id));
    } catch (err) {
      console.error(err);
      alert('Failed to delete promo code');
    }
  };

  // Payments / Broadcast Handlers
  const handleDeletePayment = async (paymentId: string) => {
    if (!window.confirm('Are you sure you want to delete this payment record? This action cannot be undone.')) return;
    try {
      await deleteDoc(doc(db, 'subscriptionPayments', paymentId));
    } catch (error) {
      console.error('Failed to delete payment', error);
      alert('Failed to delete payment record.');
    }
  };

  const handleDeleteBroadcast = async (broadcastId: string) => {
    if (!window.confirm('Are you sure you want to delete this broadcast record? This will not delete the notification copy already sent to clinics.')) return;
    try {
      await deleteDoc(doc(db, 'broadcastNotifications', broadcastId));
    } catch (error) {
      console.error('Failed to delete broadcast', error);
      alert('Failed to delete broadcast record.');
    }
  };

  const handleSendBroadcast = async () => {
    if (!broadcastTitle.trim() || !broadcastMessage.trim()) return;
    setSendingBroadcast(true);

    try {
      let targets = stats;
      if (broadcastAudience !== 'All') {
        targets = stats.filter(s => {
          if (broadcastAudience === 'Active') return s.subStatus === 'active';
          if (broadcastAudience === 'Trial') return s.subStatus === 'trial';
          if (broadcastAudience === 'Expired') return s.subStatus === 'expired';
          if (broadcastAudience === 'Expiring') {
            if (!s.subEndDate || s.subEndDate === '-') return false;
            const days = Math.ceil((new Date(s.subEndDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
            return days >= 0 && days <= 7;
          }
          return false;
        });
      }

      const broadcastRef = doc(collection(db, 'broadcastNotifications'));
      const broadcastData: BroadcastNotification = {
        id: broadcastRef.id,
        title: broadcastTitle.trim(),
        message: broadcastMessage.trim(),
        targetGroup: broadcastAudience.toLowerCase() as BroadcastNotification['targetGroup'],
        sentAt: new Date().toISOString(),
        sentBy: userData?.email || 'admin',
        recipientCount: targets.length,
        showAsPopup: broadcastShowAsPopup
      };
      await setDoc(broadcastRef, broadcastData);

      const pushPromises = targets.map(target => {
        const notifRef = doc(collection(db, 'clinics', target.clinicId, 'notifications'));
        return setDoc(notifRef, {
          id: notifRef.id,
          broadcastId: broadcastRef.id,
          title: broadcastData.title,
          message: broadcastData.message,
          sentAt: broadcastData.sentAt,
          sentBy: broadcastData.sentBy,
          isRead: false,
          showAsPopup: broadcastShowAsPopup,
          popupDismissed: false
        });
      });
      await Promise.all(pushPromises);

      setBroadcastTitle('');
      setBroadcastMessage('');
      setBroadcastShowAsPopup(false);
      alert('Broadcast sent successfully to ' + targets.length + ' clinics.');
    } catch (e) {
      console.error(e);
      alert('Failed to send broadcast');
    }
    setSendingBroadcast(false);
  };

  // Platform Settings Save Handler
  const handleSavePlatformSettings = async () => {
    setSettingsSaving(true);
    setSettingsMsg(null);
    try {
      await setDoc(doc(db, 'platformSettings', 'global'), {
        trialEnabled,
        trialDays,
        adminUpi: adminUpi.trim(),
        waPhone: waPhone.trim(),
        waMessage: waMessage.trim(),
        maintenanceMode,
        maintenanceMessage: maintenanceMessage.trim(),
        updatedAt: new Date().toISOString(),
        updatedBy: userData?.email || 'admin',
      }, { merge: true });
      setSettingsMsg({ type: 'success', text: 'Platform settings saved successfully!' });
    } catch {
      setSettingsMsg({ type: 'error', text: 'Failed to save settings. Please try again.' });
    }
    setSettingsSaving(false);
    setTimeout(() => setSettingsMsg(null), 4000);
  };

  const fetchCountsForClinics = useCallback(async () => {
    // Placeholder to satisfy AdminUsersTabProps
  }, []);

  const formatDate = (d: string) => {
    if (!d || d === '-') return '-';
    try {
      return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch { return d; }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': case 'manual': return { bg: '#d1fae5', text: '#059669' };
      case 'trial': return { bg: '#fef3c7', text: '#d97706' };
      case 'expired': return { bg: '#fee2e2', text: '#b91c1c' };
      case 'locked': return { bg: '#fce7f3', text: '#be185d' };
      default: return { bg: '#f1f5f9', text: '#64748b' };
    }
  };

  if (isLoading || loadingData) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <Loader2 size={48} color="var(--primary)" style={{ animation: 'spin 1s linear infinite' }} />
      </div>
    );
  }

  const filteredStats = stats.filter(s => {
    const matchesSearch = (s.email || '').toLowerCase().includes(searchQuery.toLowerCase()) || (s.clinicName || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesPill = filterPill === 'All' 
      ? true 
      : filterPill === 'Active' ? ['active', 'manual'].includes(s.subStatus)
      : filterPill.toLowerCase() === s.subStatus.toLowerCase();
    return matchesSearch && matchesPill;
  });

  return (
    <div style={{ padding: '0 1rem', maxWidth: '1400px', margin: '0 auto' }}>
      
      {/* Header Section */}
      <div style={{ marginBottom: '3rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
          <Shield size={28} color="var(--primary)" />
          <h1 style={{ fontSize: '2.25rem', fontWeight: 800, letterSpacing: '-0.03em' }}>Admin Control Center</h1>
        </div>
        <p style={{ color: 'var(--on-surface-variant)', fontWeight: 500, fontSize: '0.95rem' }}>
          Manage global platform settings, subscription plans, and monitor system-wide activity.
        </p>
      </div>

      {/* Stats Summary Section */}
      <div className="grid grid-4 gap-6 mb-10">
        <AdminStatCard 
          icon={<Users size={24} />} 
          color="#0ea5e9" 
          bg="rgba(14, 165, 233, 0.1)" 
          label="Total Users" 
          value={stats.length} 
        />
        <AdminStatCard 
          icon={<CheckCircle size={24} />} 
          color="#10b981" 
          bg="rgba(16, 185, 129, 0.1)" 
          label="Active Clinics" 
          value={stats.filter(s => s.subStatus === 'active' || s.subStatus === 'trial').length} 
        />
        <AdminStatCard 
          icon={<AlertTriangle size={24} />} 
          color="#f59e0b" 
          bg="rgba(245, 158, 11, 0.1)" 
          label="Expiring Soon" 
          value={stats.filter(s => {
            if (!s.subEndDate) return false;
            const days = Math.ceil((new Date(s.subEndDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
            return days !== null && days >= 0 && days <= 7 && s.subStatus !== 'expired';
          }).length} 
        />
        <AdminStatCard 
          icon={<Lock size={24} />} 
          color="#ef4444" 
          bg="rgba(239, 68, 68, 0.1)" 
          label="Expired/Locked" 
          value={stats.filter(s => s.subStatus === 'expired' || s.subStatus === 'locked').length} 
        />
      </div>

      {/* Tab Navigation - Modern Segmented Island */}
      <div style={{ 
        display: 'flex',
        flexWrap: 'wrap', 
        padding: '0.45rem', 
        background: 'rgba(255, 255, 255, 0.85)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        borderRadius: '1.25rem', 
        border: '1px solid rgba(226, 232, 240, 0.9)',
        boxShadow: '0 4px 20px -4px rgba(0, 0, 0, 0.04), 0 2px 6px -1px rgba(0, 0, 0, 0.02)',
        marginBottom: '2.5rem',
        gap: '0.35rem',
        alignItems: 'center'
      }}>
        <AdminTabItem icon={<Users size={18} />} label={`Users (${stats.length})`} active={activeTab === 'users'} onClick={() => setActiveTab('users')} />
        <AdminTabItem icon={<BarChart3 size={18} />} label="Clinic Analytics" active={activeTab === 'analytics'} onClick={() => setActiveTab('analytics')} />
        <AdminTabItem icon={<Activity size={18} />} label="Engagement" active={activeTab === 'engagement'} onClick={() => setActiveTab('engagement')} />
        <AdminTabItem icon={<AlertTriangle size={18} />} label="Expiring Soon" active={activeTab === 'expiring'} onClick={() => setActiveTab('expiring')} />
        <AdminTabItem icon={<CalendarDays size={18} />} label="Calendar" active={activeTab === 'calendar'} onClick={() => setActiveTab('calendar')} />
        <AdminTabItem icon={<MessageCircle size={18} />} label="Broadcasts" active={activeTab === 'broadcasts'} onClick={() => setActiveTab('broadcasts')} />
        <AdminTabItem icon={<CreditCard size={18} />} label="Payments" active={activeTab === 'payments'} onClick={() => setActiveTab('payments')} />
        <AdminTabItem icon={<List size={18} />} label="Subscription Plans" active={activeTab === 'plans'} onClick={() => setActiveTab('plans')} />
        <AdminTabItem icon={<Tag size={18} />} label="Promo Codes" active={activeTab === 'promos'} onClick={() => setActiveTab('promos')} />
        <AdminTabItem icon={<History size={18} />} label="History" active={activeTab === 'history'} onClick={() => setActiveTab('history')} />
        <AdminTabItem icon={<Headset size={18} />} label="Support" active={activeTab === 'support'} onClick={() => setActiveTab('support')} />
        <AdminTabItem icon={<Settings size={18} />} label="Settings" active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} />
      </div>

      {/* Tab: Users */}
      {activeTab === 'users' && (
        <AdminUsersTab
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          filterPill={filterPill}
          setFilterPill={setFilterPill}
          filteredStats={filteredStats}
          openAssignModal={openAssignModal}
          handleApprovePayment={handleApprovePayment}
          handleApproveTrial={handleApproveTrial}
          handleToggleUserLock={handleToggleUserLock}
          handleDeactivatePlan={handleDeactivatePlan}
          handleDeleteUserClinic={handleDeleteUserClinic}
          formatDate={formatDate}
          getStatusColor={getStatusColor}
          fetchCountsForClinics={fetchCountsForClinics}
          waPhone={waPhone}
        />
      )}

      {/* Tab: Clinic Analytics */}
      {activeTab === 'analytics' && (
        <AdminAnalyticsTab stats={stats} />
      )}

      {/* Tab: Engagement Radar */}
      {activeTab === 'engagement' && (
        <AdminEngagementTab stats={stats} waPhone={waPhone} />
      )}

      {/* Tab: Expiring Soon */}
      {activeTab === 'expiring' && (
        <AdminExpiringTab
          stats={stats}
          openAssignModal={openAssignModal}
          formatDate={formatDate}
          getStatusColor={getStatusColor}
        />
      )}

      {/* Tab: Calendar */}
      {activeTab === 'calendar' && (
        <AdminCalendarTab
          calendarMonth={calendarMonth}
          setCalendarMonth={setCalendarMonth}
          stats={stats}
        />
      )}

      {/* Tab: Broadcasts */}
      {activeTab === 'broadcasts' && (
        <AdminBroadcastsTab
          broadcastAudience={broadcastAudience}
          setBroadcastAudience={setBroadcastAudience}
          broadcastTitle={broadcastTitle}
          setBroadcastTitle={setBroadcastTitle}
          broadcastMessage={broadcastMessage}
          setBroadcastMessage={setBroadcastMessage}
          broadcastShowAsPopup={broadcastShowAsPopup}
          setBroadcastShowAsPopup={setBroadcastShowAsPopup}
          sendingBroadcast={sendingBroadcast}
          handleSendBroadcast={handleSendBroadcast}
          broadcastHistory={broadcastHistory}
          handleDeleteBroadcast={handleDeleteBroadcast}
        />
      )}

      {/* Tab: Payments */}
      {activeTab === 'payments' && (
        <AdminPaymentsTab
          stats={stats}
          payments={payments}
          handleApprovePayment={handleApprovePayment}
          handleDeletePayment={handleDeletePayment}
        />
      )}

      {/* Tab: Subscription Plans */}
      {activeTab === 'plans' && (
        <AdminPlansTab
          plans={plans}
          editingPlan={editingPlan}
          planName={planName}
          setPlanName={setPlanName}
          planPrice={planPrice}
          setPlanPrice={setPlanPrice}
          planDuration={planDuration}
          setPlanDuration={setPlanDuration}
          handleCreateOrUpdatePlan={handleCreateOrUpdatePlan}
          cancelEdit={cancelEdit}
          startEditPlan={startEditPlan}
          handleDeletePlan={handleDeletePlan}
          handleTogglePlanActive={handleTogglePlanActive}
        />
      )}

      {/* Tab: Promo Codes */}
      {activeTab === 'promos' && (
        <AdminPromosTab
          promoCodes={promoCodes}
          promoCodeName={promoCodeName}
          setPromoCodeName={setPromoCodeName}
          promoDiscount={promoDiscount}
          setPromoDiscount={setPromoDiscount}
          promoMaxUses={promoMaxUses}
          setPromoMaxUses={setPromoMaxUses}
          promoValidUntil={promoValidUntil}
          setPromoValidUntil={setPromoValidUntil}
          promoApplicableCycles={promoApplicableCycles}
          setPromoApplicableCycles={setPromoApplicableCycles}
          handleCreatePromoCode={handleCreatePromoCode}
          handleTogglePromoCode={handleTogglePromoCode}
          handleDeletePromoCode={handleDeletePromoCode}
        />
      )}

      {/* Tab: History */}
      {activeTab === 'history' && (
        <AdminHistoryTab
          history={history}
          historyFilter={historyFilter}
          setHistoryFilter={setHistoryFilter}
          handleClearHistory={handleClearHistory}
        />
      )}

      {/* Tab: Support */}
      {activeTab === 'support' && (
        <AdminSupportTab
          tickets={tickets}
          resolvingId={resolvingId}
          handleClearAllTickets={handleClearAllTickets}
          handleUpdateTicketStatus={handleUpdateTicketStatus}
          handleDeleteTicket={handleDeleteTicket}
          handleResolveTicket={handleResolveTicket}
        />
      )}

      {/* Tab: Platform Settings */}
      {activeTab === 'settings' && (
        <AdminSettingsTab
          trialEnabled={trialEnabled}
          setTrialEnabled={setTrialEnabled}
          trialDays={trialDays}
          setTrialDays={setTrialDays}
          waPhone={waPhone}
          setWaPhone={setWaPhone}
          adminUpi={adminUpi}
          setAdminUpi={setAdminUpi}
          waMessage={waMessage}
          setWaMessage={setWaMessage}
          maintenanceMode={maintenanceMode}
          setMaintenanceMode={setMaintenanceMode}
          maintenanceMessage={maintenanceMessage}
          setMaintenanceMessage={setMaintenanceMessage}
          settingsMsg={settingsMsg}
          settingsSaving={settingsSaving}
          handleSavePlatformSettings={handleSavePlatformSettings}
        />
      )}

      {/* Modal: Assign Plan */}
      <AdminAssignPlanModal
        assignModal={assignModal}
        onClose={() => setAssignModal(null)}
        plans={plans}
        assignPlanId={assignPlanId}
        setAssignPlanId={setAssignPlanId}
        assignCycle={assignCycle}
        setAssignCycle={setAssignCycle}
        assignPaymentMethod={assignPaymentMethod}
        setAssignPaymentMethod={setAssignPaymentMethod}
        assignPaymentAmount={assignPaymentAmount}
        setAssignPaymentAmount={setAssignPaymentAmount}
        assignPaymentDate={assignPaymentDate}
        setAssignPaymentDate={setAssignPaymentDate}
        assignUpiRef={assignUpiRef}
        setAssignUpiRef={setAssignUpiRef}
        savingAssign={savingAssign}
        handleAssignPlan={handleAssignPlan}
      />

    </div>
  );
}
