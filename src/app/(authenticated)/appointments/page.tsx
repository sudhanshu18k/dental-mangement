'use client';

import React, { useState, useMemo } from 'react';
import { usePatientsStore, useAppointmentsStore, useInvoicesStore, useClinicStore } from '@/store';
import { CalendarDays, Plus, Edit2, Trash2, X, Stethoscope, ChevronLeft, ChevronRight, Clock, MessageCircle, Search, ChevronDown, UserPlus, FileText, Printer, Link as LinkIcon, Globe, AlertTriangle, Eye } from 'lucide-react';
import dynamic from 'next/dynamic';
import { Appointment, Treatment, RxItem } from '@/types';

const ToothSelector = dynamic(() => import('@/components/ToothSelector'), {
  loading: () => <div className="p-4 text-center text-sm text-slate-400">Loading tooth selector...</div>,
  ssr: false,
});

/* Temp fields for the initial treatment when creating */
interface ModalState extends Partial<Appointment> {
  tempTeeth?: string[];
  tempCost?: number;
  tempFollowUpDate?: string;
  tempQrCode?: string;
  tempQrCodes?: string[];
}

/* ─── helpers ─── */
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function pad(n: number) { return n.toString().padStart(2, '0'); }
function toDateStr(y: number, m: number, d: number) { return `${y}-${pad(m + 1)}-${pad(d)}`; }
function isToday(y: number, m: number, d: number) {
  const t = new Date();
  return t.getFullYear() === y && t.getMonth() === m && t.getDate() === d;
}

