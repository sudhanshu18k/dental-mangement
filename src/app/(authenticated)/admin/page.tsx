'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useStore } from '@/store';
import { collection, getDocs, doc, deleteDoc, getCountFromServer, getDoc, setDoc, updateDoc, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useRouter } from 'next/navigation';
import { UserData, Clinic, SubscriptionPlan, SubscriptionHistoryEntry, SupportTicket, BroadcastNotification, PaymentRecord, PromoCode } from '@/types';
import { isSuperAdminEmail } from '@/lib/admin';
import { useUser } from '@clerk/nextjs';
import { 
  Shield, 
  Loader2, 
  Users, 
  CheckCircle, 
  AlertTriangle, 
  Lock, 
  Unlock,
  List, 
  History, 
  Headset, 
  Settings, 
  ChevronDown, 
  CalendarDays, 
  Trash2,
  Plus,
  X,
  Edit3,
  CreditCard,
  Crown,
  Zap,
  Eye,
  Search,
  MessageCircle,
  Phone,
  Send,
  Tag,
  BarChart3,
  ArrowUpDown,
  TrendingUp,
  TrendingDown,
  FileText,
  Activity
} from 'lucide-react';

type AdminStats = {
  userId: string;
  email: string;
  isSuperAdmin: boolean;
  clinicId: string;
  clinicName: string;
  patientCount: number;
  appointmentCount: number;
  invoiceCount: number;
  subStatus: string;
  subPlan: string;
  subPlanId: string;
  subEndDate: string;
  isLocked: boolean;
  name?: string;
  phone?: string;
  paymentDetailsSubmitted?: boolean;
  submittedUpiRef?: string;
  submittedPaymentMethod?: 'upi' | 'cash';
  submittedPaymentAmount?: number;
  submittedPaymentDate?: string;
  submittedPromoCode?: string;
  subscriptionPlanName?: string;
  subscriptionPlanCycle?: 'monthly' | 'yearly';
  subscriptionPlanPrice?: number;
};

