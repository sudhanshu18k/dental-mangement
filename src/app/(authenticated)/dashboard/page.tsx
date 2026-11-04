'use client';

import { useUser } from '@clerk/nextjs';
import { usePatientsStore, useAppointmentsStore, useInvoicesStore, useFollowUpsStore, useClinicStore, useLabOrdersStore, useInventoryStore } from '@/store';
import { useSyncAppointments, useSyncInvoices, useSyncFollowUps, useSyncLabOrders, useSyncInventory } from '@/hooks/data';
import { collection, doc, getDoc, getCountFromServer } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Patient } from '@/types';
import { Users, CalendarDays, IndianRupee, Clock, Plus, Send, MessageCircle, Bell, Globe, X, FlaskConical, Boxes, AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { getPendingLabOrderForAppointment } from '@/app/(authenticated)/appointments/utils/appointmentHelpers';

export default function DashboardPage() {
  const { user } = useUser();
  const cachedPatients = usePatientsStore((s) => s.patients);
  const appointments = useAppointmentsStore((s) => s.appointments);
  const invoices = useInvoicesStore((s) => s.invoices);
  const followUps = useFollowUpsStore((s) => s.followUps);
  const activeClinic = useClinicStore((s) => s.activeClinic);
  const activeClinicId = useClinicStore((s) => s.activeClinicId);

  const now = new Date();
  const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const startOfMonth = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  }, []);

  // Scoped real-time syncs
  useSyncAppointments(activeClinicId, { startDate: localToday });
  useSyncInvoices(activeClinicId, { startDate: startOfMonth });
  useSyncFollowUps(activeClinicId, { status: 'pending', syncTemplates: false });
  useSyncLabOrders(activeClinicId);
  useSyncInventory(activeClinicId, { syncBatches: false, syncMovements: false });

  // Lightweight patient count (0 doc downloads)
  const [patientCount, setPatientCount] = useState<number>(0);
  useEffect(() => {
    if (!activeClinicId) return;
    let cancelled = false;
    getCountFromServer(collection(db, 'clinics', activeClinicId, 'patients'))
      .then((snap) => {
        if (!cancelled) setPatientCount(snap.data().count);
      })
      .catch((err) => console.error('Error fetching patient count:', err));
    return () => {
      cancelled = true;
    };
  }, [activeClinicId]);

  // On-demand fetch for patient details needed in dashboard cards
  const [extraPatients, setExtraPatients] = useState<Record<string, Patient>>({});
  const getPatient = useCallback((id?: string) => {
    if (!id) return undefined;
    const fromCache = cachedPatients.find((p) => p.id === id);
    if (fromCache) return fromCache;
    return extraPatients[id];
  }, [cachedPatients, extraPatients]);

  const [quickViewAppt, setQuickViewAppt] = React.useState<typeof todayAppointments[0] | null>(null);

  const totalPatients = cachedPatients.length || patientCount;
  
  const todayAppointments = appointments.filter(a => a.date === localToday);
  const upcomingAppointments = useMemo(() => {
    return appointments
      .filter(a => a.date >= localToday)
      .sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.time.localeCompare(b.time);
      });
  }, [appointments, localToday]);

  const monthlyRevenue = invoices
    .filter(i => new Date(i.date).getMonth() === new Date().getMonth() && i.status === 'Paid')
    .reduce((acc, curr) => acc + curr.finalAmount, 0);
  const pendingPayments = invoices
    .filter(i => i.status === 'Pending')
    .reduce((acc, curr) => acc + curr.finalAmount, 0);

  // Follow-ups due today or overdue
  const today = new Date().toISOString().split('T')[0];
  const pendingFollowUps = useMemo(() => {
    return followUps
      .filter(f => f.status === 'pending' && f.dueDate <= today)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 5);
  }, [followUps, today]);

  const totalPendingFollowUps = followUps.filter(f => f.status === 'pending').length;

  const labOrders = useLabOrdersStore((s) => s.labOrders);
  const inventoryItems = useInventoryStore((s) => s.items);

  const overdueLabOrders = useMemo(() => {
    return labOrders.filter(
      (o) => o.expectedDate < localToday && o.status !== 'received' && o.status !== 'completed'
    );
  }, [labOrders, localToday]);

  const labOrdersDueSoon = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    const tomorrow = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return labOrders.filter(
      (o) => (o.expectedDate === localToday || o.expectedDate === tomorrow) && o.status !== 'received' && o.status !== 'completed'
    );
  }, [labOrders, localToday]);

  const lowStockItems = useMemo(() => {
    return inventoryItems.filter((i) => i.currentStock <= i.minThreshold);
  }, [inventoryItems]);

  const expiringItems = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    const thirtyDaysStr = d.toISOString().split('T')[0];
    return inventoryItems.filter(
      (i) => i.currentStock > 0 && i.earliestExpiryDate && i.earliestExpiryDate <= thirtyDaysStr
    );
  }, [inventoryItems]);

  // On-demand fetch of missing patient names/phones for displayed cards
  useEffect(() => {
    if (!activeClinicId) return;
    const neededIds = new Set<string>();
    upcomingAppointments.slice(0, 5).forEach((a) => a.patientId && neededIds.add(a.patientId));
    pendingFollowUps.slice(0, 5).forEach((f) => f.patientId && neededIds.add(f.patientId));
    if (quickViewAppt?.patientId) neededIds.add(quickViewAppt.patientId);

    const missingIds = Array.from(neededIds).filter(
      (id) => !cachedPatients.some((p) => p.id === id) && !extraPatients[id]
    );

    if (missingIds.length === 0) return;

    let cancelled = false;
    Promise.all(
      missingIds.map((id) => getDoc(doc(db, 'clinics', activeClinicId, 'patients', id)))
    ).then((docs) => {
      if (cancelled) return;
      const newExtras: Record<string, Patient> = {};
      docs.forEach((d) => {
        if (d.exists()) {
          newExtras[d.id] = { ...(d.data() as Patient), id: d.id };
        }
      });
      setExtraPatients((prev) => ({ ...prev, ...newExtras }));
    }).catch((e) => console.error('Error fetching dashboard patient docs:', e));

    return () => {
      cancelled = true;
    };
  }, [activeClinicId, upcomingAppointments, pendingFollowUps, quickViewAppt, cachedPatients, extraPatients]);

  const stats = [
    { title: 'Total Patients', value: totalPatients, icon: Users },
    { title: "Today's Appointments", value: todayAppointments.length, icon: CalendarDays },
    { title: 'Monthly Revenue', value: `₹${monthlyRevenue.toLocaleString()}`, icon: IndianRupee },
    { title: 'Pending Payments', value: `₹${pendingPayments.toLocaleString()}`, icon: Clock },
  ];

  const displayName = user?.fullName || user?.firstName || 'Clinic Owner';

  /* ── WhatsApp Reminder ── */
  const sendWhatsAppReminder = (app: typeof todayAppointments[0]) => {
    const patient = getPatient(app.patientId);
    if (!patient?.phone) return;
    let clinicLabel = activeClinic?.name || 'SmileSync Dental';
    let clinicAddress = activeClinic?.address || '';
    // Fallback: read from localStorage for backward compatibility
    if (!activeClinic?.name) {
      try {
        const saved = localStorage.getItem('smilesync_clinic');
        if (saved) { 
          const d = JSON.parse(saved); 
          if (d.clinicName) clinicLabel = d.clinicName; 
          if (d.clinicAddress) clinicAddress = d.clinicAddress;
        }
      } catch { /* fallback */ }
    }
    const dateObj = new Date(app.date + 'T00:00:00');
    const dateLabel = dateObj.toLocaleDateString('en-IN', { weekday: 'long', month: 'long', day: 'numeric' });
    const [h, m] = app.time.split(':');
    const hour = parseInt(h);
    const timeLabel = `${hour > 12 ? hour - 12 : hour}:${m} ${hour >= 12 ? 'PM' : 'AM'}`;
    
    const customTemplate = activeClinic?.messagingTemplates?.apptConfirm;
    let msg = '';
    
    if (customTemplate) {
      msg = customTemplate
        .replace(/\[Patient Name\]/g, patient.name)
        .replace(/\[Date\]/g, dateLabel)
        .replace(/\[Time\]/g, timeLabel)
        .replace(/\[Treatment\]/g, app.treatmentType || '');
    } else {
      msg = [
        `*APPOINTMENT REMINDER*`,
        `--------------------------`,
        `Hello ${patient.name},`,
        ``,
        `Your dental visit at *${clinicLabel}* is scheduled for:`,
        ``,
        `📅  ${dateLabel}`,
        `⏰  ${timeLabel}`,
        app.treatmentType ? `🦷  ${app.treatmentType}` : '',
        ``,
        `📍 *Location:* ${clinicAddress || 'Our Clinic'}`,
        ``,
        `Please try to arrive 5–10 minutes early. We look forward to seeing you! ✨`,
        `--------------------------`,
        `_Reply to this message if you need to reschedule._`
      ].filter(Boolean).join('\n');
    }

    let phone = patient.phone.replace(/[\s-()]/g, '');
    if (!phone.startsWith('+')) phone = phone.startsWith('91') ? phone : '91' + phone;
    else phone = phone.substring(1);
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const typeLabels: Record<string, { label: string; color: string; bg: string }> = {
    post_treatment: { label: 'Post Treatment', color: '#e11d48', bg: '#fff1f2' },
    routine_checkup: { label: 'Routine Checkup', color: '#d97706', bg: '#fef9c3' },
    missed_appointment: { label: 'Missed Appt', color: '#2563eb', bg: '#eff6ff' },
  };

  return (
    <div className="animate-fade-in pb-10">
      {/* Dashboard Header */}
      <section className="flex flex-wrap justify-between items-start mb-8 gap-4">
        <div>
          <h1 className="headline-lg" style={{ fontSize: '2.2rem', marginBottom: '0.25rem' }}>
            Good morning, {displayName}! 👋
          </h1>
          <p style={{ color: 'var(--on-surface-variant)', fontSize: '1rem' }}>
            Here&apos;s your clinic overview for today
          </p>
        </div>
        <Link href="/appointments" className="btn btn-primary shadow-lg border-2 border-white/20">
          <Plus size={18} strokeWidth={3} /> Book Appointment
        </Link>
      </section>

      {/* ── Operational Attention Banners ── */}
      {(overdueLabOrders.length > 0 || labOrdersDueSoon.length > 0 || lowStockItems.length > 0 || expiringItems.length > 0) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginBottom: '1.75rem' }}>
          {overdueLabOrders.length > 0 && (
            <div style={{
              background: '#fff1f2',
              border: '1px solid #fecdd3',
              borderRadius: '1rem',
              padding: '0.85rem 1.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              boxShadow: '0 2px 6px rgba(225, 29, 72, 0.05)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#ffe4e6', color: '#e11d48', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <FlaskConical size={16} />
                </div>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#9f1239' }}>
                    {overdueLabOrders.length} Dental Lab {overdueLabOrders.length === 1 ? 'Order is' : 'Orders are'} Overdue
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#be123c' }}>
                    Prosthetics for {overdueLabOrders.map(o => o.patientName).slice(0, 2).join(', ')}{overdueLabOrders.length > 2 ? ` and ${overdueLabOrders.length - 2} more` : ''} have passed expected delivery date.
                  </div>
                </div>
              </div>
              <Link
                href="/lab-orders"
                className="btn btn-sm"
                style={{ background: '#e11d48', color: '#ffffff', fontWeight: 800, borderRadius: '0.75rem', padding: '0.45rem 1rem', textDecoration: 'none', whiteSpace: 'nowrap' }}
              >
                View Pipeline ➔
              </Link>
            </div>
          )}

          {/* Due Soon Lab Banner */}
          {labOrdersDueSoon.length > 0 && (
            <div style={{
              background: '#f0f9ff',
              border: '1px solid #bae6fd',
              borderRadius: '1rem',
              padding: '0.85rem 1.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              boxShadow: '0 2px 6px rgba(2, 132, 199, 0.05)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#e0f2fe', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Clock size={16} />
                </div>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#0369a1' }}>
                    {labOrdersDueSoon.length} Lab {labOrdersDueSoon.length === 1 ? 'Order' : 'Orders'} Expected Today or Tomorrow
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#0284c7' }}>
                    Prosthetics from {labOrdersDueSoon.map(o => o.labName).slice(0, 2).join(', ')} scheduled for clinic delivery.
                  </div>
                </div>
              </div>
              <Link
                href="/lab-orders"
                className="btn btn-sm"
                style={{ background: '#0284c7', color: '#ffffff', fontWeight: 800, borderRadius: '0.75rem', padding: '0.45rem 1rem', textDecoration: 'none', whiteSpace: 'nowrap' }}
              >
                Track Orders ➔
              </Link>
            </div>
          )}

          {(lowStockItems.length > 0 || expiringItems.length > 0) && (
            <div style={{
              background: '#fffbeb',
              border: '1px solid #fde68a',
              borderRadius: '1rem',
              padding: '0.85rem 1.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              boxShadow: '0 2px 6px rgba(217, 119, 6, 0.05)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#fef3c7', color: '#d97706', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Boxes size={16} />
                </div>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#92400e' }}>
                    {lowStockItems.length > 0 ? `${lowStockItems.length} Dental Consumable(s) Low or Out of Stock` : ''}
                    {lowStockItems.length > 0 && expiringItems.length > 0 ? ' • ' : ''}
                    {expiringItems.length > 0 ? `${expiringItems.length} Batch(es) Near Expiry (<30d)` : ''}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#b45309' }}>
                    {lowStockItems.length > 0
                      ? `${lowStockItems.map(i => i.name).slice(0, 2).join(', ')}${lowStockItems.length > 2 ? ` and ${lowStockItems.length - 2} more` : ''} below safety threshold.`
                      : `${expiringItems.map(i => i.name).slice(0, 2).join(', ')}${expiringItems.length > 2 ? ` and ${expiringItems.length - 2} more` : ''} prioritized for FEFO consumption.`}
                  </div>
                </div>
              </div>
              <Link
                href="/inventory"
                className="btn btn-sm"
                style={{ background: '#d97706', color: '#ffffff', fontWeight: 800, borderRadius: '0.75rem', padding: '0.45rem 1rem', textDecoration: 'none', whiteSpace: 'nowrap' }}
              >
                Review Stock ➔
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Metric Grid */}
      <div className="grid grid-4 gap-6 mb-12">
        {stats.map((stat, i) => (
          <div key={i} className="stat-card">
            <div className="stat-icon shadow-md">
              <stat.icon size={24} strokeWidth={2.5} />
            </div>
            <div className="stat-content">
              <p className="stat-label">{stat.title}</p>
              <h3 className="stat-value">{stat.value}</h3>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-2 gap-8">
        {/* Upcoming Appointments */}
        <div className="card shadow-md">
          <header className="flex justify-between items-center mb-6">
            <div className="flex items-center gap-2">
              <CalendarDays size={20} className="text-primary" />
              <h2 className="card-title mb-0">Upcoming Appointments</h2>
            </div>
            {upcomingAppointments.filter(a => a.status === 'Scheduled').length > 0 && (
              <button
                className="btn btn-sm btn-whatsapp"
                onClick={() => {
                  const scheduled = upcomingAppointments.slice(0, 5).filter(a => a.status === 'Scheduled');
                  if (confirm(`Send WhatsApp reminders to ${scheduled.length} patient(s)?`)) {
                    scheduled.forEach((a, i) => setTimeout(() => sendWhatsAppReminder(a), i * 800));
                  }
                }}
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 0.8rem' }}
                title="Send WhatsApp reminders to all scheduled patients"
              >
                <MessageCircle size={14} strokeWidth={2.5} /> Remind All
              </button>
            )}
          </header>

          <div className="flex flex-col gap-3">
            {upcomingAppointments.length === 0 ? (
              <div className="empty-state p-8 text-center text-on-surface-variant opacity-60 bg-surface-container-low rounded-xl">
                No upcoming appointments.
              </div>
            ) : (
              upcomingAppointments.slice(0, 5).map(app => {
                const patient = getPatient(app.patientId);
                const pendingLab = getPendingLabOrderForAppointment(app, labOrders);
                return (
                  <div key={app.id} className="schedule-item hover-scale cursor-pointer" onClick={() => setQuickViewAppt(app)} style={{ cursor: 'pointer', position: 'relative' }}>
                    <div className="flex gap-4 items-center">
                      <div className="schedule-time">{app.time}</div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                          {patient?.name || 'Unknown'}
                          {pendingLab && (
                            <span style={{
                              fontSize: '0.65rem',
                              fontWeight: 800,
                              padding: '0.1rem 0.45rem',
                              borderRadius: '0.4rem',
                              background: '#fff1f2',
                              color: '#e11d48',
                              border: '1px solid #fecdd3',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.2rem'
                            }} title={`Lab Order ${pendingLab.labOrderNumber} from ${pendingLab.labName} not marked received (Expected: ${pendingLab.expectedDate})`}>
                              ⚠️ Lab Pending (#{pendingLab.toothNumber})
                            </span>
                          )}
                          {app.source === 'online_booking' && (
                            <span style={{
                              fontSize: '0.65rem',
                              fontWeight: 700,
                              padding: '0.1rem 0.45rem',
                              borderRadius: '0.4rem',
                              background: '#e0f2fe',
                              color: '#0369a1',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.2rem',
                            }}>
                              <Globe size={10} /> Online
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--on-surface-variant)' }}>{app.treatmentType}</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      {app.status === 'Scheduled' && patient?.phone && (
                        <button
                          className="btn btn-icon btn-sm btn-whatsapp-glass"
                          onClick={() => sendWhatsAppReminder(app)}
                          title="Send WhatsApp Reminder"
                          style={{ padding: '0.35rem', borderRadius: '8px' }}
                        >
                          <Send size={14} strokeWidth={2.5} />
                        </button>
                      )}
                      <span className={`badge badge-${app.status === 'Completed' ? 'success' : 'primary'}`}>
                        {app.status}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Follow-ups Due Today */}
        <div className="card shadow-md">
          <header className="flex justify-between items-center mb-6">
            <div className="flex items-center gap-2">
              <Bell size={20} className="text-primary" />
              <h2 className="card-title mb-0">Follow-ups Due</h2>
            </div>
            {totalPendingFollowUps > 0 && (
              <Link href="/follow-ups" className="btn btn-sm" style={{ background: '#f0f9ff', color: 'var(--primary)', fontWeight: 700 }}>
                View All ({totalPendingFollowUps})
              </Link>
            )}
          </header>

          <div className="flex flex-col gap-3">
            {pendingFollowUps.length === 0 ? (
              <div className="empty-state p-8 text-center text-on-surface-variant opacity-60 bg-surface-container-low rounded-xl">
                System clear. No pending follow-ups.
              </div>
            ) : (
              pendingFollowUps.map((fu) => {
                const patient = getPatient(fu.patientId);
                const tl = typeLabels[fu.type] || { label: fu.type, color: '#6b7280', bg: '#f3f4f6' };
                const isOverdue = fu.dueDate < today;
                return (
                  <div key={fu.id} className="schedule-item" style={{ borderLeft: isOverdue ? '3px solid #e11d48' : undefined }}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{patient?.name || 'Unknown'}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--on-surface-variant)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        {fu.treatmentType || 'General'}
                        <span style={{
                          background: tl.bg,
                          color: tl.color,
                          padding: '0.1rem 0.5rem',
                          borderRadius: '9999px',
                          fontSize: '0.65rem',
                          fontWeight: 700,
                        }}>
                          {tl.label}
                        </span>
                      </div>
                    </div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 600, color: isOverdue ? '#e11d48' : 'var(--on-surface-variant)' }}>
                      {new Date(fu.dueDate + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      {isOverdue && <span style={{ marginLeft: '0.35rem', fontWeight: 800 }}>⚠️</span>}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Quick View Modal */}
      {quickViewAppt && (
        <div className="modal-overlay" onClick={() => setQuickViewAppt(null)} style={{ zIndex: 100, backdropFilter: 'blur(8px)', background: 'rgba(15, 23, 42, 0.4)' }}>
          <div className="modal-content animate-fade-in" onClick={e => e.stopPropagation()} style={{ 
            width: '100%', maxWidth: '420px', 
            padding: '0', 
            borderRadius: '1.5rem', 
            background: 'var(--surface, #ffffff)',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.05)',
            overflow: 'hidden'
          }}>
            {/* Header Banner */}
            <div style={{
              background: 'var(--primary, #0ea5e9)',
              padding: '2rem 1.5rem 1.5rem',
              color: 'white',
              position: 'relative'
            }}>
              <button onClick={() => setQuickViewAppt(null)} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'rgba(255,255,255,0.2)', border: 'none', padding: '0.4rem', borderRadius: '50%', cursor: 'pointer', color: 'white', backdropFilter: 'blur(4px)', transition: 'background 0.2s' }} onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.3)'} onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.2)'}>
                <X size={16} strokeWidth={3} />
              </button>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{ width: '52px', height: '52px', borderRadius: '1.25rem', background: 'rgba(255,255,255,0.95)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
                  <Users size={26} strokeWidth={2.5} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, letterSpacing: '-0.02em', textShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
                    {getPatient(quickViewAppt.patientId)?.name || 'Unknown Patient'}
                  </h3>
                  <div style={{ fontSize: '0.85rem', opacity: 0.9, display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.35rem', fontWeight: 600 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}><CalendarDays size={14} /> {new Date(quickViewAppt.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
                    <span style={{ opacity: 0.5 }}>•</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}><Clock size={14} /> {quickViewAppt.time}</div>
                  </div>
                </div>
              </div>
            </div>
            
            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {/* Pending Lab Order Alert in Quick View */}
              {(() => {
                const pendingLab = getPendingLabOrderForAppointment(quickViewAppt, labOrders);
                if (!pendingLab) return null;
                return (
                  <div style={{
                    background: '#fff1f2',
                    border: '1px solid #fecdd3',
                    borderRadius: '0.85rem',
                    padding: '0.75rem 1rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.6rem'
                  }}>
                    <AlertTriangle size={18} color="#e11d48" style={{ flexShrink: 0 }} />
                    <div style={{ fontSize: '0.8rem', color: '#9f1239', lineHeight: 1.4 }}>
                      <strong>⚠️ Pending Lab Order:</strong> {pendingLab.prostheticType} (Tooth #{pendingLab.toothNumber}) from <strong>{pendingLab.labName}</strong> is not marked received yet. (Expected: {pendingLab.expectedDate}).
                    </div>
                  </div>
                );
              })()}

              {/* Treatment Type */}
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                <div style={{ padding: '0.6rem', background: 'var(--surface-container-low, #f1f5f9)', borderRadius: '0.85rem', color: 'var(--primary)' }}>
                  <Plus size={22} strokeWidth={2.5} />
                </div>
                <div>
                  <span style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--on-surface-variant)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Chief Complaint / Treatment</span>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--on-surface)', marginTop: '0.15rem' }}>{quickViewAppt.treatmentType || 'General Consultation'}</div>
                </div>
              </div>

              {(quickViewAppt.treatments?.length > 0 || quickViewAppt.notes) && (
                <>
                  <hr style={{ border: 'none', borderTop: '1px dashed var(--outline-variant, #e2e8f0)', margin: '0' }} />
                  <div>
                    <span style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--on-surface-variant)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem', display: 'block' }}>Clinical Details</span>
                    
                    {quickViewAppt.notes && (
                      <div style={{ background: 'var(--surface-container-lowest, #f8fafc)', padding: '1rem', borderRadius: '1rem', fontSize: '0.9rem', color: 'var(--on-surface)', lineHeight: 1.5, border: '1px solid var(--outline-variant, #f1f5f9)', marginBottom: '1rem', whiteSpace: 'pre-line' }}>
                        {quickViewAppt.notes}
                      </div>
                    )}
                    
                    {quickViewAppt.treatments?.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {quickViewAppt.treatments.map((t, idx) => (
                          <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 1rem', background: 'var(--surface-container-lowest, #f8fafc)', borderRadius: '0.75rem', border: '1px solid var(--outline-variant, #f1f5f9)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '28px', height: '28px', borderRadius: '8px', background: 'var(--surface-container-high, #e2e8f0)', fontSize: '0.75rem', fontWeight: 800, color: 'var(--on-surface)' }}>{t.toothNumber}</span>
                              <span style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--on-surface)' }}>Tooth Procedure</span>
                            </div>
                            <span style={{ fontWeight: 800, color: 'var(--on-surface)', fontSize: '1rem' }}>₹{(t.cost || 0).toLocaleString()}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--surface-container-low, #f1f5f9)', padding: '1.25rem', borderRadius: '1.25rem', marginTop: '0.5rem' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--on-surface-variant)', letterSpacing: '0.05em' }}>ESTIMATED TOTAL</span>
                <span style={{ fontSize: '1.5rem', fontWeight: 900, color: 'var(--primary)' }}>
                  ₹{((quickViewAppt.treatments?.reduce((acc, t) => acc + (t.cost || 0), 0)) || invoices.find(i => i.appointmentId === quickViewAppt.id)?.finalAmount || 0).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