export default function AppointmentsPage() {
  const patients = usePatientsStore((s) => s.patients);
  const appointments = useAppointmentsStore((s) => s.appointments);
  const invoices = useInvoicesStore((s) => s.invoices);
  const activeClinic = useClinicStore((s) => s.activeClinic);
  const addPatient = usePatientsStore((s) => s.addPatient);
  const addAppointment = useAppointmentsStore((s) => s.addAppointment);
  const updateAppointment = useAppointmentsStore((s) => s.updateAppointment);
  const deleteAppointment = useAppointmentsStore((s) => s.deleteAppointment);
  const generateFollowUpsForAppointment = useAppointmentsStore((s) => s.generateFollowUpsForAppointment);
  const updateInvoice = useInvoicesStore((s) => s.updateInvoice);

  const getPatientBalance = (patientId: string) => {
    const patientInvoices = invoices.filter(i => i.patientId === patientId);
    return patientInvoices.reduce((sum, inv) => {
      const due = inv.status === 'Paid' 
        ? 0 
        : inv.status === 'Pending' 
          ? inv.finalAmount 
          : Math.max(0, inv.finalAmount - (inv.amountPaid || 0));
      return sum + due;
    }, 0);
  };

  /* ── Auto-generate follow-ups on status change ── */
  const handleStatusChange = (appt: Appointment, newStatus: Appointment['status']) => {
    updateAppointment(appt.id, { status: newStatus });
    const updatedAppt = { ...appt, status: newStatus };
    if (newStatus === 'Completed' || newStatus === 'Cancelled') {
      generateFollowUpsForAppointment(updatedAppt);
    }
  };

  /* ── Smart Follow-Up Date Suggestion ── */
  const SMART_INTERVALS: Record<string, { daysAfter: number; label: string }> = {
    'root canal':     { daysAfter: 7,   label: '7 days (healing check)' },
    'extraction':     { daysAfter: 1,   label: '1 day (post-op check)' },
    'wisdom tooth':   { daysAfter: 2,   label: '2 days (post-extraction)' },
    'surgery':        { daysAfter: 1,   label: '1 day (post-surgery)' },
    'gum surgery':    { daysAfter: 7,   label: '7 days (healing check)' },
    'implant':        { daysAfter: 7,   label: '7 days (implant check)' },
    'filling':        { daysAfter: 14,  label: '2 weeks (sensitivity check)' },
    'crown':          { daysAfter: 7,   label: '7 days (fit check)' },
    'bridge':         { daysAfter: 7,   label: '7 days (fit check)' },
    'veneer':         { daysAfter: 7,   label: '7 days (veneer check)' },
    'denture':        { daysAfter: 3,   label: '3 days (adjustment)' },
    'inlay':          { daysAfter: 14,  label: '2 weeks (check)' },
    'braces':         { daysAfter: 30,  label: '30 days (monthly adjustment)' },
    'aligner':        { daysAfter: 14,  label: '14 days (progress check)' },
    'retainer':       { daysAfter: 90,  label: '3 months (retainer check)' },
    'cleaning':       { daysAfter: 180, label: '6 months (routine recall)' },
    'scaling':        { daysAfter: 180, label: '6 months (routine recall)' },
    'polishing':      { daysAfter: 180, label: '6 months (routine recall)' },
    'deep cleaning':  { daysAfter: 30,  label: '1 month (re-evaluation)' },
    'whitening':      { daysAfter: 180, label: '6 months (touch-up)' },
    'bonding':        { daysAfter: 14,  label: '2 weeks (check)' },
    'fluoride':       { daysAfter: 180, label: '6 months (next application)' },
    'sealant':        { daysAfter: 180, label: '6 months (check)' },
    'consultation':   { daysAfter: 7,   label: '7 days (follow-up visit)' },
    'checkup':        { daysAfter: 180, label: '6 months (next checkup)' },
    'x-ray':          { daysAfter: 0,   label: '' },
  };

  const getSmartFollowUpDate = (treatmentType: string, baseDate: string): { date: string; label: string } | null => {
    const lower = treatmentType.toLowerCase().trim();
    let match = SMART_INTERVALS[lower];
    if (!match) {
      // Partial match
      for (const [key, val] of Object.entries(SMART_INTERVALS)) {
        if (lower.includes(key) || key.includes(lower)) { match = val; break; }
      }
    }
    if (!match || match.daysAfter === 0) return null;

    const base = new Date(baseDate + 'T00:00:00');
    base.setDate(base.getDate() + match.daysAfter);
    return { date: base.toISOString().split('T')[0], label: match.label };
  };

  /* ── Calendar state ── */
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(toDateStr(now.getFullYear(), now.getMonth(), now.getDate()));
  const [viewMode, setViewMode] = useState<'calendar' | 'history' | 'daily'>('calendar');

  /* ── Modal state ── */
  const [apptModal, setApptModal] = useState<'add' | 'edit' | null>(null);
  const [current, setCurrent] = useState<ModalState>({});
  const [treatmentModal, setTreatmentModal] = useState<string | null>(null);
  const [newTreatment, setNewTreatment] = useState<Partial<Treatment>>({});
  const [quickViewAppt, setQuickViewAppt] = useState<Appointment | null>(null);

  /* ── Patient search combobox state ── */
  const [patientSearch, setPatientSearch] = useState('');
  const [patientDropdownOpen, setPatientDropdownOpen] = useState(false);

  /* ── Full "Add New Patient" Modal state ── */
  const [showAddPatientModal, setShowAddPatientModal] = useState(false);
  const [newPatientForm, setNewPatientForm] = useState<Partial<import('@/types').Patient>>({
    name: '', phone: '', email: '', dob: '', gender: '', address: '', medicalHistory: '', allergies: '', bloodGroup: ''
  });

  /* ── Prescription State ── */
  const [prescriptionModal, setPrescriptionModal] = useState<string | null>(null);
  const [rxItems, setRxItems] = useState<RxItem[]>([]);
  const [rxNotes, setRxNotes] = useState('');
  const [rxDiagnosis, setRxDiagnosis] = useState('');

  /* ── PDF Download Modal state ── */
  const [downloadPrescriptionAppt, setDownloadPrescriptionAppt] = useState<Appointment | null>(null);
  const [pdfTheme, setPdfTheme] = useState<'blue' | 'green' | 'monochrome' | 'purple' | 'rose' | 'teal'>('blue');
  const [pdfWatermark, setPdfWatermark] = useState(true);

  const filteredPatients = useMemo(() => {
    if (!patientSearch.trim()) return patients;
    const q = patientSearch.toLowerCase();
    return patients.filter(p =>
      (p.name || '').toLowerCase().includes(q) ||
      (p.phone || '').toLowerCase().includes(q)
    );
  }, [patients, patientSearch]);

  /* ── Calendar grid ── */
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
    appointments.forEach(a => {
      if (!map[a.date]) map[a.date] = [];
      map[a.date].push(a);
    });
    return map;
  }, [appointments]);

  /* ── Selected day appointments ── */
  const dayAppointments = useMemo(() => {
    return (apptsByDate[selectedDate] || []).sort((a, b) => a.time.localeCompare(b.time));
  }, [apptsByDate, selectedDate]);

  /* ── Nav ── */
  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
    else setViewMonth(m => m + 1);
  };
  const goToday = () => {
    const t = new Date();
    setViewYear(t.getFullYear()); setViewMonth(t.getMonth());
    setSelectedDate(toDateStr(t.getFullYear(), t.getMonth(), t.getDate()));
  };

  const openAdd = (date?: string) => {
    setCurrent({ status: 'Scheduled', treatments: [], date: date || selectedDate });
    setPatientSearch('');
    setPatientDropdownOpen(false);
    setApptModal('add');
  };
  const openEdit = (a: Appointment) => {
    setCurrent({
      ...a,
      tempFollowUpDate: a.followUpDate || (a.treatments && a.treatments.length > 0 ? a.treatments[0].followUpDate : '')
    });
    const p = patients.find(p => p.id === a.patientId);
    setPatientSearch(p ? `${p.name} (${p.phone})` : '');
    setPatientDropdownOpen(false);
    setApptModal('edit');
  };
  const closeAppt = () => { setApptModal(null); setCurrent({}); setPatientSearch(''); setPatientDropdownOpen(false); };

  const openAddPatientModal = () => {
    setNewPatientForm({
      name: patientSearch.trim(), phone: '', email: '', dob: '', gender: '', address: '', medicalHistory: '', allergies: '', bloodGroup: ''
    });
    setPatientDropdownOpen(false);
    setShowAddPatientModal(true);
  };

  const handleAddNewPatient = (e: React.FormEvent) => {
    e.preventDefault();
    const name = (newPatientForm.name || '').trim();
    if (!name) return;
    const newId = 'p' + Date.now() + Math.random().toString(36).slice(2, 6);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const newPatient: any = {
      id: newId,
      name,
      phone: (newPatientForm.phone || '').trim(),
      email: (newPatientForm.email || '').trim(),
      dob: newPatientForm.dob || '',
      address: (newPatientForm.address || '').trim(),
      gender: newPatientForm.gender || 'Other',
      medicalHistory: (newPatientForm.medicalHistory || '').trim(),
      allergies: (newPatientForm.allergies || '').trim(),
      bloodGroup: newPatientForm.bloodGroup || '',
      age: '',
      createdAt: new Date().toISOString()
    };
    addPatient(newPatient);
    setCurrent({ ...current, patientId: newId });
    setPatientSearch(`${newPatient.name} (${newPatient.phone || 'New'})`);
    setPatientDropdownOpen(false);
    setShowAddPatientModal(false);
    setNewPatientForm({ name: '', phone: '', email: '', dob: '', gender: '', address: '', medicalHistory: '', allergies: '', bloodGroup: '' });
  };

  const openPrescription = (appt: Appointment) => {
    setPrescriptionModal(appt.id);
    setRxItems(appt.prescription || []);
    setRxNotes(appt.notes || '');
    setRxDiagnosis(appt.diagnosis || '');
  };

  const addRxItem = () => {
    setRxItems([...rxItems, { medicineName: '', dosage: '', frequency: '', duration: '', instructions: '' }]);
  };

  const updateRxItem = (idx: number, field: keyof RxItem, val: string) => {
    const updated = [...rxItems];
    updated[idx] = { ...updated[idx], [field]: val };
    setRxItems(updated);
  };

  const removeRxItem = (idx: number) => {
    setRxItems(rxItems.filter((_, i) => i !== idx));
  };

  const handleSavePrescription = () => {
    if (!prescriptionModal) return;
    updateAppointment(prescriptionModal, { prescription: rxItems, notes: rxNotes, diagnosis: rxDiagnosis });
    setPrescriptionModal(null);
  };

  const generatePrescriptionPDF = async (appt: Appointment, theme: string, watermark: boolean) => {
    const patient = patients.find(p => p.id === appt.patientId);
    if (!patient) return;

    const { default: jsPDF } = await import('jspdf');
    const { default: autoTable } = await import('jspdf-autotable');

    const doc = new jsPDF();
    const docWidth = doc.internal.pageSize.getWidth();
    const docHeight = doc.internal.pageSize.getHeight();

    let headerBg, accentColor;
    if (theme === 'green') {
      headerBg = [6, 78, 59];
      accentColor = [16, 185, 129];
    } else if (theme === 'monochrome') {
      headerBg = [15, 15, 15];
      accentColor = [64, 64, 64];
    } else if (theme === 'purple') {
      headerBg = [88, 28, 135];
      accentColor = [147, 51, 234];
    } else if (theme === 'rose') {
      headerBg = [159, 18, 57];
      accentColor = [225, 29, 72];
    } else if (theme === 'teal') {
      headerBg = [19, 78, 74];
      accentColor = [13, 148, 136];
    } else {
      headerBg = [15, 23, 42]; // blue
      accentColor = [14, 165, 233];
    }

    // ── Clinic Branding (Firestore-first, localStorage fallback) ──
    let clinicName = activeClinic?.name || 'SmileSync Dental';
    let clinicAddress = activeClinic?.address || '';
    let clinicPhone = activeClinic?.phone || '';
    if (!activeClinic?.name) {
      try {
        const saved = localStorage.getItem('smilesync_clinic');
        if (saved) {
          const data = JSON.parse(saved);
          if (data.clinicName) clinicName = data.clinicName;
          if (data.clinicAddress) clinicAddress = data.clinicAddress;
          if (data.clinicPhone) clinicPhone = data.clinicPhone;
        }
      } catch { /* fallback */ }
    }

    // ======== HEADER BACKGROUND ========
    doc.setFillColor(headerBg[0], headerBg[1], headerBg[2]);
    doc.rect(0, 0, docWidth, 45, 'F');

    // ======== WATERMARK ========
    if (watermark) {
      doc.setTextColor(240, 240, 240);
      doc.setFontSize(50);
      doc.setFont("helvetica", "bold");
      doc.text((clinicName || 'CLINIC').toUpperCase(), docWidth / 2, docHeight / 2, { angle: 45, align: 'center' });
    }

    doc.setFontSize(24);
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.text(clinicName.toUpperCase(), 15, 25);
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(200, 200, 200);
    doc.text(clinicAddress || 'Address not set', 15, 31);
    doc.text(`Contact: ${clinicPhone || 'Not set'}`, 15, 36);

    // ── Patient Info ──
    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.text(`Patient Name:`, 15, 52);
    doc.text(`Age / Gender:`, 15, 57);
    doc.text(`Date & Time:`, docWidth - 70, 52);

    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.text(patient.name, 45, 52);
    
    // Calculate age from DOB
    const birthDate = new Date(patient.dob);
    const today = new Date();
    let computedAge: string | number = 'N/A';
    if (!isNaN(birthDate.getTime())) {
      computedAge = today.getFullYear() - birthDate.getFullYear();
      const m = today.getMonth() - birthDate.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) computedAge--;
    }

    doc.text(`${computedAge} yrs / ${patient.gender}`, 45, 57);
    doc.text(`${new Date(appt.date).toLocaleDateString('en-IN')} ${appt.time}`, docWidth - 42, 52);
    
    doc.setDrawColor(240, 240, 240);
    doc.line(15, 65, docWidth - 15, 65);

    let currentY = 75;

    if (appt.diagnosis) {
      doc.setFontSize(11);
      doc.setTextColor(accentColor[0], accentColor[1], accentColor[2]);
      doc.setFont('helvetica', 'bold');
      doc.text('DIAGNOSIS', 15, currentY);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(50, 50, 50);
      doc.setFontSize(10);
      const splitDiag = doc.splitTextToSize(appt.diagnosis, docWidth - 30);
      doc.text(splitDiag, 15, currentY + 7);
      currentY += doc.getTextDimensions(splitDiag).h + 15;
    }

    // ── Prescription (Rx) Symbol ──
    doc.setFontSize(32);
    doc.setTextColor(accentColor[0], accentColor[1], accentColor[2]);
    doc.setFont('helvetica', 'bold');
    doc.text('Rx', 15, currentY + 5);

    // ── Medicines Table ──
    autoTable(doc, {
      startY: currentY + 10,
      head: [['Medicine', 'Dosage', 'Frequency', 'Duration', 'Instructions']],
      body: (appt.prescription || []).map(item => [
        item.medicineName,
        item.dosage,
        item.frequency,
        item.duration,
        item.instructions
      ]),
      theme: 'grid',
      headStyles: { fillColor: [accentColor[0], accentColor[1], accentColor[2]], textColor: [255, 255, 255], fontStyle: 'bold' },
      styles: { fontSize: 9, cellPadding: 4, textColor: [50, 50, 50] },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 50 },
        4: { cellWidth: 50 }
      }
    });

    // ── Notes ──
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const finalTableY = (doc as any).lastAutoTable.finalY;
    if (appt.notes) {
      const notesY = finalTableY + 15;
      doc.setFontSize(11);
      doc.setTextColor(accentColor[0], accentColor[1], accentColor[2]);
      doc.setFont('helvetica', 'bold');
      doc.text('CLINICAL NOTES', 15, notesY);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(50, 50, 50);
      doc.setFontSize(10);
      const splitNotes = doc.splitTextToSize(appt.notes, docWidth - 30);
      doc.text(splitNotes, 15, notesY + 7);
    }

    // ── Signature Line ──
    const signatureY = doc.internal.pageSize.getHeight() - 45;
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.5);
    doc.line(docWidth - 75, signatureY, docWidth - 15, signatureY);
    doc.setFontSize(10);
    doc.setTextColor(80, 80, 80);
    doc.setFont('helvetica', 'bold');
    doc.text('Doctor\'s Signature', docWidth - 75, signatureY + 6);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text('(Seal & Signature)', docWidth - 75, signatureY + 11);

    // ── Footer ──
    doc.setFontSize(8);
    doc.setTextColor(170, 170, 170);
    doc.text('Digital Identity: This is a computer-generated document, valid without a physical signature.', 15, doc.internal.pageSize.getHeight() - 15);
    doc.text(`Generated by SmileSync • ${new Date().toLocaleDateString('en-IN')}`, docWidth - 65, doc.internal.pageSize.getHeight() - 15);

    doc.save(`Prescription_${patient.name.replace(/\s+/g, '_')}_${appt.date}.pdf`);
  };

  const handleSaveAppt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!current.patientId) {
      alert('Please select a patient from the dropdown or add a new one.');
      return;
    }
    if (!current.date) {
      alert('Please select a valid date.');
      return;
    }
    if (!current.time) {
      alert('Please select a valid time.');
      return;
    }
    const treatmentsToSave = current.treatments || [];

    if (apptModal === 'add' && current.tempTeeth && current.tempTeeth.length > 0 && current.treatmentType) {
      const totalCost = current.tempCost || 0;
      const teethCount = current.tempTeeth.length;
      const costPerTooth = Math.floor(totalCost / teethCount);
      const remainder = totalCost - costPerTooth * teethCount;

      current.tempTeeth.forEach((tooth, idx) => {
        treatmentsToSave.push({
          id: 't' + Date.now() + idx,
          toothNumber: tooth,
          notes: current.treatmentType!,
          cost: costPerTooth + (idx === teethCount - 1 ? remainder : 0),
          followUpDate: current.tempFollowUpDate || '',
          ...(current.tempQrCode ? { qrCode: current.tempQrCode } : {}),
          ...(current.tempQrCodes && current.tempQrCodes.some((c: string) => c.trim() !== '') ? { qrCodes: current.tempQrCodes.filter((c: string) => c.trim() !== '') } : {})
        });
      });
    }

    const apptData: Appointment = {
      id: current.id || 'a' + Date.now(),
      patientId: current.patientId!,
      date: current.date!,
      time: current.time!,
      treatmentType: current.treatmentType || '',
      status: current.status || 'Scheduled',
      treatments: treatmentsToSave,
      followUpDate: current.tempFollowUpDate || '',
      notes: current.notes || ''
    };

    if (apptModal === 'edit' && current.id) {
      const newTotalCost = treatmentsToSave.reduce((sum, t) => sum + (t.cost || 0), 0);
      const existingInvoice = invoices.find(inv => inv.appointmentId === current.id);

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
          finalAmount: finalAmount > 0 ? finalAmount : 0
        });
      }
      
      updateAppointment(current.id, apptData);
    } else {
      addAppointment(apptData);
    }
    closeAppt();
  };

  const handleSaveTreatment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!treatmentModal) return;
    const appt = appointments.find(a => a.id === treatmentModal);
    if (appt) {
      const t: Treatment = { ...newTreatment, id: 't' + Date.now(), cost: Number(newTreatment.cost) } as Treatment;
      updateAppointment(treatmentModal, { treatments: [...appt.treatments, t] });
    }
    setTreatmentModal(null);
    setNewTreatment({});
  };

  /* ── WhatsApp Reminder ── */
  const sendWhatsAppReminder = (appt: Appointment) => {
    const patient = patients.find(p => p.id === appt.patientId);
    if (!patient?.phone) {
      alert('This patient has no phone number on file.');
      return;
    }

    // Read clinic name and address (Firestore-first, localStorage fallback)
    let clinicLabel = activeClinic?.name || 'SmileSync Dental';
    let clinicAddress = activeClinic?.address || '';
    if (!activeClinic?.name) {
      try {
        const saved = localStorage.getItem('smilesync_clinic');
        if (saved) {
          const data = JSON.parse(saved);
          if (data.clinicName) clinicLabel = data.clinicName;
          if (data.clinicAddress) clinicAddress = data.clinicAddress;
        }
      } catch { /* fallback */ }
    }

    // Format date nicely
    const dateObj = new Date(appt.date + 'T00:00:00');
    const dateLabel = dateObj.toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    // Format time to 12h
    const [h, m] = appt.time.split(':');
    const hour = parseInt(h);
    const timeLabel = `${hour > 12 ? hour - 12 : hour}:${m} ${hour >= 12 ? 'PM' : 'AM'}`;

    const customTemplate = activeClinic?.messagingTemplates?.apptConfirm;
    let message = '';
    
    if (customTemplate) {
      message = customTemplate
        .replace(/\[Patient Name\]/g, patient.name)
        .replace(/\[Date\]/g, dateLabel)
        .replace(/\[Time\]/g, timeLabel)
        .replace(/\[Treatment\]/g, appt.treatmentType || '');
    } else {
      message = [
        `*APPOINTMENT REMINDER*`,
        `--------------------------`,
        `Hello ${patient.name},`,
        ``,
        `Your dental visit at *${clinicLabel}* is scheduled for:`,
        ``,
        `📅  ${dateLabel}`,
        `⏰  ${timeLabel}`,
        appt.treatmentType ? `🦷  ${appt.treatmentType}` : '',
        ``,
        `📍 *Location:* ${clinicAddress || 'Our Clinic'}`,
        ``,
        `Please try to arrive 5–10 minutes early. We look forward to seeing you! ✨`,
        `--------------------------`,
        `_Reply to this message if you need to reschedule._`
      ].filter(Boolean).join('\n');
    }

    // Clean phone number and open WhatsApp
    const cleanPhone = patient.phone.replace(/[^0-9+]/g, '');
    const whatsappPhone = cleanPhone.startsWith('+') ? cleanPhone.slice(1) : (cleanPhone.startsWith('91') ? cleanPhone : '91' + cleanPhone);
    const url = `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
  };

  const sendAllReminders = () => {
    const scheduled = dayAppointments.filter(a => a.status === 'Scheduled');
    if (scheduled.length === 0) {
      alert('No scheduled appointments to remind for this day.');
      return;
    }
    if (!confirm(`Send WhatsApp reminders to ${scheduled.length} patient${scheduled.length > 1 ? 's' : ''}?`)) return;
    scheduled.forEach((a, i) => {
      // Stagger window opens to avoid popup blockers
      setTimeout(() => sendWhatsAppReminder(a), i * 800);
    });
  };

  /* ── Format selected date for panel header ── */
  const selParts = selectedDate.split('-');
  const selDateObj = new Date(+selParts[0], +selParts[1] - 1, +selParts[2]);
  const selLabel = selDateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  /* ── History Pagination ── */
  const [historyPage, setHistoryPage] = useState(1);
  const historyPerPage = 15;
  const sortedAppointments = useMemo(() => {
    return [...appointments].sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  }, [appointments]);

  const historyStartIdx = (historyPage - 1) * historyPerPage;
  const historyPaginated = sortedAppointments.slice(historyStartIdx, historyStartIdx + historyPerPage);
  const historyTotalPages = Math.max(1, Math.ceil(sortedAppointments.length / historyPerPage));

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
          <div style={{
            display: 'flex',
            background: 'var(--surface-container-low, #f1f5f9)',
            borderRadius: '0.75rem',
            padding: '0.25rem',
            border: '1px solid var(--outline-variant, rgba(0,0,0,0.06))',
          }}>
            {([
              { key: 'calendar' as const, icon: <CalendarDays size={15} />, label: 'Month' },
              { key: 'daily' as const, icon: <Clock size={15} />, label: 'Day' },
              { key: 'history' as const, icon: <FileText size={15} />, label: 'History' },
            ]).map(v => (
              <button
                key={v.key}
                onClick={() => setViewMode(v.key)}
                style={{
                  display: 'flex', alignItems: 'center', gap: '0.35rem',
                  padding: '0.45rem 0.85rem', borderRadius: '0.55rem',
                  border: 'none', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 700,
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

      {viewMode === 'history' ? (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-wrapper" style={{ border: 'none', borderRadius: 0 }}>
            <table>
              <thead>
                <tr>
                  <th>Date & Time</th>
                  <th>Patient</th>
                  <th>Treatment</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {historyPaginated.length === 0 ? (
                  <tr><td colSpan={5} className="empty-state">No appointments found.</td></tr>
                ) : (
                  historyPaginated.map(a => {
                    const patient = patients.find(p => p.id === a.patientId);
                    const statusColor = a.status === 'Completed' ? '#10b981' : a.status === 'Cancelled' ? '#ef4444' : '#0ea5e9';
                    const statusBg = a.status === 'Completed' ? '#ecfdf5' : a.status === 'Cancelled' ? '#fef2f2' : '#f0f9ff';
                    const hasRx = (a.prescription && a.prescription.length > 0) || a.notes || a.diagnosis;

                    return (
                      <tr key={a.id}>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--on-surface)' }}>{new Date(a.date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}</div>
                          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{a.time}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                            {patient?.name || 'Unknown'}
                            {patient && getPatientBalance(patient.id) > 0 && (
                              <span style={{
                                fontSize: '0.65rem',
                                fontWeight: 700,
                                padding: '0.1rem 0.45rem',
                                borderRadius: '0.4rem',
                                background: '#fef2f2',
                                color: '#ef4444',
                                border: '1px solid rgba(239, 68, 68, 0.15)',
                                display: 'inline-flex',
                                alignItems: 'center',
                              }}>
                                Balance Due: ₹{getPatientBalance(patient.id).toLocaleString()}
                              </span>
                            )}
                            {a.source === 'online_booking' && (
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
                          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{patient?.phone}</div>
                        </td>
                        <td>{a.treatmentType || '-'}</td>
                        <td>
                          <select
                            value={a.status}
                            onChange={e => handleStatusChange(a, e.target.value as Appointment['status'])}
                            style={{
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              padding: '0.2rem 0.6rem',
                              borderRadius: '1rem',
                              background: statusBg,
                              color: statusColor,
                              border: 'none',
                              cursor: 'pointer',
                              textTransform: 'capitalize'
                            }}
                          >
                            <option value="Scheduled">Scheduled</option>
                            <option value="Completed">Completed</option>
                            <option value="Cancelled">Cancelled</option>
                          </select>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.4rem' }}>
                            {a.status === 'Completed' && (
                              <button 
                                className="btn btn-sm" 
                                onClick={() => openPrescription(a)}
                                style={{ 
                                  background: '#e0f2fe', 
                                  color: '#0ea5e9',
                                  padding: '0.3rem 0.6rem',
                                  borderRadius: '0.5rem',
                                  fontWeight: 600,
                                  fontSize: '0.78rem',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.35rem',
                                  border: 'none',
                                  cursor: 'pointer'
                                }}
                              >
                                <LinkIcon size={14} /> {hasRx ? 'Rx' : 'Add Rx'}
                              </button>
                            )}
                            <button className="btn btn-icon" style={{ color: 'var(--primary)' }} title="Quick View" onClick={() => setQuickViewAppt(a)}><Eye size={16} /></button>
                            <button className="btn btn-icon" style={{ color: 'var(--warning)' }} title="Edit" onClick={() => openEdit(a)}><Edit2 size={16} /></button>
                            <button className="btn btn-icon btn-danger" title="Delete" onClick={() => { if(confirm('Delete appointment?')) deleteAppointment(a.id); }}><Trash2 size={16} /></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          
          {/* Pagination */}
          {sortedAppointments.length > 0 && (
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '0.85rem 1.25rem', borderTop: '1px solid var(--outline-variant)',
              background: 'rgba(0,0,0,0.01)', fontSize: '0.82rem', color: 'var(--on-surface-variant)',
            }}>
              <div>
                Showing <strong style={{ color: 'var(--on-surface)' }}>{historyStartIdx + 1}–{Math.min(historyStartIdx + historyPerPage, sortedAppointments.length)}</strong> of <strong style={{ color: 'var(--on-surface)' }}>{sortedAppointments.length}</strong> appointments
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <button
                  onClick={() => setHistoryPage(p => Math.max(1, p - 1))}
                  disabled={historyPage <= 1}
                  style={{
                    width: '32px', height: '32px', borderRadius: '0.5rem',
                    border: '1px solid var(--outline-variant)', background: 'white',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    cursor: historyPage <= 1 ? 'not-allowed' : 'pointer',
                    opacity: historyPage <= 1 ? 0.4 : 1,
                  }}
                ><ChevronLeft size={16} /></button>
                <div style={{ padding: '0 0.5rem', fontWeight: 600 }}>Page {historyPage} of {historyTotalPages}</div>
                <button
                  onClick={() => setHistoryPage(p => Math.min(historyTotalPages, p + 1))}
                  disabled={historyPage >= historyTotalPages}
                  style={{
                    width: '32px', height: '32px', borderRadius: '0.5rem',
                    border: '1px solid var(--outline-variant)', background: 'white',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    cursor: historyPage >= historyTotalPages ? 'not-allowed' : 'pointer',
                    opacity: historyPage >= historyTotalPages ? 0.4 : 1,
                  }}
                ><ChevronRight size={16} /></button>
              </div>
            </div>
          )}
        </div>
      ) : viewMode === 'daily' ? (
        /* ═══════════════════════════════════════════
           ═══ DAILY TIMELINE VIEW ═══
           ═══════════════════════════════════════════ */
        (() => {
          const dailyDateStr = selectedDate;
          const dailyDateObj = new Date(dailyDateStr + 'T00:00:00');
          const dailyLabel = dailyDateObj.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
          const dailyIsToday = dailyDateStr === toDateStr(now.getFullYear(), now.getMonth(), now.getDate());

          const dailyAppts = appointments
            .filter(a => a.date === dailyDateStr)
            .sort((a, b) => a.time.localeCompare(b.time));

          // Generate time slots from 8 AM to 9 PM
          const timeSlots: string[] = [];
          for (let h = 8; h <= 21; h++) {
            timeSlots.push(`${pad(h)}:00`);
          }

          // Stats for this day
          const scheduled = dailyAppts.filter(a => a.status === 'Scheduled').length;
          const completed = dailyAppts.filter(a => a.status === 'Completed').length;
          const cancelled = dailyAppts.filter(a => a.status === 'Cancelled').length;
          const totalRevenue = dailyAppts.reduce((s, a) => s + (a.treatments || []).reduce((t, tr) => t + (tr.cost || 0), 0), 0);

          // Navigate days
          const goPrevDay = () => {
            const d = new Date(dailyDateStr + 'T00:00:00');
            d.setDate(d.getDate() - 1);
            setSelectedDate(d.toISOString().split('T')[0]);
          };
          const goNextDay = () => {
            const d = new Date(dailyDateStr + 'T00:00:00');
            d.setDate(d.getDate() + 1);
            setSelectedDate(d.toISOString().split('T')[0]);
          };
          const goTodayDaily = () => {
            setSelectedDate(toDateStr(now.getFullYear(), now.getMonth(), now.getDate()));
          };

          // Current time marker
          const nowHour = now.getHours();
          const nowMin = now.getMinutes();
          const currentTimePercent = dailyIsToday ? ((nowHour - 8) * 60 + nowMin) / (13 * 60) * 100 : -1;

          // Treatment colors
          const treatmentColors: Record<string, string> = {
            'Cleaning': '#10b981', 'Scaling': '#10b981', 'Polishing': '#10b981',
            'Root Canal': '#e11d48', 'Extraction': '#dc2626', 'Surgery': '#dc2626', 'Wisdom Tooth': '#dc2626',
            'Filling': '#f59e0b', 'Crown': '#8b5cf6', 'Bridge': '#8b5cf6', 'Veneer': '#8b5cf6',
            'Braces': '#06b6d4', 'Aligner': '#06b6d4', 'Retainer': '#06b6d4',
            'Consultation': '#6366f1', 'Checkup': '#0ea5e9', 'Whitening': '#ec4899',
            'Implant': '#7c3aed', 'Denture': '#a855f7',
          };
          const getColor = (t: string) => treatmentColors[t] || '#64748b';

          return (
            <div>
              {/* Day Navigation */}
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <button onClick={goPrevDay} style={{
                    width: '36px', height: '36px', borderRadius: '0.75rem', border: '1px solid var(--outline-variant)',
                    background: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                  }}><ChevronLeft size={18} /></button>
                  <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0 }}>
                    {dailyLabel}
                  </h2>
                  <button onClick={goNextDay} style={{
                    width: '36px', height: '36px', borderRadius: '0.75rem', border: '1px solid var(--outline-variant)',
                    background: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                  }}><ChevronRight size={18} /></button>
                  {!dailyIsToday && (
                    <button onClick={goTodayDaily} style={{
                      padding: '0.4rem 0.85rem', borderRadius: '0.6rem', border: '1px solid var(--primary)',
                      background: 'var(--info-bg, #f0f9ff)', color: 'var(--primary)', fontWeight: 700,
                      fontSize: '0.78rem', cursor: 'pointer',
                    }}>Today</button>
                  )}
                  {dailyIsToday && (
                    <span style={{
                      padding: '0.3rem 0.7rem', borderRadius: '2rem', background: '#dcfce7',
                      color: '#16a34a', fontWeight: 700, fontSize: '0.72rem',
                    }}>● Today</span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  {dailyAppts.filter(a => a.status === 'Scheduled').length > 0 && (
                    <button className="btn btn-sm" onClick={() => { dailyAppts.filter(a => a.status === 'Scheduled').forEach(a => sendWhatsAppReminder(a)); }}
                      style={{ background: '#dcfce7', color: '#16a34a', border: 'none', borderRadius: '0.6rem', fontWeight: 700, fontSize: '0.78rem', padding: '0.4rem 0.8rem', display: 'flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer' }}>
                      <MessageCircle size={14} /> Remind All
                    </button>
                  )}
                  <button className="btn btn-primary btn-sm" onClick={() => openAdd()} style={{ padding: '0.4rem 0.8rem' }}>
                    <Plus size={14} /> Book
                  </button>
                </div>
              </div>

              {/* Day Stats Bar */}
              <div style={{
                display: 'flex', gap: '0.75rem', marginBottom: '1.25rem', flexWrap: 'wrap',
              }}>
                {[
                  { label: 'Total', value: dailyAppts.length, color: '#334155', bg: '#f1f5f9' },
                  { label: 'Upcoming', value: scheduled, color: '#0ea5e9', bg: '#f0f9ff' },
                  { label: 'Completed', value: completed, color: '#10b981', bg: '#ecfdf5' },
                  { label: 'Cancelled', value: cancelled, color: '#ef4444', bg: '#fef2f2' },
                  { label: 'Revenue', value: `₹${totalRevenue.toLocaleString()}`, color: '#7c3aed', bg: '#f5f3ff' },
                ].map((s, i) => (
                  <div key={i} style={{
                    padding: '0.6rem 1rem', borderRadius: '0.75rem', background: s.bg,
                    display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: '100px',
                  }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--on-surface-variant)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>{s.label}</span>
                    <span style={{ fontWeight: 800, fontSize: '1.05rem', color: s.color }}>{s.value}</span>
                  </div>
                ))}
              </div>

              {/* Timeline */}
              <div className="card" style={{
                padding: 0, overflow: 'hidden', borderRadius: '1.5rem',
                border: '1px solid var(--outline-variant)', background: 'white',
              }}>
                {dailyAppts.length === 0 ? (
                  <div style={{ padding: '4rem 2rem', textAlign: 'center' }}>
                    <CalendarDays size={48} strokeWidth={1} style={{ color: 'var(--on-surface-variant)', opacity: 0.3, marginBottom: '1rem' }} />
                    <p style={{ fontWeight: 600, color: 'var(--on-surface-variant)', marginBottom: '0.75rem' }}>No appointments on this day</p>
                    <button className="btn btn-primary btn-sm" onClick={() => openAdd()}>
                      <Plus size={14} /> Schedule one
                    </button>
                  </div>
                ) : (
                  <div style={{ position: 'relative' }}>
                    {/* Current time indicator */}
                    {currentTimePercent >= 0 && currentTimePercent <= 100 && (
                      <div style={{
                        position: 'absolute', left: '80px', right: 0, zIndex: 10,
                        top: `${currentTimePercent}%`, display: 'flex', alignItems: 'center',
                      }}>
                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#ef4444', flexShrink: 0, marginLeft: '-4px' }} />
                        <div style={{ flex: 1, height: '2px', background: '#ef4444' }} />
                      </div>
                    )}

                    {timeSlots.map((slot, si) => {
                      const slotH = parseInt(slot.split(':')[0]);
                      const slotAppts = dailyAppts.filter(a => {
                        const aH = parseInt(a.time.split(':')[0]);
                        return aH === slotH;
                      });
                      const h12 = slotH > 12 ? slotH - 12 : slotH === 0 ? 12 : slotH;
                      const ampm = slotH >= 12 ? 'PM' : 'AM';

                      return (
                        <div key={si} style={{
                          display: 'flex', minHeight: slotAppts.length > 0 ? 'auto' : '48px',
                          borderBottom: si < timeSlots.length - 1 ? '1px solid rgba(0,0,0,0.04)' : 'none',
                        }}>
                          {/* Time label */}
                          <div style={{
                            width: '80px', flexShrink: 0, padding: '0.6rem 0.75rem',
                            fontSize: '0.78rem', fontWeight: 600, color: '#94a3b8',
                            borderRight: '1px solid rgba(0,0,0,0.04)', textAlign: 'right',
                          }}>
                            {h12} {ampm}
                          </div>

                          {/* Appointments in this slot */}
                          <div style={{ flex: 1, padding: slotAppts.length > 0 ? '0.4rem 0.75rem' : '0', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                            {slotAppts.map(a => {
                              const patient = patients.find(p => p.id === a.patientId);
                              const cost = (a.treatments || []).reduce((s, t) => s + (t.cost || 0), 0);
                              const statusColor = a.status === 'Completed' ? '#10b981' : a.status === 'Cancelled' ? '#ef4444' : '#0ea5e9';
                              const statusBg = a.status === 'Completed' ? '#ecfdf5' : a.status === 'Cancelled' ? '#fef2f2' : '#f0f9ff';
                              const accentColor = getColor(a.treatmentType || '');

                              return (
                                <div key={a.id} style={{
                                  display: 'flex', alignItems: 'center', gap: '0.75rem',
                                  padding: '0.75rem 1rem', borderRadius: '0.875rem',
                                  background: `linear-gradient(135deg, ${accentColor}08, ${accentColor}04)`,
                                  border: `1px solid ${accentColor}20`,
                                  borderLeft: `4px solid ${accentColor}`,
                                  transition: 'all 0.15s',
                                  cursor: 'pointer',
                                }} onClick={() => openEdit(a)}>
                                  {/* Time */}
                                  <div style={{ fontWeight: 800, fontSize: '0.9rem', color: accentColor, minWidth: '48px' }}>
                                    {a.time}
                                  </div>
                                  {/* Patient & Treatment */}
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.15rem', flexWrap: 'wrap' }}>
                                      <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#1e293b' }}>{patient?.name || 'Unknown'}</span>
                                      {patient && getPatientBalance(patient.id) > 0 && (
                                        <span style={{
                                          fontSize: '0.65rem',
                                          fontWeight: 700,
                                          padding: '0.1rem 0.45rem',
                                          borderRadius: '0.4rem',
                                          background: '#fef2f2',
                                          color: '#ef4444',
                                          border: '1px solid rgba(239, 68, 68, 0.15)',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                        }}>
                                          Balance Due: ₹{getPatientBalance(patient.id).toLocaleString()}
                                        </span>
                                      )}
                                      <span style={{
                                        fontSize: '0.65rem', fontWeight: 700, padding: '0.1rem 0.45rem',
                                        borderRadius: '0.4rem', background: statusBg, color: statusColor,
                                      }}>{a.status}</span>
                                      {a.source === 'online_booking' && (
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
                                    <div style={{ fontSize: '0.78rem', color: '#64748b', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                                      {a.treatmentType && <span>🦷 {a.treatmentType}</span>}
                                      {patient?.phone && <span>📞 {patient.phone}</span>}
                                      {a.treatments && a.treatments.length > 0 && <span>Tooth #{a.treatments.map(t => t.toothNumber).join(', ')}</span>}
                                    </div>
                                  </div>
                                  {/* Cost & Actions */}
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>
                                    {cost > 0 && <span style={{ fontWeight: 800, fontSize: '1rem', color: '#1e293b' }}>₹{cost.toLocaleString()}</span>}
                                    <select
                                      value={a.status}
                                      onClick={e => e.stopPropagation()}
                                      onChange={e => { e.stopPropagation(); handleStatusChange(a, e.target.value as Appointment['status']); }}
                                      style={{
                                        fontSize: '0.7rem', fontWeight: 700, padding: '0.2rem 0.5rem',
                                        borderRadius: '0.5rem', background: statusBg, color: statusColor,
                                        border: 'none', cursor: 'pointer',
                                      }}
                                    >
                                      <option value="Scheduled">Scheduled</option>
                                      <option value="Completed">Completed</option>
                                      <option value="Cancelled">Cancelled</option>
                                    </select>
                                    <button onClick={e => { e.stopPropagation(); sendWhatsAppReminder(a); }} style={{
                                      background: 'none', border: 'none', color: '#25D366', cursor: 'pointer', padding: '0.3rem',
                                    }} title="WhatsApp"><MessageCircle size={16} /></button>
                                    <button onClick={e => { e.stopPropagation(); setQuickViewAppt(a); }} style={{
                                      background: 'none', border: 'none', color: '#0ea5e9', cursor: 'pointer', padding: '0.3rem',
                                    }} title="Quick View"><Eye size={16} /></button>
                                    <button onClick={e => { e.stopPropagation(); if (confirm('Delete?')) deleteAppointment(a.id); }} style={{
                                      background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', padding: '0.3rem',
                                    }} title="Delete"><Trash2 size={16} /></button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })()
      ) : (
        <div className="cal-layout">
        {/* ═══ Calendar Card ═══ */}
        <div className="cal-card">
          {/* Month nav */}
          <div className="cal-nav">
            <button className="cal-nav-btn" onClick={prevMonth}><ChevronLeft size={20} /></button>
            <h2 className="cal-nav-title">{MONTH_NAMES[viewMonth]} {viewYear}</h2>
            <button className="cal-nav-btn" onClick={nextMonth}><ChevronRight size={20} /></button>
            <button className="cal-today-btn" onClick={goToday}>Today</button>
          </div>

          {/* Weekday headers */}
          <div className="cal-grid cal-weekdays">
            {WEEKDAYS.map(w => (
              <div key={w} className="cal-weekday">{w}</div>
            ))}
          </div>

          {/* Day cells */}
          <div className="cal-grid cal-days">
            {calendarDays.map((cell, i) => {
              const dateStr = toDateStr(cell.year, cell.month, cell.day);
              const appts = apptsByDate[dateStr] || [];
              const isSel = dateStr === selectedDate;
              const isTod = isToday(cell.year, cell.month, cell.day);

              return (
                <button
                  key={i}
                  className={`cal-day ${!cell.isCurrentMonth ? 'cal-day-outside' : ''} ${isSel ? 'cal-day-selected' : ''} ${isTod ? 'cal-day-today' : ''}`}
                  onClick={() => setSelectedDate(dateStr)}
                  onDoubleClick={() => { setSelectedDate(dateStr); openAdd(dateStr); }}
                >
                  <span className="cal-day-num">{cell.day}</span>
                  {appts.length > 0 && (
                    <div className="cal-day-dots">
                      {appts.slice(0, 3).map((a, j) => (
                        <span key={j} className={`cal-dot cal-dot-${a.status === 'Completed' ? 'green' : a.status === 'Cancelled' ? 'red' : 'blue'}`} />
                      ))}
                      {appts.length > 3 && <span className="cal-dot-more">+{appts.length - 3}</span>}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* ═══ Right Side Panel — Selected Day ═══ */}
        <div className="cal-side">
          <div className="cal-side-header">
            <h3 className="cal-side-title">{selLabel}</h3>
            <div className="cal-side-actions" style={{ display: 'flex', gap: '0.4rem', flexShrink: 0 }}>
              {dayAppointments.filter(a => a.status === 'Scheduled').length > 0 && (
                <button
                  className="btn btn-sm btn-whatsapp"
                  onClick={sendAllReminders}
                  title="Send WhatsApp reminders to all scheduled patients"
                  style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 0.8rem' }}
                >
                  <MessageCircle size={14} strokeWidth={2.5} /> Remind
                </button>
              )}
              <button className="btn btn-primary btn-sm" onClick={() => openAdd()} style={{ padding: '0.4rem 0.8rem' }}>
                <Plus size={14} /> Book
              </button>
            </div>
          </div>

          {dayAppointments.length === 0 ? (
            <div className="cal-side-empty">
              <CalendarDays size={40} strokeWidth={1} />
              <p>No appointments for this day</p>
              <button className="btn btn-primary btn-sm" onClick={() => openAdd()}>
                <Plus size={14} /> Schedule one
              </button>
            </div>
          ) : (
            <div className="cal-side-list">
              {dayAppointments.map(a => {
                const patient = patients.find(p => p.id === a.patientId);
                const apptCost = (a.treatments || []).reduce((s, t) => s + (t.cost || 0), 0);
                const statusColor = a.status === 'Completed' ? '#10b981' : a.status === 'Cancelled' ? '#ef4444' : '#0ea5e9';
                const statusBg = a.status === 'Completed' ? '#ecfdf5' : a.status === 'Cancelled' ? '#fef2f2' : '#f0f9ff';
                const hasRx = (a.prescription && a.prescription.length > 0) || a.notes || a.diagnosis;

                return (
                  <div key={a.id} className="cal-appt-card" style={{ 
                    padding: '0.85rem 1rem',
                    margin: '0.6rem 0',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.4rem',
                    borderLeft: `4px solid ${statusColor}`,
                    background: 'white',
                    borderRadius: '1rem',
                    boxShadow: '0 2px 12px rgba(0,0,0,0.05)',
                    overflow: 'hidden',
                  }}>
                    {/* Row 1: Name + Cost */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', overflow: 'hidden', flex: 1, flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, fontSize: '0.97rem', color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {patient?.name || 'Unknown'}
                        </span>
                        {patient && getPatientBalance(patient.id) > 0 && (
                          <span style={{
                            fontSize: '0.65rem',
                            fontWeight: 700,
                            padding: '0.1rem 0.45rem',
                            borderRadius: '0.4rem',
                            background: '#fef2f2',
                            color: '#ef4444',
                            border: '1px solid rgba(239, 68, 68, 0.15)',
                            display: 'inline-flex',
                            alignItems: 'center',
                          }}>
                            Balance: ₹{getPatientBalance(patient.id).toLocaleString()}
                          </span>
                        )}
                        {a.source === 'online_booking' && (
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
                            flexShrink: 0,
                          }}>
                            <Globe size={10} /> Online
                          </span>
                        )}
                      </div>
                      {apptCost > 0 && (
                        <span style={{ fontWeight: 800, fontSize: '1rem', color: '#1e293b', whiteSpace: 'nowrap', flexShrink: 0 }}>
                          ₹{apptCost.toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>

                    {/* Row 2: Status + Actions */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                      <select
                        value={a.status}
                        onChange={e => handleStatusChange(a, e.target.value as Appointment['status'])}
                        style={{
                          fontSize: '0.72rem', fontWeight: 700,
                          padding: '0.18rem 0.55rem',
                          borderRadius: '1rem',
                          background: statusBg, color: statusColor,
                          border: 'none', cursor: 'pointer',
                          textTransform: 'lowercase', flexShrink: 0
                        }}
                      >
                        <option value="Scheduled">scheduled</option>
                        <option value="Completed">completed</option>
                        <option value="Cancelled">cancelled</option>
                      </select>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.1rem' }}>
                        {a.status === 'Completed' && (
                          <button 
                            className="btn btn-sm" 
                            onClick={() => openPrescription(a)}
                            style={{ 
                              background: '#e0f2fe', color: '#0ea5e9',
                              padding: '0.2rem 0.6rem', borderRadius: '1.5rem',
                              fontWeight: 600, fontSize: '0.72rem',
                              display: 'flex', alignItems: 'center', gap: '0.2rem',
                              border: 'none', cursor: 'pointer', whiteSpace: 'nowrap'
                            }}
                          >
                            <LinkIcon size={11} /> {hasRx ? 'View Rx' : 'Rx'}
                          </button>
                        )}
                        <button 
                          onClick={() => setQuickViewAppt(a)}
                          style={{ background: 'none', border: 'none', color: '#0ea5e9', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', padding: '0.2rem 0.4rem' }}
                        >
                          View
                        </button>
                        <button 
                          onClick={() => openEdit(a)}
                          style={{ background: 'none', border: 'none', color: '#64748b', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', padding: '0.2rem 0.4rem' }}
                        >
                          Edit
                        </button>
                        <button 
                          onClick={() => { if (confirm('Delete?')) deleteAppointment(a.id); }}
                          style={{ background: 'none', border: 'none', color: '#f87171', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', padding: '0.2rem 0.4rem' }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>

                    {/* Row 3: Treatment + Date + Teeth */}
                    <div style={{ fontSize: '0.78rem', color: '#64748b', lineHeight: 1.5 }}>
                      <div>
                        {a.treatmentType && <span>{a.treatmentType} • </span>}
                        {(() => {
                          try { return new Date(a.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); }
                          catch { return a.date; }
                        })()} at {(() => {
                          const [h, m] = a.time.split(':');
                          const hour = parseInt(h);
                          return `${hour > 12 ? hour - 12 : hour === 0 ? 12 : hour}:${m} ${hour >= 12 ? 'PM' : 'AM'}`;
                        })()}
                      </div>
                      {a.treatments && a.treatments.length > 0 && (
                        <div style={{ color: '#94a3b8', marginTop: '0.1rem' }}>
                          Tooth #{a.treatments.map(t => t.toothNumber).join(', ')}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      )}

      {/* ═══ Appointment Modal ═══ */}
      {apptModal && (
        <div className="modal-overlay" onClick={closeAppt}>
          <div className="appt-modal" onClick={e => e.stopPropagation()}>
            <div className="appt-modal-header">
              <div>
                <h2 className="appt-modal-title">
                  {apptModal === 'edit' ? 'Edit Appointment' : 'New Appointment'}
                </h2>
                <p className="appt-modal-subtitle">Fill in the details to schedule</p>
              </div>
              <button className="btn btn-icon" onClick={closeAppt}><X size={20} /></button>
            </div>

            <form onSubmit={handleSaveAppt} className="appt-modal-body">
              <div className="form-group" style={{ position: 'relative' }}>
                <label className="appt-label">Patient</label>
                <div style={{ position: 'relative' }}>
                  <Search size={16} style={{
                    position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)',
                    color: 'var(--on-surface-variant)', opacity: 0.45, pointerEvents: 'none',
                  }} />
                  <input
                    className="form-input"
                    placeholder="Search by name or phone..."
                    value={patientSearch}
                    onChange={e => {
                      setPatientSearch(e.target.value);
                      setPatientDropdownOpen(true);
                      if (current.patientId) {
                        const sel = patients.find(p => p.id === current.patientId);
                        if (sel && e.target.value !== `${sel.name} (${sel.phone})`) {
                          setCurrent({ ...current, patientId: '' });
                        }
                      }
                    }}
                    onFocus={() => setPatientDropdownOpen(true)}
                    style={{
                      paddingLeft: '2.5rem',
                      paddingRight: '2rem',
                      borderColor: current.patientId ? 'var(--success)' : undefined,
                      transition: 'border-color 0.2s',
                    }}
                  />
                  <ChevronDown size={16} style={{
                    position: 'absolute', right: '0.85rem', top: '50%', transform: `translateY(-50%) rotate(${patientDropdownOpen ? 180 : 0}deg)`,
                    color: 'var(--on-surface-variant)', opacity: 0.4, pointerEvents: 'none', transition: 'transform 0.2s',
                  }} />
                  {/* Hidden input for form state */}
                  <input type="text" value={current.patientId || ''} onChange={() => {}} style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }} tabIndex={-1} />
                </div>

                {/* Dropdown */}
                {patientDropdownOpen && (
                  <>
                    <div style={{ position: 'fixed', inset: 0, zIndex: 99 }} onClick={() => setPatientDropdownOpen(false)} />
                    <div style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0, right: 0,
                      marginTop: '0.3rem',
                      background: 'white',
                      border: '1px solid var(--outline-variant)',
                      borderRadius: '0.875rem',
                      boxShadow: '0 12px 32px rgba(0,0,0,0.1)',
                      maxHeight: '320px',
                      overflowY: 'auto',
                      zIndex: 100,
                    }}>
                      {/* ── Sticky Header Wrapper ── */}
                      <div style={{
                        position: 'sticky',
                        top: 0,
                        background: 'white',
                        padding: '0.5rem',
                        zIndex: 10,
                        borderBottom: '1px solid var(--outline-variant)'
                      }}>
                        {/* ── "Add new patient" at the top ── */}
                        <div
                          onClick={openAddPatientModal}
                          style={{
                            padding: '0.7rem 0.85rem',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.7rem',
                            borderRadius: '0.75rem',
                            background: 'linear-gradient(135deg, rgba(14, 165, 233, 0.08), rgba(168, 85, 247, 0.08))',
                            border: '1px dashed rgba(14, 165, 233, 0.3)',
                            color: 'var(--primary)',
                            transition: 'all 0.2s ease',
                          }}
                          onMouseEnter={e => {
                            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(14, 165, 233, 0.15), rgba(168, 85, 247, 0.15))';
                            e.currentTarget.style.border = '1px dashed rgba(14, 165, 233, 0.5)';
                            e.currentTarget.style.transform = 'scale(1.01)';
                          }}
                          onMouseLeave={e => {
                            e.currentTarget.style.background = 'linear-gradient(135deg, rgba(14, 165, 233, 0.08), rgba(168, 85, 247, 0.08))';
                            e.currentTarget.style.border = '1px dashed rgba(14, 165, 233, 0.3)';
                            e.currentTarget.style.transform = 'scale(1)';
                          }}
                        >
                          <div style={{
                            width: '32px', height: '32px', borderRadius: '8px',
                            background: 'linear-gradient(135deg, var(--primary, #0ea5e9), #a855f7)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            flexShrink: 0,
                          }}>
                            <UserPlus size={15} style={{ color: 'white' }} />
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--on-surface)', lineHeight: 1.2 }}>Add new patient</div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--on-surface-variant)', fontWeight: 500 }}>Register & select instantly</div>
                          </div>
                        </div>
                      </div>

                      {/* Patient list */}
                      {filteredPatients.length === 0 && patientSearch && (
                        <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--on-surface-variant)', fontSize: '0.85rem' }}>
                          No patients found
                        </div>
                      )}
                      {filteredPatients.map(p => (
                        <div
                          key={p.id}
                          onClick={() => {
                            setCurrent({ ...current, patientId: p.id });
                            setPatientSearch(`${p.name} (${p.phone})`);
                            setPatientDropdownOpen(false);
                          }}
                          style={{
                            padding: '0.65rem 1rem',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.75rem',
                            transition: 'background 0.15s',
                            background: current.patientId === p.id ? 'rgba(14, 165, 233, 0.08)' : 'transparent',
                            borderBottom: '1px solid rgba(0,0,0,0.04)',
                          }}
                          onMouseEnter={e => (e.currentTarget.style.background = 'rgba(14, 165, 233, 0.06)')}
                          onMouseLeave={e => (e.currentTarget.style.background = current.patientId === p.id ? 'rgba(14, 165, 233, 0.08)' : 'transparent')}
                        >
                          <div style={{
                            width: '32px', height: '32px', borderRadius: '8px',
                            background: 'linear-gradient(135deg, var(--primary), var(--secondary, #a855f7))',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            color: 'white', fontWeight: 700, fontSize: '0.8rem', flexShrink: 0,
                          }}>
                            {p.name.charAt(0).toUpperCase()}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--on-surface)' }}>{p.name}</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--on-surface-variant)' }}>{p.phone || 'No phone'}</div>
                          </div>
                          {current.patientId === p.id && (
                            <div style={{ color: 'var(--success)', flexShrink: 0, fontWeight: 700 }}>✓</div>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {current.patientId && getPatientBalance(current.patientId) > 0 && (
                <div style={{
                  background: '#fef2f2',
                  border: '1px solid #fee2e2',
                  borderRadius: '0.75rem',
                  padding: '0.75rem 1rem',
                  marginBottom: '1.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  color: '#991b1b',
                  fontSize: '0.85rem',
                  lineHeight: '1.4'
                }}>
                  <AlertTriangle size={18} style={{ color: '#ef4444', flexShrink: 0 }} />
                  <div>
                    <span style={{ fontWeight: 700 }}>Previous Balance Owed: ₹{getPatientBalance(current.patientId).toLocaleString()}</span>. 
                    Please remind the patient to clear their outstanding balance.
                  </div>
                </div>
              )}

              <div className="grid grid-2 gap-4">
                <div className="form-group">
                  <label className="appt-label">Date</label>
                  <input type="date" className="form-input" value={current.date || ''} onChange={e => setCurrent({ ...current, date: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="appt-label">Time</label>
                  <input type="time" className="form-input" value={current.time || ''} onChange={e => setCurrent({ ...current, time: e.target.value })} />
                </div>
              </div>

              <div className="form-group">
                <label className="appt-label">Treatment Type</label>
                <select className="form-select" value={current.treatmentType || ''} onChange={e => {
                  const treatment = e.target.value;
                  setCurrent({ ...current, treatmentType: treatment });
                  // Smart auto-fill follow-up date based on treatment
                  if (treatment && apptModal === 'add') {
                    const suggestion = getSmartFollowUpDate(treatment, current.date || new Date().toISOString().split('T')[0]);
                    if (suggestion) {
                      setCurrent(prev => ({ ...prev, treatmentType: treatment, tempFollowUpDate: suggestion.date }));
                    }
                  }
                }}>
                  <option value="">Select treatment...</option>
                  <optgroup label="General">
                    <option value="Consultation">Consultation</option>
                    <option value="Checkup">Checkup</option>
                    <option value="X-Ray">X-Ray</option>
                  </optgroup>
                  <optgroup label="Preventive">
                    <option value="Cleaning">Cleaning</option>
                    <option value="Scaling">Scaling</option>
                    <option value="Polishing">Polishing</option>
                    <option value="Deep Cleaning">Deep Cleaning</option>
                    <option value="Fluoride">Fluoride Treatment</option>
                    <option value="Sealant">Sealant</option>
                  </optgroup>
                  <optgroup label="Restorative">
                    <option value="Filling">Filling</option>
                    <option value="Root Canal">Root Canal</option>
                    <option value="Crown">Crown</option>
                    <option value="Bridge">Bridge</option>
                    <option value="Veneer">Veneer</option>
                    <option value="Denture">Denture</option>
                    <option value="Inlay">Inlay/Onlay</option>
                  </optgroup>
                  <optgroup label="Surgery">
                    <option value="Extraction">Extraction</option>
                    <option value="Wisdom Tooth">Wisdom Tooth</option>
                    <option value="Implant">Implant</option>
                    <option value="Gum Surgery">Gum Surgery</option>
                    <option value="Surgery">Other Surgery</option>
                  </optgroup>
                  <optgroup label="Orthodontics">
                    <option value="Braces">Braces</option>
                    <option value="Aligner">Aligner</option>
                    <option value="Retainer">Retainer</option>
                  </optgroup>
                  <optgroup label="Cosmetic">
                    <option value="Whitening">Whitening</option>
                    <option value="Bonding">Bonding</option>
                  </optgroup>
                </select>
              </div>

              {/* ── Follow-Up Options ── */}
              {apptModal === 'add' && (
                <div className="form-group">
                  <label className="appt-label">Follow-up Schedule</label>
                  
                  {/* Smart Suggestion Card */}
                  {current.treatmentType && (() => {
                    const suggestion = getSmartFollowUpDate(current.treatmentType, current.date || new Date().toISOString().split('T')[0]);
                    if (!suggestion) return null;
                    return (
                      <div style={{
                        position: 'relative',
                        background: 'linear-gradient(135deg, rgba(22, 163, 74, 0.06), rgba(22, 163, 74, 0.01))',
                        border: '1px solid rgba(22, 163, 74, 0.2)',
                        borderRadius: '0.875rem',
                        padding: '1rem',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.85rem',
                        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.6)',
                        marginBottom: '0.75rem',
                      }}>
                        <div style={{
                          width: '32px', height: '32px', borderRadius: '8px',
                          background: 'linear-gradient(135deg, #22c55e, #16a34a)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          color: 'white', flexShrink: 0,
                          boxShadow: '0 2px 8px rgba(22, 163, 74, 0.25)'
                        }}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/><circle cx="12" cy="12" r="4"/></svg>
                        </div>
                        <div style={{ flex: 1, minWidth: 0, paddingTop: '0.1rem' }}>
                          <div style={{ fontWeight: 800, fontSize: '0.75rem', color: '#15803d', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.3rem' }}>
                            Smart Suggestion
                          </div>
                          <div style={{ fontSize: '0.85rem', color: '#166534', lineHeight: 1.4 }}>
                            Best follow-up for <strong>{current.treatmentType}</strong> is <strong>{suggestion.label}</strong>
                            <div style={{ marginTop: '0.2rem', color: '#15803d', opacity: 0.85, fontWeight: 500 }}>
                              {new Date(suggestion.date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                            </div>
                          </div>
                        </div>
                        {current.tempFollowUpDate !== suggestion.date ? (
                          <button
                            type="button"
                            onClick={() => setCurrent({ ...current, tempFollowUpDate: suggestion.date })}
                            style={{
                              flexShrink: 0, background: 'white', color: '#16a34a',
                              border: '1px solid rgba(22, 163, 74, 0.4)', borderRadius: '2rem', padding: '0.4rem 1rem',
                              fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer',
                              boxShadow: '0 2px 4px rgba(22, 163, 74, 0.08)',
                              transition: 'all 0.2s',
                              marginTop: '0.2rem'
                            }}
                            onMouseEnter={e => { e.currentTarget.style.background = '#16a34a'; e.currentTarget.style.color = 'white'; e.currentTarget.style.borderColor = '#16a34a'; }}
                            onMouseLeave={e => { e.currentTarget.style.background = 'white'; e.currentTarget.style.color = '#16a34a'; e.currentTarget.style.borderColor = 'rgba(22, 163, 74, 0.4)'; }}
                          >
                            Apply
                          </button>
                        ) : (
                          <div style={{ 
                            flexShrink: 0, display: 'flex', alignItems: 'center', gap: '0.3rem', 
                            color: '#16a34a', fontWeight: 700, fontSize: '0.75rem', 
                            background: '#dcfce7', padding: '0.35rem 0.8rem', borderRadius: '2rem',
                            marginTop: '0.2rem'
                          }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                            Applied
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Quick Presets & Custom Date */}
                  <div style={{ 
                    background: 'var(--surface-container-low, #f8fafc)',
                    border: '1px solid var(--outline-variant, #e2e8f0)',
                    borderRadius: '0.875rem',
                    padding: '1rem',
                  }}>
                    <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--on-surface-variant)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.8rem' }}>
                      Quick Select
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                      {[
                        { label: 'None', days: -1 },
                        { label: '3 Days', days: 3 },
                        { label: '1 Week', days: 7 },
                        { label: '2 Weeks', days: 14 },
                        { label: '1 Month', days: 30 },
                        { label: '3 Months', days: 90 },
                        { label: '6 Months', days: 180 }
                      ].map(preset => {
                        const baseDate = current.date || new Date().toISOString().split('T')[0];
                        let targetDate = '';
                        if (preset.days >= 0) {
                          const base = new Date(baseDate + 'T00:00:00');
                          base.setDate(base.getDate() + preset.days);
                          targetDate = base.toISOString().split('T')[0];
                        }
                        const isSelected = preset.days === -1 ? current.tempFollowUpDate === '' : current.tempFollowUpDate === targetDate;
                        
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => setCurrent({ ...current, tempFollowUpDate: targetDate })}
                            style={{
                              padding: '0.45rem 1rem',
                              borderRadius: '2rem',
                              fontSize: '0.78rem',
                              fontWeight: 600,
                              border: isSelected ? 'none' : '1px solid var(--outline-variant)',
                              background: isSelected ? 'var(--primary)' : 'white',
                              color: isSelected ? 'white' : 'var(--on-surface-variant)',
                              cursor: 'pointer',
                              boxShadow: isSelected ? '0 4px 10px rgba(14, 165, 233, 0.25)' : '0 1px 2px rgba(0,0,0,0.03)',
                              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                              transform: isSelected ? 'translateY(-1px)' : 'none'
                            }}
                            onMouseEnter={e => { if (!isSelected) e.currentTarget.style.background = 'var(--surface-container-high, #f1f5f9)'; }}
                            onMouseLeave={e => { if (!isSelected) e.currentTarget.style.background = 'white'; }}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>

                    <div style={{ height: '1px', background: 'var(--outline-variant)', margin: '0 -1rem 1rem -1rem', opacity: 0.6 }} />

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--on-surface-variant)' }}>Or choose a custom date:</span>
                      <div style={{ position: 'relative', flex: 1, maxWidth: '220px' }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--on-surface-variant)', opacity: 0.8, pointerEvents: 'none' }}>
                          <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                          <line x1="16" y1="2" x2="16" y2="6"></line>
                          <line x1="8" y1="2" x2="8" y2="6"></line>
                          <line x1="3" y1="10" x2="21" y2="10"></line>
                        </svg>
                        <input 
                          type="date" 
                          className="form-input" 
                          style={{ 
                            padding: '0.4rem 0.75rem 0.4rem 2.2rem', 
                            height: '2.5rem', 
                            fontSize: '0.85rem', 
                            borderRadius: '0.6rem',
                            border: '1px solid var(--outline-variant)',
                            background: 'white',
                            width: '100%',
                            boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.02)',
                            color: 'var(--on-surface)',
                            fontWeight: 500
                          }}
                          value={current.tempFollowUpDate || ''} 
                          onChange={e => setCurrent({ ...current, tempFollowUpDate: e.target.value })} 
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {apptModal === 'add' && (
                <>
                  <div className="form-group">
                    <label className="appt-label">Select Teeth</label>
                    <div className="appt-tooth-chart-wrap">
                      <ToothSelector
                        selectedTeeth={current.tempTeeth}
                        onSelect={(num) => {
                          const currentTeeth = current.tempTeeth || [];
                          setCurrent({
                            ...current,
                            tempTeeth: currentTeeth.includes(num)
                              ? currentTeeth.filter(t => t !== num)
                              : [...currentTeeth, num],
                          });
                        }}
                        onQuickAction={(actionId, actionLabel, fdiTeeth) => {
                          const actionText = `[Teeth ${fdiTeeth.join(', ')}: ${actionLabel}]`;
                          const currentNotes = current.notes || '';
                          const newNotes = currentNotes ? `${currentNotes}\n${actionText}` : actionText;
                          setCurrent({ ...current, notes: newNotes });
                        }}
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="appt-label">Total Cost (₹)</label>
                    <input type="number" min="0" className="form-input" placeholder="0" value={current.tempCost || ''} onChange={e => setCurrent({ ...current, tempCost: Number(e.target.value) })} />
                  </div>

                  <div className="form-group" style={{ marginTop: '0.5rem' }}>
                    <label className="appt-label">Doctor's Notes</label>
                    <textarea 
                      className="form-textarea" 
                      rows={3} 
                      placeholder="Add any specific clinical notes, observations, or instructions..."
                      value={current.notes || ''} 
                      onChange={e => setCurrent({ ...current, notes: e.target.value })} 
                      style={{
                        resize: 'vertical',
                        minHeight: '80px',
                        borderRadius: '0.875rem',
                        padding: '0.85rem 1rem',
                        fontSize: '0.9rem',
                        lineHeight: '1.5',
                        border: '1.5px solid var(--outline-variant)',
                        background: 'var(--surface-container-lowest, #ffffff)',
                        transition: 'all 0.2s ease',
                      }}
                      onFocus={(e) => {
                        e.currentTarget.style.borderColor = 'var(--primary)';
                        e.currentTarget.style.boxShadow = '0 0 0 4px rgba(14, 165, 233, 0.1)';
                      }}
                      onBlur={(e) => {
                        e.currentTarget.style.borderColor = 'var(--outline-variant)';
                        e.currentTarget.style.boxShadow = 'none';
                      }}
                    />
                  </div>
                  
                  {current.treatmentType === 'Implant' && (
                    <div className="form-group">
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                        <label className="appt-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><rect x="7" y="7" width="3" height="3"></rect><rect x="14" y="7" width="3" height="3"></rect><rect x="7" y="14" width="3" height="3"></rect><rect x="14" y="14" width="3" height="3"></rect></svg>
                          Implant QR Code Number(s)
                        </label>
                        <button type="button" onClick={() => {
                          const currentCodes = (current as any).tempQrCodes || [''];
                          setCurrent({ ...current, tempQrCodes: [...currentCodes, ''] } as any);
                        }} style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                          <Plus size={12} strokeWidth={3} /> Add QR Code
                        </button>
                      </div>
                      
                      {((current as any).tempQrCodes || ['']).map((code: string, idx: number) => (
                        <div key={idx} style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.4rem' }}>
                          <input className="form-input" placeholder="Scan or enter QR code number..." value={code} onChange={e => {
                            const newCodes = [...((current as any).tempQrCodes || [''])];
                            newCodes[idx] = e.target.value;
                            setCurrent({ ...current, tempQrCodes: newCodes } as any);
                          }} style={{ flex: 1 }} />
                          {(((current as any).tempQrCodes || ['']).length > 1 || code) && (
                            <button type="button" onClick={() => {
                              const newCodes = [...((current as any).tempQrCodes || [''])];
                              if (newCodes.length === 1) {
                                newCodes[0] = '';
                              } else {
                                newCodes.splice(idx, 1);
                              }
                              setCurrent({ ...current, tempQrCodes: newCodes } as any);
                            }} style={{ width: '2.85rem', height: '2.85rem', borderRadius: '0.875rem', background: 'var(--danger-bg, rgba(239,68,68,0.1))', color: 'var(--danger, #ef4444)', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }} title="Cancel/Remove QR Code">
                              <X size={16} strokeWidth={2.5} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {apptModal === 'edit' && current.treatments && current.treatments.length > 0 && (
                <div className="form-group" style={{ marginTop: '0.5rem' }}>
                  <label className="appt-label">Treatment Costs</label>
                  <div style={{
                    background: 'var(--surface-container-lowest, #ffffff)',
                    border: '1px solid var(--outline-variant)',
                    borderRadius: '0.875rem',
                    overflow: 'hidden'
                  }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                      <thead style={{ background: 'var(--surface-container-low, #f8fafc)', borderBottom: '1px solid var(--outline-variant)' }}>
                        <tr>
                          <th style={{ padding: '0.75rem 1rem', fontSize: '0.75rem', fontWeight: 800, color: 'var(--on-surface-variant)', textTransform: 'uppercase' }}>Tooth</th>
                          <th style={{ padding: '0.75rem 1rem', fontSize: '0.75rem', fontWeight: 800, color: 'var(--on-surface-variant)', textTransform: 'uppercase' }}>Treatment</th>
                          <th style={{ padding: '0.75rem 1rem', fontSize: '0.75rem', fontWeight: 800, color: 'var(--on-surface-variant)', textTransform: 'uppercase', width: '120px' }}>Cost (₹)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {current.treatments.map((t, idx) => (
                          <tr key={t.id} style={{ borderBottom: idx < current.treatments!.length - 1 ? '1px solid var(--outline-variant)' : 'none' }}>
                            <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', fontWeight: 600 }}>{t.toothNumber}</td>
                            <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', color: 'var(--on-surface)' }}>{t.notes || current.treatmentType || 'General'}</td>
                            <td style={{ padding: '0.5rem 1rem' }}>
                              <input
                                type="number"
                                min="0"
                                className="form-input"
                                style={{ padding: '0.35rem 0.5rem', height: 'auto', fontSize: '0.85rem', fontWeight: 700 }}
                                value={t.cost?.toString() || ''}
                                onChange={e => {
                                  let val = e.target.value === '' ? 0 : Number(e.target.value);
                                  if (val < 0) val = 0;
                                  const newTreatments = [...current.treatments!];
                                  newTreatments[idx] = { ...t, cost: val };
                                  setCurrent({ ...current, treatments: newTreatments });
                                }}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot style={{ background: 'var(--surface-container-low, #f8fafc)', borderTop: '1px solid var(--outline-variant)' }}>
                        <tr>
                          <td colSpan={2} style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', fontWeight: 800, textAlign: 'right', color: 'var(--on-surface)' }}>Total:</td>
                          <td style={{ padding: '0.75rem 1rem', fontSize: '0.95rem', fontWeight: 800, color: 'var(--primary)' }}>
                            ₹{(current.treatments || []).reduce((sum, t) => sum + (t.cost || 0), 0).toLocaleString()}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              )}

              <div className="appt-modal-footer">
                <button type="button" className="btn" onClick={closeAppt}>Cancel</button>
                <button type="submit" className="btn btn-primary">{apptModal === 'edit' ? 'Update' : 'Schedule'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═══ Add Treatment Modal ═══ */}
      {treatmentModal && (
        <div className="modal-overlay" onClick={() => { setTreatmentModal(null); setNewTreatment({}); }}>
          <div className="appt-modal" style={{ width: '500px' }} onClick={e => e.stopPropagation()}>
            <div className="appt-modal-header">
              <h2 className="appt-modal-title"><Stethoscope size={22} color="var(--primary)" /> Add Treatment</h2>
              <button className="btn btn-icon" onClick={() => { setTreatmentModal(null); setNewTreatment({}); }}><X size={20} /></button>
            </div>
            <form onSubmit={handleSaveTreatment} className="appt-modal-body">
              <div className="form-group">
                <label className="appt-label">Tooth Number</label>
                <input required className="form-input" placeholder="e.g. 14, 26" value={newTreatment.toothNumber || ''} onChange={e => setNewTreatment({ ...newTreatment, toothNumber: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="appt-label">Treatment Notes</label>
                <textarea required className="form-textarea" rows={3} placeholder="Describe the treatment procedure..." value={newTreatment.notes || ''} onChange={e => setNewTreatment({ ...newTreatment, notes: e.target.value })} />
              </div>
              <div className="grid grid-2 gap-4">
                <div className="form-group">
                  <label className="appt-label">Cost (₹)</label>
                  <input type="number" required min="0" className="form-input" placeholder="1000" value={newTreatment.cost || ''} onChange={e => setNewTreatment({ ...newTreatment, cost: Number(e.target.value) })} />
                </div>
                <div className="form-group">
                  <label className="appt-label">Follow-up Date</label>
                  <input type="date" className="form-input" value={newTreatment.followUpDate || ''} onChange={e => setNewTreatment({ ...newTreatment, followUpDate: e.target.value })} />
                </div>
              </div>
              {appointments.find(a => a.id === treatmentModal)?.treatmentType === 'Implant' && (
                <div className="form-group">
                  <label className="appt-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><rect x="7" y="7" width="3" height="3"></rect><rect x="14" y="7" width="3" height="3"></rect><rect x="7" y="14" width="3" height="3"></rect><rect x="14" y="14" width="3" height="3"></rect></svg>
                    Implant QR Code Number
                  </label>
                  <input className="form-input" placeholder="Scan or enter QR code number..." value={newTreatment.qrCode || ''} onChange={e => setNewTreatment({ ...newTreatment, qrCode: e.target.value })} />
                </div>
              )}
              <div className="appt-modal-footer">
                <button type="button" className="btn" onClick={() => { setTreatmentModal(null); setNewTreatment({}); }}>Cancel</button>
                <button type="submit" className="btn btn-primary">Add Treatment</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═══ Prescription Modal ═══ */}
      {prescriptionModal && (
        <div className="modal-overlay" onClick={() => setPrescriptionModal(null)}>
          <div className="modal-content" style={{ width: '800px', maxWidth: '95vw', padding: 0 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header" style={{ padding: '1.5rem', borderBottom: '1px solid var(--outline-variant)' }}>
              <div>
                <h2 className="modal-title">Prescription & Clinical Notes</h2>
                <p className="modal-subtitle">Add medications and visit details</p>
              </div>
              <button className="btn btn-icon" onClick={() => setPrescriptionModal(null)}><X size={20} /></button>
            </div>

            <div className="modal-body" style={{ maxHeight: '70vh', overflowY: 'auto', padding: '1.5rem' }}>
              
              {/* Diagnosis */}
              <div style={{ marginBottom: '1.5rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--on-surface)', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Stethoscope size={18} style={{ color: 'var(--primary)' }} /> Diagnosis
                </h3>
                <input
                  className="form-input"
                  style={{ borderRadius: '0.75rem', background: 'white' }}
                  value={rxDiagnosis}
                  onChange={e => setRxDiagnosis(e.target.value)}
                  placeholder="e.g. Acute Pulpitis, Dental Caries, Gingivitis"
                />
              </div>

              {/* Prescription Items */}
              <div style={{ marginBottom: '2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--on-surface)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Plus size={18} style={{ color: 'var(--primary)' }} /> Medicines
                  </h3>
                  <button className="btn btn-sm btn-outline" onClick={addRxItem}>
                    <Plus size={14} /> Add Medicine
                  </button>
                </div>

                <div className="table-wrapper" style={{ border: '1px solid var(--outline-variant)', borderRadius: '0.75rem', overflowX: 'auto', background: 'white' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', minWidth: '750px' }}>
                    <thead>
                      <tr style={{ background: 'var(--surface-container-low)', textAlign: 'left' }}>
                        <th style={{ padding: '0.75rem 0.5rem', width: '50px', textAlign: 'center' }}></th>
                        <th style={{ padding: '0.75rem 0.5rem', fontSize: '0.75rem', fontWeight: 800, width: '28%', color: 'var(--on-surface-variant)' }}>MEDICINE NAME</th>
                        <th style={{ padding: '0.75rem 0.5rem', fontSize: '0.75rem', fontWeight: 800, width: '15%', color: 'var(--on-surface-variant)' }}>DOSAGE</th>
                        <th style={{ padding: '0.75rem 0.5rem', fontSize: '0.75rem', fontWeight: 800, width: '15%', color: 'var(--on-surface-variant)' }}>FREQ</th>
                        <th style={{ padding: '0.75rem 0.5rem', fontSize: '0.75rem', fontWeight: 800, width: '12%', color: 'var(--on-surface-variant)' }}>DUR</th>
                        <th style={{ padding: '0.75rem 0.5rem', fontSize: '0.75rem', fontWeight: 800, width: '25%', color: 'var(--on-surface-variant)' }}>NOTES</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rxItems.length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ padding: '2rem', textAlign: 'center', color: 'var(--on-surface-variant)', fontSize: '0.88rem', background: 'white' }}>
                            No medicines added. Click &quot;Add Medicine&quot; to start.
                          </td>
                        </tr>
                      ) : (
                        rxItems.map((item, idx) => (
                          <tr key={idx} style={{ background: 'white', borderTop: '1px solid var(--outline-variant)' }}>
                            <td style={{ padding: '0.35rem', textAlign: 'center' }}>
                              <button 
                                type="button"
                                onClick={() => removeRxItem(idx)}
                                style={{ 
                                  width: '28px',
                                  height: '28px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  background: 'rgba(239, 68, 68, 0.1)', 
                                  color: 'var(--danger)', 
                                  border: '1px solid rgba(239, 68, 68, 0.2)',
                                  borderRadius: '0.4rem',
                                  cursor: 'pointer',
                                }}
                                title="Remove row"
                              >
                                <X size={14} strokeWidth={3} />
                              </button>
                            </td>
                            <td style={{ padding: '0.35rem' }}>
                              <input className="form-input" style={{ width: '100%', border: '1px solid var(--outline-variant)', background: 'var(--surface-container-low)', fontSize: '0.8rem', height: '2.4rem', padding: '0 0.5rem' }} value={item.medicineName} onChange={e => updateRxItem(idx, 'medicineName', e.target.value)} placeholder="Medicine Name" />
                            </td>
                            <td style={{ padding: '0.35rem' }}>
                              <input className="form-input" style={{ width: '100%', border: '1px solid var(--outline-variant)', background: 'var(--surface-container-low)', fontSize: '0.8rem', height: '2.4rem', padding: '0 0.5rem' }} value={item.dosage} onChange={e => updateRxItem(idx, 'dosage', e.target.value)} placeholder="1 tab" />
                            </td>
                            <td style={{ padding: '0.35rem' }}>
                              <input className="form-input" style={{ width: '100%', border: '1px solid var(--outline-variant)', background: 'var(--surface-container-low)', fontSize: '0.8rem', height: '2.4rem', padding: '0 0.5rem' }} value={item.frequency} onChange={e => updateRxItem(idx, 'frequency', e.target.value)} placeholder="1-0-1" />
                            </td>
                            <td style={{ padding: '0.35rem' }}>
                              <input className="form-input" style={{ width: '100%', border: '1px solid var(--outline-variant)', background: 'var(--surface-container-low)', fontSize: '0.8rem', height: '2.4rem', padding: '0 0.5rem' }} value={item.duration} onChange={e => updateRxItem(idx, 'duration', e.target.value)} placeholder="5d" />
                            </td>
                            <td style={{ padding: '0.35rem' }}>
                              <input className="form-input" style={{ width: '100%', border: '1px solid var(--outline-variant)', background: 'var(--surface-container-low)', fontSize: '0.8rem', height: '2.4rem', padding: '0 0.5rem' }} value={item.instructions} onChange={e => updateRxItem(idx, 'instructions', e.target.value)} placeholder="Eat after food" />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Notes */}
              <div>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--on-surface)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <FileText size={18} style={{ color: 'var(--primary)' }} /> Clinical Notes
                </h3>
                <textarea
                  className="form-textarea"
                  rows={4}
                  value={rxNotes}
                  onChange={e => setRxNotes(e.target.value)}
                  placeholder="Record diagnosis, observations, or general advice for the patient..."
                  style={{ borderRadius: '0.75rem', background: 'white' }}
                />
              </div>
            </div>

            <div className="modal-footer" style={{ borderTop: '1px solid var(--outline-variant)', padding: '1.25rem 1.5rem', display: 'flex', justifyContent: 'space-between', background: 'var(--surface-container-lowest)' }}>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button 
                  className="btn btn-outline" 
                  onClick={() => {
                    const appt = appointments.find(a => a.id === prescriptionModal);
                    if (appt) setDownloadPrescriptionAppt({ ...appt, prescription: rxItems, notes: rxNotes, diagnosis: rxDiagnosis });
                  }}
                  disabled={rxItems.length === 0 && !rxNotes && !rxDiagnosis}
                >
                  <Printer size={16} /> Print Prescription
                </button>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button className="btn btn-ghost" onClick={() => setPrescriptionModal(null)}>Cancel</button>
                <button className="btn btn-primary" onClick={handleSavePrescription}>Save Rx & Notes</button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* ═══ PDF Settings Modal ═══ */}
      {downloadPrescriptionAppt && (
        <div className="modal-overlay" onClick={() => setDownloadPrescriptionAppt(null)} style={{ background: 'var(--scrim-color, rgba(15, 23, 42, 0.4))', backdropFilter: 'blur(8px)', zIndex: 1000 }}>
          <div className="modal-content" style={{ maxWidth: '400px', margin: '1rem', borderRadius: '1.5rem' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title" style={{ fontSize: '1.25rem', fontWeight: 800 }}>Print Options</h2>
              <button className="btn btn-icon" onClick={() => setDownloadPrescriptionAppt(null)}><X size={20} /></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
              <div className="form-group">
                <label className="form-label">Theme Color</label>
                <select className="form-select" value={pdfTheme} onChange={e => setPdfTheme(e.target.value as any)}>
                  <option value="blue">Medical Blue (Default)</option>
                  <option value="green">Mint Green</option>
                  <option value="purple">Royal Purple</option>
                  <option value="rose">Rose Gold</option>
                  <option value="teal">Ocean Teal</option>
                  <option value="monochrome">Minimal Monochrome</option>
                </select>
              </div>
              <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input type="checkbox" id="watermarkCheck" checked={pdfWatermark} onChange={e => setPdfWatermark(e.target.checked)} style={{ cursor: 'pointer', width: '1.1rem', height: '1.1rem' }} />
                <label htmlFor="watermarkCheck" style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--on-surface)' }}>Add Clinic Watermark</label>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem' }}>
              <button className="btn" style={{ flex: 1, background: 'var(--surface-container-low)' }} onClick={() => setDownloadPrescriptionAppt(null)}>Cancel</button>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => { generatePrescriptionPDF(downloadPrescriptionAppt, pdfTheme, pdfWatermark); setDownloadPrescriptionAppt(null); }}>
                <Printer size={18} /> Generate PDF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ Add New Patient Full Modal ═══ */}
      {showAddPatientModal && (
        <div className="modal-overlay" onClick={() => setShowAddPatientModal(false)} style={{ zIndex: 1100 }}>
          <div className="modal-content" style={{ width: '600px', maxHeight: '90vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Add New Patient</h2>
              <button className="btn btn-icon" onClick={() => setShowAddPatientModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleAddNewPatient}>
              <div className="grid grid-2 gap-4">
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label className="form-label">Full Name *</label>
                  <input
                    required
                    className="form-input"
                    value={newPatientForm.name || ''}
                    onChange={e => setNewPatientForm({ ...newPatientForm, name: e.target.value })}
                    placeholder="Patient name"
                    autoFocus
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <input
                    className="form-input"
                    value={newPatientForm.phone || ''}
                    onChange={e => setNewPatientForm({ ...newPatientForm, phone: e.target.value })}
                    placeholder="9876543210"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Email</label>
                  <input
                    type="email"
                    className="form-input"
                    value={newPatientForm.email || ''}
                    onChange={e => setNewPatientForm({ ...newPatientForm, email: e.target.value })}
                    placeholder="patient@email.com"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Date of Birth</label>
                  <input
                    type="date"
                    className="form-input"
                    value={newPatientForm.dob || ''}
                    onChange={e => setNewPatientForm({ ...newPatientForm, dob: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Gender</label>
                  <select
                    className="form-select"
                    value={newPatientForm.gender || ''}
                    onChange={e => setNewPatientForm({ ...newPatientForm, gender: e.target.value })}
                  >
                    <option value="">Select...</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label className="form-label">Address</label>
                  <input
                    className="form-input"
                    value={newPatientForm.address || ''}
                    onChange={e => setNewPatientForm({ ...newPatientForm, address: e.target.value })}
                    placeholder="Full address"
                  />
                </div>
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label className="form-label">Medical History</label>
                  <textarea
                    className="form-textarea"
                    rows={2}
                    value={newPatientForm.medicalHistory || ''}
                    onChange={e => setNewPatientForm({ ...newPatientForm, medicalHistory: e.target.value })}
                    placeholder="Pre-existing conditions..."
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Allergies</label>
                  <input
                    className="form-input"
                    value={newPatientForm.allergies || ''}
                    onChange={e => setNewPatientForm({ ...newPatientForm, allergies: e.target.value })}
                    placeholder="Known allergies"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Blood Group</label>
                  <select
                    className="form-select"
                    value={newPatientForm.bloodGroup || ''}
                    onChange={e => setNewPatientForm({ ...newPatientForm, bloodGroup: e.target.value })}
                  >
                    <option value="">Select...</option>
                    <option value="A+">A+</option>
                    <option value="A-">A-</option>
                    <option value="B+">B+</option>
                    <option value="B-">B-</option>
                    <option value="AB+">AB+</option>
                    <option value="AB-">AB-</option>
                    <option value="O+">O+</option>
                    <option value="O-">O-</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.25rem' }}>
                <button type="button" className="btn" onClick={() => setShowAddPatientModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary"><UserPlus size={16} /> Add & Select Patient</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═══ Quick View Modal ═══ */}
      {quickViewAppt && (() => {
        const patient = patients.find(p => p.id === quickViewAppt.patientId);
        const apptCost = (quickViewAppt.treatments || []).reduce((s, t) => s + (t.cost || 0), 0);
        const dateObj = new Date(quickViewAppt.date + 'T00:00:00');
        return (
          <div className="modal-overlay" onClick={() => setQuickViewAppt(null)}>
            <div className="appt-modal" style={{ maxWidth: '500px', width: '90%' }} onClick={e => e.stopPropagation()}>
              <div className="appt-modal-header" style={{ borderBottom: '1px solid var(--outline-variant)', paddingBottom: '1rem', marginBottom: '1rem' }}>
                <h2 className="appt-modal-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Eye size={22} color="var(--primary)" /> Appointment Details
                </h2>
                <button className="btn btn-icon" onClick={() => setQuickViewAppt(null)}><X size={20} /></button>
              </div>
              <div style={{ padding: '0 1.5rem 1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
                  <div>
                    <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: '0 0 0.25rem 0', color: 'var(--on-surface)' }}>{patient?.name}</h3>
                    <div style={{ fontSize: '0.85rem', color: 'var(--on-surface-variant)' }}>{patient?.phone}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 700, color: 'var(--primary)', fontSize: '0.95rem' }}>{dateObj.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--on-surface-variant)', fontWeight: 600 }}>{quickViewAppt.time}</div>
                  </div>
                </div>

                <div style={{ 
                  background: 'var(--surface-container-lowest)', 
                  border: '1px solid var(--outline-variant)', 
                  borderRadius: '0.75rem', 
                  padding: '1rem', 
                  marginBottom: '1.25rem' 
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--on-surface-variant)', fontWeight: 600, textTransform: 'uppercase' }}>Treatment</span>
                    <span style={{ fontWeight: 700 }}>{quickViewAppt.treatmentType || 'N/A'}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--on-surface-variant)', fontWeight: 600, textTransform: 'uppercase' }}>Status</span>
                    <span style={{ 
                      fontWeight: 700, 
                      color: quickViewAppt.status === 'Completed' ? '#10b981' : quickViewAppt.status === 'Cancelled' ? '#ef4444' : '#0ea5e9',
                      background: quickViewAppt.status === 'Completed' ? '#ecfdf5' : quickViewAppt.status === 'Cancelled' ? '#fef2f2' : '#f0f9ff',
                      padding: '0.2rem 0.6rem',
                      borderRadius: '1rem',
                      fontSize: '0.75rem'
                    }}>{quickViewAppt.status}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--on-surface-variant)', fontWeight: 600, textTransform: 'uppercase' }}>Total Cost</span>
                    <span style={{ fontWeight: 800 }}>₹{apptCost.toLocaleString()}</span>
                  </div>
                </div>

                {quickViewAppt.notes && (
                  <div style={{ marginBottom: '1.25rem' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--on-surface-variant)', textTransform: 'uppercase', marginBottom: '0.5rem', letterSpacing: '0.05em' }}>Doctor's Notes</div>
                    <div style={{ 
                      background: 'rgba(14, 165, 233, 0.05)', 
                      borderLeft: '3px solid var(--primary)', 
                      padding: '0.85rem 1rem', 
                      borderRadius: '0 0.5rem 0.5rem 0',
                      fontSize: '0.9rem',
                      lineHeight: '1.6',
                      color: 'var(--on-surface)'
                    }}>
                      {quickViewAppt.notes}
                    </div>
                  </div>
                )}
                
                {quickViewAppt.treatments && quickViewAppt.treatments.length > 0 && (
                  <div style={{ marginBottom: '1.25rem' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--on-surface-variant)', textTransform: 'uppercase', marginBottom: '0.5rem', letterSpacing: '0.05em' }}>Teeth Addressed</div>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {quickViewAppt.treatments.map(t => (
                        <span key={t.id} style={{
                          background: 'white', border: '1px solid var(--outline-variant)', padding: '0.3rem 0.75rem',
                          borderRadius: '1rem', fontSize: '0.8rem', fontWeight: 600, boxShadow: '0 1px 2px rgba(0,0,0,0.05)', color: 'var(--on-surface)'
                        }}>Tooth #{t.toothNumber}</span>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                  <button className="btn" onClick={() => setQuickViewAppt(null)}>Close</button>
                  <button className="btn btn-primary" style={{ marginLeft: '0.75rem' }} onClick={() => {
                    setQuickViewAppt(null);
                    openEdit(quickViewAppt);
                  }}>
                    <Edit2 size={16} style={{ marginRight: '0.4rem' }} /> Edit Appointment
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

    </div>
  );
}
