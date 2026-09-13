'use client';

import React, { useState, useEffect } from 'react';
import { useUser } from '@clerk/nextjs';
import { useClinicStore, useAuthStore, usePatientsStore, useAppointmentsStore, useInvoicesStore } from '@/store';
import { db } from '@/lib/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import {
  User, Shield, Building2, Palette, Eye, EyeOff,
  Check, AlertCircle, Users, CalendarDays, Receipt,
  Save, Phone, MapPin, CreditCard, Moon, Database, Upload, CloudOff, Cloud, Trash2, Clock, Download, FileSpreadsheet, LifeBuoy, Send, MessageSquare, Globe, Monitor, CheckCircle2, Smartphone
} from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { isSuperAdminEmail } from '@/lib/admin';
// types imported elsewhere or unnecessary

type TabId = 'profile' | 'security' | 'clinic' | 'online_booking' | 'messaging' | 'appearance' | 'data' | 'install_app' | 'support';

const TABS: { id: TabId; label: string; icon: React.ElementType }[] = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'clinic', label: 'Clinic', icon: Building2 },
  { id: 'online_booking', label: 'Online Booking', icon: Globe },
  { id: 'messaging', label: 'Messaging', icon: MessageSquare },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'data', label: 'Data', icon: Database },
  { id: 'install_app', label: 'Install App', icon: Monitor },
  { id: 'support', label: 'Support', icon: LifeBuoy },
];

const THEMES = [
  { id: 'ocean', label: 'Ocean Blue', primary: '#0ea5e9', secondary: '#a855f7', accent: '#ec4899', gradient: 'linear-gradient(135deg, #0ea5e9, #a855f7, #ec4899)' },
  { id: 'violet', label: 'Violet', primary: '#8b5cf6', secondary: '#6366f1', accent: '#a855f7', gradient: 'linear-gradient(135deg, #8b5cf6, #6366f1, #a855f7)' },
  { id: 'rose', label: 'Rose', primary: '#e11d48', secondary: '#f43f5e', accent: '#fb7185', gradient: 'linear-gradient(135deg, #e11d48, #f43f5e, #fb7185)' },
  { id: 'emerald', label: 'Emerald', primary: '#10b981', secondary: '#059669', accent: '#34d399', gradient: 'linear-gradient(135deg, #10b981, #059669, #34d399)' },
  { id: 'amber', label: 'Amber', primary: '#f59e0b', secondary: '#d97706', accent: '#fbbf24', gradient: 'linear-gradient(135deg, #f59e0b, #d97706, #fbbf24)' },
];

