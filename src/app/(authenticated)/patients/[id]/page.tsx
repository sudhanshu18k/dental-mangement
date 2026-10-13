'use client';

import React, { useMemo, useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { usePatientsStore, useClinicStore, useInvoicesStore, useAppointmentsStore } from '@/store';
import { useSyncPatients } from '@/hooks/data';
import {
  ArrowLeft, Phone, Mail, MapPin, Calendar, User, AlertCircle,
  FileText, IndianRupee, CalendarDays, Clock, Stethoscope,
  ArrowRight, CheckCircle2, Timer, FileDown,
  Receipt, Activity, CreditCard, Shield, StickyNote, Save,
  X, Plus, Printer, Link as LinkIcon, Edit3, MessageCircle, Trash2, ChevronDown, ChevronUp
} from 'lucide-react';
import { where, orderBy } from 'firebase/firestore';

import dynamic from 'next/dynamic';
import { Invoice, Appointment, RxItem, InvoiceItem, Patient } from '@/types';
import { useClinicCollection } from '@/hooks/useClinicCollection';

const ToothChart = dynamic(() => import('@/components/ToothChart'), {
  loading: () => <div className="p-8 text-center text-sm text-slate-400">Loading dental chart...</div>,
  ssr: false,
});

import { generateInvoicePDF, convertNumberToWords } from '@/lib/invoicePdf';

export default function PatientProfilePage() {
  const params = useParams();
  const router = useRouter();
  const patientId = params.id as string;
  const patients = usePatientsStore((s) => s.patients);
  const updatePatient = usePatientsStore((s) => s.updatePatient);
  const activeClinicId = useClinicStore((s) => s.activeClinicId);
  const activeClinic = useClinicStore((s) => s.activeClinic);
  const updateInvoice = useInvoicesStore((s) => s.updateInvoice);
  const updateAppointment = useAppointmentsStore((s) => s.updateAppointment);

  // Sync patients from Firestore so data is available even on direct navigation
  const { isLoading: patientsLoading } = useSyncPatients(activeClinicId);

  const patient = patients.find(p => p.id === patientId);

  // Query this patient's appointments directly from Firestore (full history, not just store's 60-day window)
  const { data: rawAppointments } = useClinicCollection<Appointment>({
    clinicId: activeClinicId,
    collectionName: 'appointments',
    constraints: [where('patientId', '==', patientId)],
    pageSize: 200,
  });
  const appointments = useMemo(() => {
    return [...rawAppointments].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [rawAppointments]);

  // Query this patient's invoices directly from Firestore (full history)
  const { data: rawInvoices } = useClinicCollection<Invoice>({
    clinicId: activeClinicId,
    collectionName: 'invoices',
    constraints: [where('patientId', '==', patientId)],
    pageSize: 200,
  });
  const invoices = useMemo(() => {
    return [...rawInvoices].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [rawInvoices]);

  // Doctor notes local state
  const [notesText, setNotesText] = useState<string | null>(null);
  const [notesSaved, setNotesSaved] = useState(false);
  const displayNotes = notesText !== null ? notesText : (patient?.notes || '');

  const handleSaveNotes = () => {
    if (!patient) return;
    updatePatient(patient.id, { notes: displayNotes });
    setNotesSaved(true);
    setNotesText(null);
    setTimeout(() => setNotesSaved(false), 2000);
  };

  // Prescription Modal State
  const [prescriptionModal, setPrescriptionModal] = useState<string | null>(null);
  const [rxItems, setRxItems] = useState<RxItem[]>([]);
  const [rxNotes, setRxNotes] = useState('');
  const [rxDiagnosis, setRxDiagnosis] = useState('');

  // Invoice Editing Modal State
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [editDiscount, setEditDiscount] = useState(0);
  const [editTax, setEditTax] = useState(18);
  const [editStatus, setEditStatus] = useState<'Paid' | 'Pending' | 'Partially Paid'>('Pending');
  const [editAmountPaid, setEditAmountPaid] = useState<number | ''>('');
  const [editGender, setEditGender] = useState('');
  const [editAge, setEditAge] = useState('');
  const [editWords, setEditWords] = useState('');
  const [editThankYou, setEditThankYou] = useState('Thank you for choosing us.');
  const [editNotes, setEditNotes] = useState('');
  const [editItems, setEditItems] = useState<InvoiceItem[]>([]);
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);

  // Timeline Expanded State
  const [expandedTimelineNodes, setExpandedTimelineNodes] = useState<Record<string, boolean>>({});

  const toggleTimelineNode = (appId: string) => {
    setExpandedTimelineNodes(prev => ({ ...prev, [appId]: !prev[appId] }));
  };

  // Function to open editing invoice
  const openEditInvoice = (inv: Invoice) => {
    let defaultThankYou = 'Thank you for choosing us.';
    try {
      const saved = localStorage.getItem('clinicSettings');
      if (saved) {
        const data = JSON.parse(saved);
        if (data.clinicName) defaultThankYou = `Thank you for choosing ${data.clinicName}.`;
      }
    } catch {}

    setEditingInvoice(inv);
    setEditDiscount(inv.discount);
    setEditTax(inv.tax);
    setEditStatus(inv.status);
    setEditAmountPaid(inv.amountPaid || 0);
    setEditGender(inv.patientGender || patient?.gender || '');
    setEditAge(inv.patientAge || patient?.age || '');
    setEditWords(inv.amountInWords || '');
    setEditThankYou(inv.thankYouMessage || defaultThankYou);
    setEditNotes(inv.notes || '');
    setEditItems(inv.items && inv.items.length > 0 ? inv.items : [{ description: '', amount: 0 }]);
  };

  // Derived amounts for editing
  const editSubtotal = useMemo(() => {
    if (!editingInvoice) return 0;
    if (editingInvoice.appointmentId) {
      const appt = appointments.find(a => a.id === editingInvoice.appointmentId);
      return appt?.treatments.reduce((acc, t) => acc + t.cost, 0) || 0;
    } else {
      return editItems.reduce((acc, item) => acc + (item.amount || 0), 0);
    }
  }, [editingInvoice, editItems, appointments]);

  const editDiscountAmt = editSubtotal * editDiscount / 100;
  const editTaxAmt = (editSubtotal - editDiscountAmt) * editTax / 100;
  const editFinalAmount = editSubtotal - editDiscountAmt + editTaxAmt;

  // Sync amount in words
  useEffect(() => {
    if (editingInvoice) {
      setEditWords(convertNumberToWords(editFinalAmount));
    }
  }, [editFinalAmount, editingInvoice]);

  const handleSaveInvoice = () => {
    if (!editingInvoice) return;

    let paidAmt = editingInvoice.amountPaid || 0;
    let finalStatus = editStatus;
    
    if (editStatus === 'Paid') {
      paidAmt = editFinalAmount;
    } else if (editStatus === 'Pending') {
      paidAmt = 0;
    } else if (editStatus === 'Partially Paid') {
      paidAmt = Number(editAmountPaid) || 0;
      if (paidAmt >= editFinalAmount) {
        finalStatus = 'Paid';
        paidAmt = editFinalAmount;
      } else if (paidAmt <= 0) {
        finalStatus = 'Pending';
        paidAmt = 0;
      }
    }

    const invoiceData: Partial<Invoice> = {
      discount: editDiscount,
      tax: editTax,
      status: finalStatus,
      amountPaid: paidAmt,
      patientGender: editGender,
      patientAge: editAge,
      amountInWords: editWords,
      thankYouMessage: editThankYou,
      notes: editNotes,
      finalAmount: editFinalAmount,
      treatmentCost: editSubtotal,
    };

    const diff = paidAmt - (editingInvoice.amountPaid || 0);
    if (diff !== 0) {
      const newPayment = {
        id: 'pay_' + Date.now(),
        date: new Date().toISOString().split('T')[0],
        amount: diff,
        method: 'Cash',
        refNo: 'Status Change',
        collectedBy: 'Staff',
        receiptNo: 'REC-' + Date.now().toString().slice(-6).toUpperCase(),
        notes: 'Adjusted in Edit Invoice'
      };
      invoiceData.payments = [...(editingInvoice.payments || []), newPayment];
    }

    if (!editingInvoice.appointmentId) {
      invoiceData.items = editItems.filter(i => i.description || i.amount > 0);
    }
    updateInvoice(editingInvoice.id, invoiceData);
    
    // Also sync patient record if age/gender edited
    if (patient) {
      const updates: Partial<Patient> = {};
      if (editGender && editGender !== patient.gender) updates.gender = editGender as any;
      if (editAge && editAge !== patient.age) updates.age = editAge;
      if (Object.keys(updates).length > 0) {
        updatePatient(patient.id, updates);
      }
    }
    
    setEditingInvoice(null);
  };

  const patientAppointments = useMemo(() =>
    [...appointments.filter(a => a.patientId === patientId)]
      .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time)),
    [patientId, appointments]
  );

  const recentPrescriptionAppt = useMemo(() => {
    return [...patientAppointments]
      .filter(a => a.status === 'Completed' && ((a.prescription && a.prescription.length > 0) || a.diagnosis || a.notes))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
  }, [patientAppointments]);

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

  const generatePrescriptionPDF = async (appt: Appointment) => {
    if (!patient) return;

    const { default: jsPDF } = await import('jspdf');
    const { default: autoTable } = await import('jspdf-autotable');

    const doc = new jsPDF();
    const docWidth = doc.internal.pageSize.getWidth();

    // Clinic Branding (Firestore-first, localStorage fallback)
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

    doc.setFontSize(22);
    doc.setTextColor(14, 165, 233); // primary
    doc.text(clinicName.toUpperCase(), 15, 25);
    
    doc.setFontSize(10);
    doc.setTextColor(80, 80, 80);
    doc.text(clinicAddress || 'Address not set', 15, 32);
    doc.text(`Phone: ${clinicPhone || 'Not set'}`, 15, 37);
    
    doc.setDrawColor(14, 165, 233);
    doc.setFontSize(24);
    doc.setTextColor(14, 165, 233); // var(--primary)
    doc.setFont('helvetica', 'bold');
    doc.text(clinicName.toUpperCase(), 15, 25);
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(80, 80, 80);
    doc.text(clinicAddress || 'Address not set', 15, 31);
    doc.text(`Contact: ${clinicPhone || 'Not set'}`, 15, 36);
    
    doc.setDrawColor(14, 165, 233);
    doc.setLineWidth(0.8);
    doc.line(15, 42, docWidth - 15, 42);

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
    let age: string | number = 'N/A';
    if (!isNaN(birthDate.getTime())) {
      age = today.getFullYear() - birthDate.getFullYear();
      const m = today.getMonth() - birthDate.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
    }

    doc.text(`${age} yrs / ${patient.gender}`, 45, 57);
    doc.text(`${new Date(appt.date).toLocaleDateString('en-IN')} ${appt.time}`, docWidth - 42, 52);
    
    doc.setDrawColor(240, 240, 240);
    doc.line(15, 65, docWidth - 15, 65);

    let currentY = 75;

    if (appt.diagnosis) {
      doc.setFontSize(11);
      doc.setTextColor(14, 165, 233);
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
    doc.setTextColor(14, 165, 233);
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
      headStyles: { fillColor: [14, 165, 233], textColor: [255, 255, 255], fontStyle: 'bold' },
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
      doc.setTextColor(14, 165, 233);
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

  // Patient invoices
  const patientInvoices = useMemo(() =>
    invoices.filter(i => i.patientId === patientId),
    [patientId, invoices]
  );

  // Stats
  const stats = useMemo(() => {
    const completed = patientAppointments.filter(a => a.status === 'Completed').length;
    const scheduled = patientAppointments.filter(a => a.status === 'Scheduled').length;
    const totalBilled = patientInvoices.reduce((s, i) => s + i.finalAmount, 0);
    const totalPaid = patientInvoices.filter(i => i.status === 'Paid').reduce((s, i) => s + i.finalAmount, 0);
    const allTreatments = patientAppointments.flatMap(a => a.treatments || []);
    const treatmentCost = allTreatments.reduce((s, t) => s + (t.cost || 0), 0);
    const today = new Date().toISOString().split('T')[0];
    const upcomingFollowUps = allTreatments.filter(t => t.followUpDate && t.followUpDate >= today).length;

    return {
      totalVisits: patientAppointments.length,
      completed,
      scheduled,
      cancelled: patientAppointments.filter(a => a.status === 'Cancelled').length,
      totalBilled,
      totalPaid,
      outstanding: totalBilled - totalPaid,
      treatmentCost,
      totalTreatments: allTreatments.length,
      upcomingFollowUps,
    };
  }, [patientAppointments, patientInvoices]);

  // Patient age
  const age = useMemo(() => {
    if (!patient?.dob) return null;
    const dob = new Date(patient.dob);
    // eslint-disable-next-line react-hooks/purity
    const diff = Date.now() - dob.getTime();
    return Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
  }, [patient?.dob]);

  // First visit date (patient since)
  const patientSince = useMemo(() => {
    if (patientAppointments.length === 0) return null;
    const earliest = [...patientAppointments].sort((a, b) => a.date.localeCompare(b.date))[0];
    return earliest.date;
  }, [patientAppointments]);

  // Tooth chart data
  const toothChartData = useMemo(() =>
    patientAppointments.flatMap(app =>
      (app.treatments || []).map(t => ({
        toothNumber: t.toothNumber,
        notes: t.notes,
        cost: t.cost,
        date: app.date,
        status: app.status as 'Completed' | 'Scheduled' | 'Cancelled',
        qrCode: t.qrCode,
        qrCodes: t.qrCodes,
      }))
    ),
    [patientAppointments]
  );

  const getClinicSettings = () => {
    let clinicName = activeClinic?.name || 'SmileSync Dental';
    let clinicAddress = activeClinic?.address || '123 Healthcare Avenue, Medical District';
    let clinicPhone = activeClinic?.phone || '+91 98765 43210';
    let clinicUPI = activeClinic?.upi || '';
    // Fallback: read from localStorage for backward compatibility
    if (!activeClinic?.name) {
      try {
        const saved = localStorage.getItem('smilesync_clinic');
        if (saved) {
          const data = JSON.parse(saved);
          if (data.clinicName) clinicName = data.clinicName;
          if (data.clinicAddress) clinicAddress = data.clinicAddress;
          if (data.clinicPhone) clinicPhone = data.clinicPhone;
          if (data.clinicUPI) clinicUPI = data.clinicUPI;
        }
      } catch { /* fallback */ }
    }
    return { clinicName, clinicAddress, clinicPhone, clinicUPI };
  };

  const handleSendWhatsApp = (inv: Invoice) => {
    if (!patient || !patient.phone) {
      alert("No patient phone number found for sending WhatsApp reminder.");
      return;
    }
    const { clinicName, clinicUPI } = getClinicSettings();
    const cleanClinic = clinicName || 'SmileSync Dental Clinic';

    const paidAmount = inv.status === 'Paid' 
      ? Number(inv.finalAmount || 0) 
      : inv.status === 'Pending' 
        ? 0 
        : Number((inv.amountPaid !== undefined ? inv.amountPaid : (inv as any).paidAmount) ?? (inv.payments?.reduce((s, p) => s + (p.amount || 0), 0)) ?? 0);
    const dueAmount = Math.max(0, Number(inv.finalAmount || 0) - Number(paidAmount || 0));

    const totalBill = Number(inv.finalAmount || 0);
    const invoiceNo = inv.id.slice(-6).toUpperCase();

    let formattedDate = inv.date;
    try {
      if (inv.date) {
        const d = new Date(inv.date);
        if (!isNaN(d.getTime())) {
          formattedDate = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
        }
      } else {
        formattedDate = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      }
    } catch {
      formattedDate = inv.date || new Date().toISOString().split('T')[0];
    }

    let phoneStr = patient.phone.replace(/[^0-9]/g, '');
    if (phoneStr.length === 10) {
      phoneStr = '91' + phoneStr;
    }

    if (dueAmount <= 0) {
      const receiptMsg = 
`🦷 ${cleanClinic}

Hello ${patient.name},

Thank you for your visit to ${cleanClinic}!

Invoice: #${invoiceNo}
Date: ${formattedDate}

Total Bill: ₹${totalBill.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
Paid: ₹${totalBill.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
Outstanding Due: ₹0.00

🧾 Payment Status: FULLY PAID

Thank you!
${cleanClinic}`;
      const url = `https://wa.me/${phoneStr}?text=${encodeURIComponent(receiptMsg)}`;
      window.open(url, '_blank');
      return;
    }

    const rawUPI = (clinicUPI || '').trim();
    const isUPIConfigured = Boolean(rawUPI && rawUPI.toLowerCase() !== 'smilesync@upi' && rawUPI.includes('@'));

    if (!isUPIConfigured) {
      alert("⚠️ Clinic UPI ID is not configured. Add it in Clinic Settings to enable 1-tap payment reminders.\n\nA reminder message will be sent without the direct UPI link.");
    }

    const upiDeepLink = isUPIConfigured
      ? `upi://pay?pa=${encodeURIComponent(rawUPI)}&pn=${encodeURIComponent(cleanClinic)}&am=${dueAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`Invoice #${invoiceNo}`)}`
      : '';

    const paymentSection = isUPIConfigured
      ? `💳 Pay instantly via UPI:\n${upiDeepLink}\n\nClinic UPI ID:\n${rawUPI}`
      : `💳 Payment Modes:\nCash, Card, or UPI at the clinic reception.`;

    const reminderMsg = 
`🦷 ${cleanClinic}

Hello ${patient.name},

This is a friendly reminder regarding your pending dental bill.

Invoice: #${invoiceNo}
Date: ${formattedDate}

Total Bill: ₹${totalBill.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
Paid: ₹${paidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
Outstanding Due: ₹${dueAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}

${paymentSection}

Thank you!
${cleanClinic}`;

    const url = `https://wa.me/${phoneStr}?text=${encodeURIComponent(reminderMsg)}`;
    window.open(url, '_blank');
  };

  const handleCancelPayment = (invoice: Invoice, paymentId: string, idx: number) => {
    if (!window.confirm("Are you sure you want to cancel this payment transaction? This will restore the balance due.")) return;

    const updatedPayments = (invoice.payments || []).filter((p, i) => {
      if (paymentId && p.id) {
        return p.id !== paymentId;
      }
      return i !== idx;
    });

    const newAmountPaid = updatedPayments.reduce((sum, p) => sum + p.amount, 0);
    const finalAmt = invoice.finalAmount;
    const newStatus: Invoice['status'] = newAmountPaid >= finalAmt 
      ? 'Paid' 
      : newAmountPaid > 0 
        ? 'Partially Paid' 
        : 'Pending';

    updateInvoice(invoice.id, {
      payments: updatedPayments,
      amountPaid: newAmountPaid,
      status: newStatus
    });
  };

  // PDF download (same as billing page)

  const handleDownloadPDF = async (inv: Invoice) => {
    const settings = getClinicSettings();
    const appt = appointments.find(a => a.id === inv.appointmentId);
    
    await generateInvoicePDF(
      inv,
      patient,
      appt,
      settings,
      'nexora',
      true
    );
  };


  // Format date
  const fmt = (d: string) => {
    try { return new Date(d).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }); }
    catch { return d; }
  };

  // Show loading while patients are being synced
  if (patientsLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="spinner" style={{ width: '2.5rem', height: '2.5rem', border: '3px solid var(--outline-variant, #e2e8f0)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 1rem' }} />
          <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.95rem' }}>Loading patient data...</p>
        </div>
      </div>
    );
  }

  // If patient not found
  if (!patient) {
    return (
      <div>
        <button className="btn" onClick={() => router.push('/patients')} style={{ marginBottom: '1rem' }}>
          <ArrowLeft size={16} /> Back to Patients
        </button>
        <div className="card empty-state" style={{ padding: '3rem' }}>
          <User size={48} style={{ opacity: 0.25, marginBottom: '1rem' }} />
          <h2>Patient Not Found</h2>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.5rem' }}>This patient record does not exist or has been removed.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-page">
      {/* Back navigation */}
      <button className="profile-back-btn" onClick={() => router.push('/patients')}>
        <ArrowLeft size={16} /> Back to Patients
      </button>

      {/* ═══════════ PROFILE HEADER ═══════════ */}
      <div className="profile-header-card">
        <div className="profile-header-top">
          <div className="profile-avatar-lg">
            {patient.name.charAt(0).toUpperCase()}
          </div>
          <div className="profile-header-info">
            <div className="profile-name-row">
              <h1 className="profile-name">{patient.name}</h1>
              <div className="profile-badges">
                {patient.gender && (
                  <span className="badge badge-primary">{patient.gender}</span>
                )}
                {age !== null && (
                  <span className="badge" style={{ background: 'rgba(168,85,247,0.1)', color: 'var(--secondary)' }}>{age} yrs</span>
                )}
                {patient.allergies && patient.allergies !== 'None' && (
                  <span className="badge badge-danger">
                    <AlertCircle size={11} /> Allergies
                  </span>
                )}
              </div>
            </div>

            <div className="profile-contact-grid">
              {patient.phone && (
                <div className="profile-contact-item">
                  <Phone size={14} />
                  <span>{patient.phone}</span>
                </div>
              )}
              {patient.email && (
                <div className="profile-contact-item">
                  <Mail size={14} />
                  <span>{patient.email}</span>
                </div>
              )}
              {patient.address && (
                <div className="profile-contact-item">
                  <MapPin size={14} />
                  <span>{patient.address}</span>
                </div>
              )}
              {patient.dob && (
                <div className="profile-contact-item">
                  <Calendar size={14} />
                  <span>DOB: {fmt(patient.dob)}</span>
                </div>
              )}
            </div>

            {patientSince && (
              <div className="profile-since">
                <Clock size={12} />
                Patient since {fmt(patientSince)}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ═══════════ STATS ROW ═══════════ */}
      <div className="profile-stats-row">
        <div className="profile-stat-card">
          <div className="profile-stat-icon" style={{ background: 'var(--info-bg)', color: 'var(--primary)' }}>
            <CalendarDays size={20} />
          </div>
          <div>
            <span className="profile-stat-value">{stats.totalVisits}</span>
            <span className="profile-stat-label">Total Visits</span>
          </div>
        </div>
        <div className="profile-stat-card">
          <div className="profile-stat-icon" style={{ background: 'var(--success-bg)', color: 'var(--success)' }}>
            <CheckCircle2 size={20} />
          </div>
          <div>
            <span className="profile-stat-value">{stats.completed}</span>
            <span className="profile-stat-label">Completed</span>
          </div>
        </div>
        <div className="profile-stat-card">
          <div className="profile-stat-icon" style={{ background: 'var(--warning-bg)', color: 'var(--warning)' }}>
            <Timer size={20} />
          </div>
          <div>
            <span className="profile-stat-value">{stats.scheduled}</span>
            <span className="profile-stat-label">Scheduled</span>
          </div>
        </div>
        <div className="profile-stat-card">
          <div className="profile-stat-icon" style={{ background: 'rgba(168,85,247,0.1)', color: 'var(--secondary)' }}>
            <IndianRupee size={20} />
          </div>
          <div>
            <span className="profile-stat-value">₹{stats.totalBilled.toLocaleString()}</span>
            <span className="profile-stat-label">Total Billed</span>
          </div>
        </div>
      </div>

      {/* ═══════════ MAIN CONTENT GRID ═══════════ */}
      <div className="profile-grid">
        {/* Left Column */}
        <div className="profile-col-left">

          {/* ═══ Prominent Recent Prescription ═══ */}
          {recentPrescriptionAppt ? (
            <div className="card profile-section" style={{ border: '1px solid #e0f2fe', background: '#f8fafc' }}>
              <h3 className="profile-section-title" style={{ color: '#0369a1' }}>
                <LinkIcon size={16} /> Recent Prescription
                <span style={{ marginLeft: 'auto', fontSize: '0.7rem', color: '#64748b', fontWeight: 500 }}>
                  {fmt(recentPrescriptionAppt.date)}
                </span>
              </h3>
              
              {recentPrescriptionAppt.diagnosis && (
                <div style={{ marginBottom: '0.75rem' }}>
                  <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', color: '#94a3b8', fontWeight: 800, letterSpacing: '0.05em', marginBottom: '0.2rem' }}>Diagnosis</div>
                  <div style={{ fontWeight: 600, color: '#1e293b', fontSize: '0.9rem' }}>{recentPrescriptionAppt.diagnosis}</div>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginBottom: '1rem' }}>
                <div style={{ fontSize: '0.7rem', textTransform: 'uppercase', color: '#94a3b8', fontWeight: 800, letterSpacing: '0.05em' }}>Medications</div>
                {(recentPrescriptionAppt.prescription || []).slice(0, 3).map((item, idx) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#334155', background: 'white', padding: '0.4rem 0.6rem', borderRadius: '0.5rem', border: '1px solid #f1f5f9' }}>
                    <span style={{ fontWeight: 600 }}>{item.medicineName}</span>
                    <span style={{ color: '#64748b' }}>{item.dosage} • {item.frequency}</span>
                  </div>
                ))}
                {(recentPrescriptionAppt.prescription || []).length > 3 && (
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontStyle: 'italic' }}>+ {(recentPrescriptionAppt.prescription || []).length - 3} more items</div>
                )}
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button 
                  className="btn btn-sm" 
                  onClick={() => openPrescription(recentPrescriptionAppt)}
                  style={{ flex: 1, background: '#e0f2fe', color: '#0ea5e9', fontWeight: 700, borderRadius: '0.75rem', border: 'none' }}
                >
                  <FileText size={14} /> Edit Rx
                </button>
                <button 
                  className="btn btn-sm" 
                  onClick={() => generatePrescriptionPDF(recentPrescriptionAppt)}
                  style={{ flex: 1, background: 'white', color: '#64748b', border: '1px solid #e2e8f0', fontWeight: 600, borderRadius: '0.75rem' }}
                >
                  <Printer size={14} /> Print
                </button>
              </div>
            </div>
          ) : (
            <div className="card profile-section" style={{ border: '1px dashed #e2e8f0', background: 'rgba(255,255,255,0.5)', opacity: 0.8 }}>
               <h3 className="profile-section-title" style={{ opacity: 0.6 }}>
                <LinkIcon size={16} /> No Recent Rx
              </h3>
              <p style={{ fontSize: '0.8rem', color: '#94a3b8', textAlign: 'center', margin: '1rem 0' }}>
                No prescriptions recorded yet.
              </p>
            </div>
          )}


          {/* Medical Details */}
          {(patient.medicalHistory || (patient.allergies && patient.allergies !== 'None')) && (
            <div className="card profile-section">
              <h3 className="profile-section-title">
                <Shield size={16} /> Medical Details
              </h3>
              {patient.allergies && patient.allergies !== 'None' && (
                <div className="profile-medical-alert">
                  <AlertCircle size={15} />
                  <div>
                    <strong>Allergies</strong>
                    <span>{patient.allergies}</span>
                  </div>
                </div>
              )}
              {patient.medicalHistory && (
                <div className="profile-medical-note">
                  <FileText size={15} />
                  <div>
                    <strong>Medical History</strong>
                    <span>{patient.medicalHistory}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Doctor's Notes */}
          <div className="card profile-section">
            <h3 className="profile-section-title">
              <StickyNote size={16} /> Doctor&apos;s Notes
              {notesSaved && (
                <span style={{ marginLeft: 'auto', fontSize: '0.75rem', color: 'var(--success)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <CheckCircle2 size={13} /> Saved
                </span>
              )}
            </h3>
            <textarea
              className="form-textarea"
              rows={5}
              placeholder="Jot down general observations, visit remarks, or any notes about this patient..."
              value={displayNotes}
              onChange={e => { setNotesText(e.target.value); setNotesSaved(false); }}
              style={{
                width: '100%',
                resize: 'vertical',
                borderRadius: 'var(--radius-md)',
                border: '1px solid rgba(0,0,0,0.05)',
                padding: '1rem 1.15rem',
                fontSize: '0.92rem',
                lineHeight: '1.7',
                minHeight: '120px',
                background: '#fdfdfe',
                color: 'var(--on-surface)',
                transition: 'border-color 0.2s, box-shadow 0.2s',
              }}
            />
            {notesText !== null && notesText !== (patient?.notes || '') && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.75rem' }}>
                <button
                  className="btn btn-primary"
                  onClick={handleSaveNotes}
                  style={{
                    padding: '0.6rem 1.5rem',
                    fontSize: '0.85rem',
                    borderRadius: 'var(--radius-md)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                  }}
                >
                  <Save size={15} /> Save Notes
                </button>
              </div>
            )}
          </div>

          {/* Billing Summary */}
          <div className="card profile-section">
            <h3 className="profile-section-title">
              <CreditCard size={16} /> Billing Summary
            </h3>
            <div className="profile-billing-grid">
              <div className="profile-billing-item">
                <span className="profile-billing-label">Total Invoiced</span>
                <span className="profile-billing-value">₹{stats.totalBilled.toLocaleString()}</span>
              </div>
              <div className="profile-billing-item">
                <span className="profile-billing-label">Total Paid</span>
                <span className="profile-billing-value" style={{ color: 'var(--success)' }}>₹{stats.totalPaid.toLocaleString()}</span>
              </div>
              <div className="profile-billing-item">
                <span className="profile-billing-label">Outstanding</span>
                <span className="profile-billing-value" style={{ color: stats.outstanding > 0 ? 'var(--danger)' : 'var(--success)' }}>
                  ₹{stats.outstanding.toLocaleString()}
                </span>
              </div>
              <div className="profile-billing-item">
                <span className="profile-billing-label">Treatment Cost</span>
                <span className="profile-billing-value">₹{stats.treatmentCost.toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Tooth Chart */}
          <div className="card profile-section">
            <h3 className="profile-section-title">
              <Activity size={16} /> Dental Chart
            </h3>
            <ToothChart treatments={toothChartData} />
          </div>
        </div>

        {/* Right Column */}
        <div className="profile-col-right">

          {/* Treatment Timeline */}
          <div className="card profile-section">
            <h3 className="profile-section-title">
              <Stethoscope size={16} /> Treatment Timeline
              {stats.upcomingFollowUps > 0 && (
                <span className="badge badge-primary" style={{ marginLeft: 'auto', fontSize: '0.72rem' }}>
                  {stats.upcomingFollowUps} follow-up{stats.upcomingFollowUps > 1 ? 's' : ''}
                </span>
              )}
            </h3>

            {patientAppointments.length === 0 ? (
              <div className="empty-state" style={{ padding: '2rem' }}>
                <Stethoscope size={32} style={{ opacity: 0.2, marginBottom: '0.5rem' }} />
                <p>No appointments yet.</p>
              </div>
            ) : (
              <div className="timeline" style={{ paddingLeft: '1rem', borderLeft: '2px solid rgba(14, 165, 233, 0.15)', margin: '1rem 0' }}>
                {patientAppointments.map((app, idx) => {
                  const apptCost = (app.treatments || []).reduce((s, t) => s + (t.cost || 0), 0);
                  const linkedInv = patientInvoices.find(i => i.appointmentId === app.id);
                  const isExpanded = expandedTimelineNodes[app.id];
                  const dotColor = app.status === 'Completed' ? '#10b981' : app.status === 'Cancelled' ? '#ef4444' : '#f59e0b';
                  const dotGlow = app.status === 'Completed' ? 'rgba(16, 185, 129, 0.4)' : app.status === 'Cancelled' ? 'rgba(239, 68, 68, 0.4)' : 'rgba(245, 158, 11, 0.4)';

                  return (
                    <div key={app.id} style={{ position: 'relative', marginBottom: '1.5rem', animationDelay: `${idx * 0.05}s`, animation: 'fadeIn 0.5s ease backwards' }}>
                      {/* Glowing Dot */}
                      <div style={{
                        position: 'absolute',
                        left: '-1.4rem',
                        top: '1.25rem',
                        width: '14px',
                        height: '14px',
                        borderRadius: '50%',
                        background: dotColor,
                        boxShadow: `0 0 0 4px white, 0 0 12px ${dotGlow}`,
                        zIndex: 2,
                        transition: 'all 0.3s'
                      }} />
                      
                      {/* Timeline Card */}
                      <div style={{
                        background: isExpanded ? '#ffffff' : 'var(--surface-container-lowest)',
                        border: isExpanded ? `1px solid ${dotColor}` : '1px solid var(--outline-variant)',
                        borderRadius: '1rem',
                        boxShadow: isExpanded ? `0 8px 24px ${dotGlow.replace('0.4', '0.1')}` : '0 2px 10px rgba(0,0,0,0.02)',
                        transition: 'all 0.3s ease-in-out',
                        overflow: 'hidden'
                      }}>
                        {/* Header (Clickable to Expand/Collapse) */}
                        <div 
                          onClick={() => toggleTimelineNode(app.id)}
                          style={{
                            padding: '1rem 1.25rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            cursor: 'pointer',
                            background: isExpanded ? 'rgba(255, 255, 255, 0)' : 'transparent',
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--on-surface-variant)', letterSpacing: '0.05em', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                                <CalendarDays size={13} /> {fmt(app.date)}
                              </span>
                              <span style={{ fontSize: '0.75rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                                <Clock size={12} /> {app.time}
                              </span>
                            </div>
                            <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: 'var(--on-surface)' }}>
                              {app.treatmentType || 'General Checkup'}
                            </h4>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            {apptCost > 0 && <span style={{ fontWeight: 800, color: 'var(--on-surface)' }}>₹{apptCost.toLocaleString()}</span>}
                            <span style={{
                              background: dotColor + '15',
                              color: dotColor,
                              padding: '0.3rem 0.75rem',
                              borderRadius: '2rem',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                            }}>
                              {app.status}
                            </span>
                            <div style={{ color: 'var(--on-surface-variant)', transition: 'transform 0.3s', transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)' }}>
                              <ChevronDown size={18} />
                            </div>
                          </div>
                        </div>

                        {/* Collapsible Content */}
                        {isExpanded && (
                          <div style={{ padding: '0 1.25rem 1.25rem', borderTop: '1px dashed var(--outline-variant)', marginTop: '0.5rem', paddingTop: '1rem', animation: 'fadeIn 0.3s ease' }}>
                            
                            {/* Actions Row */}
                            {app.status === 'Completed' && (
                              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem' }}>
                                <button 
                                  className="btn btn-sm" 
                                  onClick={(e) => { e.stopPropagation(); openPrescription(app); }} 
                                  style={{ background: '#e0f2fe', color: '#0ea5e9', fontWeight: 700, borderRadius: '0.75rem', border: 'none', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                                >
                                  <LinkIcon size={14} /> {((app.prescription && app.prescription.length > 0) || app.notes || app.diagnosis) ? 'View Rx' : 'Write Rx'}
                                </button>
                                {((app.prescription && app.prescription.length > 0) || app.notes || app.diagnosis) && (
                                  <button
                                    className="btn btn-icon btn-sm"
                                    onClick={(e) => { e.stopPropagation(); generatePrescriptionPDF(app); }}
                                    style={{ background: 'var(--surface-container-high)', border: '1px solid var(--outline-variant)', borderRadius: '0.75rem', padding: '0 0.75rem' }}
                                  >
                                    <FileDown size={14} /> Print Rx
                                  </button>
                                )}
                              </div>
                            )}

                            {/* Treatments Details */}
                            {app.treatments && app.treatments.length > 0 ? (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                {app.treatments.map(t => (
                                  <div key={t.id} style={{ background: 'var(--surface-container-low)', padding: '1rem', borderRadius: '0.75rem', border: '1px solid var(--outline-variant)' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                                      <span style={{ fontWeight: 800, color: 'var(--on-surface)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                        🦷 Tooth #{t.toothNumber}
                                      </span>
                                      <span style={{ fontWeight: 700, color: 'var(--primary)' }}>₹{t.cost.toLocaleString()}</span>
                                    </div>
                                    <p style={{ margin: 0, fontSize: '0.85rem', color: '#475569', lineHeight: '1.5' }}>{t.notes}</p>
                                    
                                    {(t.qrCodes && t.qrCodes.length > 0 ? t.qrCodes : (t.qrCode ? [t.qrCode] : [])).map((code: string, i: number) => (
                                      <div key={`qr-${i}`} style={{ marginTop: '0.75rem', fontSize: '0.78rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'white', padding: '0.5rem 0.75rem', borderRadius: '0.5rem', border: '1px solid #e2e8f0' }}>
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><rect x="7" y="7" width="3" height="3"></rect><rect x="14" y="7" width="3" height="3"></rect><rect x="7" y="14" width="3" height="3"></rect><rect x="14" y="14" width="3" height="3"></rect></svg>
                                        <strong>Implant QR Code {i > 0 ? `#${i + 1}` : ''}:</strong> {code}
                                      </div>
                                    ))}
                                    
                                    {t.followUpDate && (
                                      <div style={{ marginTop: '0.75rem', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', fontWeight: 600, color: '#f59e0b', background: '#fffbeb', padding: '0.4rem 0.75rem', borderRadius: '0.5rem', display: 'inline-flex' }}>
                                        <ArrowRight size={14} /> Follow-up: {fmt(t.followUpDate)}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b', fontStyle: 'italic' }}>No treatments recorded during this visit.</p>
                            )}

                            {/* Linked Invoice */}
                            {linkedInv && (
                              <div 
                                onClick={(e) => { e.stopPropagation(); openEditInvoice(linkedInv); }}
                                style={{
                                  marginTop: '1.25rem',
                                  padding: '0.75rem 1rem',
                                  background: 'linear-gradient(to right, rgba(14,165,233,0.05), transparent)',
                                  borderLeft: '3px solid var(--primary)',
                                  borderRadius: '0 0.5rem 0.5rem 0',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  cursor: 'pointer',
                                  transition: 'background 0.2s',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                  <IndianRupee size={14} style={{ color: 'var(--primary)' }} />
                                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--on-surface)' }}>Invoice #{linkedInv.id.slice(-6)}</span>
                                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: linkedInv.status === 'Paid' ? 'var(--success)' : 'var(--warning)', padding: '0.1rem 0.4rem', background: 'white', borderRadius: '0.25rem', border: '1px solid var(--outline-variant)' }}>
                                    {linkedInv.status}
                                  </span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                  <span style={{ fontWeight: 800, color: 'var(--on-surface)', fontSize: '0.9rem' }}>₹{linkedInv.finalAmount.toLocaleString()}</span>
                                  <Edit3 size={14} style={{ opacity: 0.6 }} />
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Invoices Panel */}
          <div className="card profile-section">
            <h3 className="profile-section-title">
              <Receipt size={16} /> Invoices
              <span className="badge" style={{ marginLeft: 'auto', fontSize: '0.72rem', background: 'var(--info-bg)', color: 'var(--primary)' }}>
                {patientInvoices.length}
              </span>
            </h3>

            {patientInvoices.length === 0 ? (
              <div className="empty-state" style={{ padding: '1.5rem' }}>
                <Receipt size={28} style={{ opacity: 0.2, marginBottom: '0.5rem' }} />
                <p>No invoices generated yet.</p>
              </div>
            ) : (
              <div className="profile-invoices-list">
                {patientInvoices.map(inv => {
                  const appt = appointments.find(a => a.id === inv.appointmentId);
                  return (
                    <div key={inv.id} className="profile-invoice-item">
                      <div className="profile-invoice-top">
                        <div>
                          <button
                            onClick={() => setPreviewInvoice(inv)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: 'var(--primary)',
                              cursor: 'pointer',
                              fontWeight: 700,
                              padding: 0,
                              fontFamily: 'inherit',
                              fontSize: '0.85rem',
                              textDecoration: 'underline',
                              marginRight: '0.5rem'
                            }}
                            title="View Invoice Preview"
                          >
                            #INV-{inv.id.slice(-6).toUpperCase()}
                          </button>
                          <span className="profile-invoice-date">{fmt(inv.date)}</span>
                        </div>

                        <div style={{ textAlign: 'right' }}>
                          <div className="profile-invoice-amount" style={{ fontWeight: 800 }}>₹{inv.finalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                          <div style={{ fontSize: '0.75rem', marginTop: '0.2rem' }}>
                            <span style={{ color: 'var(--success)', fontWeight: 600 }}>
                              Paid: ₹{(inv.status === 'Paid' ? inv.finalAmount : inv.status === 'Pending' ? 0 : (inv.amountPaid || 0)).toLocaleString()}
                            </span>
                            <span style={{ margin: '0 0.4rem', color: '#cbd5e1' }}>|</span>
                            <span style={{ color: (inv.status === 'Paid' ? 0 : inv.status === 'Pending' ? inv.finalAmount : Math.max(0, inv.finalAmount - (inv.amountPaid || 0))) > 0 ? 'var(--danger)' : '#64748b', fontWeight: 700 }}>
                              Due: ₹{(inv.status === 'Paid' ? 0 : inv.status === 'Pending' ? inv.finalAmount : Math.max(0, inv.finalAmount - (inv.amountPaid || 0))).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </div>
                      {appt && (
                        <div className="profile-invoice-desc">
                          {appt.treatmentType || 'General Treatment'} — {appt.treatments.length} procedure{appt.treatments.length !== 1 ? 's' : ''}
                        </div>
                      )}
                      <div className="profile-invoice-actions">
                        <select
                          className="form-select profile-invoice-status-select"
                          value={inv.status}
                          onChange={e => {
                            const newStatus = e.target.value as Invoice['status'];
                            if (newStatus === 'Paid') {
                              updateInvoice(inv.id, { status: 'Paid', amountPaid: inv.finalAmount });
                            } else if (newStatus === 'Pending') {
                              updateInvoice(inv.id, { status: 'Pending', amountPaid: 0 });
                            } else if (newStatus === 'Partially Paid') {
                              openEditInvoice(inv);
                              setEditStatus('Partially Paid');
                            }
                          }}
                        >
                          <option value="Pending">⏳ Pending</option>
                          <option value="Partially Paid">💜 Partially Paid</option>
                          <option value="Paid">✅ Paid</option>
                        </select>
                        <button className="btn btn-icon" title="Edit Invoice" onClick={() => openEditInvoice(inv)}>
                          <Edit3 size={15} />
                        </button>
                        <button className="btn btn-icon" title="Download PDF" onClick={() => handleDownloadPDF(inv)}>
                          <FileDown size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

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

            <div className="modal-footer" style={{ borderTop: '1px solid var(--outline-variant)', padding: '1.25rem 1.5rem', display: 'flex', justifyContent: 'space-between', background: 'var(--surface-container-lowest)', borderBottomLeftRadius: '1.5rem', borderBottomRightRadius: '1.5rem' }}>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button 
                  className="btn btn-outline" 
                  onClick={() => {
                    const appt = appointments.find(a => a.id === prescriptionModal);
                    if (appt) generatePrescriptionPDF({ ...appt, prescription: rxItems, notes: rxNotes, diagnosis: rxDiagnosis });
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

      {/* ═══ Invoice Edit Modal ═══ */}
      {editingInvoice && (
        <div className="modal-overlay" onClick={() => setEditingInvoice(null)} style={{ background: 'var(--scrim-color, rgba(15, 23, 42, 0.4))', backdropFilter: 'blur(8px)' }}>
          <div className="modal-content" style={{ 
            width: '100%',
            maxWidth: '640px',
            margin: '1rem',
            maxHeight: '92vh', 
            overflow: 'auto', 
            borderRadius: '2rem',
            background: 'var(--surface-container-lowest)',
            boxShadow: '0 40px 120px -20px var(--shadow-color, rgba(0,0,0,0.15))',
            border: '1px solid var(--outline-variant)'
          }} onClick={e => e.stopPropagation()}>
            <div className="modal-header" style={{ padding: '1.5rem 1.75rem 1.25rem', borderBottom: 'none' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{ 
                  width: '42px', 
                  height: '42px', 
                  borderRadius: '12px', 
                  background: 'var(--info-bg)', 
                  color: 'var(--primary)', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  boxShadow: '0 4px 12px rgba(14, 165, 233, 0.15)'
                }}>
                  <IndianRupee size={22} />
                </div>
                <div>
                  <h2 className="modal-title" style={{ fontSize: '1.35rem', fontWeight: 800, margin: 0, color: 'var(--on-surface)' }}>
                    Edit Invoice
                  </h2>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--on-surface-variant)', opacity: 0.8 }}>
                    Invoice #INV-{editingInvoice.id.slice(-6).toUpperCase()}
                  </p>
                </div>
              </div>
              <button 
                className="btn btn-icon" 
                onClick={() => setEditingInvoice(null)} 
                style={{ 
                  background: 'var(--surface-container-high, #e2e8f0)', 
                  borderRadius: '12px', 
                  padding: '8px' 
                }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '0 1.75rem 1.75rem' }}>
              {/* If manual invoice, allow editing items */}
              {!editingInvoice.appointmentId && (
                <div style={{ marginBottom: '1.5rem' }}>
                  <label className="form-label" style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 800, color: 'var(--on-surface-variant)', marginBottom: '0.6rem', display: 'block' }}>Items</label>
                  {editItems.map((item, idx) => (
                    <div key={idx} style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <input 
                        type="text" 
                        className="form-input" 
                        placeholder="Description" 
                        value={item.description} 
                        onChange={e => {
                          const updated = [...editItems];
                          updated[idx].description = e.target.value;
                          setEditItems(updated);
                        }}
                        style={{ flex: 2, borderRadius: '0.75rem' }} 
                      />
                      <input 
                        type="number" 
                        className="form-input" 
                        placeholder="Amount" 
                        value={item.amount || ''} 
                        onChange={e => {
                          const updated = [...editItems];
                          updated[idx].amount = Number(e.target.value);
                          setEditItems(updated);
                        }}
                        style={{ flex: 1, borderRadius: '0.75rem' }} 
                      />
                      <button 
                        type="button" 
                        className="btn btn-icon" 
                        onClick={() => {
                          if (editItems.length === 1) {
                            setEditItems([{ description: '', amount: 0 }]);
                          } else {
                            setEditItems(editItems.filter((_, i) => i !== idx));
                          }
                        }}
                        style={{ background: 'rgba(239, 68, 68, 0.1)', color: 'var(--danger)', borderRadius: '0.75rem' }}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                  <button 
                    type="button" 
                    className="btn btn-sm btn-outline" 
                    onClick={() => setEditItems([...editItems, { description: '', amount: 0 }])}
                    style={{ marginTop: '0.5rem', borderRadius: '0.75rem' }}
                  >
                    + Add Item
                  </button>
                </div>
              )}

              {/* Discount / Tax Grid */}
              <div className="grid grid-2 gap-5" style={{ margin: '1.25rem 0' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.68rem', textTransform: 'uppercase', fontWeight: 800, color: 'var(--on-surface-variant)' }}>Discount (%)</label>
                  <input type="number" min="0" max="100" className="form-input" value={editDiscount} onChange={e => setEditDiscount(Number(e.target.value))} style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }} />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.68rem', textTransform: 'uppercase', fontWeight: 800, color: 'var(--on-surface-variant)' }}>Tax (%)</label>
                  <input type="number" min="0" className="form-input" value={editTax} onChange={e => setEditTax(Number(e.target.value))} style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }} />
                </div>
              </div>

              {/* Patient Gender / Age Grid */}
              <div className="grid grid-2 gap-5" style={{ margin: '1.25rem 0' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.68rem', textTransform: 'uppercase', fontWeight: 800, color: 'var(--on-surface-variant)' }}>Patient Gender</label>
                  <select className="form-select" value={editGender} onChange={e => setEditGender(e.target.value)} style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)', height: '2.8rem', padding: '0 0.75rem' }}>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontSize: '0.68rem', textTransform: 'uppercase', fontWeight: 800, color: 'var(--on-surface-variant)' }}>Patient Age</label>
                  <input type="text" className="form-input" value={editAge} onChange={e => setEditAge(e.target.value)} placeholder="Age (e.g. 28)" style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }} />
                </div>
              </div>

              {/* Cash/Amount in Words */}
              <div className="form-group" style={{ margin: '1.25rem 0' }}>
                <label className="form-label" style={{ fontSize: '0.68rem', textTransform: 'uppercase', fontWeight: 800, color: 'var(--on-surface-variant)' }}>Amount in Words</label>
                <input type="text" className="form-input" value={editWords} onChange={e => setEditWords(e.target.value)} placeholder="Rupees... Only" style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }} />
              </div>

              {/* Thank You Message */}
              <div className="form-group" style={{ margin: '1.25rem 0' }}>
                <label className="form-label" style={{ fontSize: '0.68rem', textTransform: 'uppercase', fontWeight: 800, color: 'var(--on-surface-variant)' }}>Thank You Message</label>
                <input type="text" className="form-input" value={editThankYou} onChange={e => setEditThankYou(e.target.value)} placeholder="Thank you message" style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }} />
              </div>

              {/* Status Select */}
              <div className="form-group" style={{ margin: '1.25rem 0' }}>
                <label className="form-label" style={{ fontSize: '0.68rem', textTransform: 'uppercase', fontWeight: 800, color: 'var(--on-surface-variant)' }}>Status</label>
                <select className="form-select" value={editStatus} onChange={e => setEditStatus(e.target.value as any)} style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)', height: '2.8rem', padding: '0 0.75rem' }}>
                  <option value="Pending">⏳ Pending</option>
                  <option value="Partially Paid">💜 Partially Paid</option>
                  <option value="Paid">✅ Paid</option>
                </select>
              </div>

              {editStatus === 'Partially Paid' && (
                <div className="form-group" style={{ margin: '1.25rem 0' }}>
                  <label className="form-label" style={{ fontSize: '0.68rem', textTransform: 'uppercase', fontWeight: 800, color: 'var(--on-surface-variant)' }}>Amount Paid Today (₹)</label>
                  <input
                    type="number"
                    min="0"
                    max={editFinalAmount}
                    className="form-input"
                    value={editAmountPaid}
                    onChange={e => setEditAmountPaid(e.target.value ? Number(e.target.value) : '')}
                    style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }}
                    placeholder="Enter amount paid so far"
                    required
                  />
                </div>
              )}

              {/* Summary of invoice calculation */}
              <div style={{ 
                margin: '1.5rem 0', 
                padding: '1.5rem', 
                background: 'var(--surface-container-lowest)', 
                borderRadius: '1.25rem', 
                border: '1px solid var(--outline-variant)',
                boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
                  <span style={{ color: 'var(--on-surface-variant)', fontSize: '0.92rem', fontWeight: 500 }}>Subtotal</span>
                  <span style={{ fontWeight: 700 }}>₹{editSubtotal.toFixed(2)}</span>
                </div>
                {editDiscount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
                    <span style={{ color: 'var(--on-surface-variant)', fontSize: '0.92rem', fontWeight: 500 }}>Discount ({editDiscount}%)</span>
                    <span style={{ color: 'var(--success)', fontWeight: 700 }}>-₹{editDiscountAmt.toFixed(2)}</span>
                  </div>
                )}
                {editTax > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
                    <span style={{ color: 'var(--on-surface-variant)', fontSize: '0.92rem', fontWeight: 500 }}>Tax ({editTax}%)</span>
                    <span style={{ fontWeight: 700 }}>+₹{editTaxAmt.toFixed(2)}</span>
                  </div>
                )}
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center', 
                  background: 'linear-gradient(135deg, var(--primary) 0%, #0284c7 100%)', 
                  color: 'white', 
                  padding: '1.25rem', 
                  borderRadius: '1.125rem',
                  boxShadow: '0 8px 30px rgba(14, 165, 233, 0.25)'
                }}>
                  <span style={{ fontWeight: 600, fontSize: '1.05rem' }}>Payable Amount</span>
                  <span style={{ fontWeight: 900, fontSize: '1.5rem' }}>₹{editFinalAmount.toFixed(2)}</span>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.85rem' }}>
                <button type="button" className="btn" onClick={() => setEditingInvoice(null)} style={{ borderRadius: '1rem', fontWeight: 700, padding: '0.8rem 1.75rem', background: 'var(--surface-container)' }}>Cancel</button>
                <button type="button" className="btn btn-primary" onClick={handleSaveInvoice} style={{ flex: 1, borderRadius: '1rem', fontWeight: 800, padding: '0.8rem 1.5rem', fontSize: '1.05rem', boxShadow: '0 8px 16px rgba(14, 165, 233, 0.25)' }}>
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* ═══ Invoice Preview Modal ═══ */}
      {previewInvoice && (() => {
        const inv = invoices.find(i => i.id === previewInvoice.id) || previewInvoice;
        const appt = inv.appointmentId ? appointments.find(a => a.id === inv.appointmentId) : null;
        const { clinicName, clinicAddress, clinicPhone } = getClinicSettings();
        
        const displayPaidVal = inv.status === 'Paid' ? inv.finalAmount : inv.status === 'Pending' ? 0 : (inv.amountPaid || 0);
        const displayDueVal = inv.status === 'Paid' ? 0 : inv.status === 'Pending' ? inv.finalAmount : Math.max(0, inv.finalAmount - (inv.amountPaid || 0));

        let itemsData: { id: number; description: string; amount: number }[] = [];
        if (appt) {
          itemsData = appt.treatments.map((t, idx) => ({
            id: idx + 1,
            description: `Tooth #${t.toothNumber} - ${t.notes}`,
            amount: t.cost
          }));
        } else if (inv.items && inv.items.length > 0) {
          itemsData = inv.items.map((item, idx) => ({
            id: idx + 1,
            description: item.description || 'Service',
            amount: item.amount
          }));
        } else {
          itemsData = [{ id: 1, description: 'General Dental Treatment', amount: inv.treatmentCost }];
        }

        const isFullyPaid = inv.status === 'Paid';
        const isPartiallyPaid = inv.status === 'Partially Paid';

        return (
          <div className="modal-overlay" onClick={() => setPreviewInvoice(null)} style={{ background: 'var(--scrim-color, rgba(15, 23, 42, 0.4))', backdropFilter: 'blur(8px)', zIndex: 1050 }}>
            <div className="modal-content" style={{ 
              width: '100%',
              maxWidth: '800px',
              margin: '1rem',
              maxHeight: '92vh',
              overflow: 'hidden',
              borderRadius: '2rem',
              background: 'var(--surface-container-lowest)',
              boxShadow: '0 40px 120px -20px var(--shadow-color, rgba(0,0,0,0.15))',
              border: '1px solid var(--outline-variant)',
              display: 'flex',
              flexDirection: 'column'
            }} onClick={e => e.stopPropagation()}>
              
              {/* Modal Header */}
              <div className="modal-header" style={{ padding: '1.5rem 1.75rem 1.25rem', borderBottom: '1px solid var(--outline-variant)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ 
                    width: '42px', 
                    height: '42px', 
                    borderRadius: '12px', 
                    background: '#e0f2fe', 
                    color: 'var(--primary)', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    boxShadow: '0 4px 12px rgba(14, 165, 233, 0.15)'
                  }}>
                    <Receipt size={22} />
                  </div>
                  <div>
                    <h2 className="modal-title" style={{ fontSize: '1.35rem', fontWeight: 800, margin: 0, color: 'var(--on-surface)' }}>
                      Invoice Receipt
                    </h2>
                    <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--on-surface-variant)', opacity: 0.8 }}>
                      #INV-{inv.id.slice(-6).toUpperCase()} • {inv.date}
                    </p>
                  </div>
                </div>
                <button 
                  className="btn btn-icon" 
                  onClick={() => setPreviewInvoice(null)} 
                  style={{ 
                    background: 'var(--surface-container-high, #e2e8f0)', 
                    borderRadius: '12px', 
                    padding: '8px' 
                  }}
                >
                  <X size={20} />
                </button>
              </div>

              {/* Modal Body - 2 Columns Scrollable */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', overflowY: 'auto', flex: 1 }}>
                
                {/* Left Column: Digital Receipt */}
                <div style={{ padding: '1.75rem', borderRight: '1px solid var(--outline-variant)', background: 'var(--surface-container-low, #f8fafc)' }}>
                  <div style={{
                    background: 'white',
                    borderRadius: '1.25rem',
                    boxShadow: '0 4px 20px rgba(0,0,0,0.02)',
                    border: '1px solid var(--outline-variant)',
                    padding: '1.5rem',
                    position: 'relative'
                  }}>
                    {/* Receipt Header */}
                    <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
                      <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 900, color: 'var(--primary)', letterSpacing: '0.05em' }}>
                        {(clinicName || 'SmileSync').toUpperCase()}
                      </h3>
                      <p style={{ margin: '0.25rem 0 0', fontSize: '0.75rem', color: 'var(--on-surface-variant)', opacity: 0.8 }}>
                        {clinicAddress || 'Address not set'}
                      </p>
                      <p style={{ margin: '0.15rem 0 0', fontSize: '0.75rem', color: 'var(--on-surface-variant)', opacity: 0.8 }}>
                        Phone: {clinicPhone || 'Not set'}
                      </p>
                    </div>

                    {/* Dotted Divider */}
                    <div style={{ borderTop: '2.5px dashed var(--outline-variant)', margin: '1.25rem 0' }} />

                    {/* Billed To */}
                    <div style={{ marginBottom: '1.25rem' }}>
                      <span style={{ fontSize: '0.65rem', fontWeight: 850, textTransform: 'uppercase', color: 'var(--on-surface-variant)', letterSpacing: '0.05em', display: 'block', marginBottom: '0.35rem' }}>
                        Billed To
                      </span>
                      <strong style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--on-surface)' }}>
                        {patient?.name || 'Unknown Patient'}
                      </strong>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1rem', marginTop: '0.25rem', fontSize: '0.78rem', color: 'var(--on-surface-variant)' }}>
                        {patient?.phone && <span>Phone: {patient.phone}</span>}
                        {(patient?.gender || inv.patientGender) && <span>Gender: {inv.patientGender || patient?.gender}</span>}
                        {(patient?.age || inv.patientAge) && <span>Age: {inv.patientAge || patient?.age}</span>}
                      </div>
                    </div>

                    {/* Dotted Divider */}
                    <div style={{ borderTop: '2.5px dashed var(--outline-variant)', margin: '1.25rem 0' }} />

                    {/* Items List */}
                    <div style={{ marginBottom: '1.25rem' }}>
                      <span style={{ fontSize: '0.65rem', fontWeight: 850, textTransform: 'uppercase', color: 'var(--on-surface-variant)', letterSpacing: '0.05em', display: 'block', marginBottom: '0.5rem' }}>
                        Description of Services
                      </span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                        {itemsData.map(item => (
                          <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', fontSize: '0.85rem' }}>
                            <span style={{ color: 'var(--on-surface)', fontWeight: 550, flex: 1, paddingRight: '1rem' }}>
                              {item.description}
                            </span>
                            <span style={{ fontWeight: 700, color: 'var(--on-surface)' }}>
                              ₹{item.amount.toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Dotted Divider */}
                    <div style={{ borderTop: '2.5px dashed var(--outline-variant)', margin: '1.25rem 0' }} />

                    {/* Totals Breakdown */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.85rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--on-surface-variant)' }}>
                        <span>Subtotal</span>
                        <span>₹{inv.treatmentCost.toLocaleString()}</span>
                      </div>
                      {inv.discount > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--success)' }}>
                          <span>Discount ({inv.discount}%)</span>
                          <span>-₹{((inv.treatmentCost * inv.discount) / 100).toLocaleString()}</span>
                        </div>
                      )}
                      {inv.tax > 0 && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--on-surface-variant)' }}>
                          <span>Tax ({inv.tax}%)</span>
                          <span>+₹{(((inv.treatmentCost - (inv.treatmentCost * inv.discount / 100)) * inv.tax) / 100).toLocaleString()}</span>
                        </div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '0.95rem', color: 'var(--on-surface)', marginTop: '0.25rem' }}>
                        <span>Total Payable</span>
                        <span>₹{inv.finalAmount.toLocaleString()}</span>
                      </div>
                      
                      <div style={{ height: '1px', background: 'var(--outline-variant)', margin: '0.25rem 0' }} />

                      <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--success)', fontWeight: 750 }}>
                        <span>Amount Paid</span>
                        <span>₹{displayPaidVal.toLocaleString()}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: displayDueVal > 0 ? 'var(--danger)' : 'var(--on-surface-variant)', fontWeight: 800 }}>
                        <span>Balance Due</span>
                        <span>₹{displayDueVal.toLocaleString()}</span>
                      </div>
                    </div>

                    {/* Payment Status Stamp */}
                    <div style={{
                      position: 'absolute',
                      bottom: '2.5rem',
                      right: '1.5rem',
                      transform: 'rotate(-8deg) scale(1.1)',
                      opacity: 0.08,
                      border: `4px double ${isFullyPaid ? 'var(--success)' : isPartiallyPaid ? 'var(--primary)' : 'var(--danger)'}`,
                      color: isFullyPaid ? 'var(--success)' : isPartiallyPaid ? 'var(--primary)' : 'var(--danger)',
                      padding: '0.35rem 0.85rem',
                      borderRadius: '0.5rem',
                      fontSize: '1.2rem',
                      fontWeight: 900,
                      textTransform: 'uppercase',
                      letterSpacing: '0.1em',
                      pointerEvents: 'none'
                    }}>
                      {inv.status}
                    </div>

                  </div>
                </div>

                {/* Right Column: Transactions History */}
                <div style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  
                  {/* Status Card */}
                  <div style={{
                    background: isFullyPaid ? 'rgba(34, 197, 94, 0.06)' : isPartiallyPaid ? 'rgba(79, 70, 229, 0.06)' : 'rgba(239, 68, 68, 0.06)',
                    border: `1.5px solid ${isFullyPaid ? 'rgba(34, 197, 94, 0.15)' : isPartiallyPaid ? 'rgba(79, 70, 229, 0.15)' : 'rgba(239, 68, 68, 0.15)'}`,
                    borderRadius: '1.25rem',
                    padding: '1rem 1.25rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}>
                    <div>
                      <span style={{ fontSize: '0.72rem', textTransform: 'uppercase', fontWeight: 800, color: 'var(--on-surface-variant)', letterSpacing: '0.05em' }}>
                        Payment Status
                      </span>
                      <div style={{ fontSize: '1.1rem', fontWeight: 800, color: isFullyPaid ? '#16a34a' : isPartiallyPaid ? '#4f46e5' : '#dc2626', marginTop: '0.15rem' }}>
                        {inv.status}
                      </div>
                    </div>
                    <span style={{ fontSize: '1.75rem' }}>
                      {isFullyPaid ? '✅' : isPartiallyPaid ? '⏳' : '❌'}
                    </span>
                  </div>

                  {/* Past Transactions Log */}
                  <div>
                    <h4 style={{ margin: '0 0 0.75rem', fontSize: '0.78rem', fontWeight: 850, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--on-surface)' }}>
                      Transactions Log
                    </h4>
                    {(!inv.payments || inv.payments.length === 0) ? (
                      <div style={{ 
                        padding: '2rem 1.5rem', 
                        textAlign: 'center', 
                        background: 'var(--surface-container-low)', 
                        borderRadius: '1.25rem', 
                        border: '1.5px dashed var(--outline-variant)', 
                        color: 'var(--on-surface-variant)' 
                      }}>
                        No payments recorded yet.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', maxHeight: '250px', overflowY: 'auto', paddingRight: '0.25rem' }}>
                        {inv.payments.map((p, idx) => (
                          <div key={p.id || idx} style={{
                            padding: '0.75rem 1rem',
                            background: 'var(--surface-container-low)',
                            border: '1px solid var(--outline-variant)',
                            borderRadius: '1rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center'
                          }}>
                            <div>
                              <div style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--success)' }}>
                                +₹{p.amount.toLocaleString()}
                              </div>
                              <div style={{ fontSize: '0.72rem', color: 'var(--on-surface-variant)', marginTop: '0.15rem' }}>
                                {p.date} • <span style={{ textTransform: 'uppercase', fontWeight: 700 }}>{p.method}</span>
                              </div>
                              {p.notes && <div style={{ fontSize: '0.7rem', fontStyle: 'italic', color: 'var(--on-surface-variant)', marginTop: '0.15rem' }}>"{p.notes}"</div>}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                              <div style={{ textAlign: 'right', fontSize: '0.72rem', color: 'var(--on-surface-variant)' }}>
                                <div style={{ fontWeight: 700, fontFamily: 'monospace' }}>{p.receiptNo}</div>
                                {p.refNo && <div style={{ opacity: 0.8 }}>Ref: {p.refNo}</div>}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCancelPayment(inv, p.id || '', idx)}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  color: 'var(--danger, #ef4444)',
                                  cursor: 'pointer',
                                  padding: '0.35rem',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  borderRadius: '50%',
                                  transition: 'background 0.2s'
                                }}
                                title="Cancel Payment Transaction"
                                onMouseEnter={e => e.currentTarget.style.background = 'rgba(239, 68, 68, 0.08)'}
                                onMouseLeave={e => e.currentTarget.style.background = 'none'}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>
                        ))}

                      </div>
                    )}
                  </div>

                </div>

              </div>

              {/* Modal Footer - Actions */}
              <div className="modal-footer" style={{ 
                padding: '1.25rem 1.75rem', 
                borderTop: '1px solid var(--outline-variant)',
                background: 'var(--surface-container-low, #f8fafc)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '1rem'
              }}>
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  <button 
                    className="btn" 
                    onClick={() => { handleDownloadPDF(inv); }}
                    style={{ 
                      borderRadius: '1rem',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      background: 'white',
                      border: '1px solid var(--outline-variant)',
                      cursor: 'pointer'
                    }}
                  >
                    <FileDown size={18} /> PDF Invoice
                  </button>
                  <button 
                    className="btn" 
                    onClick={() => handleSendWhatsApp(inv)}
                    style={{ 
                      borderRadius: '1rem',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      background: '#dcfce7',
                      color: '#15803d',
                      border: '1px solid rgba(21, 128, 61, 0.15)',
                      cursor: 'pointer'
                    }}
                  >
                    <MessageCircle size={18} /> WhatsApp Reminder
                  </button>
                </div>
                
                <div style={{ display: 'flex', gap: '0.75rem' }}>
                  {!isFullyPaid && (
                    <button 
                      className="btn btn-primary" 
                      onClick={() => {
                        setPreviewInvoice(null);
                        openEditInvoice(inv);
                      }}
                      style={{ 
                        borderRadius: '1rem',
                        fontWeight: 700,
                        background: 'var(--primary)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        cursor: 'pointer'
                      }}
                    >
                      Record Payment
                    </button>
                  )}
                  <button 
                    className="btn" 
                    onClick={() => setPreviewInvoice(null)}
                    style={{ 
                      borderRadius: '1rem',
                      fontWeight: 700,
                      background: 'var(--surface-container-high)',
                      cursor: 'pointer'
                    }}
                  >
                    Close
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