export default function AdminPage() {
  const { user } = useUser();
  const { userData, isLoading } = useStore();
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

  // Delete Payment
  const handleDeletePayment = async (paymentId: string) => {
    if (!confirm('Are you sure you want to delete this payment record? This action cannot be undone.')) return;
    try {
      await deleteDoc(doc(db, 'subscriptionPayments', paymentId));
    } catch (error) {
      console.error('Failed to delete payment', error);
      alert('Failed to delete payment record.');
    }
  };

  // Delete Broadcast
  const handleDeleteBroadcast = async (broadcastId: string) => {
    if (!confirm('Are you sure you want to delete this broadcast record? This will not delete the notification copy already sent to clinics.')) return;
    try {
      await deleteDoc(doc(db, 'broadcastNotifications', broadcastId));
    } catch (error) {
      console.error('Failed to delete broadcast', error);
      alert('Failed to delete broadcast record.');
    }
  };

  // Send Broadcast Notification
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
        recipientCount: targets.length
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
          isRead: false
        });
      });
      await Promise.all(pushPromises);

      setBroadcastTitle('');
      setBroadcastMessage('');
      alert('Broadcast sent successfully to ' + targets.length + ' clinics.');
    } catch (e) {
      console.error(e);
      alert('Failed to send broadcast');
    }
    setSendingBroadcast(false);
  };

  // Save platform settings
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

  const fetchAdminData = useCallback(async () => {
    setLoadingData(true);
    try {
      const usersSnap = await getDocs(collection(db, 'users'));

      // Build all fetch tasks in parallel
      const tasks: Promise<AdminStats | null>[] = [];

      for (const userDoc of usersSnap.docs) {
        const uData = userDoc.data() as UserData;
        if (!uData.clinics || uData.clinics.length === 0) continue;

        for (const clinicRef of uData.clinics) {
          if (clinicRef.role !== 'owner') continue;

          // Each clinic is fetched in parallel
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

            try {
              // Run clinic doc + counts in parallel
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
              }
              pCount = pSnap?.data().count ?? 0;
              aCount = aSnap?.data().count ?? 0;
              iCount = iSnap?.data().count ?? 0;
            } catch (e) {
              console.error('Error fetching clinic data', clinicRef.clinicId, e);
            }

            return {
              userId: userDoc.id,
              email: uData.email,
              isSuperAdmin: !!uData.isSuperAdmin || isSuperAdminEmail(uData.email),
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
              subscriptionPlanPrice
            };
          })());
        }
      }

      const results = await Promise.all(tasks);
      setStats(results.filter((r): r is AdminStats => r !== null));
    } catch (error) {
      console.error("Error fetching admin stats:", error);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (isLoading) return;
    const adminEmail = user?.primaryEmailAddress?.emailAddress;
    const isSuperAdmin = userData?.isSuperAdmin || isSuperAdminEmail(userData?.email) || isSuperAdminEmail(adminEmail);

    if (!isSuperAdmin) {
      router.push('/dashboard');
      return;
    }
    fetchAdminData();

    // Listen to changes in the clinics collection in real-time
    const unsub = onSnapshot(collection(db, 'clinics'), (snap) => {
      setStats(prev => {
        let changed = false;
        const copy = prev.map(s => {
          const docChange = snap.docs.find(d => d.id === s.clinicId);
          if (docChange) {
            const cData = docChange.data() as Clinic;
            const updated = {
              ...s,
              subStatus: cData.subscriptionStatus || 'active',
              subPlan: cData.subscriptionPlan || 'manual',
              subEndDate: cData.subscriptionEndDate || '-',
              subPlanId: cData.subscriptionPlanId || '',
              paymentDetailsSubmitted: cData.paymentDetailsSubmitted || false,
              submittedUpiRef: cData.submittedUpiRef || '',
              submittedPaymentMethod: cData.submittedPaymentMethod || 'upi',
              submittedPaymentAmount: cData.submittedPaymentAmount || 0,
              submittedPaymentDate: cData.submittedPaymentDate || '',
              submittedPromoCode: cData.submittedPromoCode || '',
              subscriptionPlanName: cData.subscriptionPlanName || '',
              subscriptionPlanCycle: cData.subscriptionPlanCycle || 'monthly',
              subscriptionPlanPrice: cData.subscriptionPlanPrice || 0
            };
            if (
              s.subStatus !== updated.subStatus ||
              s.subPlan !== updated.subPlan ||
              s.subEndDate !== updated.subEndDate ||
              s.subPlanId !== updated.subPlanId ||
              s.paymentDetailsSubmitted !== updated.paymentDetailsSubmitted ||
              s.submittedUpiRef !== updated.submittedUpiRef ||
              s.submittedPaymentMethod !== updated.submittedPaymentMethod ||
              s.submittedPaymentAmount !== updated.submittedPaymentAmount ||
              s.submittedPaymentDate !== updated.submittedPaymentDate ||
              s.submittedPromoCode !== updated.submittedPromoCode ||
              s.subscriptionPlanName !== updated.subscriptionPlanName ||
              s.subscriptionPlanCycle !== updated.subscriptionPlanCycle ||
              s.subscriptionPlanPrice !== updated.subscriptionPlanPrice
            ) {
              changed = true;
              return updated;
            }
          }
          return s;
        });
        return changed ? copy : prev;
      });
    });

    return () => unsub();
  }, [userData, isLoading, router, user, fetchAdminData]);

  // ─── Plan CRUD ───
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

  // ─── Support Actions ───
  const handleResolveTicket = async (id: string) => {
    setResolvingId(id);
    try {
      await updateDoc(doc(db, 'support_tickets', id), {
        status: 'resolved',
        updatedAt: new Date().toISOString()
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
        updatedAt: new Date().toISOString()
      });
    } catch (err) {
      console.error("Error updating ticket status:", err);
    }
  };

  const handleDeleteTicket = async (id: string) => {
    if (!confirm('Are you sure you want to permanently delete this support ticket?')) return;
    try {
      await deleteDoc(doc(db, 'support_tickets', id));
    } catch (err) {
      console.error("Error deleting ticket:", err);
      alert("Failed to delete support ticket.");
    }
  };

  const handleClearAllTickets = async () => {
    if (tickets.length === 0) return;
    if (!confirm('Are you sure you want to permanently delete all support tickets? This action cannot be undone.')) return;
    try {
      const deletePromises = tickets.map(t => deleteDoc(doc(db, 'support_tickets', t.id)));
      await Promise.all(deletePromises);
      alert('All support tickets cleared successfully.');
    } catch (err) {
      console.error("Error clearing tickets:", err);
      alert("Failed to clear support tickets.");
    }
  };

  const handleClearHistory = async () => {
    if (history.length === 0) return;
    if (!confirm('Are you sure you want to permanently delete all subscription history records? This action cannot be undone.')) return;
    try {
      const deletePromises = history.map(h => deleteDoc(doc(db, 'subscriptionHistory', h.id)));
      await Promise.all(deletePromises);
      alert('Subscription history cleared successfully.');
    } catch (err) {
      console.error("Error clearing history:", err);
      alert("Failed to clear subscription history.");
    }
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
    if (!confirm('Delete this plan?')) return;
    await deleteDoc(doc(db, 'subscriptionPlans', planId));
  };

  const handleTogglePlanActive = async (plan: SubscriptionPlan) => {
    await updateDoc(doc(db, 'subscriptionPlans', plan.id), { isActive: !plan.isActive });
  };

  // ─── User Actions ───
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
    if (!confirm(`Are you sure you want to ${action} this user? ${!currentLockState ? 'They will be unable to sign in.' : 'They will regain access.'}`)) return;
    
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
    if (!confirm('Deactivate this user\'s plan? They will enter read-only mode.')) return;
    await updateDoc(doc(db, 'clinics', clinicId), {
      subscriptionStatus: 'expired',
      subscriptionPlan: '',
      subscriptionPlanId: '',
    });
    const stat = stats.find(s => s.clinicId === clinicId);
    await logHistory({ clinicId, email: stat?.email || '', action: 'deactivated', planName: stat?.subPlan || '', note: 'Admin deactivated plan' });
    fetchAdminData();
  };

  // ─── Assign Plan to User ───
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
        paymentDetailsSubmitted: false,
      });

      // Log payment record in subscriptionPayments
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

  // ─── Promo Codes Management ───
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
        isActive: true,
        createdAt: new Date().toISOString()
      });
      setPromoCodeName('');
      setPromoDiscount('10');
      setPromoMaxUses('');
      setPromoValidUntil('');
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
    if (!confirm('Delete this promo code permanently?')) return;
    try {
      await deleteDoc(doc(db, 'promoCodes', id));
    } catch (err) {
      console.error(err);
      alert('Failed to delete promo code');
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
        <StatCard 
          icon={<Users size={24} />} 
          color="#0ea5e9" 
          bg="rgba(14, 165, 233, 0.1)" 
          label="Total Users" 
          value={stats.length} 
        />
        <StatCard 
          icon={<CheckCircle size={24} />} 
          color="#10b981" 
          bg="rgba(16, 185, 129, 0.1)" 
          label="Active Clinics" 
          value={stats.filter(s => s.subStatus === 'active' || s.subStatus === 'trial').length} 
        />
        <StatCard 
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
        <StatCard 
          icon={<Lock size={24} />} 
          color="#ef4444" 
          bg="rgba(239, 68, 68, 0.1)" 
          label="Expired/Locked" 
          value={stats.filter(s => s.subStatus === 'expired' || s.subStatus === 'locked').length} 
        />
      </div>

      {/* Tab Navigation - Pill Style */}
      <div style={{ 
        display: 'flex',
        flexWrap: 'wrap', 
        padding: '0.4rem', 
        background: 'rgba(0,0,0,0.03)', 
        borderRadius: '1.25rem', 
        marginBottom: '2.5rem',
        gap: '0.25rem'
      }}>
        <TabItem icon={<Users size={18} />} label={`Users (${stats.length})`} active={activeTab === 'users'} onClick={() => setActiveTab('users')} />
        <TabItem icon={<BarChart3 size={18} />} label="Clinic Analytics" active={activeTab === 'analytics'} onClick={() => setActiveTab('analytics')} />
        <TabItem icon={<AlertTriangle size={18} />} label="Expiring Soon" active={activeTab === 'expiring'} onClick={() => setActiveTab('expiring')} />
        <TabItem icon={<CalendarDays size={18} />} label="Calendar" active={activeTab === 'calendar'} onClick={() => setActiveTab('calendar')} />
        <TabItem icon={<MessageCircle size={18} />} label="Broadcasts" active={activeTab === 'broadcasts'} onClick={() => setActiveTab('broadcasts')} />
        <TabItem icon={<CreditCard size={18} />} label="Payments" active={activeTab === 'payments'} onClick={() => setActiveTab('payments')} />
        <TabItem icon={<List size={18} />} label="Subscription Plans" active={activeTab === 'plans'} onClick={() => setActiveTab('plans')} />
        <TabItem icon={<Tag size={18} />} label="Promo Codes" active={activeTab === 'promos'} onClick={() => setActiveTab('promos')} />
        <TabItem icon={<History size={18} />} label="History" active={activeTab === 'history'} onClick={() => setActiveTab('history')} />
        <TabItem icon={<Headset size={18} />} label="Support" active={activeTab === 'support'} onClick={() => setActiveTab('support')} />
        <TabItem icon={<Settings size={18} />} label="Settings" active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} />
      </div>

      {/* ═══════════════════════════════════
          TAB: USERS
         ═══════════════════════════════════ */}
      {activeTab === 'users' && (
        <>
          {/* Search and Filter Row */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
            <input 
              type="text" 
              placeholder="Search by email or clinic name..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ width: '400px', padding: '0.75rem 1.25rem', borderRadius: 'var(--radius-full)', border: 'none', background: 'var(--surface-container-lowest)', fontSize: '0.9rem', color: 'var(--on-surface)', outline: 'none', boxShadow: '0 2px 10px rgba(0,0,0,0.02)' }}
            />
            
            <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center', fontSize: '0.85rem', fontWeight: 600, color: 'var(--on-surface-variant)' }}>
              {['All', 'Active', 'Trial', 'Pending', 'Expired', 'Locked'].map(pill => (
                <button 
                  key={pill}
                  onClick={() => setFilterPill(pill)}
                  style={{ 
                    background: filterPill === pill ? '#e11d48' : 'transparent',
                    color: filterPill === pill ? '#ffffff' : 'inherit',
                    padding: '0.4rem 1.25rem',
                    borderRadius: 'var(--radius-full)',
                    border: 'none',
                    cursor: 'pointer',
                    fontWeight: filterPill === pill ? 700 : 600,
                    transition: 'all 0.2s ease'
                  }}
                >
                  {pill}
                </button>
              ))}
            </div>
          </div>

          {/* Main Table */}
          <div className="table-wrapper card" style={{ padding: 0, borderRadius: '1.5rem' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%' }}>
              <thead>
                <tr>
                  <th style={{ padding: '1.5rem', background: '#ffffff', color: 'var(--on-surface-variant)', fontSize: '0.8rem', borderBottom: '1px solid #f1f5f9', fontWeight: 700 }}>USER INFO</th>
                  <th style={{ padding: '1.5rem', background: '#ffffff', color: 'var(--on-surface-variant)', fontSize: '0.8rem', borderBottom: '1px solid #f1f5f9', fontWeight: 700 }}>CLINIC</th>
                  <th style={{ padding: '1.5rem', background: '#ffffff', color: 'var(--on-surface-variant)', fontSize: '0.8rem', borderBottom: '1px solid #f1f5f9', fontWeight: 700 }}><div style={{ display: 'flex', alignItems: 'center', gap:'0.4rem'}}><Users size={17} /> PATIENTS</div></th>
                  <th style={{ padding: '1.5rem', background: '#ffffff', color: 'var(--on-surface-variant)', fontSize: '0.8rem', borderBottom: '1px solid #f1f5f9', fontWeight: 700 }}><div style={{ display: 'flex', alignItems: 'center', gap:'0.4rem'}}><CalendarDays size={17} /> APPTS</div></th>
                  <th style={{ padding: '1.5rem', background: '#ffffff', color: 'var(--on-surface-variant)', fontSize: '0.8rem', borderBottom: '1px solid #f1f5f9', fontWeight: 700 }}>ROLE</th>
                  <th style={{ padding: '1.5rem', background: '#ffffff', color: 'var(--on-surface-variant)', fontSize: '0.8rem', borderBottom: '1px solid #f1f5f9', fontWeight: 700 }}>SUBSCRIPTION</th>
                  <th style={{ padding: '1.5rem', background: '#ffffff', color: 'var(--on-surface-variant)', fontSize: '0.8rem', borderBottom: '1px solid #f1f5f9', textAlign: 'center', fontWeight: 700 }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filteredStats.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '3rem', color: 'var(--on-surface-variant)', fontWeight: 500 }}>
                      No users match your criteria.
                    </td>
                  </tr>
                ) : (
                  filteredStats.map((stat, idx) => {
                    const sc = getStatusColor(stat.subStatus);
                    return (
                      <tr key={idx} style={{ background: '#ffffff', borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '1.25rem 1.5rem', display: 'flex', gap: '0.75rem' }}>
                          <ChevronDown size={20} color="#cbd5e1" style={{ marginTop: '0.2rem' }} />
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                            <span style={{ fontWeight: 700, color: 'var(--on-surface)', fontSize: '0.9rem' }}>{stat.name || 'Unknown User'}</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <a href={`mailto:${stat.email}`} style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: 600, textDecoration: 'none' }} title="Send Email">{stat.email}</a>
                            </div>
                            {stat.phone ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <a href={`tel:${stat.phone}`} style={{ fontSize: '0.75rem', color: '#64748b', textDecoration: 'none', fontWeight: 500 }}>{stat.phone}</a>
                                <a href={`https://wa.me/${stat.phone.replace(/[^0-9]/g, '')}`} target="_blank" rel="noopener noreferrer" style={{ color: '#25D366', display: 'flex', alignItems: 'center' }} title="WhatsApp Message">
                                  <MessageCircle size={13} strokeWidth={2.5} />
                                </a>
                              </div>
                            ) : (
                              <span style={{ fontSize: '0.75rem', color: '#cbd5e1', fontStyle: 'italic' }}>No phone provided</span>
                            )}
                          </div>
                        </td>
                        <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.9rem', color: 'var(--on-surface-variant)' }}>
                          {stat.clinicName}
                        </td>
                        <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.95rem', color: 'var(--on-surface-variant)' }}>
                          {stat.patientCount}
                        </td>
                        <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.95rem', color: 'var(--on-surface-variant)' }}>
                          {stat.appointmentCount}
                        </td>
                        <td style={{ padding: '1.25rem 1.5rem' }}>
                          {stat.isSuperAdmin ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', background: '#ffe4e6', color: '#e11d48', padding: '0.2rem 0.6rem', borderRadius: '1rem', fontSize: '0.75rem', fontWeight: 700 }}>
                               <Shield size={14} /> admin
                            </span>
                          ) : (
                            <span style={{ display: 'inline-flex', alignItems: 'center', background: '#f1f5f9', color: '#64748b', padding: '0.2rem 0.8rem', borderRadius: '1rem', fontSize: '0.75rem', fontWeight: 600 }}>
                              user
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '1rem 1.5rem' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                            <span style={{ background: sc.bg, color: sc.text, padding: '0.15rem 0.6rem', borderRadius: '1rem', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', width: 'fit-content' }}>
                              {stat.subStatus}
                            </span>
                            <span style={{ fontSize: '0.75rem', color: 'var(--on-surface-variant)', fontWeight: 600 }}>{stat.subPlan}</span>
                            {stat.subStatus !== 'pending' && (
                              <span style={{ fontSize: '0.65rem', color: '#94a3b8' }}>Until {formatDate(stat.subEndDate)}</span>
                            )}
                            {stat.subStatus === 'pending' && stat.paymentDetailsSubmitted && (
                              <div style={{ marginTop: '0.3rem', padding: '0.4rem 0.6rem', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '0.5rem', fontSize: '0.75rem' }}>
                                <div style={{ color: '#166534', fontWeight: 700 }}>💰 Payment Submitted</div>
                                <div style={{ color: '#14532d', fontSize: '0.7rem', marginTop: '0.1rem', lineHeight: '1.25' }}>
                                  <b>Amt:</b> ₹{stat.submittedPaymentAmount}<br />
                                  <b>Ref:</b> {stat.submittedUpiRef}<br />
                                  <b>Date:</b> {stat.submittedPaymentDate}
                                  {stat.submittedPromoCode && <><br /><b>Promo:</b> {stat.submittedPromoCode}</>}
                                </div>
                              </div>
                            )}
                          </div>
                        </td>
                        <td style={{ padding: '1.25rem 1.5rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <button
                              onClick={() => openAssignModal(stat)}
                              style={{ background: '#3b82f6', color: '#fff', border: 'none', padding: '0.35rem 0.75rem', borderRadius: '0.5rem', fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', transition: 'all 0.2s' }}
                              title="Manually Assign or Activate a Plan"
                            >
                              <Zap size={13} /> Activate / Assign Plan
                            </button>
                            {stat.subStatus === 'pending' && stat.paymentDetailsSubmitted && (
                              <button
                                onClick={() => handleApprovePayment(stat)}
                                style={{ background: '#10b981', color: '#fff', border: 'none', padding: '0.35rem 0.75rem', borderRadius: '0.5rem', fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', transition: 'all 0.2s' }}
                                title="Approve payment & activate plan"
                              >
                                <CheckCircle size={13} /> Approve Payment
                              </button>
                            )}
                             {(stat.subStatus === 'pending' || stat.subStatus === 'trial') && !stat.subscriptionPlanName && (
                               <>
                                 <button
                                   onClick={() => handleApproveTrial(stat.clinicId, 7)}
                                   style={{ background: '#f59e0b', color: '#fff', border: 'none', padding: '0.35rem 0.65rem', borderRadius: '0.5rem', fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', transition: 'all 0.2s' }}
                                   title="Set to 7-day free trial"
                                 >
                                   <CheckCircle size={13} /> Set 7d Trial
                                 </button>
                                 <button
                                   onClick={() => handleApproveTrial(stat.clinicId, 30)}
                                   style={{ background: '#d97706', color: '#fff', border: 'none', padding: '0.35rem 0.65rem', borderRadius: '0.5rem', fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', transition: 'all 0.2s' }}
                                   title="Set to 1-month (30-day) free trial"
                                 >
                                   <CheckCircle size={13} /> Set 1m Trial
                                 </button>
                               </>
                             )}
                            <button 
                              style={{ background: 'none', border: 'none', color: stat.isLocked ? '#10b981' : '#f59e0b', cursor: 'pointer', display: 'flex', padding: '0.3rem' }} 
                              title={stat.isLocked ? "Unlock User" : "Lock User"} 
                              onClick={() => handleToggleUserLock(stat.userId, stat.isLocked)}
                            >
                              {stat.isLocked ? <Unlock size={17} /> : <Lock size={17} />}
                            </button>
                            {(stat.subStatus === 'active' || stat.subStatus === 'trial' || stat.subStatus === 'manual') && (
                              <button
                                onClick={() => handleDeactivatePlan(stat.clinicId)}
                                style={{ background: '#fee2e2', color: '#dc2626', border: 'none', padding: '0.35rem 0.65rem', borderRadius: '0.5rem', fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.25rem', transition: 'all 0.2s' }}
                                title="Deactivate plan — user enters read-only mode"
                              >
                                <X size={13} /> Deactivate
                              </button>
                            )}
                            <button style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', display: 'flex', padding: '0.3rem' }} title="Delete Account" onClick={() => handleDeleteUserClinic(stat.userId, stat.clinicId)}>
                              <Trash2 size={17} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* ═══════════════════════════════════
          TAB: CLINIC ANALYTICS
         ═══════════════════════════════════ */}
      {activeTab === 'analytics' && (
        <ClinicAnalyticsTab stats={stats} />
      )}

      {/* ═══════════════════════════════════
          TAB: EXPIRING SOON 
         ═══════════════════════════════════ */}
      {activeTab === 'expiring' && (
        <div>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 700, marginBottom: '1.5rem', color: 'var(--on-surface)' }}>
            <AlertTriangle size={20} style={{ verticalAlign: 'middle', marginRight: '0.5rem', color: '#f59e0b' }} />
            Expiring Within 7 Days
          </h2>
          <div className="table-wrapper card" style={{ padding: 0, borderRadius: '1.5rem' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%' }}>
              <thead>
                <tr>
                  <th style={thStyle}>USER INFO</th>
                  <th style={thStyle}>CLINIC</th>
                  <th style={thStyle}>STATUS</th>
                  <th style={thStyle}>EXPIRES</th>
                  <th style={thStyle}>DAYS LEFT</th>
                  <th style={{ ...thStyle, textAlign: 'center' }}>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const expiring = stats.filter(s => {
                    if (!s.subEndDate || s.subEndDate === '-') return false;
                    try {
                      const d = Math.ceil((new Date(s.subEndDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                      return d >= 0 && d <= 7;
                    } catch { return false; }
                  });
                  if (expiring.length === 0) {
                    return (
                      <tr><td colSpan={6} style={{ textAlign: 'center', padding: '3rem', color: '#94a3b8' }}>No users expiring soon 🎉</td></tr>
                    );
                  }
                  return expiring.map((s, i) => {
                    const daysLeft = Math.ceil((new Date(s.subEndDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                    const sc = getStatusColor(s.subStatus);
                    return (
                      <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                          <span style={{ fontWeight: 700, color: 'var(--on-surface)', fontSize: '0.9rem' }}>{s.name || 'Unknown User'}</span>
                          <span style={{ fontSize: '0.8rem', color: 'var(--on-surface-variant)', fontWeight: 500 }}>{s.email}</span>
                          {s.phone && <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{s.phone}</span>}
                        </td>
                        <td style={tdStyle}>{s.clinicName}</td>
                        <td style={tdStyle}>
                          <span style={{ background: sc.bg, color: sc.text, padding: '0.15rem 0.6rem', borderRadius: '1rem', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase' }}>{s.subStatus}</span>
                        </td>
                        <td style={tdStyle}>{formatDate(s.subEndDate)}</td>
                        <td style={tdStyle}>
                          <span style={{ fontWeight: 800, color: daysLeft <= 2 ? '#ef4444' : '#f59e0b', fontSize: '1.1rem' }}>{daysLeft}</span>
                          <span style={{ fontSize: '0.75rem', color: '#94a3b8', marginLeft: '0.3rem' }}>days</span>
                        </td>
                        <td style={{ ...tdStyle, textAlign: 'center' }}>
                          <button
                            onClick={() => openAssignModal(s)}
                            style={{ background: '#059669', color: '#fff', border: 'none', padding: '0.4rem 1rem', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                          >
                            <CreditCard size={14} /> Renew
                          </button>
                        </td>
                      </tr>
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════
          TAB: SUBSCRIPTION PLANS
         ═══════════════════════════════════ */}
      {activeTab === 'plans' && (
        <div className="animate-slide-up" style={{ animation: 'fadeIn 0.5s ease' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
            <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: 'linear-gradient(135deg, rgba(236,72,153,0.1), rgba(225,29,72,0.1))', color: '#e11d48', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Crown size={28} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, color: 'var(--on-surface)' }}>Subscription Plans</h2>
              <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem', margin: '0.2rem 0 0 0' }}>Manage platform tiers and pricing options.</p>
            </div>
          </div>

          {/* Inline Create/Edit Form */}
          <div style={{ background: '#ffffff', padding: '1.5rem 2rem', marginBottom: '2rem', borderRadius: '1.5rem', boxShadow: '0 10px 40px rgba(0,0,0,0.03)' }}>
            <h3 style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--primary)', marginBottom: '1.25rem', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {editingPlan ? <><Edit3 size={16} /> Edit Plan Details</> : <><Plus size={16} /> Create New Plan</>}
            </h3>
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 250px', position: 'relative' }}>
                <input
                  value={planName}
                  onChange={e => setPlanName(e.target.value)}
                  placeholder="Plan Name (e.g. Premium)"
                  style={{ width: '100%', padding: '1rem 1.5rem', borderRadius: '1rem', border: 'none', background: 'var(--surface-container-lowest)', fontSize: '0.95rem', fontWeight: 600, color: 'var(--on-surface)', outline: 'none', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)' }}
                />
              </div>
              <div style={{ flex: '0 1 180px', position: 'relative' }}>
                <div style={{ position: 'absolute', left: '1.25rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b', fontWeight: 700 }}>₹</div>
                <input
                  value={planPrice}
                  onChange={e => setPlanPrice(e.target.value)}
                  placeholder="0"
                  type="number"
                  style={{ width: '100%', padding: '1rem 1.5rem 1rem 2.5rem', borderRadius: '1rem', border: 'none', background: 'var(--surface-container-lowest)', fontSize: '0.95rem', fontWeight: 600, color: 'var(--on-surface)', outline: 'none', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)' }}
                />
              </div>
              <div style={{ flex: '0 1 150px', position: 'relative' }}>
                <input
                  value={planDuration}
                  onChange={e => setPlanDuration(e.target.value)}
                  placeholder="Days"
                  type="number"
                  style={{ width: '100%', padding: '1rem 1.5rem', borderRadius: '1rem', border: 'none', background: 'var(--surface-container-lowest)', fontSize: '0.95rem', fontWeight: 600, color: 'var(--on-surface)', outline: 'none', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)' }}
                />
              </div>
              <button
                onClick={handleCreateOrUpdatePlan}
                disabled={!planName.trim() || !planPrice}
                style={{
                  padding: '1rem 2rem', borderRadius: '1rem', border: 'none',
                  background: editingPlan ? 'var(--primary)' : '#e11d48',
                  color: '#fff', fontSize: '0.95rem', fontWeight: 700, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: (!planName.trim() || !planPrice) ? 0.5 : 1,
                  transition: 'all 0.2s', boxShadow: editingPlan ? '0 8px 20px rgba(0,97,163,0.2)' : '0 8px 20px rgba(225,29,72,0.2)'
                }}
              >
                {editingPlan ? <><CheckCircle size={18} /> Update Plan</> : <><Plus size={18} strokeWidth={3} /> Create</>}
              </button>
              {editingPlan && (
                <button
                  onClick={cancelEdit}
                  style={{ padding: '1rem 1.5rem', borderRadius: '1rem', border: 'none', background: '#f1f5f9', color: '#475569', fontSize: '0.95rem', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s' }}
                >
                  Cancel
                </button>
              )}
            </div>
          </div>

          {/* Plans List */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.5rem' }}>
            {plans.length === 0 ? (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '4rem', background: '#fff', borderRadius: '1.5rem', color: '#94a3b8' }}>
                <Crown size={48} style={{ marginBottom: '1rem', opacity: 0.2 }} />
                <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--on-surface)' }}>No Plans Yet</h3>
                <p>Create your first subscription plan above.</p>
              </div>
            ) : (
              plans.map(plan => {
                const dur = plan.duration || 30;
                return (
                  <div key={plan.id} style={{ background: '#ffffff', borderRadius: '1.5rem', padding: '2rem', boxShadow: '0 10px 30px rgba(0,0,0,0.02)', position: 'relative', overflow: 'hidden', border: plan.isActive ? '1px solid rgba(16,185,129,0.2)' : '1px solid rgba(0,0,0,0.05)' }}>
                    {!plan.isActive && <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(255,255,255,0.6)', zIndex: 1, pointerEvents: 'none' }} />}
                    
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
                      <div>
                        <span style={{ 
                          display: 'inline-block', padding: '0.25rem 0.75rem', borderRadius: '2rem', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem',
                          background: plan.isActive ? '#d1fae5' : '#fee2e2', color: plan.isActive ? '#059669' : '#dc2626'
                        }}>
                          {plan.isActive ? 'Active Plan' : 'Inactive'}
                        </span>
                        <h3 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, color: 'var(--on-surface)' }}>{plan.name}</h3>
                      </div>
                      <div style={{ display: 'flex', gap: '0.25rem' }}>
                        <button onClick={() => startEditPlan(plan)} style={{ background: '#f1f5f9', border: 'none', width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', cursor: 'pointer', transition: 'all 0.2s', zIndex: 2 }} title="Edit"><Edit3 size={16} /></button>
                        <button onClick={() => handleDeletePlan(plan.id)} style={{ background: '#fee2e2', border: 'none', width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ef4444', cursor: 'pointer', transition: 'all 0.2s', zIndex: 2 }} title="Delete"><Trash2 size={16} /></button>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.25rem', marginBottom: '1.5rem' }}>
                      <span style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--primary)', lineHeight: 1 }}>₹{plan.monthlyPrice.toLocaleString()}</span>
                      <span style={{ fontSize: '0.9rem', color: '#64748b', fontWeight: 600 }}>/ {dur} days</span>
                    </div>

                    <div style={{ paddingTop: '1.5rem', borderTop: '1px solid rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'center', zIndex: 2, position: 'relative' }}>
                      <button
                        onClick={() => handleTogglePlanActive(plan)}
                        style={{ width: '100%', padding: '0.85rem', borderRadius: '1rem', border: 'none', background: plan.isActive ? '#f1f5f9' : '#10b981', color: plan.isActive ? '#64748b' : '#fff', fontSize: '0.9rem', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s' }}
                      >
                        {plan.isActive ? 'Deactivate Plan' : 'Activate Plan'}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════
          TAB: HISTORY
         ═══════════════════════════════════ */}
      {activeTab === 'history' && (
        <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '2rem', animation: 'fadeIn 0.5s ease' }}>
          {/* Header & Filter */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: 'linear-gradient(135deg, rgba(245,158,11,0.1), rgba(217,119,6,0.1))', color: '#d97706', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <History size={28} />
              </div>
              <div>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0 }}>Subscription History</h2>
                <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem', margin: '0.2rem 0 0 0' }}>Audit log of all billing and plan changes.</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
              <div style={{ position: 'relative' }}>
                <Search size={18} style={{ position: 'absolute', left: '1.25rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input
                  value={historyFilter}
                  onChange={e => setHistoryFilter(e.target.value)}
                  placeholder="Search by email..."
                  style={{ 
                    padding: '1rem 1.5rem 1rem 3rem', borderRadius: '2rem', border: 'none', background: '#ffffff', 
                    fontSize: '0.95rem', fontWeight: 600, color: 'var(--on-surface)', outline: 'none', width: '320px', 
                    boxShadow: '0 4px 15px rgba(0,0,0,0.03)', transition: 'all 0.2s' 
                  }}
                />
              </div>
              {history.length > 0 && (
                <button
                  onClick={handleClearHistory}
                  style={{
                    background: '#fee2e2',
                    border: '1px solid rgba(239,68,68,0.2)',
                    color: '#dc2626',
                    padding: '0.85rem 1.25rem',
                    borderRadius: '2rem',
                    fontSize: '0.9rem',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    boxShadow: '0 4px 15px rgba(220,38,38,0.05)',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#fca5a5';
                    e.currentTarget.style.color = '#991b1b';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = '#fee2e2';
                    e.currentTarget.style.color = '#dc2626';
                  }}
                  title="Clear history"
                >
                  <Trash2 size={18} /> Clear History
                </button>
              )}
            </div>
          </div>

          <div style={{ background: '#ffffff', borderRadius: '1.5rem', padding: 0, overflow: 'hidden', boxShadow: '0 10px 40px rgba(0,0,0,0.03)' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: '800px' }}>
                <thead>
                  <tr>
                    <th style={{ padding: '1.5rem', background: '#f8fafc', color: '#64748b', fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>Date & Time</th>
                    <th style={{ padding: '1.5rem', background: '#f8fafc', color: '#64748b', fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>Clinic Email</th>
                    <th style={{ padding: '1.5rem', background: '#f8fafc', color: '#64748b', fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>Action</th>
                    <th style={{ padding: '1.5rem', background: '#f8fafc', color: '#64748b', fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>Plan Details</th>
                    <th style={{ padding: '1.5rem', background: '#f8fafc', color: '#64748b', fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>Amount</th>
                    <th style={{ padding: '1.5rem', background: '#f8fafc', color: '#64748b', fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>Performed By</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    const filtered = historyFilter.trim()
                      ? history.filter(h => h.email.toLowerCase().includes(historyFilter.toLowerCase()))
                      : history;
                    if (filtered.length === 0) {
                      return (
                        <tr>
                          <td colSpan={6} style={{ textAlign: 'center', padding: '5rem 2rem', color: '#94a3b8' }}>
                            <History size={48} style={{ marginBottom: '1rem', opacity: 0.2 }} />
                            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--on-surface)' }}>No Records Found</h3>
                            <p style={{ fontSize: '0.9rem', marginTop: '0.5rem' }}>{historyFilter ? 'Try a different search term.' : 'Your audit log is currently empty.'}</p>
                          </td>
                        </tr>
                      );
                    }
                    return filtered.map((h, idx) => {
                      const actionColors: Record<string, { bg: string; text: string }> = {
                        plan_assigned: { bg: '#dbeafe', text: '#1d4ed8' },
                        activated: { bg: '#d1fae5', text: '#059669' },
                        deactivated: { bg: '#fee2e2', text: '#dc2626' },
                        locked: { bg: '#fce7f3', text: '#be185d' },
                        expired: { bg: '#fee2e2', text: '#b91c1c' },
                        trial_started: { bg: '#fef3c7', text: '#d97706' },
                        plan_created: { bg: '#e0e7ff', text: '#4338ca' },
                        plan_deleted: { bg: '#fef2f2', text: '#991b1b' },
                      };
                      const ac = actionColors[h.action] || { bg: '#f1f5f9', text: '#64748b' };
                      const isLast = idx === filtered.length - 1;
                      
                      return (
                        <tr key={h.id} style={{ borderBottom: isLast ? 'none' : '1px solid rgba(0,0,0,0.03)', transition: 'background 0.2s', cursor: 'default' }} className="hover:bg-slate-50">
                          <td style={{ padding: '1.25rem 1.5rem', whiteSpace: 'nowrap' }}>
                            <div style={{ fontWeight: 800, color: 'var(--on-surface)', fontSize: '0.9rem' }}>
                              {new Date(h.timestamp).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600, marginTop: '0.2rem' }}>
                              {new Date(h.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          </td>
                          <td style={{ padding: '1.25rem 1.5rem', fontWeight: 700, color: 'var(--on-surface)', fontSize: '0.9rem' }}>
                            {h.email}
                            {h.note && <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 500, marginTop: '0.25rem', maxWidth: '200px', whiteSpace: 'normal', lineHeight: 1.4 }}>{h.note}</div>}
                          </td>
                          <td style={{ padding: '1.25rem 1.5rem' }}>
                            <span style={{
                              background: ac.bg, color: ac.text,
                              padding: '0.4rem 0.8rem', borderRadius: '2rem',
                              fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.02em', whiteSpace: 'nowrap'
                            }}>
                              {h.action.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.9rem', fontWeight: 600, color: '#475569' }}>
                            {h.planName || '—'}
                          </td>
                          <td style={{ padding: '1.25rem 1.5rem' }}>
                            {h.amount ? (
                              <div style={{ fontWeight: 800, color: 'var(--primary)', fontSize: '1rem' }}>
                                ₹{h.amount.toLocaleString()}
                                {h.cycle && <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600, marginLeft: '0.2rem' }}>/{h.cycle === 'monthly' ? 'mo' : 'yr'}</span>}
                              </div>
                            ) : <span style={{ color: '#cbd5e1', fontWeight: 600 }}>—</span>}
                          </td>
                          <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.85rem', fontWeight: 600, color: '#94a3b8' }}>
                            {h.performedBy?.split('@')[0] || 'System Automated'}
                          </td>
                        </tr>
                      );
                    });
                  })()}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════
          TAB: SUPPORT
         ═══════════════════════════════════ */}
      {activeTab === 'support' && (
        <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '2rem', animation: 'fadeIn 0.5s ease' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: 'linear-gradient(135deg, rgba(139,92,246,0.1), rgba(99,102,241,0.1))', color: '#8b5cf6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Headset size={28} />
              </div>
              <div>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0 }}>Support Tickets</h2>
                <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem', margin: '0.2rem 0 0 0' }}>Manage and resolve issues reported by clinic owners.</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
              <div style={{ background: '#ffffff', border: '1px solid rgba(16,185,129,0.2)', color: '#059669', padding: '0.75rem 1.25rem', borderRadius: '1rem', fontSize: '0.9rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
                <CheckCircle size={18} /> {tickets.filter(t => t.status === 'resolved').length} Resolved
              </div>
              <div style={{ background: '#ffffff', border: '1px solid rgba(239,68,68,0.2)', color: '#dc2626', padding: '0.75rem 1.25rem', borderRadius: '1rem', fontSize: '0.9rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
                <AlertTriangle size={18} /> {tickets.filter(t => t.status === 'open' || t.status === 'in_progress').length} Active
              </div>
              {tickets.length > 0 && (
                <button
                  onClick={handleClearAllTickets}
                  style={{
                    background: '#fee2e2',
                    border: '1px solid rgba(239,68,68,0.2)',
                    color: '#dc2626',
                    padding: '0.75rem 1.25rem',
                    borderRadius: '1rem',
                    fontSize: '0.9rem',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    boxShadow: '0 4px 15px rgba(220,38,38,0.05)',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#fca5a5';
                    e.currentTarget.style.color = '#991b1b';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = '#fee2e2';
                    e.currentTarget.style.color = '#dc2626';
                  }}
                  title="Clear all tickets"
                >
                  <Trash2 size={18} /> Clear All
                </button>
              )}
            </div>
          </div>

          {tickets.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '6rem 2rem', background: '#fff', borderRadius: '1.5rem', boxShadow: '0 10px 40px rgba(0,0,0,0.02)' }}>
              <Headset size={64} color="#e2e8f0" style={{ marginBottom: '1.5rem' }} />
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--on-surface)' }}>Inbox Zero 🎉</h3>
              <p style={{ color: '#64748b', marginTop: '0.5rem' }}>No support tickets have been submitted yet. Everything is running smoothly!</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {tickets.map((ticket) => (
                <div key={ticket.id} style={{ background: '#ffffff', borderRadius: '1.25rem', padding: '1.5rem 2rem', display: 'grid', gridTemplateColumns: '250px 1fr auto', gap: '2rem', alignItems: 'center', boxShadow: '0 4px 20px rgba(0,0,0,0.02)', border: ticket.status === 'resolved' ? '1px solid transparent' : '1px solid rgba(139,92,246,0.1)', transition: 'all 0.2s', position: 'relative', overflow: 'hidden' }}>
                  {ticket.status !== 'resolved' && <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '4px', background: 'linear-gradient(to bottom, #8b5cf6, #6366f1)' }} />}
                  
                  {/* Column 1: Info */}
                  <div>
                    <div style={{ fontWeight: 800, color: 'var(--on-surface)', fontSize: '0.95rem', marginBottom: '0.3rem' }}>
                      {new Date(ticket.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </div>
                    <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>{ticket.clinicName}</div>
                    <div style={{ fontSize: '0.8rem', color: '#8b5cf6', fontWeight: 600, marginTop: '0.2rem' }}>{ticket.userEmail}</div>
                  </div>

                  {/* Column 2: Subject & Description */}
                  <div>
                    <h4 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--on-surface)', margin: '0 0 0.5rem 0' }}>{ticket.subject}</h4>
                    <p style={{ fontSize: '0.9rem', color: '#64748b', lineHeight: 1.6, margin: 0, whiteSpace: 'pre-wrap' }}>{ticket.description}</p>
                  </div>

                  {/* Column 3: Actions */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.75rem' }}>
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                      <div style={{ position: 'relative' }}>
                        <select 
                          value={ticket.status} 
                          onChange={(e) => handleUpdateTicketStatus(ticket.id, e.target.value as 'open' | 'in_progress' | 'resolved')}
                          style={{
                            padding: '0.6rem 2.5rem 0.6rem 1.25rem', borderRadius: '2rem', border: 'none',
                            fontSize: '0.8rem', fontWeight: 800, cursor: 'pointer', appearance: 'none',
                            background: ticket.status === 'resolved' ? '#d1fae5' : ticket.status === 'in_progress' ? '#fef3c7' : '#fee2e2',
                            color: ticket.status === 'resolved' ? '#059669' : ticket.status === 'in_progress' ? '#d97706' : '#dc2626',
                            textTransform: 'uppercase', letterSpacing: '0.05em', outline: 'none'
                          }}
                        >
                          <option value="open">Open</option>
                          <option value="in_progress">In Progress</option>
                          <option value="resolved">Resolved</option>
                        </select>
                        <ChevronDown size={14} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: ticket.status === 'resolved' ? '#059669' : ticket.status === 'in_progress' ? '#d97706' : '#dc2626' }} />
                      </div>

                      <button
                        onClick={() => handleDeleteTicket(ticket.id)}
                        style={{
                          background: '#fee2e2',
                          color: '#ef4444',
                          border: 'none',
                          width: '32px',
                          height: '32px',
                          borderRadius: '50%',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          transition: 'all 0.2s'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = '#ef4444';
                          e.currentTarget.style.color = '#ffffff';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = '#fee2e2';
                          e.currentTarget.style.color = '#ef4444';
                        }}
                        title="Delete ticket"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    {ticket.status !== 'resolved' && (
                      <button 
                        onClick={() => handleResolveTicket(ticket.id)}
                        disabled={resolvingId === ticket.id}
                        style={{ 
                          background: '#fff', border: '1px solid #e2e8f0', color: '#059669', 
                          padding: '0.5rem 1.25rem', borderRadius: '2rem', fontSize: '0.85rem', fontWeight: 700,
                          display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', transition: 'all 0.2s',
                          opacity: resolvingId === ticket.id ? 0.6 : 1
                        }}
                      >
                        {resolvingId === ticket.id ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
                        Mark Resolved
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════
          TAB: PROMO CODES
         ═══════════════════════════════════ */}
      {activeTab === 'promos' && (
        <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '2rem', animation: 'fadeIn 0.5s ease' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '2rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.5rem' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: 'rgba(236,72,153,0.1)', color: '#ec4899', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Tag size={24} />
                </div>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0 }}>Discount & Promo Codes</h2>
              </div>
              <p style={{ color: 'var(--on-surface-variant)' }}>Create marketing promo codes that clinics can apply during checkout.</p>
            </div>

            {/* Create Promo Code Form */}
            <div className="card" style={{ padding: '1.5rem', flex: '1 1 400px', maxWidth: '600px', display: 'flex', flexDirection: 'column', gap: '1rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Plus size={18} /> Create New Promo Code</h3>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--on-surface-variant)', marginBottom: '0.25rem', display: 'block' }}>Code Name (e.g. SUMMER50)</label>
                  <input type="text" style={{ width: '100%', padding: '0.75rem', borderRadius: '0.75rem', border: '1px solid var(--outline-variant)' }} value={promoCodeName} onChange={e => setPromoCodeName(e.target.value.toUpperCase().replace(/\s/g, ''))} placeholder="Enter code..." />
                </div>
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--on-surface-variant)', marginBottom: '0.25rem', display: 'block' }}>Discount Percentage (%)</label>
                  <input type="number" style={{ width: '100%', padding: '0.75rem', borderRadius: '0.75rem', border: '1px solid var(--outline-variant)' }} value={promoDiscount} onChange={e => setPromoDiscount(e.target.value)} min="1" max="100" />
                </div>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--on-surface-variant)', marginBottom: '0.25rem', display: 'block' }}>Max Uses (Optional)</label>
                  <input type="number" style={{ width: '100%', padding: '0.75rem', borderRadius: '0.75rem', border: '1px solid var(--outline-variant)' }} value={promoMaxUses} onChange={e => setPromoMaxUses(e.target.value)} placeholder="Leave blank for unlimited" min="1" />
                </div>
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--on-surface-variant)', marginBottom: '0.25rem', display: 'block' }}>Valid Until (Optional)</label>
                  <input type="date" style={{ width: '100%', padding: '0.75rem', borderRadius: '0.75rem', border: '1px solid var(--outline-variant)' }} value={promoValidUntil} onChange={e => setPromoValidUntil(e.target.value)} />
                </div>
              </div>

              <button className="btn btn-primary" onClick={handleCreatePromoCode} disabled={!promoCodeName || !promoDiscount} style={{ marginTop: '0.5rem', width: '100%' }}>
                Create Promo Code
              </button>
            </div>
          </div>

          <div className="card" style={{ padding: 0, overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
            <div className="table-responsive">
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead style={{ background: 'var(--surface-container-low)', borderBottom: '1px solid var(--outline-variant)' }}>
                  <tr>
                    <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', textTransform: 'uppercase', color: 'var(--on-surface-variant)', fontWeight: 800 }}>Code</th>
                    <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', textTransform: 'uppercase', color: 'var(--on-surface-variant)', fontWeight: 800 }}>Discount</th>
                    <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', textTransform: 'uppercase', color: 'var(--on-surface-variant)', fontWeight: 800 }}>Usage</th>
                    <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', textTransform: 'uppercase', color: 'var(--on-surface-variant)', fontWeight: 800 }}>Valid Until</th>
                    <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', textTransform: 'uppercase', color: 'var(--on-surface-variant)', fontWeight: 800 }}>Status</th>
                    <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', textTransform: 'uppercase', color: 'var(--on-surface-variant)', fontWeight: 800, textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {promoCodes.length === 0 ? (
                    <tr><td colSpan={6} style={{ textAlign: 'center', padding: '4rem 2rem', color: '#64748b', fontWeight: 600 }}>No promo codes generated yet.</td></tr>
                  ) : promoCodes.map((pc, i) => (
                    <tr key={pc.id} style={{ borderBottom: i === promoCodes.length - 1 ? 'none' : '1px solid var(--outline-variant)', transition: 'background 0.2s' }} className="hover:bg-slate-50">
                      <td style={{ padding: '1.25rem 1.5rem', fontWeight: 900, color: 'var(--primary)', letterSpacing: '0.05em', fontSize: '1.1rem' }}>{pc.code}</td>
                      <td style={{ padding: '1.25rem 1.5rem', fontWeight: 800, fontSize: '1.1rem', color: 'var(--on-surface)' }}>{pc.discountPercentage}% OFF</td>
                      <td style={{ padding: '1.25rem 1.5rem' }}>
                        <span style={{ fontSize: '0.85rem', color: 'var(--on-surface-variant)', fontWeight: 700 }}>
                          {pc.currentUses} {pc.maxUses ? `/ ${pc.maxUses}` : ''}
                        </span>
                      </td>
                      <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.9rem', color: 'var(--on-surface-variant)', fontWeight: 600 }}>
                        {pc.validUntil ? new Date(pc.validUntil).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Never expires'}
                      </td>
                      <td style={{ padding: '1.25rem 1.5rem' }}>
                        <button onClick={() => handleTogglePromoCode(pc.id, pc.isActive)} style={{
                          background: pc.isActive ? '#dcfce7' : '#fee2e2', color: pc.isActive ? '#16a34a' : '#ef4444',
                          border: 'none', padding: '0.4rem 1rem', borderRadius: '2rem', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer', letterSpacing: '0.05em'
                        }}>
                          {pc.isActive ? 'ACTIVE' : 'INACTIVE'}
                        </button>
                      </td>
                      <td style={{ padding: '1.25rem 1.5rem', textAlign: 'right' }}>
                        <button className="btn btn-icon" onClick={() => handleDeletePromoCode(pc.id)} style={{ color: '#ef4444' }} title="Delete Code">
                          <Trash2 size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════
          TAB: SETTINGS
         ═══════════════════════════════════ */}
      {activeTab === 'settings' && (
        <div className="animate-slide-up" style={{ maxWidth: '1000px', display: 'flex', flexDirection: 'column', gap: '2rem', animation: 'fadeIn 0.5s ease' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
            <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: 'linear-gradient(135deg, rgba(14,165,233,0.1), rgba(56,189,248,0.1))', color: '#0ea5e9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Settings size={28} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0 }}>Platform Configuration</h2>
              <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem', margin: '0.2rem 0 0 0' }}>Manage global rules and contact information for all clinics.</p>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '1.5rem' }}>
            {/* Free Trial Toggle Card */}
            <div style={{ background: '#ffffff', borderRadius: '1.5rem', padding: '2.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: '0 10px 40px rgba(0,0,0,0.03)' }}>
              <div>
                <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: 'rgba(14, 165, 233, 0.1)', color: '#0ea5e9', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.5rem' }}>
                  <Zap size={24} />
                </div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--on-surface)', marginBottom: '0.5rem', margin: 0 }}>Growth Engine</h3>
                <p style={{ fontSize: '0.9rem', color: '#64748b', lineHeight: 1.6, marginBottom: '1.5rem' }}>
                  Enable automatic free trials for all new users. This helps increase signup conversion rates and allows clinics to test features.
                </p>

                {trialEnabled && (
                  <div style={{ marginBottom: '1.5rem' }}>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>Trial Duration</label>
                    <select
                      value={String(trialDays)}
                      onChange={e => setTrialDays(Number(e.target.value))}
                      style={{
                        width: '100%', padding: '0.85rem 1rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0',
                        background: '#f8fafc', fontSize: '0.9rem', fontWeight: 600, color: 'var(--on-surface)',
                        outline: 'none', cursor: 'pointer'
                      }}
                    >
                      <option value="7">7 Days Free Trial</option>
                      <option value="30">1 Month (30 Days) Trial</option>
                    </select>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '1.5rem', borderTop: '1px solid rgba(0,0,0,0.05)' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: trialEnabled ? '#059669' : '#94a3b8' }}>
                  {trialEnabled ? `Active (${trialDays} Days)` : 'Disabled'}
                </span>
                <button
                  onClick={() => setTrialEnabled(!trialEnabled)}
                  style={{
                    width: '64px', height: '34px', borderRadius: '17px', border: 'none', cursor: 'pointer',
                    background: trialEnabled ? 'linear-gradient(135deg, #0ea5e9, #38bdf8)' : 'rgba(148, 163, 184, 0.2)',
                    position: 'relative', transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)', flexShrink: 0,
                    boxShadow: trialEnabled ? '0 4px 15px rgba(14, 165, 233, 0.3)' : 'none'
                  }}
                >
                  <div style={{
                    position: 'absolute', top: '4px', left: trialEnabled ? '34px' : '4px',
                    width: '26px', height: '26px', borderRadius: '50%', background: 'white',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)', boxShadow: '0 2px 5px rgba(0,0,0,0.2)'
                  }} />
                </button>
              </div>
            </div>

            {/* Admin Info Card */}
            <div style={{ background: 'linear-gradient(135deg, #f8fafc, #f1f5f9)', borderRadius: '1.5rem', padding: '2.5rem', border: '1px solid rgba(0,0,0,0.03)', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.5rem' }}>
                <MessageCircle size={24} />
              </div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--on-surface)', margin: '0 0 0.5rem 0' }}>Admin WhatsApp</h3>
              <p style={{ fontSize: '0.9rem', color: '#64748b', lineHeight: 1.6, marginBottom: '1.5rem' }}>
                This is the primary contact method displayed to clinics when they need support or their subscription is expiring.
              </p>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.75rem', background: '#fff', padding: '1rem 1.5rem', borderRadius: '1rem', color: '#10b981', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
                <Phone size={18} />
                <span style={{ fontSize: '1rem', fontWeight: 800, letterSpacing: '0.02em' }}>{waPhone || 'Not Configured'}</span>
              </div>
            </div>
          </div>

          {/* Maintenance Mode Card */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '1.5rem' }}>
            <div style={{
              background: maintenanceMode ? 'linear-gradient(135deg, #fef2f2, #fff1f2)' : '#ffffff',
              borderRadius: '1.5rem',
              padding: '2.5rem',
              display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
              boxShadow: maintenanceMode ? '0 10px 40px rgba(225, 29, 72, 0.08)' : '0 10px 40px rgba(0,0,0,0.03)',
              border: maintenanceMode ? '1px solid rgba(225, 29, 72, 0.15)' : '1px solid rgba(0,0,0,0.03)',
              transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)'
            }}>
              <div>
                <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: maintenanceMode ? 'rgba(225, 29, 72, 0.12)' : 'rgba(245, 158, 11, 0.1)', color: maintenanceMode ? '#e11d48' : '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.5rem', transition: 'all 0.3s' }}>
                  <AlertTriangle size={24} />
                </div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--on-surface)', marginBottom: '0.5rem', margin: 0 }}>Maintenance Mode</h3>
                <p style={{ fontSize: '0.9rem', color: '#64748b', lineHeight: 1.6, marginBottom: '1.5rem' }}>
                  Temporarily lock out all regular users and display a maintenance screen. Only Super Admins can access the system while enabled.
                </p>
                <div style={{ marginBottom: '1.5rem' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>Maintenance Message</label>
                  <textarea
                    value={maintenanceMessage}
                    onChange={e => setMaintenanceMessage(e.target.value)}
                    rows={2}
                    placeholder="We are currently upgrading the system..."
                    style={{
                      width: '100%', padding: '0.85rem 1rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0',
                      background: '#f8fafc', fontSize: '0.9rem', fontWeight: 500, color: 'var(--on-surface)',
                      outline: 'none', resize: 'vertical', lineHeight: 1.5, transition: 'all 0.2s'
                    }}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '1.5rem', borderTop: '1px solid rgba(0,0,0,0.05)' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: maintenanceMode ? '#e11d48' : '#94a3b8' }}>
                  {maintenanceMode ? '🔴 System Locked' : '🟢 System Online'}
                </span>
                <button
                  onClick={() => setMaintenanceMode(!maintenanceMode)}
                  style={{
                    width: '64px', height: '34px', borderRadius: '17px', border: 'none', cursor: 'pointer',
                    background: maintenanceMode ? 'linear-gradient(135deg, #e11d48, #f43f5e)' : 'rgba(148, 163, 184, 0.2)',
                    position: 'relative', transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)', flexShrink: 0,
                    boxShadow: maintenanceMode ? '0 4px 15px rgba(225, 29, 72, 0.3)' : 'none'
                  }}
                >
                  <div style={{
                    position: 'absolute', top: '4px', left: maintenanceMode ? '34px' : '4px',
                    width: '26px', height: '26px', borderRadius: '50%', background: 'white',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)', boxShadow: '0 2px 5px rgba(0,0,0,0.2)'
                  }} />
                </button>
              </div>
            </div>
          </div>

          {/* Form Configuration Area */}
          <div style={{ background: '#ffffff', borderRadius: '1.5rem', padding: '2.5rem', boxShadow: '0 10px 40px rgba(0,0,0,0.03)' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--on-surface)', marginBottom: '1.5rem' }}>Communication & Billing Settings</h3>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>Support Contact Number</label>
                <div style={{ position: 'relative' }}>
                  <Phone size={18} style={{ position: 'absolute', left: '1.25rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                  <input
                    value={waPhone}
                    onChange={e => setWaPhone(e.target.value)}
                    placeholder="+91 9876543210"
                    style={{
                      width: '100%', padding: '1rem 1.25rem 1rem 3rem', borderRadius: '1rem', border: 'none',
                      background: 'var(--surface-container-lowest)', fontSize: '1rem', fontWeight: 600,
                      color: 'var(--on-surface)', outline: 'none', transition: 'all 0.2s', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)'
                    }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>Admin UPI ID (for Subscription Payments)</label>
                <div style={{ position: 'relative' }}>
                  <CreditCard size={18} style={{ position: 'absolute', left: '1.25rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                  <input
                    value={adminUpi}
                    onChange={e => setAdminUpi(e.target.value)}
                    placeholder="smilesync@upi"
                    style={{
                      width: '100%', padding: '1rem 1.25rem 1rem 3rem', borderRadius: '1rem', border: 'none',
                      background: 'var(--surface-container-lowest)', fontSize: '1rem', fontWeight: 600,
                      color: 'var(--on-surface)', outline: 'none', transition: 'all 0.2s', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)'
                    }}
                  />
                </div>
              </div>
              
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>Renewal Template Message</label>
                <textarea
                  value={waMessage}
                  onChange={e => setWaMessage(e.target.value)}
                  rows={2}
                  placeholder="Hi, I would like to renew my SmileSync subscription."
                  style={{
                    width: '100%', padding: '1rem 1.25rem', borderRadius: '1rem', border: 'none',
                    background: 'var(--surface-container-lowest)', fontSize: '0.95rem', fontWeight: 500,
                    color: 'var(--on-surface)', outline: 'none', transition: 'all 0.2s',
                    minHeight: '48px', resize: 'vertical', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)', lineHeight: 1.5
                  }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '2.5rem', paddingTop: '2rem', borderTop: '1px solid rgba(0,0,0,0.05)' }}>
              <div>
                {settingsMsg && (
                  <div style={{
                    color: settingsMsg.type === 'success' ? '#059669' : '#dc2626', background: settingsMsg.type === 'success' ? '#d1fae5' : '#fee2e2',
                    padding: '0.5rem 1rem', borderRadius: '2rem', fontSize: '0.85rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.5rem', animation: 'fadeIn 0.3s ease'
                  }}>
                    {settingsMsg.type === 'success' ? <CheckCircle size={16} /> : <AlertTriangle size={16} />}
                    {settingsMsg.text}
                  </div>
                )}
              </div>
              <button
                onClick={handleSavePlatformSettings}
                disabled={settingsSaving}
                style={{ 
                  padding: '1rem 2.5rem', borderRadius: '2rem', border: 'none', background: '#10b981', color: 'white',
                  fontSize: '0.95rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem',
                  boxShadow: '0 8px 20px rgba(16, 185, 129, 0.3)', transition: 'all 0.2s'
                }}
              >
                {settingsSaving ? <><Loader2 size={18} className="animate-spin" /> Syncing...</> : <><CheckCircle size={18} /> Update Settings</>}
              </button>
            </div>
          </div>
        </div>
      )}



      {/* ═══════════════════════════════════
          MODAL: Assign Plan to User
         ═══════════════════════════════════ */}
      {/* ═══════════════════════════════════
          TAB: BROADCASTS
         ═══════════════════════════════════ */}
      {activeTab === 'broadcasts' && (
        <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: 'linear-gradient(135deg, rgba(99,102,241,0.1), rgba(168,85,247,0.1))', color: '#6366f1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <MessageCircle size={28} />
              </div>
              <div>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0 }}>Broadcast Announcements</h2>
                <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem', margin: '0.2rem 0 0 0' }}>Send in-app notifications to selected groups.</p>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: '2rem', alignItems: 'start' }}>
            {/* Composer */}
            <div className="card" style={{ padding: '2.5rem', borderRadius: '1.5rem', background: '#fff', border: '1px solid #f1f5f9', boxShadow: '0 10px 40px rgba(0,0,0,0.03)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2rem' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6366f1' }}>
                  <MessageCircle size={20} />
                </div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0 }}>Compose Message</h3>
              </div>
              
              <div style={{ marginBottom: '1.75rem' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>
                  Target Audience
                </label>
                <div style={{ position: 'relative' }}>
                  <select 
                    value={broadcastAudience} 
                    onChange={e => setBroadcastAudience(e.target.value)}
                    style={{ width: '100%', padding: '1rem 1.25rem', borderRadius: '1rem', border: '1px solid #e2e8f0', fontSize: '0.95rem', color: 'var(--on-surface)', backgroundColor: '#f8fafc', outline: 'none', appearance: 'none', cursor: 'pointer', fontWeight: 600 }}
                  >
                    <option value="All">All Users</option>
                    <option value="Active">Active Subscription</option>
                    <option value="Trial">Trial Users</option>
                    <option value="Expiring">Expiring Soon (≤ 7 days)</option>
                    <option value="Expired">Expired Users</option>
                  </select>
                  <div style={{ position: 'absolute', right: '1.25rem', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: '#94a3b8' }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
                  </div>
                </div>
                <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Users size={14} /> This will send an in-app notification to the selected clinics.
                </div>
              </div>

              <div style={{ marginBottom: '1.75rem' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>
                  Notification Title
                </label>
                <input 
                  type="text" 
                  value={broadcastTitle}
                  onChange={e => setBroadcastTitle(e.target.value)}
                  placeholder="e.g. System Maintenance on Sunday"
                  style={{ width: '100%', padding: '1rem 1.25rem', borderRadius: '1rem', border: '1px solid #e2e8f0', fontSize: '0.95rem', color: 'var(--on-surface)', backgroundColor: '#f8fafc', outline: 'none', fontWeight: 500 }}
                />
              </div>

              <div style={{ marginBottom: '2.5rem' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>
                  Message Content
                </label>
                <textarea 
                  value={broadcastMessage}
                  onChange={e => setBroadcastMessage(e.target.value)}
                  placeholder="Write your announcement here..."
                  rows={6}
                  style={{ width: '100%', padding: '1.25rem', borderRadius: '1rem', border: '1px solid #e2e8f0', fontSize: '0.95rem', color: 'var(--on-surface)', backgroundColor: '#f8fafc', outline: 'none', resize: 'vertical', lineHeight: '1.6' }}
                />
              </div>

              <button 
                onClick={handleSendBroadcast}
                disabled={sendingBroadcast || !broadcastTitle.trim() || !broadcastMessage.trim()}
                style={{ 
                  width: '100%', padding: '1.1rem', borderRadius: '1rem', border: 'none', 
                  background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)', color: 'white',
                  fontSize: '1rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                  opacity: (sendingBroadcast || !broadcastTitle.trim() || !broadcastMessage.trim()) ? 0.6 : 1,
                  boxShadow: '0 8px 20px rgba(99,102,241,0.25)', transition: 'all 0.2s'
                }}
              >
                {sendingBroadcast ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                Send Broadcast
              </button>
            </div>

            {/* History */}
            <div className="card" style={{ padding: '2rem', borderRadius: '1.5rem', background: '#fff', border: '1px solid #f1f5f9', boxShadow: '0 4px 20px rgba(0,0,0,0.02)', maxHeight: '700px', overflowY: 'auto' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0 }}>Past Broadcasts</h3>
                <div style={{ padding: '0.3rem 0.75rem', background: '#f1f5f9', color: '#64748b', borderRadius: '1rem', fontSize: '0.75rem', fontWeight: 700 }}>
                  {broadcastHistory.length} Sent
                </div>
              </div>

              {broadcastHistory.length === 0 ? (
                <div style={{ padding: '4rem 1rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#cbd5e1' }}>
                    <MessageCircle size={24} />
                  </div>
                  <span style={{ color: '#94a3b8', fontSize: '0.9rem', fontWeight: 500 }}>No broadcasts sent yet.</span>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {broadcastHistory.map(b => (
                    <div key={b.id} style={{ 
                      padding: '1.25rem', borderRadius: '1rem', background: '#f8fafc', 
                      border: '1px solid #f1f5f9', borderLeft: '4px solid #6366f1',
                      transition: 'all 0.2s', position: 'relative'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                        <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#6366f1', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                          To: {b.targetGroup} ({b.recipientCount})
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 600 }}>
                            {new Date(b.sentAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                          </span>
                          <button
                            onClick={() => handleDeleteBroadcast(b.id)}
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: '#94a3b8',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: '0.2rem',
                              borderRadius: '50%',
                              transition: 'all 0.2s'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.color = '#ef4444';
                              e.currentTarget.style.background = '#fee2e2';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.color = '#94a3b8';
                              e.currentTarget.style.background = 'transparent';
                            }}
                            title="Delete broadcast record"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                      <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--on-surface)', marginBottom: '0.5rem', wordBreak: 'break-word' }}>
                        {b.title}
                      </div>
                      <div style={{ 
                        fontSize: '0.85rem', color: '#64748b', lineHeight: '1.5',
                        wordBreak: 'break-word', overflowWrap: 'anywhere'
                      }}>
                        {b.message}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════
          TAB: PAYMENTS
         ═══════════════════════════════════ */}
      {activeTab === 'payments' && (
        <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: 'linear-gradient(135deg, rgba(5,150,105,0.1), rgba(16,185,129,0.1))', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CreditCard size={28} />
              </div>
              <div>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0 }}>Payment Records</h2>
                <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem', margin: '0.2rem 0 0 0' }}>Proofs of payment (UPI/Cash) linked to subscriptions.</p>
              </div>
            </div>
            <div style={{ background: '#f0fdf4', color: '#059669', padding: '0.75rem 1.5rem', borderRadius: '1rem', fontWeight: 800, fontSize: '1.1rem' }}>
              Total: ₹{payments.reduce((sum, p) => sum + p.amount, 0).toLocaleString()}
            </div>
          </div>

          {/* Pending Approvals Section */}
          {(() => {
            const pendingApprovals = stats.filter(s => s.subStatus === 'pending' && s.paymentDetailsSubmitted);
            if (pendingApprovals.length === 0) return null;
            return (
              <div style={{ 
                background: 'rgba(99, 102, 241, 0.03)', 
                border: '1px dashed rgba(99, 102, 241, 0.3)', 
                borderRadius: '1.5rem', 
                padding: '1.5rem',
                marginBottom: '1rem' 
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
                  <span style={{ display: 'inline-block', width: '8px', height: '8px', background: 'var(--primary)', borderRadius: '50%', animation: 'ping 1.5s infinite' }}></span>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#4f46e5', margin: 0 }}>
                    Pending Payment Verifications ({pendingApprovals.length})
                  </h3>
                </div>
                <div className="table-wrapper" style={{ padding: 0, border: '1px solid rgba(99,102,241,0.1)', background: '#fff', borderRadius: '1rem', overflow: 'hidden' }}>
                  <table style={{ borderCollapse: 'collapse', width: '100%' }}>
                    <thead>
                      <tr style={{ background: 'rgba(99, 102, 241, 0.05)', borderBottom: '1px solid rgba(99, 102, 241, 0.1)' }}>
                        <th style={{ ...thStyle, color: '#4f46e5', fontWeight: 800 }}>CLINIC / OWNER</th>
                        <th style={{ ...thStyle, color: '#4f46e5', fontWeight: 800 }}>ASSIGNED PLAN</th>
                        <th style={{ ...thStyle, color: '#4f46e5', fontWeight: 800 }}>SUBMITTED DETAILS</th>
                        <th style={{ ...thStyle, color: '#4f46e5', fontWeight: 800 }}>TRANSACTION ID</th>
                        <th style={{ ...thStyle, color: '#4f46e5', fontWeight: 800, textAlign: 'center' }}>ACTION</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pendingApprovals.map((s, idx) => (
                        <tr key={s.clinicId} style={{ borderBottom: idx === pendingApprovals.length - 1 ? 'none' : '1px solid #f1f5f9' }}>
                          <td style={{ padding: '1.25rem 1.5rem' }}>
                            <div style={{ fontWeight: 800, color: 'var(--on-surface)', fontSize: '0.9rem' }}>{s.clinicName}</div>
                            <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 500 }}>{s.name || 'Owner'} ({s.email})</div>
                            {s.phone && <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{s.phone}</div>}
                          </td>
                          <td style={{ padding: '1.25rem 1.5rem' }}>
                            <div style={{ fontWeight: 700, color: 'var(--on-surface)' }}>{s.subscriptionPlanName || 'Plan template'}</div>
                            <div style={{ fontSize: '0.78rem', color: '#64748b', textTransform: 'capitalize' }}>{s.subscriptionPlanCycle} Cycle</div>
                          </td>
                          <td style={{ padding: '1.25rem 1.5rem' }}>
                            <div style={{ fontWeight: 800, color: '#059669', fontSize: '1rem' }}>₹{s.submittedPaymentAmount}</div>
                            <div style={{ fontSize: '0.8rem', color: '#64748b', textTransform: 'capitalize' }}>Method: {s.submittedPaymentMethod}</div>
                            <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Date: {s.submittedPaymentDate}</div>
                            {s.submittedPromoCode && (
                              <div style={{ display: 'inline-block', padding: '0.1rem 0.4rem', background: '#ffe4e6', color: '#e11d48', borderRadius: '0.25rem', fontSize: '0.65rem', fontWeight: 800, marginTop: '0.25rem' }}>
                                Promo: {s.submittedPromoCode}
                              </div>
                            )}
                          </td>
                          <td style={{ padding: '1.25rem 1.5rem', fontFamily: 'monospace', fontSize: '0.85rem', fontWeight: 600, color: '#475569' }}>
                            {s.submittedUpiRef || '—'}
                          </td>
                          <td style={{ padding: '1.25rem 1.5rem', textAlign: 'center' }}>
                            <button
                              onClick={() => handleApprovePayment(s)}
                              style={{ 
                                background: '#10b981', 
                                color: '#fff', 
                                border: 'none', 
                                padding: '0.5rem 1rem', 
                                borderRadius: '0.5rem', 
                                fontSize: '0.8rem', 
                                fontWeight: 700, 
                                cursor: 'pointer', 
                                display: 'inline-flex', 
                                alignItems: 'center', 
                                gap: '0.3rem', 
                                boxShadow: '0 4px 12px rgba(16,185,129,0.15)',
                                transition: 'all 0.2s'
                              }}
                            >
                              <CheckCircle size={14} /> Approve & Activate
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          <div className="table-wrapper card" style={{ padding: 0, borderRadius: '1.5rem' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%' }}>
              <thead>
                <tr>
                  <th style={thStyle}>DATE</th>
                  <th style={thStyle}>CLINIC / USER</th>
                  <th style={thStyle}>PLAN</th>
                  <th style={thStyle}>AMOUNT</th>
                  <th style={thStyle}>METHOD & REF</th>
                  <th style={thStyle}>RECORDED BY</th>
                  <th style={thStyle}></th>
                </tr>
              </thead>
              <tbody>
                {payments.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: '3rem', color: '#94a3b8' }}>No payment records found.</td></tr>
                ) : (
                  payments.map(p => (
                    <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.9rem', fontWeight: 600, color: '#475569' }}>
                        {new Date(p.paidAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </td>
                      <td style={{ padding: '1.25rem 1.5rem' }}>
                        <div style={{ fontWeight: 700, color: 'var(--on-surface)' }}>{p.clinicName}</div>
                        <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{p.email}</div>
                      </td>
                      <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.85rem', fontWeight: 600, color: '#64748b' }}>
                        {p.planName}
                      </td>
                      <td style={{ padding: '1.25rem 1.5rem', fontSize: '1rem', fontWeight: 800, color: '#059669' }}>
                        ₹{p.amount.toLocaleString()}
                      </td>
                      <td style={{ padding: '1.25rem 1.5rem' }}>
                        <div style={{ display: 'inline-block', padding: '0.2rem 0.6rem', borderRadius: '1rem', background: '#f1f5f9', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#475569' }}>
                          {p.paymentMethod}
                        </div>
                        {p.transactionId ? (
                          <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '0.3rem', fontFamily: 'monospace' }}>{p.transactionId}</div>
                        ) : (
                          <div style={{ fontSize: '0.75rem', color: '#cbd5e1', marginTop: '0.3rem', fontStyle: 'italic' }}>No Reference</div>
                        )}
                      </td>
                      <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.8rem', color: '#94a3b8' }}>
                        {p.recordedBy.split('@')[0]}
                      </td>
                      <td style={{ padding: '1.25rem 1.5rem', textAlign: 'right' }}>
                        <button 
                          onClick={() => handleDeletePayment(p.id)}
                          style={{
                            background: '#fee2e2', color: '#ef4444', border: 'none', padding: '0.5rem', borderRadius: '0.5rem',
                            cursor: 'pointer', transition: 'all 0.2s', display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
                          }}
                          title="Delete Payment Record"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════
          TAB: CALENDAR
         ═══════════════════════════════════ */}
      {activeTab === 'calendar' && (
        <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: 'linear-gradient(135deg, rgba(236,72,153,0.1), rgba(219,39,119,0.1))', color: '#db2777', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CalendarDays size={28} />
              </div>
              <div>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0 }}>Subscription Calendar</h2>
                <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem', margin: '0.2rem 0 0 0' }}>Track upcoming renewals and expirations visually.</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
              <button 
                onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}
                style={{ padding: '0.5rem 1rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer', fontWeight: 700 }}
              >
                Previous
              </button>
              <div style={{ fontSize: '1.1rem', fontWeight: 800, minWidth: '150px', textAlign: 'center' }}>
                {calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </div>
              <button 
                onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}
                style={{ padding: '0.5rem 1rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer', fontWeight: 700 }}
              >
                Next
              </button>
            </div>
          </div>

          <div className="card" style={{ padding: '2rem', borderRadius: '1.5rem', background: '#fff', border: '1px solid #f1f5f9' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '1rem', marginBottom: '1rem' }}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                <div key={day} style={{ textAlign: 'center', fontWeight: 800, color: '#94a3b8', fontSize: '0.8rem', textTransform: 'uppercase' }}>{day}</div>
              ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '1rem' }}>
              {(() => {
                const year = calendarMonth.getFullYear();
                const month = calendarMonth.getMonth();
                const firstDay = new Date(year, month, 1).getDay();
                const daysInMonth = new Date(year, month + 1, 0).getDate();
                const cells = [];
                
                // Empty cells before 1st
                for (let i = 0; i < firstDay; i++) {
                  cells.push(<div key={`empty-${i}`} style={{ minHeight: '100px', background: '#f8fafc', borderRadius: '1rem', opacity: 0.5 }} />);
                }
                
                // Days
                for (let i = 1; i <= daysInMonth; i++) {
                  const currentDateStr = new Date(year, month, i).toISOString().split('T')[0];
                  
                  // Find clinics expiring on this day
                  const expiringClinics = stats.filter(s => {
                    if (!s.subEndDate || s.subEndDate === '-') return false;
                    try {
                      return s.subEndDate.split('T')[0] === currentDateStr;
                    } catch { return false; }
                  });

                  const isToday = new Date().toISOString().split('T')[0] === currentDateStr;

                  cells.push(
                    <div key={i} style={{ 
                      minHeight: '120px', padding: '0.75rem', borderRadius: '1rem', 
                      background: isToday ? '#fff0f6' : '#ffffff', 
                      border: isToday ? '2px solid #fbcfe8' : '1px solid #f1f5f9',
                      display: 'flex', flexDirection: 'column'
                    }}>
                      <div style={{ fontSize: '0.9rem', fontWeight: 800, color: isToday ? '#db2777' : '#64748b', marginBottom: '0.5rem' }}>{i}</div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', flex: 1, overflowY: 'auto' }}>
                        {expiringClinics.map(s => (
                          <div key={s.clinicId} style={{ 
                            padding: '0.3rem 0.5rem', borderRadius: '0.5rem', fontSize: '0.7rem', fontWeight: 700,
                            background: s.subStatus === 'expired' ? '#fee2e2' : '#fef3c7',
                            color: s.subStatus === 'expired' ? '#dc2626' : '#d97706',
                            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
                          }} title={s.name || s.clinicName}>
                            {s.name || s.clinicName}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }
                return cells;
              })()}
            </div>
          </div>
        </div>
      )}


      {assignModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', padding: '1rem' }} onClick={() => setAssignModal(null)}>
          <div className="animate-slide-up" style={{ width: '440px', maxWidth: '100%', background: '#ffffff', borderRadius: '1.25rem', boxShadow: '0 20px 40px -8px rgba(0, 0, 0, 0.3)', overflow: 'hidden' }} onClick={e => e.stopPropagation()}>
            <div style={{ padding: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0f172a' }}>
                  <CreditCard size={16} strokeWidth={2.5} />
                </div>
                <h2 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: '#0f172a', letterSpacing: '-0.02em' }}>
                  Assign Plan & Pay
                </h2>
              </div>
              <button onClick={() => setAssignModal(null)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#94a3b8', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '0 1.5rem 1.5rem 1.5rem' }}>
              <div style={{ padding: '1rem', background: '#f8fafc', border: '1px solid #f1f5f9', borderRadius: '0.75rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', flexShrink: 0 }}>
                  <Eye size={18} />
                </div>
                <div style={{ overflow: 'hidden' }}>
                  <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.9rem', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{assignModal.email}</div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 500 }}>ID: {assignModal.clinicId.slice(0, 10)}...</div>
                </div>
              </div>

              {plans.filter(p => p.isActive).length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2rem 1rem', background: '#f8fafc', borderRadius: '0.75rem', border: '1px dashed #cbd5e1' }}>
                  <Crown size={28} style={{ marginBottom: '0.75rem', color: '#cbd5e1' }} />
                  <p style={{ color: '#64748b', fontWeight: 500, margin: 0, fontSize: '0.9rem' }}>No active plans available.</p>
                </div>
              ) : (
                <>
                  <div style={{ marginBottom: '1.25rem' }}>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>Select Plan</label>
                    <select
                      value={assignPlanId}
                      onChange={e => setAssignPlanId(e.target.value)}
                      style={{ width: '100%', padding: '0.85rem 1rem', borderRadius: '0.75rem', border: '1px solid #cbd5e1', background: '#ffffff', fontSize: '0.9rem', fontWeight: 600, color: '#0f172a', outline: 'none', cursor: 'pointer', appearance: 'none', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}
                    >
                      {plans.filter(p => p.isActive).map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name} — ₹{p.monthlyPrice}/mo · ₹{p.yearlyPrice}/yr
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={{ marginBottom: '1.5rem' }}>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>Billing Cycle</label>
                    <div style={{ display: 'flex', background: '#f1f5f9', padding: '0.25rem', borderRadius: '0.75rem' }}>
                      <button
                        onClick={() => setAssignCycle('monthly')}
                        style={{
                          flex: 1, padding: '0.6rem', borderRadius: '0.5rem', border: 'none',
                          background: assignCycle === 'monthly' ? '#ffffff' : 'transparent', cursor: 'pointer', textAlign: 'center', transition: 'all 0.2s',
                          boxShadow: assignCycle === 'monthly' ? '0 2px 8px rgba(0,0,0,0.08)' : 'none'
                        }}
                      >
                        <div style={{ fontWeight: 700, color: assignCycle === 'monthly' ? '#0f172a' : '#64748b', fontSize: '0.85rem' }}>Monthly</div>
                        <div style={{ fontSize: '0.75rem', color: assignCycle === 'monthly' ? '#475569' : '#94a3b8', marginTop: '0.1rem', fontWeight: 500 }}>
                          ₹{plans.find(p => p.id === assignPlanId)?.monthlyPrice.toLocaleString() || 0}
                        </div>
                      </button>
                      <button
                        onClick={() => setAssignCycle('yearly')}
                        style={{
                          flex: 1, padding: '0.6rem', borderRadius: '0.5rem', border: 'none',
                          background: assignCycle === 'yearly' ? '#ffffff' : 'transparent', cursor: 'pointer', textAlign: 'center', transition: 'all 0.2s',
                          boxShadow: assignCycle === 'yearly' ? '0 2px 8px rgba(0,0,0,0.08)' : 'none'
                        }}
                      >
                        <div style={{ fontWeight: 700, color: assignCycle === 'yearly' ? '#0f172a' : '#64748b', fontSize: '0.85rem' }}>Yearly</div>
                        <div style={{ fontSize: '0.75rem', color: assignCycle === 'yearly' ? '#475569' : '#94a3b8', marginTop: '0.1rem', fontWeight: 500 }}>
                          ₹{plans.find(p => p.id === assignPlanId)?.yearlyPrice.toLocaleString() || 0}
                        </div>
                      </button>
                    </div>
                  </div>

                  <div style={{ borderTop: '1px solid #f1f5f9', margin: '1.5rem -1.5rem', padding: '1.5rem 1.5rem 0 1.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                      <h4 style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>Payment Details</h4>
                      <span style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 600, background: '#f1f5f9', padding: '0.2rem 0.5rem', borderRadius: '1rem' }}>Optional</span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                      <div style={{ gridColumn: '1 / -1' }}>
                        <div style={{ display: 'flex', background: '#f1f5f9', padding: '0.25rem', borderRadius: '0.75rem' }}>
                          <button
                            type="button"
                            onClick={() => setAssignPaymentMethod('upi')}
                            style={{
                              flex: 1, padding: '0.5rem', border: 'none', borderRadius: '0.5rem',
                              background: assignPaymentMethod === 'upi' ? '#ffffff' : 'transparent', 
                              color: assignPaymentMethod === 'upi' ? '#0f172a' : '#64748b',
                              fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', transition: 'all 0.2s',
                              boxShadow: assignPaymentMethod === 'upi' ? '0 2px 8px rgba(0,0,0,0.08)' : 'none'
                            }}
                          >
                            UPI
                          </button>
                          <button
                            type="button"
                            onClick={() => setAssignPaymentMethod('cash')}
                            style={{
                              flex: 1, padding: '0.5rem', border: 'none', borderRadius: '0.5rem',
                              background: assignPaymentMethod === 'cash' ? '#ffffff' : 'transparent', 
                              color: assignPaymentMethod === 'cash' ? '#0f172a' : '#64748b',
                              fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', transition: 'all 0.2s',
                              boxShadow: assignPaymentMethod === 'cash' ? '0 2px 8px rgba(0,0,0,0.08)' : 'none'
                            }}
                          >
                            Cash
                          </button>
                        </div>
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 600, color: '#64748b', marginBottom: '0.3rem' }}>Amount (₹)</label>
                        <input 
                          type="number" 
                          style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '0.75rem', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: 600, outline: 'none' }}
                          value={assignPaymentAmount}
                          onChange={e => setAssignPaymentAmount(e.target.value)}
                          placeholder="0"
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 600, color: '#64748b', marginBottom: '0.3rem' }}>Date</label>
                        <input 
                          type="date" 
                          style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '0.75rem', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: 600, outline: 'none', color: 'var(--on-surface)' }}
                          value={assignPaymentDate}
                          onChange={e => setAssignPaymentDate(e.target.value)}
                        />
                      </div>
                      <div style={{ gridColumn: '1 / -1' }}>
                        <input 
                          type="text" 
                          style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '0.75rem', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: 500, outline: 'none' }}
                          value={assignUpiRef}
                          onChange={e => setAssignUpiRef(e.target.value)}
                          placeholder={assignPaymentMethod === 'upi' ? "UPI Reference ID (e.g. 1234567890)" : "Receipt Note (e.g. Cash Receipt #123)"}
                        />
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.75rem', marginTop: '2rem' }}>
                    <button onClick={() => setAssignModal(null)} style={{ flex: 1, padding: '0.85rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', background: '#ffffff', color: '#475569', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', transition: 'all 0.2s' }}>
                      Cancel
                    </button>
                    <button 
                      onClick={handleAssignPlan} 
                      disabled={savingAssign} 
                      style={{ 
                        flex: 2, padding: '0.85rem', borderRadius: '0.75rem', border: 'none', background: '#0f172a', color: '#ffffff', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', transition: 'all 0.2s',
                        display: 'flex', alignItems: 'center', justifyItems: 'center', justifyContent: 'center', gap: '0.5rem',
                        boxShadow: '0 8px 16px rgba(15,23,42,0.2)', opacity: savingAssign ? 0.7 : 1
                      }}
                    >
                      {savingAssign ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
                      {savingAssign ? 'Processing...' : 'Activate Plan'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

// ─── Clinic Analytics Tab ───
type SortField = 'clinicName' | 'patientCount' | 'appointmentCount' | 'invoiceCount' | 'activityScore' | 'subStatus';
type SortDir = 'asc' | 'desc';

function getActivityScore(s: AdminStats): number {
  return s.patientCount * 2 + s.appointmentCount * 3 + s.invoiceCount * 1;
}

function getActivityTier(score: number): { label: string; color: string; bg: string; icon: React.ReactNode } {
  if (score >= 50) return { label: 'Power User', color: '#059669', bg: 'rgba(16,185,129,0.08)', icon: <TrendingUp size={14} /> };
  if (score >= 20) return { label: 'Active', color: '#0ea5e9', bg: 'rgba(14,165,233,0.08)', icon: <Activity size={14} /> };
  if (score >= 5)  return { label: 'Low Usage', color: '#f59e0b', bg: 'rgba(245,158,11,0.08)', icon: <TrendingDown size={14} /> };
  return { label: 'Dormant', color: '#ef4444', bg: 'rgba(239,68,68,0.08)', icon: <TrendingDown size={14} /> };
}

function ClinicAnalyticsTab({ stats }: { stats: AdminStats[] }) {
  const [sortField, setSortField] = React.useState<SortField>('activityScore');
  const [sortDir, setSortDir] = React.useState<SortDir>('desc');
  const [analyticSearch, setAnalyticSearch] = React.useState('');
  const [tierFilter, setTierFilter] = React.useState('All');

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const totalPatients = stats.reduce((a, s) => a + s.patientCount, 0);
  const totalAppointments = stats.reduce((a, s) => a + s.appointmentCount, 0);
  const totalInvoices = stats.reduce((a, s) => a + s.invoiceCount, 0);
  const maxPatients = Math.max(...stats.map(s => s.patientCount), 1);
  const maxAppointments = Math.max(...stats.map(s => s.appointmentCount), 1);
  const maxInvoices = Math.max(...stats.map(s => s.invoiceCount), 1);

  const scoredStats = stats.map(s => ({ ...s, activityScore: getActivityScore(s) }));

  const filtered = scoredStats.filter(s => {
    const matchesSearch = (s.clinicName || '').toLowerCase().includes(analyticSearch.toLowerCase()) ||
      (s.email || '').toLowerCase().includes(analyticSearch.toLowerCase());
    if (!matchesSearch) return false;
    if (tierFilter === 'All') return true;
    const tier = getActivityTier(s.activityScore);
    return tier.label === tierFilter;
  });

  const sorted = [...filtered].sort((a, b) => {
    let aVal: number | string = 0, bVal: number | string = 0;
    switch (sortField) {
      case 'clinicName': aVal = (a.clinicName || '').toLowerCase(); bVal = (b.clinicName || '').toLowerCase(); break;
      case 'patientCount': aVal = a.patientCount; bVal = b.patientCount; break;
      case 'appointmentCount': aVal = a.appointmentCount; bVal = b.appointmentCount; break;
      case 'invoiceCount': aVal = a.invoiceCount; bVal = b.invoiceCount; break;
      case 'activityScore': aVal = a.activityScore; bVal = b.activityScore; break;
      case 'subStatus': aVal = a.subStatus; bVal = b.subStatus; break;
    }
    if (typeof aVal === 'string') return sortDir === 'asc' ? aVal.localeCompare(bVal as string) : (bVal as string).localeCompare(aVal);
    return sortDir === 'asc' ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number);
  });

  const tierCounts = {
    'Power User': scoredStats.filter(s => getActivityTier(s.activityScore).label === 'Power User').length,
    'Active': scoredStats.filter(s => getActivityTier(s.activityScore).label === 'Active').length,
    'Low Usage': scoredStats.filter(s => getActivityTier(s.activityScore).label === 'Low Usage').length,
    'Dormant': scoredStats.filter(s => getActivityTier(s.activityScore).label === 'Dormant').length,
  };

  const SortableHeader = ({ field, label, icon }: { field: SortField; label: string; icon?: React.ReactNode }) => (
    <th
      onClick={() => handleSort(field)}
      style={{
        padding: '1.25rem 1.5rem', background: '#f8fafc', color: sortField === field ? '#0f172a' : '#64748b',
        fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em',
        textAlign: 'left', borderBottom: '2px solid rgba(0,0,0,0.04)', cursor: 'pointer',
        userSelect: 'none', transition: 'color 0.2s', whiteSpace: 'nowrap'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
        {icon}
        {label}
        <ArrowUpDown size={13} style={{ opacity: sortField === field ? 1 : 0.3 }} />
        {sortField === field && <span style={{ fontSize: '0.65rem', opacity: 0.6 }}>{sortDir === 'asc' ? '↑' : '↓'}</span>}
      </div>
    </th>
  );

  return (
    <div className="animate-slide-up" style={{ animation: 'fadeIn 0.5s ease' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
        <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: 'linear-gradient(135deg, rgba(14,165,233,0.1), rgba(6,182,212,0.1))', color: '#0ea5e9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <BarChart3 size={28} />
        </div>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, color: 'var(--on-surface)' }}>Clinic Usage Analytics</h2>
          <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem', margin: '0.2rem 0 0 0' }}>Identify active vs. dormant clinics based on real usage data.</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        <div style={{ background: '#ffffff', borderRadius: '1.25rem', padding: '1.25rem 1.5rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)', borderLeft: '4px solid #0ea5e9' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.5rem' }}>Total Patients</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#0ea5e9', lineHeight: 1 }}>{totalPatients.toLocaleString()}</div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.3rem' }}>across {stats.length} clinics</div>
        </div>
        <div style={{ background: '#ffffff', borderRadius: '1.25rem', padding: '1.25rem 1.5rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)', borderLeft: '4px solid #10b981' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.5rem' }}>Total Appointments</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#10b981', lineHeight: 1 }}>{totalAppointments.toLocaleString()}</div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.3rem' }}>scheduled + completed</div>
        </div>
        <div style={{ background: '#ffffff', borderRadius: '1.25rem', padding: '1.25rem 1.5rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)', borderLeft: '4px solid #8b5cf6' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.5rem' }}>Total Invoices</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#8b5cf6', lineHeight: 1 }}>{totalInvoices.toLocaleString()}</div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.3rem' }}>generated across platform</div>
        </div>
        <div style={{ background: '#ffffff', borderRadius: '1.25rem', padding: '1.25rem 1.5rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)', borderLeft: '4px solid #f59e0b' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.5rem' }}>Avg Score</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#f59e0b', lineHeight: 1 }}>{stats.length > 0 ? Math.round(scoredStats.reduce((a, s) => a + s.activityScore, 0) / stats.length) : 0}</div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.3rem' }}>activity score per clinic</div>
        </div>
      </div>

      {/* Tier Distribution Bar */}
      <div style={{ background: '#ffffff', borderRadius: '1.25rem', padding: '1.25rem 1.5rem', marginBottom: '2rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
        <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Usage Distribution</div>
        <div style={{ display: 'flex', height: '12px', borderRadius: '6px', overflow: 'hidden', background: '#f1f5f9' }}>
          {stats.length > 0 && (
            <>
              <div style={{ width: `${(tierCounts['Power User'] / stats.length) * 100}%`, background: '#059669', transition: 'width 0.5s ease' }} title={`Power Users: ${tierCounts['Power User']}`} />
              <div style={{ width: `${(tierCounts['Active'] / stats.length) * 100}%`, background: '#0ea5e9', transition: 'width 0.5s ease' }} title={`Active: ${tierCounts['Active']}`} />
              <div style={{ width: `${(tierCounts['Low Usage'] / stats.length) * 100}%`, background: '#f59e0b', transition: 'width 0.5s ease' }} title={`Low Usage: ${tierCounts['Low Usage']}`} />
              <div style={{ width: `${(tierCounts['Dormant'] / stats.length) * 100}%`, background: '#ef4444', transition: 'width 0.5s ease' }} title={`Dormant: ${tierCounts['Dormant']}`} />
            </>
          )}
        </div>
        <div style={{ display: 'flex', gap: '1.5rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
          {[
            { label: 'Power User', color: '#059669', count: tierCounts['Power User'] },
            { label: 'Active', color: '#0ea5e9', count: tierCounts['Active'] },
            { label: 'Low Usage', color: '#f59e0b', count: tierCounts['Low Usage'] },
            { label: 'Dormant', color: '#ef4444', count: tierCounts['Dormant'] },
          ].map(t => (
            <div key={t.label} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>
              <div style={{ width: '10px', height: '10px', borderRadius: '3px', background: t.color }} />
              {t.label}: <span style={{ fontWeight: 800, color: 'var(--on-surface)' }}>{t.count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Filters Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ position: 'relative' }}>
          <Search size={18} style={{ position: 'absolute', left: '1.25rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input
            type="text"
            placeholder="Search clinic or email..."
            value={analyticSearch}
            onChange={(e) => setAnalyticSearch(e.target.value)}
            style={{ width: '360px', padding: '0.75rem 1.25rem 0.75rem 3rem', borderRadius: 'var(--radius-full)', border: 'none', background: 'var(--surface-container-lowest)', fontSize: '0.9rem', color: 'var(--on-surface)', outline: 'none', boxShadow: '0 2px 10px rgba(0,0,0,0.02)' }}
          />
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '0.85rem', fontWeight: 600 }}>
          {['All', 'Power User', 'Active', 'Low Usage', 'Dormant'].map(pill => {
            const pillColors: Record<string, string> = { 'All': '#6366f1', 'Power User': '#059669', 'Active': '#0ea5e9', 'Low Usage': '#f59e0b', 'Dormant': '#ef4444' };
            return (
              <button
                key={pill}
                onClick={() => setTierFilter(pill)}
                style={{
                  background: tierFilter === pill ? pillColors[pill] : 'transparent',
                  color: tierFilter === pill ? '#ffffff' : '#64748b',
                  padding: '0.4rem 1rem',
                  borderRadius: 'var(--radius-full)',
                  border: tierFilter === pill ? 'none' : '1px solid rgba(0,0,0,0.06)',
                  cursor: 'pointer',
                  fontWeight: tierFilter === pill ? 700 : 600,
                  transition: 'all 0.2s ease',
                  fontSize: '0.8rem'
                }}
              >
                {pill} {pill !== 'All' && `(${tierCounts[pill as keyof typeof tierCounts] ?? 0})`}
              </button>
            );
          })}
        </div>
      </div>

      {/* Analytics Table */}
      <div style={{ background: '#ffffff', borderRadius: '1.5rem', overflow: 'hidden', boxShadow: '0 10px 40px rgba(0,0,0,0.03)' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: '900px' }}>
            <thead>
              <tr>
                <SortableHeader field="clinicName" label="Clinic" />
                <SortableHeader field="patientCount" label="Patients" icon={<Users size={14} />} />
                <SortableHeader field="appointmentCount" label="Appointments" icon={<CalendarDays size={14} />} />
                <SortableHeader field="invoiceCount" label="Invoices" icon={<FileText size={14} />} />
                <SortableHeader field="activityScore" label="Activity Score" icon={<Activity size={14} />} />
                <SortableHeader field="subStatus" label="Status" />
              </tr>
            </thead>
            <tbody>
              {sorted.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8' }}>
                    <BarChart3 size={48} style={{ marginBottom: '1rem', opacity: 0.15 }} />
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--on-surface)' }}>No Clinics Found</h3>
                    <p style={{ fontSize: '0.85rem', marginTop: '0.4rem' }}>Try adjusting your search or filter.</p>
                  </td>
                </tr>
              ) : sorted.map((s, idx) => {
                const tier = getActivityTier(s.activityScore);
                const statusColors: Record<string, { bg: string; text: string }> = {
                  active: { bg: '#d1fae5', text: '#059669' }, manual: { bg: '#d1fae5', text: '#059669' },
                  trial: { bg: '#fef3c7', text: '#d97706' }, expired: { bg: '#fee2e2', text: '#b91c1c' },
                  locked: { bg: '#fce7f3', text: '#be185d' }, pending: { bg: '#f1f5f9', text: '#64748b' },
                };
                const sc = statusColors[s.subStatus] || { bg: '#f1f5f9', text: '#64748b' };
                return (
                  <tr key={idx} style={{ borderBottom: '1px solid rgba(0,0,0,0.03)', transition: 'background 0.15s' }}>
                    <td style={{ padding: '1.1rem 1.5rem' }}>
                      <div style={{ fontWeight: 700, color: 'var(--on-surface)', fontSize: '0.9rem' }}>{s.clinicName || 'Unnamed Clinic'}</div>
                      <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 500 }}>{s.email}</div>
                    </td>
                    <td style={{ padding: '1.1rem 1.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <span style={{ fontWeight: 800, fontSize: '1rem', color: '#0ea5e9', minWidth: '30px' }}>{s.patientCount}</span>
                        <div style={{ flex: 1, height: '6px', borderRadius: '3px', background: '#f1f5f9', minWidth: '60px' }}>
                          <div style={{ width: `${(s.patientCount / maxPatients) * 100}%`, height: '100%', borderRadius: '3px', background: 'linear-gradient(90deg, #0ea5e9, #06b6d4)', transition: 'width 0.5s ease' }} />
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '1.1rem 1.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <span style={{ fontWeight: 800, fontSize: '1rem', color: '#10b981', minWidth: '30px' }}>{s.appointmentCount}</span>
                        <div style={{ flex: 1, height: '6px', borderRadius: '3px', background: '#f1f5f9', minWidth: '60px' }}>
                          <div style={{ width: `${(s.appointmentCount / maxAppointments) * 100}%`, height: '100%', borderRadius: '3px', background: 'linear-gradient(90deg, #10b981, #34d399)', transition: 'width 0.5s ease' }} />
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '1.1rem 1.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <span style={{ fontWeight: 800, fontSize: '1rem', color: '#8b5cf6', minWidth: '30px' }}>{s.invoiceCount}</span>
                        <div style={{ flex: 1, height: '6px', borderRadius: '3px', background: '#f1f5f9', minWidth: '60px' }}>
                          <div style={{ width: `${(s.invoiceCount / maxInvoices) * 100}%`, height: '100%', borderRadius: '3px', background: 'linear-gradient(90deg, #8b5cf6, #a78bfa)', transition: 'width 0.5s ease' }} />
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '1.1rem 1.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <span style={{ fontWeight: 800, fontSize: '1.15rem', color: tier.color }}>{s.activityScore}</span>
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: '0.25rem',
                          background: tier.bg, color: tier.color,
                          padding: '0.2rem 0.6rem', borderRadius: '2rem',
                          fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.03em'
                        }}>
                          {tier.icon} {tier.label}
                        </span>
                      </div>
                    </td>
                    <td style={{ padding: '1.1rem 1.5rem' }}>
                      <span style={{
                        background: sc.bg, color: sc.text,
                        padding: '0.2rem 0.65rem', borderRadius: '2rem',
                        fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase'
                      }}>
                        {s.subStatus}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {sorted.length > 0 && (
          <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid rgba(0,0,0,0.04)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600 }}>
            <span>Showing {sorted.length} of {stats.length} clinics</span>
            <span>Score = (Patients×2) + (Appointments×3) + (Invoices×1)</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Shared Styles ───
const thStyle: React.CSSProperties = {
  padding: '1.25rem 1.5rem', background: '#ffffff', color: 'var(--on-surface-variant)', fontSize: '0.8rem', borderBottom: '1px solid #f1f5f9', fontWeight: 700, textAlign: 'left'
};
const tdStyle: React.CSSProperties = {
  padding: '1.25rem 1.5rem', fontSize: '0.9rem', color: 'var(--on-surface-variant)'
};

// ─── Subcomponents ───

function StatCard({ icon, color, bg, label, value }: { icon: React.ReactNode, color: string, bg: string, label: string, value: number }) {
  return (
    <div style={{ flex: '1 1 200px', background: 'var(--surface-container-lowest)', borderRadius: '1rem', padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
      <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: bg, color: color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        {icon}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--on-surface-variant)', marginBottom: '0.2rem' }}>{label}</span>
        <span style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--on-surface)', lineHeight: 1 }}>{value}</span>
      </div>
    </div>
  );
}

function TabItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      style={{ 
        display: 'flex', alignItems: 'center', gap: '0.65rem', 
        background: active ? '#ffffff' : 'transparent', 
        border: 'none', cursor: 'pointer',
        color: active ? 'var(--primary)' : '#64748b',
        fontWeight: active ? 700 : 600,
        fontSize: '0.88rem',
        padding: '0.75rem 1.5rem', 
        borderRadius: '1rem',
        boxShadow: active ? '0 4px 12px rgba(0,0,0,0.06)' : 'none',
        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        whiteSpace: 'nowrap'
      }}
    >
      <span style={{ opacity: active ? 1 : 0.7 }}>{icon}</span>
      {label}
    </button>
  );
}