export default function SettingsPage() {
  const { user } = useUser();
  const activeClinicId = useClinicStore((s) => s.activeClinicId);
  const activeClinic = useClinicStore((s) => s.activeClinic);
  const subscriptionDaysLeft = useClinicStore((s) => s.subscriptionDaysLeft);
  const isReadOnly = useClinicStore((s) => s.isReadOnly);
  const userData = useAuthStore((s) => s.userData);
  const patients = usePatientsStore((s) => s.patients);
  const addPatient = usePatientsStore((s) => s.addPatient);
  const appointments = useAppointmentsStore((s) => s.appointments);
  const addAppointment = useAppointmentsStore((s) => s.addAppointment);
  const invoices = useInvoicesStore((s) => s.invoices);
  const addInvoice = useInvoicesStore((s) => s.addInvoice);
  const [activeTab, setActiveTab] = useState<TabId>('profile');
  const { canInstall, isInstalled, promptInstall } = usePWAInstall();
  
  const isSuperAdmin = isSuperAdminEmail(user?.primaryEmailAddress?.emailAddress) || isSuperAdminEmail(userData?.email);
  const isOwner = userData?.clinics.find(c => c.clinicId === activeClinicId)?.role === 'owner' || isSuperAdmin;
  const availableTabs = TABS.filter(t => t.id !== 'clinic' || isOwner);

  // Profile state
  const [displayName, setDisplayName] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);

  // Security state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [securityMsg, setSecurityMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [securitySaving, setSecuritySaving] = useState(false);

  // Clinic state
  const [clinicName, setClinicName] = useState('');
  const [clinicPhone, setClinicPhone] = useState('');
  const [clinicAddress, setClinicAddress] = useState('');
  const [clinicUPI, setClinicUPI] = useState('');
  const [clinicMsg, setClinicMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Messaging state
  const [msgApptConfirm, setMsgApptConfirm] = useState('Hi [Patient Name], your appointment is confirmed for [Date] at [Time].');
  const [msgFollowUp, setMsgFollowUp] = useState('Hi [Patient Name], it is time for your follow-up checkup for [Treatment]. Please contact us to book.');
  const [messagingMsg, setMessagingMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Appearance state
  const [selectedTheme, setSelectedTheme] = useState('ocean');
  const [isDark, setIsDark] = useState(false);

  // Migration state
  const [migrating, setMigrating] = useState(false);
  const [migrationResult, setMigrationResult] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [legacyCounts, setLegacyCounts] = useState<{ patients: number; appointments: number; invoices: number } | null>(null);

  // Support Ticket state
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDescription, setTicketDescription] = useState('');
  const [ticketMsg, setTicketMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [ticketSaving, setTicketSaving] = useState(false);

  // Online Booking state
  const [obEnabled, setObEnabled] = useState(false);
  const [obStart, setObStart] = useState('9');
  const [obEnd, setObEnd] = useState('18');
  const [obSlot, setObSlot] = useState('30');
  const [obTagline, setObTagline] = useState('');
  const [obDescription, setObDescription] = useState('');
  const [obPublicAddress, setObPublicAddress] = useState('');
  const [obPublicPhone, setObPublicPhone] = useState('');
  const [obTheme, setObTheme] = useState<'purple_glass' | 'red_engine' | 'neo_brutalist' | 'grass_lime'>('purple_glass');
  const [obMarqueeItems, setObMarqueeItems] = useState<string[]>([]);
  const [obMarqueeInput, setObMarqueeInput] = useState('');
  const [obMsg, setObMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [obSaving, setObSaving] = useState(false);

  // Origin for widget
  const [origin, setOrigin] = useState('');

  // Load clinic settings — Firestore-first, localStorage fallback
  useEffect(() => {
    if (user) {
      setDisplayName(user.fullName || user.firstName || '');
    }
    if (userData?.phone) {
      setUserPhone(userData.phone);
    }
    // Primary: Read from Firestore via activeClinic
    if (activeClinic) {
      setClinicName(activeClinic.name || '');
      if (activeClinic.phone) setClinicPhone(activeClinic.phone);
      if (activeClinic.address) setClinicAddress(activeClinic.address);
      if (activeClinic.upi) setClinicUPI(activeClinic.upi);
    } else {
      // Fallback: Read from localStorage for backward compatibility
      const saved = localStorage.getItem('smilesync_clinic');
      if (saved) {
        try {
          const data = JSON.parse(saved);
          setClinicName(data.clinicName || '');
          setClinicPhone(data.clinicPhone || '');
          setClinicAddress(data.clinicAddress || '');
          setClinicUPI(data.clinicUPI || '');
        } catch { /* ignore */ }
      }
    }

    if (activeClinic?.onlineBooking) {
      setObEnabled(activeClinic.onlineBooking.enabled);
      if (activeClinic.onlineBooking.startHour) setObStart(String(activeClinic.onlineBooking.startHour));
      if (activeClinic.onlineBooking.endHour) setObEnd(String(activeClinic.onlineBooking.endHour));
      if (activeClinic.onlineBooking.slotDuration) setObSlot(String(activeClinic.onlineBooking.slotDuration));
      if (activeClinic.onlineBooking.tagline) setObTagline(activeClinic.onlineBooking.tagline);
      if (activeClinic.onlineBooking.description) setObDescription(activeClinic.onlineBooking.description);
      if (activeClinic.onlineBooking.address) setObPublicAddress(activeClinic.onlineBooking.address);
      if (activeClinic.onlineBooking.phone) setObPublicPhone(activeClinic.onlineBooking.phone);
      if (activeClinic.onlineBooking.theme) setObTheme((activeClinic.onlineBooking.theme as 'purple_glass' | 'red_engine' | 'neo_brutalist' | 'grass_lime') || 'purple_glass');
      if (activeClinic.onlineBooking.marqueeItems && Array.isArray(activeClinic.onlineBooking.marqueeItems)) {
        setObMarqueeItems(activeClinic.onlineBooking.marqueeItems);
      }
    }

    if (activeClinic?.messagingTemplates) {
      if (activeClinic.messagingTemplates.apptConfirm) setMsgApptConfirm(activeClinic.messagingTemplates.apptConfirm);
      if (activeClinic.messagingTemplates.followUp) setMsgFollowUp(activeClinic.messagingTemplates.followUp);
    } else {
      const savedTemplates = localStorage.getItem('smilesync_templates');
      if (savedTemplates) {
        try {
          const data = JSON.parse(savedTemplates);
          if (data.apptConfirm) setMsgApptConfirm(data.apptConfirm);
          if (data.followUp) setMsgFollowUp(data.followUp);
        } catch {}
      }
    }

    const savedTheme = localStorage.getItem('smilesync_theme');
    if (savedTheme) setSelectedTheme(savedTheme);
    
    const savedDark = localStorage.getItem('smilesync_dark');
    if (savedDark === 'true') setIsDark(true);

    // Scan for legacy data
    const legacyKeys = ['smilesync_patients', 'smilesync_appointments', 'smilesync_invoices',
                        'patients', 'appointments', 'invoices',
                        'dental_patients', 'dental_appointments', 'dental_invoices'];
    let pCount = 0, aCount = 0, iCount = 0;
    for (const key of legacyKeys) {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const arr = JSON.parse(raw);
          if (Array.isArray(arr) && arr.length > 0) {
            if (key.includes('patient')) pCount += arr.length;
            else if (key.includes('appointment')) aCount += arr.length;
            else if (key.includes('invoice')) iCount += arr.length;
          }
        }
      } catch { /* skip */ }
    }
    if (pCount > 0 || aCount > 0 || iCount > 0) {
      setLegacyCounts({ patients: pCount, appointments: aCount, invoices: iCount });
    }

    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
    }
  }, [user, activeClinic, userData]);



  // Save profile
  const handleSaveProfile = async () => {
    if (!user || !displayName.trim()) return;
    setProfileSaving(true);
    setProfileMsg(null);
    try {
      await user.update({ firstName: displayName.split(' ')[0], lastName: displayName.split(' ').slice(1).join(' ') || undefined });
      
      if (user.id) {
        await updateDoc(doc(db, 'users', user.id), {
          name: displayName.trim(),
          phone: userPhone.trim() || null
        });
      }

      setProfileMsg({ type: 'success', text: 'Profile updated successfully!' });
    } catch {
      setProfileMsg({ type: 'error', text: 'Failed to update profile. Please try again.' });
    }
    setProfileSaving(false);
    setTimeout(() => setProfileMsg(null), 4000);
  };

  // Change password
  const handleChangePassword = async () => {
    if (!user) return;
    setSecurityMsg(null);
    if (newPassword.length < 8) {
      setSecurityMsg({ type: 'error', text: 'Password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setSecurityMsg({ type: 'error', text: 'Passwords do not match.' });
      return;
    }
    setSecuritySaving(true);
    try {
      await user.updatePassword({ currentPassword, newPassword });
      setSecurityMsg({ type: 'success', text: 'Password changed successfully!' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      setSecurityMsg({ type: 'error', text: 'Failed to change password. Check your current password.' });
    }
    setSecuritySaving(false);
    setTimeout(() => setSecurityMsg(null), 4000);
  };

  // Save clinic settings
  const handleSaveClinic = async () => {
    try {
      if (activeClinicId && clinicName.trim()) {
        await updateDoc(doc(db, 'clinics', activeClinicId), {
          name: clinicName.trim(),
          phone: clinicPhone.trim() || null,
          address: clinicAddress.trim() || null,
          upi: clinicUPI.trim() || null
        });
      }
      localStorage.setItem('smilesync_clinic', JSON.stringify({ clinicName, clinicPhone, clinicAddress, clinicUPI }));
      setClinicMsg({ type: 'success', text: 'Clinic settings saved!' });
    } catch {
      setClinicMsg({ type: 'error', text: 'Failed to update clinic configuration in the cloud.' });
    }
    setTimeout(() => setClinicMsg(null), 3000);
  };

  // Save online booking settings
  const handleSaveOnlineBooking = async () => {
    if (!activeClinicId || activeClinicId === 'null') {
      setObMsg({ type: 'error', text: 'Invalid clinic ID. Please refresh or contact support.' });
      return;
    }
    setObSaving(true);
    setObMsg(null);
    try {
      await updateDoc(doc(db, 'clinics', activeClinicId), {
        onlineBooking: {
          ...(activeClinic?.onlineBooking || {}),
          enabled: obEnabled,
          startHour: parseInt(obStart) || 9,
          endHour: parseInt(obEnd) || 18,
          slotDuration: parseInt(obSlot) || 30,
          tagline: obTagline.trim(),
          description: obDescription.trim(),
          address: obPublicAddress.trim(),
          phone: obPublicPhone.trim(),
          theme: obTheme,
          marqueeItems: obMarqueeItems.filter(item => item.trim().length > 0)
        }
      });
      setObMsg({ type: 'success', text: 'Online booking settings saved!' });
    } catch (err) {
      console.error('Error saving online booking:', err);
      setObMsg({ type: 'error', text: 'Failed to save online booking settings. ' + (err instanceof Error ? err.message : '') });
    }
    setObSaving(false);
    setTimeout(() => setObMsg(null), 4000);
  };

  // Save messaging templates
  const handleSaveTemplates = async () => {
    try {
      if (activeClinicId) {
        await updateDoc(doc(db, 'clinics', activeClinicId), {
          'messagingTemplates.apptConfirm': msgApptConfirm,
          'messagingTemplates.followUp': msgFollowUp
        });
      }
      localStorage.setItem('smilesync_templates', JSON.stringify({ apptConfirm: msgApptConfirm, followUp: msgFollowUp }));
      setMessagingMsg({ type: 'success', text: 'Messaging templates saved to the cloud successfully!' });
    } catch {
      setMessagingMsg({ type: 'error', text: 'Failed to save messaging templates to the cloud.' });
    }
    setTimeout(() => setMessagingMsg(null), 3000);
  };

  // Save theme & broadcast to ThemeProvider
  const handleThemeSelect = async (themeId: string) => {
    setSelectedTheme(themeId);
    localStorage.setItem('smilesync_theme', themeId);
    window.dispatchEvent(new CustomEvent('smilesync:theme-change', { detail: themeId }));
    if (activeClinicId) {
      try {
        await updateDoc(doc(db, 'clinics', activeClinicId), {
          themeId: themeId,
          primaryColor: null
        });
      } catch { /* skip */ }
    }
  };

  // Toggle Dark Mode
  const handleToggleDark = () => {
    const newVal = !isDark;
    setIsDark(newVal);
    localStorage.setItem('smilesync_dark', newVal.toString());
    window.dispatchEvent(new CustomEvent('smilesync:dark-change', { detail: newVal }));
  };

  // Submit Support Ticket
  const handleSubmitTicket = async () => {
    if (!ticketSubject.trim() || !ticketDescription.trim()) return;
    setTicketSaving(true);
    setTicketMsg(null);
    try {
      const ticketId = 't' + Date.now();
      const { setDoc, collection, doc } = await import('firebase/firestore');
      await setDoc(doc(collection(db, 'support_tickets'), ticketId), {
        id: ticketId,
        clinicId: activeClinicId,
        clinicName: activeClinic?.name || 'Unknown Clinic',
        userEmail: user?.primaryEmailAddress?.emailAddress || 'Unknown',
        subject: ticketSubject.trim(),
        description: ticketDescription.trim(),
        status: 'open',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      setTicketMsg({ type: 'success', text: 'Issue submitted successfully! Our team will look into it.' });
      setTicketSubject('');
      setTicketDescription('');
    } catch (err) {
      console.error(err);
      setTicketMsg({ type: 'error', text: 'Failed to submit issue. Please try again later.' });
    }
    setTicketSaving(false);
    setTimeout(() => setTicketMsg(null), 5000);
  };

  /* ── Data Migration ── */
  const LEGACY_KEYS_MAP: Record<string, 'patients' | 'appointments' | 'invoices'> = {
    'smilesync_patients': 'patients',
    'smilesync_appointments': 'appointments',
    'smilesync_invoices': 'invoices',
    'patients': 'patients',
    'appointments': 'appointments',
    'invoices': 'invoices',
    'dental_patients': 'patients',
    'dental_appointments': 'appointments',
    'dental_invoices': 'invoices',
  };

  const handleMigrateLocalStorage = async () => {
    setMigrating(true);
    setMigrationResult(null);
    const imported = { patients: 0, appointments: 0, invoices: 0 };

    try {
      for (const [key, type] of Object.entries(LEGACY_KEYS_MAP)) {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        try {
          const arr = JSON.parse(raw);
          if (!Array.isArray(arr)) continue;
          for (const item of arr) {
            if (!item || typeof item !== 'object') continue;
            // Skip if already exists in Firestore (by matching id or name+phone)
            if (type === 'patients') {
              const exists = patients.some(p => p.id === item.id || (p.name === item.name && p.phone === item.phone));
              if (!exists && item.name) {
                addPatient({ ...item, id: item.id || 'p' + Date.now() + Math.random().toString(36).slice(2, 6) });
                imported.patients++;
                await new Promise(r => setTimeout(r, 100)); // throttle
              }
            } else if (type === 'appointments') {
              const exists = appointments.some(a => a.id === item.id);
              if (!exists && item.patientId && item.date) {
                addAppointment({ ...item, id: item.id || 'a' + Date.now() + Math.random().toString(36).slice(2, 6), treatments: item.treatments || [] });
                imported.appointments++;
                await new Promise(r => setTimeout(r, 100));
              }
            } else if (type === 'invoices') {
              const exists = invoices.some(i => i.id === item.id);
              if (!exists && item.patientId) {
                addInvoice({ ...item, id: item.id || 'inv' + Date.now() + Math.random().toString(36).slice(2, 6) });
                imported.invoices++;
                await new Promise(r => setTimeout(r, 100));
              }
            }
          }
        } catch { /* skip malformed key */ }
      }

      const total = imported.patients + imported.appointments + imported.invoices;
      if (total > 0) {
        setMigrationResult({
          type: 'success',
          text: `Imported ${imported.patients} patients, ${imported.appointments} appointments, and ${imported.invoices} invoices to the cloud.`
        });
      } else {
        setMigrationResult({
          type: 'info',
          text: 'No new data found in localStorage to migrate. Everything is already in the cloud.'
        });
      }
    } catch {
      setMigrationResult({ type: 'error', text: 'Migration failed. Please try again.' });
    }
    setMigrating(false);
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      setMigrating(true);
      setMigrationResult(null);
      try {
        const data = JSON.parse(ev.target?.result as string);
        const imported = { patients: 0, appointments: 0, invoices: 0 };

        const pArr = data.patients || data.smilesync_patients || [];
        for (const item of pArr) {
          if (!item?.name) continue;
          const exists = patients.some(p => p.id === item.id || (p.name === item.name && p.phone === item.phone));
          if (!exists) {
            addPatient({ ...item, id: item.id || 'p' + Date.now() + Math.random().toString(36).slice(2, 6) });
            imported.patients++;
            await new Promise(r => setTimeout(r, 100));
          }
        }

        const aArr = data.appointments || data.smilesync_appointments || [];
        for (const item of aArr) {
          if (!item?.patientId || !item?.date) continue;
          const exists = appointments.some(a => a.id === item.id);
          if (!exists) {
            addAppointment({ ...item, id: item.id || 'a' + Date.now() + Math.random().toString(36).slice(2, 6), treatments: item.treatments || [] });
            imported.appointments++;
            await new Promise(r => setTimeout(r, 100));
          }
        }

        const iArr = data.invoices || data.smilesync_invoices || [];
        for (const item of iArr) {
          if (!item?.patientId) continue;
          const exists = invoices.some(i => i.id === item.id);
          if (!exists) {
            addInvoice({ ...item, id: item.id || 'inv' + Date.now() + Math.random().toString(36).slice(2, 6) });
            imported.invoices++;
            await new Promise(r => setTimeout(r, 100));
          }
        }

        const total = imported.patients + imported.appointments + imported.invoices;
        setMigrationResult({
          type: total > 0 ? 'success' : 'info',
          text: total > 0
            ? `Imported ${imported.patients} patients, ${imported.appointments} appointments, and ${imported.invoices} invoices.`
            : 'No new records to import. All data already exists in the cloud.'
        });
      } catch {
        setMigrationResult({ type: 'error', text: 'Invalid JSON file. Please check the format.' });
      }
      setMigrating(false);
    };
    reader.readAsText(file);
    e.target.value = ''; // reset input
  };

  const handleClearLegacy = () => {
    if (!confirm('Remove all legacy localStorage data? This only clears old local data — your cloud data is safe.')) return;
    Object.keys(LEGACY_KEYS_MAP).forEach(key => localStorage.removeItem(key));
    setLegacyCounts(null);
    setMigrationResult({ type: 'success', text: 'Legacy localStorage data cleared.' });
  };

  const handleExportJSON = () => {
    const data = { patients, appointments, invoices, exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SmileSync_Backup_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // CSV helper
  const downloadCSV = (filename: string, headers: string[], rows: string[][]) => {
    const escape = (val: string) => `"${(val || '').replace(/"/g, '""')}"`;
    const csv = [headers.map(escape).join(','), ...rows.map(r => r.map(escape).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportPatientsCSV = () => {
    const headers = ['Name', 'Phone', 'Email', 'DOB', 'Gender', 'Address', 'Medical History', 'Allergies', 'Notes'];
    const rows = patients.map(p => [p.name, p.phone, p.email, p.dob, p.gender, p.address, p.medicalHistory, p.allergies, p.notes || '']);
    downloadCSV(`SmileSync_Patients_${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
  };

  const handleExportAppointmentsCSV = () => {
    const headers = ['Date', 'Time', 'Patient', 'Treatment Type', 'Status', 'Diagnosis', 'Notes', 'Treatments Count'];
    const rows = appointments.map(a => {
      const patient = patients.find(p => p.id === a.patientId);
      return [a.date, a.time, patient?.name || a.patientId, a.treatmentType, a.status, a.diagnosis || '', a.notes || '', (a.treatments?.length || 0).toString()];
    });
    downloadCSV(`SmileSync_Appointments_${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
  };

  const handleExportInvoicesCSV = () => {
    const headers = ['Date', 'Patient', 'Treatment Cost', 'Discount', 'Tax', 'Final Amount', 'Status', 'Notes'];
    const rows = invoices.map(i => {
      const patient = patients.find(p => p.id === i.patientId);
      return [i.date, patient?.name || i.patientId, i.treatmentCost.toString(), i.discount.toString(), i.tax.toString(), i.finalAmount.toString(), i.status, i.notes || ''];
    });
    downloadCSV(`SmileSync_Billing_${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
  };

  const handleExportAllCSV = () => {
    handleExportPatientsCSV();
    setTimeout(() => handleExportAppointmentsCSV(), 300);
    setTimeout(() => handleExportInvoicesCSV(), 600);
  };

  return (
    <div className="settings-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Manage your account and preferences</p>
        </div>
      </div>

      <div className="settings-layout">
        {/* Tab Navigation */}
        <div className="settings-tabs">
          {availableTabs.map(tab => (
            <button
              key={tab.id}
              className={`settings-tab ${activeTab === tab.id ? 'settings-tab-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <tab.icon size={18} />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="settings-content">

          {/* ═══ PROFILE TAB ═══ */}
          {activeTab === 'profile' && (
            <div className="settings-panel">
              <h2 className="settings-panel-title">
                <User size={20} /> Profile Information
              </h2>

              <div className="settings-profile-header">
                <div className="settings-profile-avatar">
                  {(user?.fullName || user?.firstName || 'U').charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="settings-profile-name">{user?.fullName || user?.firstName || 'User'}</div>
                  <div className="settings-profile-email">{user?.primaryEmailAddress?.emailAddress || ''}</div>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Display Name</label>
                <input
                  className="form-input"
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                  placeholder="Your name"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input
                  className="form-input"
                  value={user?.primaryEmailAddress?.emailAddress || ''}
                  disabled
                  style={{ opacity: 0.6, cursor: 'not-allowed' }}
                />
                <span style={{ fontSize: '0.75rem', color: 'var(--text-light)' }}>Email is managed by your authentication provider.</span>
              </div>

              <div className="form-group">
                <label className="form-label">Phone Number</label>
                <input
                  className="form-input"
                  value={userPhone}
                  onChange={e => setUserPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                />
                <span style={{ fontSize: '0.75rem', color: 'var(--text-light)' }}>This helps the SmileSync team assist you better.</span>
              </div>

              {profileMsg && (
                <div className={`settings-msg settings-msg-${profileMsg.type}`}>
                  {profileMsg.type === 'success' ? <Check size={15} /> : <AlertCircle size={15} />}
                  {profileMsg.text}
                </div>
              )}

              <button className="btn btn-primary" onClick={handleSaveProfile} disabled={profileSaving} style={{ marginTop: '0.5rem' }}>
                <Save size={16} /> {profileSaving ? 'Saving...' : 'Save Changes'}
              </button>

              {/* Quick Stats */}
              <div className="settings-stats-grid">
                <div className="settings-quick-stat">
                  <Users size={18} style={{ color: 'var(--primary)' }} />
                  <span className="settings-stat-num">{patients.length}</span>
                  <span className="settings-stat-lbl">Patients</span>
                </div>
                <div className="settings-quick-stat">
                  <CalendarDays size={18} style={{ color: 'var(--secondary)' }} />
                  <span className="settings-stat-num">{appointments.length}</span>
                  <span className="settings-stat-lbl">Appointments</span>
                </div>
                <div className="settings-quick-stat">
                  <Receipt size={18} style={{ color: 'var(--success)' }} />
                  <span className="settings-stat-num">{invoices.length}</span>
                  <span className="settings-stat-lbl">Invoices</span>
                </div>
              </div>

              {/* ── Subscription Info Card ── */}
              {activeClinic && (
                <div style={{
                  marginTop: '1.5rem',
                  padding: '1.25rem 1.5rem',
                  borderRadius: '1rem',
                  border: '1px solid var(--outline-variant)',
                  background: 'var(--surface-container-lowest)',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                    <CreditCard size={18} color="var(--primary)" />
                    <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--on-surface)' }}>Subscription</span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem' }}>
                    {/* Plan Info */}
                    <div style={{ flex: '1 1 140px' }}>
                      <div style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--on-surface-variant)', letterSpacing: '0.05em', marginBottom: '0.25rem' }}>Current Plan</div>
                      <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--on-surface)' }}>
                        {activeClinic.subscriptionStatus === 'manual' || activeClinic.subscriptionPlan === 'Manual Activation' 
                          ? 'Pro Plan' 
                          : (activeClinic.subscriptionPlan?.replace(/\s*\((Monthly|Yearly)\)$/i, '') || 'No plan assigned')}
                      </div>
                    </div>
                    {/* Status */}
                    <div style={{ flex: '0 1 auto' }}>
                      <div style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--on-surface-variant)', letterSpacing: '0.05em', marginBottom: '0.25rem' }}>Status</div>
                      {(() => {
                        const s = activeClinic.subscriptionStatus;
                        const colors: Record<string, { bg: string; text: string }> = {
                          active: { bg: '#d1fae5', text: '#059669' },
                          trial: { bg: '#fef3c7', text: '#d97706' },
                          expired: { bg: '#fee2e2', text: '#dc2626' },
                          locked: { bg: '#fce7f3', text: '#be185d' },
                          inactive: { bg: '#f1f5f9', text: '#64748b' },
                          manual: { bg: '#d1fae5', text: '#059669' },
                          pending: { bg: '#fef3c7', text: '#d97706' },
                        };
                        const c = colors[s] || colors.inactive;
                        return (
                          <span style={{ background: c.bg, color: c.text, padding: '0.2rem 0.65rem', borderRadius: '1rem', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase' }}>
                            {s === 'trial' && subscriptionDaysLeft !== null ? `Trial · ${subscriptionDaysLeft}d left` : s}
                          </span>
                        );
                      })()}
                    </div>
                    {/* Expiry */}
                    <div style={{ flex: '1 1 140px' }}>
                      <div style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--on-surface-variant)', letterSpacing: '0.05em', marginBottom: '0.25rem' }}>Valid Until</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.95rem', fontWeight: 600, color: isReadOnly ? '#dc2626' : 'var(--on-surface)' }}>
                        <Clock size={14} />
                        {activeClinic.subscriptionEndDate
                          ? new Date(activeClinic.subscriptionEndDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                          : 'N/A'
                        }
                      </div>
                    </div>
                  </div>
                  {isReadOnly && (
                    <div style={{ marginTop: '0.75rem', padding: '0.6rem 1rem', borderRadius: '0.5rem', background: '#fee2e2', color: '#dc2626', fontSize: '0.8rem', fontWeight: 600 }}>
                      🔒 Your subscription has expired. The app is in read-only mode. Contact your administrator to renew.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ═══ SECURITY TAB ═══ */}
          {activeTab === 'security' && (
            <div className="settings-panel">
              <h2 className="settings-panel-title">
                <Shield size={20} /> Change Password
              </h2>

              <div className="form-group">
                <label className="form-label">Current Password</label>
                <div className="settings-password-wrap">
                  <input
                    className="form-input"
                    type={showCurrent ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={e => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                  />
                  <button className="settings-eye-btn" type="button" onClick={() => setShowCurrent(!showCurrent)}>
                    {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">New Password</label>
                <div className="settings-password-wrap">
                  <input
                    className="form-input"
                    type={showNew ? 'text' : 'password'}
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                  />
                  <button className="settings-eye-btn" type="button" onClick={() => setShowNew(!showNew)}>
                    {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {newPassword && newPassword.length < 8 && (
                  <span style={{ fontSize: '0.75rem', color: 'var(--danger)' }}>Password must be at least 8 characters</span>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Confirm New Password</label>
                <div className="settings-password-wrap">
                  <input
                    className="form-input"
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                  />
                  <button className="settings-eye-btn" type="button" onClick={() => setShowConfirm(!showConfirm)}>
                    {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {confirmPassword && confirmPassword !== newPassword && (
                  <span style={{ fontSize: '0.75rem', color: 'var(--danger)' }}>Passwords do not match</span>
                )}
              </div>

              {securityMsg && (
                <div className={`settings-msg settings-msg-${securityMsg.type}`}>
                  {securityMsg.type === 'success' ? <Check size={15} /> : <AlertCircle size={15} />}
                  {securityMsg.text}
                </div>
              )}

              <button
                className="btn btn-primary"
                onClick={handleChangePassword}
                disabled={securitySaving || !currentPassword || !newPassword || !confirmPassword}
                style={{ marginTop: '0.5rem' }}
              >
                <Shield size={16} /> {securitySaving ? 'Updating...' : 'Change Password'}
              </button>
            </div>
          )}

          {/* ═══ CLINIC TAB ═══ */}
          {activeTab === 'clinic' && (
            <div className="settings-panel">
              <h2 className="settings-panel-title">
                <Building2 size={20} /> Clinic Configuration
              </h2>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
                These details are used in invoice PDFs and clinic branding.
              </p>

              <div className="form-group">
                <label className="form-label"><Building2 size={14} /> Clinic Name</label>
                <input className="form-input" value={clinicName} onChange={e => setClinicName(e.target.value)} placeholder="SmileSync Dental Care" />
              </div>


              <div className="form-group">
                <label className="form-label"><Phone size={14} /> Clinic Phone</label>
                <input className="form-input" value={clinicPhone} onChange={e => setClinicPhone(e.target.value)} placeholder="+91 98765 43210" />
              </div>

              <div className="form-group">
                <label className="form-label"><MapPin size={14} /> Clinic Address</label>
                <input className="form-input" value={clinicAddress} onChange={e => setClinicAddress(e.target.value)} placeholder="123 Healthcare Avenue, City" />
              </div>

              <div className="form-group">
                <label className="form-label"><CreditCard size={14} /> UPI ID (for Invoice QR)</label>
                <input className="form-input" value={clinicUPI} onChange={e => setClinicUPI(e.target.value)} placeholder="yourname@upi" />
                <span style={{ fontSize: '0.75rem', color: 'var(--text-light)' }}>This UPI ID will be encoded in the QR code on invoice PDFs.</span>
              </div>


              {clinicMsg && (
                <div className={`settings-msg settings-msg-${clinicMsg.type}`}>
                  <Check size={15} /> {clinicMsg.text}
                </div>
              )}

              <button className="btn btn-primary" onClick={handleSaveClinic} style={{ marginTop: '0.5rem' }}>
                <Save size={16} /> Save Clinic Settings
              </button>
            </div>
          )}

          {/* ═══ MESSAGING TAB ═══ */}
          {activeTab === 'messaging' && (
            <div className="settings-panel">
              <h2 className="settings-panel-title">
                <MessageSquare size={20} /> Communication Templates
              </h2>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
                Customize the default messages sent to patients via WhatsApp or SMS. Use placeholders like <code>[Patient Name]</code>, <code>[Date]</code>, <code>[Time]</code>, and <code>[Treatment]</code>.
              </p>

              <div className="form-group">
                <label className="form-label">Appointment Confirmation Message</label>
                <textarea 
                  className="form-input" 
                  value={msgApptConfirm} 
                  onChange={e => setMsgApptConfirm(e.target.value)} 
                  placeholder="Hi [Patient Name], your appointment is confirmed for [Date] at [Time]."
                  style={{ minHeight: '80px', resize: 'vertical' }}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Follow-up Reminder Message</label>
                <textarea 
                  className="form-input" 
                  value={msgFollowUp} 
                  onChange={e => setMsgFollowUp(e.target.value)} 
                  placeholder="Hi [Patient Name], it is time for your follow-up checkup for [Treatment]. Please contact us to book."
                  style={{ minHeight: '80px', resize: 'vertical' }}
                />
              </div>

              {messagingMsg && (
                <div className={`settings-msg settings-msg-${messagingMsg.type}`}>
                  <Check size={15} /> {messagingMsg.text}
                </div>
              )}

              <button className="btn btn-primary" onClick={handleSaveTemplates} style={{ marginTop: '0.5rem' }}>
                <Save size={16} /> Save Templates
              </button>
            </div>
          )}

          {/* ═══ APPEARANCE TAB ═══ */}
          {activeTab === 'appearance' && (
            <div className="settings-panel">
              <h2 className="settings-panel-title">
                <Palette size={20} /> Appearance
              </h2>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
                Choose a color theme and viewing mode for the application.
              </p>

              <div className="form-group" style={{ marginBottom: '2rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem', background: 'var(--glass-bg)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--glass-border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ padding: '0.5rem', background: 'var(--info-bg)', borderRadius: 'var(--radius-md)', color: 'var(--primary)' }}>
                      <Moon size={18} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.95rem' }}>Dark Mode</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Easy on the eyes for low-light environments</div>
                    </div>
                  </div>
                  <button 
                    onClick={handleToggleDark}
                    style={{ 
                      width: '44px', height: '24px', borderRadius: '12px', border: 'none', cursor: 'pointer',
                      background: isDark ? 'var(--primary)' : 'rgba(148, 163, 184, 0.3)',
                      position: 'relative', transition: 'var(--transition-fast)'
                    }}
                  >
                    <div style={{ 
                      position: 'absolute', top: '2px', left: isDark ? '22px' : '2px',
                      width: '20px', height: '20px', borderRadius: '50%', background: 'white',
                      transition: 'var(--transition-fast)', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' 
                    }} />
                  </button>
                </div>
              </div>

              <div style={{ fontWeight: 600, color: 'var(--text-main)', marginBottom: '0.75rem', fontSize: '0.9rem' }}>Accent Colors</div>
              <div className="settings-theme-grid">
                {THEMES.map(theme => (
                  <button
                    key={theme.id}
                    className={`settings-theme-card ${selectedTheme === theme.id ? 'settings-theme-active' : ''}`}
                    onClick={() => handleThemeSelect(theme.id)}
                  >
                    <div className="settings-theme-preview" style={{ background: theme.gradient }} />
                    <div className="settings-theme-info">
                      <span className="settings-theme-name">{theme.label}</span>
                      <div className="settings-theme-dots">
                        <span style={{ background: theme.primary }} />
                        <span style={{ background: theme.secondary }} />
                        <span style={{ background: theme.accent }} />
                      </div>
                    </div>
                    {selectedTheme === theme.id && (
                      <div className="settings-theme-check">
                        <Check size={14} />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ═══ DATA & MIGRATION TAB ═══ */}
          {activeTab === 'data' && (
            <div className="settings-panel">
              <h2 className="settings-panel-title">
                <Database size={20} /> Data & Migration
              </h2>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
                Manage your cloud data, import legacy records, and create backups.
              </p>

              {/* Cloud Data Summary */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '1rem',
                marginBottom: '2rem',
              }}>
                {[
                  { label: 'Patients', count: patients.length, icon: <Users size={20} />, color: 'var(--primary)' },
                  { label: 'Appointments', count: appointments.length, icon: <CalendarDays size={20} />, color: 'var(--success)' },
                  { label: 'Invoices', count: invoices.length, icon: <Receipt size={20} />, color: '#8b5cf6' },
                ].map((item, i) => (
                  <div key={i} style={{
                    padding: '1.25rem',
                    borderRadius: 'var(--radius-xl)',
                    background: 'white',
                    border: '1px solid var(--outline-variant)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '1rem',
                  }}>
                    <div style={{
                      width: '44px', height: '44px',
                      borderRadius: '12px',
                      background: `${item.color}12`,
                      color: item.color,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      {item.icon}
                    </div>
                    <div>
                      <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--on-surface)' }}>{item.count}</div>
                      <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--on-surface-variant)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{item.label}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Legacy Data Alert */}
              {legacyCounts && (
                <div style={{
                  padding: '1.25rem 1.5rem',
                  borderRadius: 'var(--radius-xl)',
                  background: 'rgba(245, 158, 11, 0.08)',
                  border: '1px solid rgba(245, 158, 11, 0.2)',
                  marginBottom: '1.5rem',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '1rem',
                }}>
                  <CloudOff size={22} style={{ color: 'var(--warning)', flexShrink: 0, marginTop: '0.1rem' }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, color: 'var(--on-surface)', marginBottom: '0.3rem' }}>
                      Legacy data found in browser storage
                    </div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--on-surface-variant)', lineHeight: 1.5 }}>
                      Found <strong>{legacyCounts.patients}</strong> patients, <strong>{legacyCounts.appointments}</strong> appointments, and <strong>{legacyCounts.invoices}</strong> invoices in localStorage. Import them to the cloud so they&apos;re safe and accessible from anywhere.
                    </div>
                    <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem' }}>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={handleMigrateLocalStorage}
                        disabled={migrating}
                        style={{ borderRadius: '0.75rem', fontWeight: 700 }}
                      >
                        <Cloud size={15} /> {migrating ? 'Importing...' : 'Import to Cloud'}
                      </button>
                      <button
                        className="btn btn-sm"
                        onClick={handleClearLegacy}
                        style={{ borderRadius: '0.75rem', fontWeight: 600, background: 'white', border: '1px solid var(--outline-variant)', color: 'var(--danger)' }}
                      >
                        <Trash2 size={14} /> Clear Local Data
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Migration Result */}
              {migrationResult && (
                <div className={`settings-msg settings-msg-${migrationResult.type === 'info' ? 'success' : migrationResult.type}`} style={{ marginBottom: '1.5rem' }}>
                  {migrationResult.type === 'error' ? <AlertCircle size={15} /> : <Check size={15} />}
                  {migrationResult.text}
                </div>
              )}

              {/* Import / Export Section */}
              <h3 style={{ fontWeight: 700, color: 'var(--on-surface)', margin: '1.5rem 0 1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Download size={18} /> Export Data
              </h3>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
                gap: '1rem',
                marginBottom: '1.5rem',
              }}>
                {/* Patients CSV */}
                <div style={{
                  padding: '1.25rem',
                  borderRadius: 'var(--radius-xl)',
                  border: '1px solid var(--outline-variant)',
                  background: 'var(--surface-container-lowest)',
                  textAlign: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }} onClick={handleExportPatientsCSV}>
                  <FileSpreadsheet size={28} style={{ color: '#059669', marginBottom: '0.5rem' }} />
                  <div style={{ fontWeight: 700, color: 'var(--on-surface)', fontSize: '0.9rem', marginBottom: '0.2rem' }}>Patients</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--on-surface-variant)' }}>{patients.length} records · CSV</div>
                </div>

                {/* Appointments CSV */}
                <div style={{
                  padding: '1.25rem',
                  borderRadius: 'var(--radius-xl)',
                  border: '1px solid var(--outline-variant)',
                  background: 'var(--surface-container-lowest)',
                  textAlign: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }} onClick={handleExportAppointmentsCSV}>
                  <FileSpreadsheet size={28} style={{ color: '#3b82f6', marginBottom: '0.5rem' }} />
                  <div style={{ fontWeight: 700, color: 'var(--on-surface)', fontSize: '0.9rem', marginBottom: '0.2rem' }}>Appointments</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--on-surface-variant)' }}>{appointments.length} records · CSV</div>
                </div>

                {/* Billing CSV */}
                <div style={{
                  padding: '1.25rem',
                  borderRadius: 'var(--radius-xl)',
                  border: '1px solid var(--outline-variant)',
                  background: 'var(--surface-container-lowest)',
                  textAlign: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }} onClick={handleExportInvoicesCSV}>
                  <FileSpreadsheet size={28} style={{ color: '#f59e0b', marginBottom: '0.5rem' }} />
                  <div style={{ fontWeight: 700, color: 'var(--on-surface)', fontSize: '0.9rem', marginBottom: '0.2rem' }}>Billing</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--on-surface-variant)' }}>{invoices.length} records · CSV</div>
                </div>

                {/* Download All */}
                <div style={{
                  padding: '1.25rem',
                  borderRadius: 'var(--radius-xl)',
                  border: '1px solid var(--outline-variant)',
                  background: 'linear-gradient(135deg, rgba(14,165,233,0.05), rgba(168,85,247,0.05))',
                  textAlign: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }} onClick={handleExportAllCSV}>
                  <Download size={28} style={{ color: 'var(--primary)', marginBottom: '0.5rem' }} />
                  <div style={{ fontWeight: 700, color: 'var(--on-surface)', fontSize: '0.9rem', marginBottom: '0.2rem' }}>Download All</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--on-surface-variant)' }}>3 CSV files</div>
                </div>
              </div>

              <h3 style={{ fontWeight: 700, color: 'var(--on-surface)', margin: '0 0 1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Database size={18} /> Import / Backup
              </h3>
              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '1rem',
              }}>
                {/* Import JSON */}
                <div style={{
                  padding: '1.5rem',
                  borderRadius: 'var(--radius-xl)',
                  border: '2px dashed var(--outline-variant)',
                  background: 'var(--surface-container-lowest)',
                  textAlign: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }} onClick={() => document.getElementById('json-import-input')?.click()}>
                  <Upload size={28} style={{ color: 'var(--primary)', marginBottom: '0.75rem' }} />
                  <div style={{ fontWeight: 700, color: 'var(--on-surface)', marginBottom: '0.3rem' }}>Import from JSON</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--on-surface-variant)', lineHeight: 1.4 }}>
                    Upload a previously exported JSON backup to restore your data
                  </div>
                  <input
                    id="json-import-input"
                    type="file"
                    accept=".json"
                    onChange={handleImportJSON}
                    style={{ display: 'none' }}
                  />
                </div>

                {/* Export JSON */}
                <div style={{
                  padding: '1.5rem',
                  borderRadius: 'var(--radius-xl)',
                  border: '2px dashed var(--outline-variant)',
                  background: 'var(--surface-container-lowest)',
                  textAlign: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }} onClick={handleExportJSON}>
                  <Database size={28} style={{ color: 'var(--success)', marginBottom: '0.75rem' }} />
                  <div style={{ fontWeight: 700, color: 'var(--on-surface)', marginBottom: '0.3rem' }}>Export JSON Backup</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--on-surface-variant)', lineHeight: 1.4 }}>
                    Download all your data as a JSON file for safekeeping
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ═══ ONLINE BOOKING TAB ═══ */}
          {activeTab === 'online_booking' && (
            <div className="settings-panel">
              <h2 className="settings-panel-title">
                <Globe size={20} /> Online Booking Widget
              </h2>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
                Allow patients to book appointments directly from your website or Google Business Profile.
              </p>

              {isReadOnly && (
                <div style={{
                  padding: '1rem 1.25rem', borderRadius: '14px', background: '#fee2e2', border: '1px solid #fecaca',
                  color: '#dc2626', fontSize: '0.85rem', fontWeight: 600, display: 'flex', alignItems: 'center',
                  gap: '0.75rem', marginBottom: '1.5rem'
                }}>
                  <AlertCircle size={20} style={{ flexShrink: 0 }} />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>Subscription Expired</div>
                    <div style={{ fontWeight: 400, opacity: 0.9 }}>
                      Online booking is currently blocked for patients because your clinic subscription has expired. Renew your plan to reactivate public booking.
                    </div>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.25rem', background: obEnabled ? '#f0fdf4' : '#f8fafc', borderRadius: 'var(--radius-xl)', border: `1px solid ${obEnabled ? '#86efac' : 'var(--outline-variant)'}`, marginBottom: '2rem', transition: 'var(--transition)' }}>
                <div>
                  <div style={{ fontWeight: 700, color: 'var(--on-surface)', fontSize: '1.05rem', marginBottom: '0.25rem' }}>Enable Online Booking</div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--on-surface-variant)' }}>When enabled, your public booking page will accept appointments.</div>
                </div>
                <button
                  onClick={() => setObEnabled(!obEnabled)}
                  style={{
                    width: '52px', height: '28px', borderRadius: '14px', border: 'none', cursor: 'pointer',
                    background: obEnabled ? '#10b981' : 'rgba(148, 163, 184, 0.3)',
                    position: 'relative', transition: 'var(--transition-fast)'
                  }}
                >
                  <div style={{
                    position: 'absolute', top: '2px', left: obEnabled ? '26px' : '2px',
                    width: '24px', height: '24px', borderRadius: '50%', background: 'white',
                    transition: 'var(--transition-fast)', boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                  }} />
                </button>
              </div>

              {obEnabled && (
                <div className="animate-fade-in" style={{ marginBottom: '2rem' }}>
                  <div className="form-group">
                    <label className="form-label">Direct Booking Link</label>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <input className="form-input" readOnly value={activeClinicId ? `${origin || (typeof window !== 'undefined' ? window.location.origin : '')}/book/${activeClinicId}` : ''} style={{ flex: '1 1 200px' }} />
                      <button 
                        className="btn btn-secondary" 
                        onClick={() => {
                          if (activeClinicId) {
                            const currentOrigin = origin || (typeof window !== 'undefined' ? window.location.origin : '');
                            navigator.clipboard.writeText(`${currentOrigin}/book/${activeClinicId}`);
                            alert('Copied to clipboard!');
                          }
                        }}
                      >Copy</button>
                      <a href={activeClinicId ? `/book/${activeClinicId}` : '#'} target="_blank" rel="noopener noreferrer" className="btn btn-primary" style={{ textDecoration: 'none' }}>Open</a>
                    </div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-light)', marginTop: '0.25rem' }}>Share this link on WhatsApp, Instagram, or Google Business.</span>
                  </div>

                  <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem', flexWrap: 'wrap' }}>
                    <div className="form-group" style={{ flex: 1, minWidth: '120px' }}>
                      <label className="form-label">Start Hour (24h)</label>
                      <input type="number" min="0" max="23" className="form-input" value={obStart} onChange={e => setObStart(e.target.value)} />
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>e.g. 9 for 9 AM</span>
                    </div>
                    <div className="form-group" style={{ flex: 1, minWidth: '120px' }}>
                      <label className="form-label">End Hour (24h)</label>
                      <input type="number" min="1" max="24" className="form-input" value={obEnd} onChange={e => setObEnd(e.target.value)} />
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>e.g. 18 for 6 PM</span>
                    </div>
                    <div className="form-group" style={{ flex: 1, minWidth: '120px' }}>
                      <label className="form-label">Slot Duration</label>
                      <select className="form-input" value={obSlot} onChange={e => setObSlot(e.target.value)}>
                        <option value="15">15 mins</option>
                        <option value="20">20 mins</option>
                        <option value="30">30 mins</option>
                        <option value="45">45 mins</option>
                        <option value="60">1 hour</option>
                      </select>
                    </div>
                  </div>

                  <div className="form-group" style={{ marginTop: '1.5rem' }}>
                    <label className="form-label">Website Embed Code (iframe)</label>
                    <textarea 
                      className="form-input" 
                      readOnly 
                      value={activeClinicId ? `<iframe src="${origin || (typeof window !== 'undefined' ? window.location.origin : '')}/book/${activeClinicId}" width="100%" height="700" style="border:none; border-radius:16px; box-shadow:0 10px 30px rgba(0,0,0,0.1);"></iframe>` : ''}
                      style={{ minHeight: '80px', fontFamily: 'monospace', fontSize: '0.85rem' }}
                    />
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-light)', marginTop: '0.25rem' }}>Copy and paste this HTML code to embed the booking widget directly on your clinic&apos;s website.</span>
                  </div>

                  {/* Public Booking Page Custom Details */}
                  <div style={{
                    marginTop: '2rem',
                    padding: '1.5rem',
                    borderRadius: 'var(--radius-xl)',
                    border: '1px solid var(--outline-variant)',
                    background: 'var(--surface-container-lowest)'
                  }}>
                    <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--on-surface)', marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Globe size={18} color="var(--primary)" /> Public Booking Page Customization
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--on-surface-variant)', marginBottom: '1.25rem' }}>
                      Customize the tagline, clinic description, welcome message, address, and contact number shown to patients on your booking page.
                    </div>

                    <div className="form-group" style={{ marginBottom: '1rem' }}>
                      <label className="form-label">Clinic Tagline / Slogan</label>
                      <input 
                        className="form-input" 
                        value={obTagline} 
                        onChange={e => setObTagline(e.target.value)} 
                        placeholder="e.g. Painless Modern Dental Care for Your Entire Family" 
                      />
                    </div>

                    <div className="form-group" style={{ marginBottom: '1rem' }}>
                      <label className="form-label">About Clinic (Description / Bio)</label>
                      <textarea 
                        className="form-input" 
                        value={obDescription} 
                        onChange={e => setObDescription(e.target.value)} 
                        placeholder="Describe your clinic, doctor background, key specialties, and facilities..."
                        style={{ minHeight: '90px', resize: 'vertical' }}
                      />
                    </div>

                    <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                      <div className="form-group" style={{ flex: 1, minWidth: '200px' }}>
                        <label className="form-label">Public Address</label>
                        <input 
                          className="form-input" 
                          value={obPublicAddress} 
                          onChange={e => setObPublicAddress(e.target.value)} 
                          placeholder="Clinic Address shown to patients" 
                        />
                      </div>
                      <div className="form-group" style={{ flex: 1, minWidth: '180px' }}>
                        <label className="form-label">Public Phone Number</label>
                        <input 
                          className="form-input" 
                          value={obPublicPhone} 
                          onChange={e => setObPublicPhone(e.target.value)} 
                          placeholder="+91 98765 43210" 
                        />
                      </div>
                    </div>

                    {/* Custom Marquee Ticker Announcements */}
                    <div style={{ marginTop: '1.5rem', paddingTop: '1.25rem', borderTop: '1px solid var(--outline-variant)' }}>
                      <label className="form-label" style={{ fontWeight: 700, marginBottom: '0.25rem', display: 'block' }}>
                        📢 Marquee Ticker Announcements
                      </label>
                      <p style={{ fontSize: '0.78rem', color: 'var(--on-surface-variant)', lineHeight: 1.4, marginBottom: '0.75rem' }}>
                        Customize the scrolling announcement bar on your booking page. Add promotions, notices, or highlight services. If left empty, default announcements will be shown.
                      </p>

                      {/* Current Marquee Items */}
                      {obMarqueeItems.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '0.75rem' }}>
                          {obMarqueeItems.map((item, idx) => (
                            <div key={idx} style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                              background: 'var(--surface-container-low)',
                              border: '1px solid var(--outline-variant)',
                              borderRadius: '10px',
                              padding: '8px 12px',
                              fontSize: '0.85rem',
                              color: 'var(--on-surface)'
                            }}>
                              <span style={{ color: 'var(--on-surface-variant)', fontSize: '0.7rem', fontWeight: 700, minWidth: '20px' }}>{idx + 1}.</span>
                              <span style={{ flex: 1, wordBreak: 'break-word' }}>{item}</span>
                              <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                                {idx > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const copy = [...obMarqueeItems];
                                      [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                                      setObMarqueeItems(copy);
                                    }}
                                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px', color: 'var(--on-surface-variant)', fontSize: '16px', lineHeight: 1 }}
                                    title="Move up"
                                  >↑</button>
                                )}
                                {idx < obMarqueeItems.length - 1 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const copy = [...obMarqueeItems];
                                      [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
                                      setObMarqueeItems(copy);
                                    }}
                                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px', color: 'var(--on-surface-variant)', fontSize: '16px', lineHeight: 1 }}
                                    title="Move down"
                                  >↓</button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setObMarqueeItems(obMarqueeItems.filter((_, i) => i !== idx))}
                                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '2px', color: '#FF4D5A', fontSize: '16px', lineHeight: 1 }}
                                  title="Remove"
                                >✕</button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Add New Marquee Item */}
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <input
                          className="form-input"
                          value={obMarqueeInput}
                          onChange={e => setObMarqueeInput(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === 'Enter' && obMarqueeInput.trim()) {
                              e.preventDefault();
                              setObMarqueeItems([...obMarqueeItems, obMarqueeInput.trim().toUpperCase()]);
                              setObMarqueeInput('');
                            }
                          }}
                          placeholder="e.g. 🎉 20% Off Dental Cleaning This Month"
                          style={{ flex: 1 }}
                        />
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={!obMarqueeInput.trim()}
                          onClick={() => {
                            if (obMarqueeInput.trim()) {
                              setObMarqueeItems([...obMarqueeItems, obMarqueeInput.trim().toUpperCase()]);
                              setObMarqueeInput('');
                            }
                          }}
                          style={{ padding: '0.5rem 1rem', whiteSpace: 'nowrap', fontSize: '0.85rem' }}
                        >
                          + Add
                        </button>
                      </div>
                      {obMarqueeItems.length === 0 && (
                        <p style={{ fontSize: '0.75rem', color: 'var(--on-surface-variant)', marginTop: '6px', fontStyle: 'italic' }}>
                          No custom announcements added. Default items like &quot;ONLINE APPOINTMENT&quot;, &quot;INSTANT CONFIRMATION&quot; etc. will be shown.
                        </p>
                      )}
                    </div>

                    {/* Booking Page Design Theme Preset Selector */}
                    <div style={{ marginTop: '1.5rem', paddingTop: '1.25rem', borderTop: '1px solid var(--outline-variant)' }}>
                      <label className="form-label" style={{ fontWeight: 700, marginBottom: '0.5rem', display: 'block' }}>
                        Booking Page Design Preset
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
                        {/* Purple Glass Theme Card */}
                        <div 
                          onClick={() => setObTheme('purple_glass')}
                          style={{
                            padding: '1rem',
                            borderRadius: '16px',
                            border: `2px solid ${obTheme === 'purple_glass' ? '#7C4DFF' : 'var(--outline-variant)'}`,
                            background: obTheme === 'purple_glass' ? 'rgba(124, 77, 255, 0.08)' : 'var(--surface-container-low)',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                            position: 'relative'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                            <div style={{ fontWeight: 700, fontSize: '0.95rem', color: obTheme === 'purple_glass' ? '#7C4DFF' : 'var(--on-surface)' }}>
                              Stripe Purple Glass
                            </div>
                            <span style={{ fontSize: '0.7rem', padding: '2px 8px', borderRadius: '999px', background: '#7C4DFF', color: 'white', fontWeight: 600 }}>Apple / Linear</span>
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--on-surface-variant)', lineHeight: 1.4, marginBottom: '0.75rem' }}>
                            Deep purple radial gradients, Poppins typography, glassmorphism cards, and teal/orange accents.
                          </div>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <span style={{ width: '16px', height: '16px', borderRadius: '50%', background: '#5B21F5', display: 'inline-block' }} />
                            <span style={{ width: '16px', height: '16px', borderRadius: '50%', background: '#7C4DFF', display: 'inline-block' }} />
                            <span style={{ width: '16px', height: '16px', borderRadius: '50%', background: '#16C7B7', display: 'inline-block' }} />
                            <span style={{ width: '16px', height: '16px', borderRadius: '50%', background: '#FF9F1C', display: 'inline-block' }} />
                          </div>
                        </div>

                        {/* Dark Red Engine Theme Card */}
                        <div 
                          onClick={() => setObTheme('red_engine')}
                          style={{
                            padding: '1rem',
                            borderRadius: '16px',
                            border: `2px solid ${obTheme === 'red_engine' ? '#FF4D5A' : 'var(--outline-variant)'}`,
                            background: obTheme === 'red_engine' ? 'rgba(255, 77, 90, 0.08)' : 'var(--surface-container-low)',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                            position: 'relative'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                            <div style={{ fontWeight: 700, fontSize: '0.95rem', color: obTheme === 'red_engine' ? '#FF4D5A' : 'var(--on-surface)' }}>
                              Dark Red Engine
                            </div>
                            <span style={{ fontSize: '0.7rem', padding: '2px 8px', borderRadius: '999px', background: '#FF4D5A', color: 'white', fontWeight: 600 }}>Classic</span>
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--on-surface-variant)', lineHeight: 1.4, marginBottom: '0.75rem' }}>
                            Sleek dark background (`#050505`), red accent highlights (`#FF4D5A`), and Plus Jakarta Sans font.
                          </div>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <span style={{ width: '16px', height: '16px', borderRadius: '50%', background: '#FF4D5A', display: 'inline-block' }} />
                            <span style={{ width: '16px', height: '16px', borderRadius: '50%', background: '#FF7A8A', display: 'inline-block' }} />
                            <span style={{ width: '16px', height: '16px', borderRadius: '50%', background: '#050505', border: '1px solid rgba(255,255,255,0.3)', display: 'inline-block' }} />
                          </div>
                        </div>

                        {/* Editorial Neo-Brutalist Theme Card */}
                        <div 
                          onClick={() => setObTheme('neo_brutalist')}
                          style={{
                            padding: '1rem',
                            borderRadius: '16px',
                            border: `2px solid ${obTheme === 'neo_brutalist' ? '#000000' : 'var(--outline-variant)'}`,
                            background: obTheme === 'neo_brutalist' ? 'rgba(217, 254, 11, 0.18)' : 'var(--surface-container-low)',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                            position: 'relative'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                            <div style={{ fontWeight: 800, fontSize: '0.95rem', color: obTheme === 'neo_brutalist' ? '#000000' : 'var(--on-surface)' }}>
                              Editorial Neo-Brutalist
                            </div>
                            <span style={{ fontSize: '0.7rem', padding: '2px 8px', borderRadius: '4px', background: '#000000', color: '#D9FE0B', fontWeight: 800, border: '1px solid #D9FE0B' }}>Poster</span>
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--on-surface-variant)', lineHeight: 1.4, marginBottom: '0.75rem' }}>
                            High-contrast editorial canvas, bold Oswald 900 typography, square corners, and vibrant neon lime (#D9FE0B) accents.
                          </div>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <span style={{ width: '16px', height: '16px', borderRadius: '2px', background: '#000000', border: '1px solid #333', display: 'inline-block' }} />
                            <span style={{ width: '16px', height: '16px', borderRadius: '2px', background: '#D9FE0B', border: '1px solid #000', display: 'inline-block' }} />
                            <span style={{ width: '16px', height: '16px', borderRadius: '2px', background: '#FFFFFF', border: '1px solid #BDBDBD', display: 'inline-block' }} />
                            <span style={{ width: '16px', height: '16px', borderRadius: '2px', background: '#D9D9D9', display: 'inline-block' }} />
                          </div>
                        </div>

                        {/* Grass & Pear Editorial Theme Card */}
                        <div 
                          onClick={() => setObTheme('grass_lime')}
                          style={{
                            padding: '1rem',
                            borderRadius: '16px',
                            border: `2px solid ${obTheme === 'grass_lime' ? '#0A481B' : 'var(--outline-variant)'}`,
                            background: obTheme === 'grass_lime' ? 'rgba(167, 232, 91, 0.25)' : 'var(--surface-container-low)',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                            position: 'relative'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                            <div style={{ fontWeight: 800, fontSize: '0.95rem', color: obTheme === 'grass_lime' ? '#0A481B' : 'var(--on-surface)' }}>
                              Grass & Pear Editorial
                            </div>
                            <span style={{ fontSize: '0.7rem', padding: '2px 8px', borderRadius: '999px', background: '#0A481B', color: '#C5FF32', fontWeight: 800 }}>NEW</span>
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--on-surface-variant)', lineHeight: 1.4, marginBottom: '0.75rem' }}>
                            Minimalist cloud canvas (`#F1F3EA`), deep grass green (`#0A481B`), pear/lime pills (`#C5FF32`), and sleek device-style UI.
                          </div>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <span style={{ width: '16px', height: '16px', borderRadius: '50%', background: '#0A481B', display: 'inline-block' }} />
                            <span style={{ width: '16px', height: '16px', borderRadius: '50%', background: '#A7E85B', display: 'inline-block' }} />
                            <span style={{ width: '16px', height: '16px', borderRadius: '50%', background: '#C5FF32', display: 'inline-block' }} />
                            <span style={{ width: '16px', height: '16px', borderRadius: '50%', background: '#F1F3EA', border: '1px solid #78907C', display: 'inline-block' }} />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {obMsg && (
                <div className={`settings-msg settings-msg-${obMsg.type}`} style={{ marginBottom: '1rem' }}>
                  {obMsg.type === 'success' ? <Check size={15} /> : <AlertCircle size={15} />}
                  {obMsg.text}
                </div>
              )}

              <button className="btn btn-primary" onClick={handleSaveOnlineBooking} disabled={obSaving} style={{ marginTop: '0.5rem' }}>
                <Save size={16} /> {obSaving ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          )}

          {/* ═══ INSTALL APP TAB ═══ */}
          {activeTab === 'install_app' && (
            <div className="settings-panel">
              <h2 className="settings-panel-title">
                <Monitor size={20} /> Install SmileSync
              </h2>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '2rem' }}>
                Install SmileSync as a desktop app for quick access without opening a browser.
              </p>

              {/* Install Card */}
              <div style={{
                background: 'linear-gradient(135deg, rgba(14, 165, 233, 0.06), rgba(139, 92, 246, 0.06))',
                border: '1px solid rgba(14, 165, 233, 0.15)',
                borderRadius: '1.5rem',
                padding: '2.5rem 2rem',
                textAlign: 'center',
              }}>
                {/* App Icon Preview */}
                <div style={{
                  width: '80px',
                  height: '80px',
                  borderRadius: '1.25rem',
                  background: 'linear-gradient(135deg, #0ea5e9, #8b5cf6)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 1.5rem',
                  boxShadow: '0 10px 30px rgba(14, 165, 233, 0.25)',
                }}>
                  <Smartphone size={36} style={{ color: 'white' }} />
                </div>

                <h3 style={{
                  fontSize: '1.25rem',
                  fontWeight: 800,
                  color: 'var(--on-surface)',
                  marginBottom: '0.75rem',
                }}>SmileSync Desktop App</h3>

                {isInstalled ? (
                  <>
                    <div style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.6rem 1.25rem',
                      borderRadius: '1rem',
                      background: 'rgba(16, 185, 129, 0.1)',
                      color: '#059669',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                      marginBottom: '1rem',
                    }}>
                      <CheckCircle2 size={16} strokeWidth={2.5} />
                      SmileSync is installed
                    </div>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.6, maxWidth: '340px', margin: '0 auto' }}>
                      You can find SmileSync in your Start menu or taskbar. Open it anytime without a browser.
                    </p>
                  </>
                ) : canInstall ? (
                  <>
                    <p style={{
                      fontSize: '0.85rem',
                      color: 'var(--text-muted)',
                      lineHeight: 1.6,
                      marginBottom: '1.75rem',
                      maxWidth: '380px',
                      margin: '0 auto 1.75rem',
                    }}>
                      Get your own desktop window, Start menu shortcut, and taskbar icon. Works just like a native app.
                    </p>

                    <button
                      onClick={promptInstall}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.6rem',
                        padding: '0.85rem 2rem',
                        borderRadius: '1.25rem',
                        background: 'linear-gradient(135deg, #0ea5e9, #8b5cf6)',
                        color: 'white',
                        fontWeight: 700,
                        fontSize: '0.95rem',
                        border: 'none',
                        cursor: 'pointer',
                        boxShadow: '0 8px 25px rgba(14, 165, 233, 0.3)',
                        transition: 'all 0.3s ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.transform = 'translateY(-2px)';
                        e.currentTarget.style.boxShadow = '0 12px 35px rgba(14, 165, 233, 0.4)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = 'translateY(0)';
                        e.currentTarget.style.boxShadow = '0 8px 25px rgba(14, 165, 233, 0.3)';
                      }}
                    >
                      <Download size={18} /> Install SmileSync
                    </button>

                    {/* Benefits List */}
                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '0.75rem',
                      marginTop: '2rem',
                      textAlign: 'left',
                    }}>
                      {[
                        { icon: Monitor, text: 'Own desktop window' },
                        { icon: Smartphone, text: 'Start menu shortcut' },
                        { icon: Download, text: 'One-click install' },
                        { icon: Globe, text: 'No browser needed' },
                      ].map(({ icon: Icon, text }, i) => (
                        <div key={i} style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.5rem',
                          padding: '0.6rem 0.75rem',
                          borderRadius: '0.75rem',
                          background: 'rgba(14, 165, 233, 0.04)',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          color: 'var(--on-surface-variant)',
                        }}>
                          <Icon size={14} style={{ color: '#0ea5e9', flexShrink: 0 }} />
                          {text}
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      padding: '0.6rem 1.25rem',
                      borderRadius: '1rem',
                      background: 'rgba(245, 158, 11, 0.1)',
                      color: '#d97706',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      marginBottom: '1rem',
                    }}>
                      <AlertCircle size={14} />
                      Use Chrome or Edge to install
                    </div>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.6, maxWidth: '360px', margin: '0 auto' }}>
                      Desktop app installation is supported in Google Chrome and Microsoft Edge on Windows. Open SmileSync in one of these browsers to install.
                    </p>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ═══ SUPPORT TAB ═══ */}
          {activeTab === 'support' && (
            <div className="settings-panel">
              <h2 className="settings-panel-title">
                <LifeBuoy size={20} /> Report an Issue
              </h2>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
                Describe your issue below and submit it to the support team.
              </p>

              <div className="form-group">
                <label className="form-label">Subject</label>
                <input
                  className="form-input"
                  value={ticketSubject}
                  onChange={e => setTicketSubject(e.target.value)}
                  placeholder="e.g. Unable to add appointment"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  className="form-input"
                  value={ticketDescription}
                  onChange={e => setTicketDescription(e.target.value)}
                  placeholder="Please describe the issue in detail..."
                  style={{ minHeight: '150px', resize: 'vertical' }}
                />
              </div>

              {ticketMsg && (
                <div className={`settings-msg settings-msg-${ticketMsg.type}`} style={{ marginBottom: '1rem' }}>
                  {ticketMsg.type === 'success' ? <Check size={15} /> : <AlertCircle size={15} />}
                  {ticketMsg.text}
                </div>
              )}

              <button 
                className="btn btn-primary" 
                onClick={handleSubmitTicket} 
                disabled={ticketSaving || !ticketSubject.trim() || !ticketDescription.trim()}
                style={{ marginTop: '0.5rem', background: 'linear-gradient(135deg, #0ea5e9, #22d3ee)' }}
              >
                <Send size={16} /> {ticketSaving ? 'Submitting...' : 'Submit Issue'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
