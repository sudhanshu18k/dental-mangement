'use client';

import React, { useState, useMemo } from 'react';
import { usePatientsStore, useAppointmentsStore, useInvoicesStore, useClinicStore } from '@/store';
import { useSyncPatients, useSyncAppointments, useSyncInvoices } from '@/hooks/data';
import { CalendarDays, Clock, FileText, Plus } from 'lucide-react';
import { Appointment, Treatment, RxItem } from '@/types';

import { toDateStr } from './utils/appointmentHelpers';
import { sendWhatsAppReminder } from './utils/appointmentHelpers';

import { AppointmentCalendarView } from './components/AppointmentCalendarView';
import { AppointmentDailyView } from './components/AppointmentDailyView';
import { AppointmentHistoryView } from './components/AppointmentHistoryView';
import { AppointmentFormModal } from './components/AppointmentFormModal';
import { TreatmentModal } from './components/TreatmentModal';
import { PrescriptionModal } from './components/PrescriptionModal';
import { PrescriptionPdfModal } from './components/PrescriptionPdfModal';
import { QuickViewAppointmentModal } from './components/QuickViewAppointmentModal';

export default function AppointmentsPage() {
  const activeClinic = useClinicStore((s) => s.activeClinic);
  const activeClinicId = useClinicStore((s) => s.activeClinicId);

  /* ── Scoped Real-time Data Sync ── */
  const sixtyDaysAgoStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 60);
    return d.toISOString().split('T')[0];
  }, []);
  const ninetyDaysAgoStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 90);
    return d.toISOString().split('T')[0];
  }, []);

  useSyncPatients(activeClinicId);
  useSyncAppointments(activeClinicId, { startDate: sixtyDaysAgoStr });
  useSyncInvoices(activeClinicId, { startDate: ninetyDaysAgoStr });

  const patients = usePatientsStore((s) => s.patients);
  const appointments = useAppointmentsStore((s) => s.appointments);
  const invoices = useInvoicesStore((s) => s.invoices);

  const addPatient = usePatientsStore((s) => s.addPatient);
  const addAppointment = useAppointmentsStore((s) => s.addAppointment);
  const updateAppointment = useAppointmentsStore((s) => s.updateAppointment);
  const deleteAppointment = useAppointmentsStore((s) => s.deleteAppointment);
  const generateFollowUpsForAppointment = useAppointmentsStore((s) => s.generateFollowUpsForAppointment);
  const updateInvoice = useInvoicesStore((s) => s.updateInvoice);

  /* ── Calendar Navigation State ── */
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(toDateStr(now.getFullYear(), now.getMonth(), now.getDate()));
  const [viewMode, setViewMode] = useState<'calendar' | 'history' | 'daily'>('calendar');

  /* ── Modal State ── */
  const [apptModal, setApptModal] = useState<'add' | 'edit' | null>(null);
  const [editingAppt, setEditingAppt] = useState<(Partial<Appointment> & { tempFollowUpDate?: string }) | null>(null);
  const [treatmentModal, setTreatmentModal] = useState<string | null>(null);
  const [prescriptionModal, setPrescriptionModal] = useState<string | null>(null);
  const [downloadPrescriptionAppt, setDownloadPrescriptionAppt] = useState<Appointment | null>(null);
  const [quickViewAppt, setQuickViewAppt] = useState<Appointment | null>(null);

  /* ── Calendar Grid Computation ── */
  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells: { day: number; month: number; year: number; isCurrentMonth: boolean }[] = [];

    // Previous month trailing days
    for (let i = firstDay - 1; i >= 0; i--) {
      const pm = viewMonth === 0 ? 11 : viewMonth - 1;
      const py = viewMonth === 0 ? viewYear - 1 : viewYear;
      cells.push({ day: daysInPrevMonth - i, month: pm, year: py, isCurrentMonth: false });
    }
    // Current month
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, month: viewMonth, year: viewYear, isCurrentMonth: true });
    }
    // Next month leading days (fill to 42 = 6 rows)
    const remaining = 42 - cells.length;
    for (let d = 1; d <= remaining; d++) {
      const nm = viewMonth === 11 ? 0 : viewMonth + 1;
      const ny = viewMonth === 11 ? viewYear + 1 : viewYear;
      cells.push({ day: d, month: nm, year: ny, isCurrentMonth: false });
    }

    return cells;
  }, [viewYear, viewMonth]);

  /* ── Map dates → appointment counts for dots ── */
  const apptsByDate = useMemo(() => {
    const map: Record<string, Appointment[]> = {};
    appointments.forEach((a) => {
      if (!map[a.date]) map[a.date] = [];
      map[a.date].push(a);
    });
    return map;
  }, [appointments]);

  /* ── Selected day appointments ── */
  const dayAppointments = useMemo(() => {
    return (apptsByDate[selectedDate] || []).sort((a, b) => a.time.localeCompare(b.time));
  }, [apptsByDate, selectedDate]);

  /* ── Calendar Navigation Handlers ── */
  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const t = new Date();
    setViewYear(t.getFullYear());
    setViewMonth(t.getMonth());
    setSelectedDate(toDateStr(t.getFullYear(), t.getMonth(), t.getDate()));
  };

  /* ── Modal Triggers ── */
  const openAdd = (date?: string) => {
    setEditingAppt({ status: 'Scheduled', treatments: [], date: date || selectedDate });
    setApptModal('add');
  };

  const openEdit = (a: Appointment) => {
    setEditingAppt({
      ...a,
      tempFollowUpDate: a.followUpDate || (a.treatments && a.treatments.length > 0 ? a.treatments[0].followUpDate : ''),
    });
    setApptModal('edit');
  };

  const closeAppt = () => {
    setApptModal(null);
    setEditingAppt(null);
  };

  /* ── Auto-generate follow-ups on status change ── */
  const handleStatusChange = (appt: Appointment, newStatus: Appointment['status']) => {
    updateAppointment(appt.id, { status: newStatus });
    const updatedAppt = { ...appt, status: newStatus };
    if (newStatus === 'Completed' || newStatus === 'Cancelled') {
      generateFollowUpsForAppointment(updatedAppt);
    }
  };

  /* ── Save Appointment (Add / Edit) with Invoice Synced Cost Recalculation ── */
  const handleSaveAppt = (apptData: Appointment, isEdit: boolean) => {
    if (isEdit && apptData.id) {
      const newTotalCost = (apptData.treatments || []).reduce((sum, t) => sum + (t.cost || 0), 0);
      const existingInvoice = invoices.find((inv) => inv.appointmentId === apptData.id);

      if (existingInvoice) {
        const isPaid = existingInvoice.status === 'Paid' || existingInvoice.status === 'Partially Paid';
        const msg = isPaid
          ? `This appointment has a ${existingInvoice.status} invoice. Updating treatment costs will modify the invoice total. Continue?`
          : 'This appointment already has an invoice. Updating treatment costs will automatically update the invoice total. Continue?';

        const proceed = window.confirm(msg);
        if (!proceed) return;

        const finalAmount = newTotalCost - (existingInvoice.discount || 0) + (existingInvoice.tax || 0);
        updateInvoice(existingInvoice.id, {
          treatmentCost: newTotalCost,
          finalAmount: finalAmount > 0 ? finalAmount : 0,
        });
      }

      updateAppointment(apptData.id, apptData);
    } else {
      addAppointment(apptData);
    }
    closeAppt();
  };

  /* ── Delete Appointment Handler ── */
  const handleDeleteAppt = (id: string) => {
    if (window.confirm('Are you sure you want to delete this appointment?')) {
      deleteAppointment(id);
    }
  };

  /* ── Save Treatment Handler ── */
  const handleSaveTreatment = (apptId: string, treatmentData: Partial<Treatment>) => {
    const appt = appointments.find((a) => a.id === apptId);
    if (appt) {
      const t: Treatment = {
        ...treatmentData,
        id: 't' + Date.now(),
        cost: Number(treatmentData.cost || 0),
      } as Treatment;
      updateAppointment(apptId, { treatments: [...appt.treatments, t] });
    }
    setTreatmentModal(null);
  };

  /* ── Save Prescription Handler ── */
  const handleSavePrescription = (
    apptId: string,
    data: { prescription: RxItem[]; notes: string; diagnosis: string }
  ) => {
    updateAppointment(apptId, data);
    setPrescriptionModal(null);
  };

  /* ── WhatsApp Reminders Handler ── */
  const sendAllReminders = () => {
    const scheduled = dayAppointments.filter((a) => a.status === 'Scheduled');
    if (scheduled.length === 0) {
      alert('No scheduled appointments to remind for this day.');
      return;
    }
    if (!window.confirm(`Send WhatsApp reminders to ${scheduled.length} patient${scheduled.length > 1 ? 's' : ''}?`)) {
      return;
    }
    scheduled.forEach((a, i) => {
      const patient = patients.find((p) => p.id === a.patientId);
      setTimeout(() => sendWhatsAppReminder(a, patient, activeClinic), i * 800);
    });
  };

  return (
    <div>
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Appointments</h1>
          <p className="page-subtitle">{appointments.length} total appointments</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          {/* View Mode Switcher */}
          <div
            style={{
              display: 'flex',
              background: 'var(--surface-container-low, #f1f5f9)',
              borderRadius: '0.75rem',
              padding: '0.25rem',
              border: '1px solid var(--outline-variant, rgba(0,0,0,0.06))',
            }}
          >
            {[
              { key: 'calendar' as const, icon: <CalendarDays size={15} />, label: 'Month' },
              { key: 'daily' as const, icon: <Clock size={15} />, label: 'Day' },
              { key: 'history' as const, icon: <FileText size={15} />, label: 'History' },
            ].map((v) => (
              <button
                key={v.key}
                onClick={() => setViewMode(v.key)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.45rem 0.85rem',
                  borderRadius: '0.55rem',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  background: viewMode === v.key ? 'white' : 'transparent',
                  color: viewMode === v.key ? 'var(--primary, #0ea5e9)' : 'var(--on-surface-variant, #64748b)',
                  boxShadow: viewMode === v.key ? '0 2px 8px rgba(0,0,0,0.06)' : 'none',
                  transition: 'all 0.2s',
                }}
              >
                {v.icon} {v.label}
              </button>
            ))}
          </div>
          <button className="btn btn-primary" onClick={() => openAdd()}>
            <Plus size={18} /> New Appointment
          </button>
        </div>
      </div>

      {/* Main View Mode Content */}
      {viewMode === 'calendar' && (
        <AppointmentCalendarView
          viewYear={viewYear}
          viewMonth={viewMonth}
          selectedDate={selectedDate}
          calendarDays={calendarDays}
          apptsByDate={apptsByDate}
          dayAppointments={dayAppointments}
          patients={patients}
          invoices={invoices}
          onPrevMonth={prevMonth}
          onNextMonth={nextMonth}
          onGoToday={goToday}
          onSelectDate={setSelectedDate}
          onOpenAdd={openAdd}
          onOpenEdit={openEdit}
          onOpenPrescription={(appt) => setPrescriptionModal(appt.id)}
          onQuickView={(appt) => setQuickViewAppt(appt)}
          onStatusChange={handleStatusChange}
          onDelete={handleDeleteAppt}
          onSendAllReminders={sendAllReminders}
        />
      )}

      {viewMode === 'daily' && (
        <AppointmentDailyView
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          appointments={appointments}
          patients={patients}
          invoices={invoices}
          activeClinic={activeClinic}
          onStatusChange={handleStatusChange}
          onOpenAdd={openAdd}
          onOpenEdit={openEdit}
          onQuickView={(appt) => setQuickViewAppt(appt)}
          onDelete={handleDeleteAppt}
        />
      )}

      {viewMode === 'history' && (
        <AppointmentHistoryView
          appointments={appointments}
          patients={patients}
          invoices={invoices}
          onStatusChange={handleStatusChange}
          onOpenPrescription={(appt) => setPrescriptionModal(appt.id)}
          onQuickView={(appt) => setQuickViewAppt(appt)}
          onEdit={openEdit}
          onDelete={handleDeleteAppt}
        />
      )}

      {/* Appointment Create/Edit Modal */}
      <AppointmentFormModal
        isOpen={apptModal !== null}
        mode={apptModal}
        initialAppointment={editingAppt || undefined}
        patients={patients}
        invoices={invoices}
        onClose={closeAppt}
        onSave={handleSaveAppt}
        onAddPatient={addPatient}
      />

      {/* Quick Treatment Modal */}
      <TreatmentModal
        appointmentId={treatmentModal}
        appointments={appointments}
        onClose={() => setTreatmentModal(null)}
        onSave={handleSaveTreatment}
      />

      {/* Clinical Prescription Modal */}
      <PrescriptionModal
        appointmentId={prescriptionModal}
        appointments={appointments}
        onClose={() => setPrescriptionModal(null)}
        onSave={handleSavePrescription}
        onPrint={(appt) => setDownloadPrescriptionAppt(appt)}
      />

      {/* Prescription PDF Options Modal */}
      <PrescriptionPdfModal
        appointment={downloadPrescriptionAppt}
        patient={patients.find((p) => p.id === downloadPrescriptionAppt?.patientId)}
        activeClinic={activeClinic}
        onClose={() => setDownloadPrescriptionAppt(null)}
      />

      {/* Quick View Appointment Modal */}
      <QuickViewAppointmentModal
        appointment={quickViewAppt}
        patient={patients.find((p) => p.id === quickViewAppt?.patientId)}
        onClose={() => setQuickViewAppt(null)}
        onEdit={(appt) => {
          setQuickViewAppt(null);
          openEdit(appt);
        }}
      />
    </div>
  );
}
