'use client';

import React, { useState, useMemo, useEffect, useCallback, Suspense } from 'react';
import { useStore } from '@/store';
import { useUser } from '@clerk/nextjs';
import { useSearchParams } from 'next/navigation';
import { IndianRupee, FileDown, Plus, X, Receipt, Trash2, Edit3, Search, SlidersHorizontal, ArrowDown, ArrowUp, ChevronDown, UserPlus, MessageCircle, AlertTriangle, Calendar, Info } from 'lucide-react';
import { Invoice, InvoiceItem, Patient, PaymentTransaction } from '@/types';
import SubscriptionTab from '@/components/SubscriptionTab';
import { generateInvoicePDF, convertNumberToWords } from '@/lib/invoicePdf';

function BillingPageContent() {
  const { patients, appointments, invoices, activeClinic, addPatient, updatePatient, addInvoice, updateInvoice, deleteInvoice } = useStore();
  const { user } = useUser();
  const currentUserName = user?.fullName || user?.firstName || 'Staff';
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') === 'subscription' ? 'subscription' : 'invoices';

  /* ── Clinic settings — read from Firestore (activeClinic) with localStorage fallback ── */
  const [clinicName, setClinicName] = useState('SmileSync');
  const [clinicPhone, setClinicPhone] = useState('+91 98765 43210');
  const [clinicAddress, setClinicAddress] = useState('123 Healthcare Avenue, Medical District');
  const [clinicUPI, setClinicUPI] = useState('smilesync@upi');

  useEffect(() => {
    // Primary: Read from Firestore via activeClinic
    if (activeClinic) {
      if (activeClinic.name) {
        setClinicName(activeClinic.name);
        setThankYouMessage(`Thank you for choosing ${activeClinic.name}.`);
      }
      if (activeClinic.phone) setClinicPhone(activeClinic.phone);
      if (activeClinic.address) setClinicAddress(activeClinic.address);
      if (activeClinic.upi) setClinicUPI(activeClinic.upi);
      return; // Firestore data takes priority
    }
    // Fallback: Read from localStorage (for backward compatibility during migration)
    const saved = localStorage.getItem('smilesync_clinic');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.clinicName) {
          setClinicName(data.clinicName);
          setThankYouMessage(`Thank you for choosing ${data.clinicName}.`);
        }
        if (data.clinicPhone) setClinicPhone(data.clinicPhone);
        if (data.clinicAddress) setClinicAddress(data.clinicAddress);
        if (data.clinicUPI) setClinicUPI(data.clinicUPI);
      } catch { /* ignore */ }
    }
  }, [activeClinic]);

  // Sync activeTab when URL search params change (e.g. user clicks "Pay Now" banner)
  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab === 'subscription') {
      setActiveTab('subscription');
    }
  }, [searchParams]);

  /* ── Search, Filter, Sort state ── */
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Paid' | 'Pending'>('All');
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');

  const [activeTab, setActiveTab] = useState<'invoices' | 'payments' | 'subscription'>(initialTab as any);
  const [paymentPeriodFilter, setPaymentPeriodFilter] = useState<'All Time' | 'This Week' | 'Today'>('All Time');
  const [paymentSearchQuery, setPaymentSearchQuery] = useState('');

  /* ── Tab state inside the invoice modal (Details vs Payment History) ── */
  const [invoiceModalTab, setInvoiceModalTab] = useState<'details' | 'history'>('details');

  /* ── Recording new payment state ── */
  const [paymentAmount, setPaymentAmount] = useState<number | ''>('');
  const [paymentMethod, setPaymentMethod] = useState<string>('UPI');
  const [paymentRef, setPaymentRef] = useState<string>('');
  const [paymentNotes, setPaymentNotes] = useState<string>('');
  const [paymentReceipt, setPaymentReceipt] = useState<string>('');
  const [paymentCollectedBy, setPaymentCollectedBy] = useState<string>('');

  /* ── Initial payment states for new invoice creation ── */
  const [initialPaymentAmount, setInitialPaymentAmount] = useState<number | ''>('');
  const [initialPaymentMethod, setInitialPaymentMethod] = useState<string>('UPI');
  const [initialPaymentRef, setInitialPaymentRef] = useState<string>('');
  const [initialPaymentNotes, setInitialPaymentNotes] = useState<string>('');

  /* ── Modal state ── */
  const [invoiceModal, setInvoiceModal] = useState(false);
  const [modalMode, setModalMode] = useState<'appointment' | 'manual'>('appointment');
  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null);
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);


  /* ── Appointment-based billing state ── */
  const [selectedApptId, setSelectedApptId] = useState('');
  const [discount, setDiscount] = useState(0);
  const [tax, setTax] = useState(18);

  /* ── Manual billing state ── */
  const [manualPatientId, setManualPatientId] = useState('');
  const [manualItems, setManualItems] = useState<InvoiceItem[]>([{ description: '', amount: 0 }]);
  const [manualDiscount, setManualDiscount] = useState(0);
  const [manualTax, setManualTax] = useState(18);
  const [manualNotes, setManualNotes] = useState('');

  /* ── Extra fields (gender, age, words, thank you) ── */
  const [patientGender, setPatientGender] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [amountInWords, setAmountInWords] = useState('');
  const [thankYouMessage, setThankYouMessage] = useState('Thank you for choosing us.');



  /* ── PDF Download Modal state ── */
  const [downloadInv, setDownloadInv] = useState<Invoice | null>(null);
  const [pdfTheme, setPdfTheme] = useState<'blue' | 'green' | 'monochrome' | 'purple' | 'rose' | 'teal'>('blue');
  const [pdfWatermark, setPdfWatermark] = useState(true);
  const [pdfTemplate, setPdfTemplate] = useState<'nexora' | 'novatech'>('nexora');

  /* ── Manual Billing Patient Search ── */
  const [manualPatientSearch, setManualPatientSearch] = useState('');
  const [manualPatientDropdownOpen, setManualPatientDropdownOpen] = useState(false);

  /* ── Full "Add New Patient" Modal state ── */
  const [showBillingAddPatientModal, setShowBillingAddPatientModal] = useState(false);
  const [billingNewPatientForm, setBillingNewPatientForm] = useState<Partial<Patient>>({
    name: '', phone: '', email: '', dob: '', gender: '', address: '', medicalHistory: '', allergies: '', bloodGroup: ''
  });

  const filteredPatients = useMemo(() => {
    if (!manualPatientSearch.trim()) return patients;
    const q = manualPatientSearch.toLowerCase();
    return patients.filter(p =>
      (p.name || '').toLowerCase().includes(q) ||
      (p.phone || '').toLowerCase().includes(q)
    );
  }, [patients, manualPatientSearch]);

  const openBillingAddPatientModal = () => {
    setBillingNewPatientForm({
      name: manualPatientSearch.trim(), phone: '', email: '', dob: '', gender: '', address: '', medicalHistory: '', allergies: '', bloodGroup: ''
    });
    setManualPatientDropdownOpen(false);
    setShowBillingAddPatientModal(true);
  };

  const handleAddNewPatient = (e: React.FormEvent) => {
    e.preventDefault();
    const name = (billingNewPatientForm.name || '').trim();
    if (!name) return;
    const newId = 'p' + Date.now() + Math.random().toString(36).slice(2, 6);
    const newPatient: Patient = {
      id: newId,
      name,
      phone: (billingNewPatientForm.phone || '').trim(),
      email: (billingNewPatientForm.email || '').trim(),
      dob: billingNewPatientForm.dob || '',
      gender: billingNewPatientForm.gender || 'Other',
      address: (billingNewPatientForm.address || '').trim(),
      medicalHistory: (billingNewPatientForm.medicalHistory || '').trim(),
      allergies: (billingNewPatientForm.allergies || '').trim(),
      age: '',
      bloodGroup: billingNewPatientForm.bloodGroup || '',
      createdAt: new Date().toISOString()
    };
    addPatient(newPatient);
    setManualPatientId(newId);
    setManualPatientSearch(`${newPatient.name} (${newPatient.phone || 'New'})`);
    setManualPatientDropdownOpen(false);
    setShowBillingAddPatientModal(false);
    setBillingNewPatientForm({ name: '', phone: '', email: '', dob: '', gender: '', address: '', medicalHistory: '', allergies: '', bloodGroup: '' });
  };

  /* ── Derived: appointment-based ── */
  const billableAppointments = useMemo(() => 
    appointments.filter(a => a.status === 'Completed' && (!invoices.some(i => i.appointmentId === a.id) || a.id === selectedApptId)),
    [appointments, invoices, selectedApptId]
  );

  const selectedAppt = appointments.find(a => a.id === selectedApptId);
  const treatmentCost = selectedAppt?.treatments.reduce((acc, t) => acc + t.cost, 0) || 0;
  const discountAmount = treatmentCost * discount / 100;
  const taxAmount = (treatmentCost - discountAmount) * tax / 100;
  const finalAmount = treatmentCost - discountAmount + taxAmount;

  /* ── Derived: manual ── */
  const manualSubtotal = manualItems.reduce((acc, item) => acc + (item.amount || 0), 0);
  const manualDiscountAmt = manualSubtotal * manualDiscount / 100;
  const manualTaxAmt = (manualSubtotal - manualDiscountAmt) * manualTax / 100;
  const manualFinal = manualSubtotal - manualDiscountAmt + manualTaxAmt;

  const allPayments = useMemo(() => {
    const list: Array<PaymentTransaction & { invoiceId: string; patientName: string }> = [];
    invoices.forEach(inv => {
      const patient = patients.find(p => p.id === inv.patientId);
      const name = patient?.name || 'Unknown';
      if (inv.payments && Array.isArray(inv.payments)) {
        inv.payments.forEach(p => {
          list.push({
            ...p,
            invoiceId: inv.id,
            patientName: name
          });
        });
      }
    });
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, [invoices, patients]);

  const filteredPaymentsList = useMemo(() => {
    return allPayments.filter(p => {
      if (paymentPeriodFilter === 'Today') {
        const today = new Date().toISOString().split('T')[0];
        if (p.date !== today) return false;
      } else if (paymentPeriodFilter === 'This Week') {
        const pDate = new Date(p.date);
        const diffTime = Math.abs(new Date().getTime() - pDate.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays > 7) return false;
      }

      if (paymentSearchQuery.trim()) {
        const q = paymentSearchQuery.toLowerCase();
        return (
          p.patientName.toLowerCase().includes(q) ||
          p.method.toLowerCase().includes(q) ||
          (p.receiptNo && p.receiptNo.toLowerCase().includes(q)) ||
          (p.refNo && p.refNo.toLowerCase().includes(q)) ||
          (p.notes && p.notes.toLowerCase().includes(q))
        );
      }

      return true;
    });
  }, [allPayments, paymentPeriodFilter, paymentSearchQuery]);

  // Pre-fill gender/age for appointment
  useEffect(() => {
    if (selectedAppt && !editingInvoiceId) {
      const pat = patients.find(p => p.id === selectedAppt.patientId);
      if (pat) {
        setPatientGender(pat.gender || 'Other');
        setPatientAge(pat.age || '');
      }
    }
  }, [selectedAppt, patients, editingInvoiceId]);

  // Pre-fill gender/age for manual patient selection
  useEffect(() => {
    if (manualPatientId && !editingInvoiceId) {
      const pat = patients.find(p => p.id === manualPatientId);
      if (pat) {
        setPatientGender(pat.gender || 'Other');
        setPatientAge(pat.age || '');
      }
    }
  }, [manualPatientId, patients, editingInvoiceId]);

  // Sync amount in words
  useEffect(() => {
    if (modalMode === 'appointment') {
      setAmountInWords(convertNumberToWords(finalAmount));
    } else {
      setAmountInWords(convertNumberToWords(manualFinal));
    }
  }, [finalAmount, manualFinal, modalMode]);

  /* ── Reset modal state ── */
  const resetModal = () => {
    setInvoiceModal(false);
    setModalMode('appointment');
    setSelectedApptId('');
    setDiscount(0);
    setTax(18);
    setManualPatientId('');
    setManualItems([{ description: '', amount: 0 }]);
    setManualDiscount(0);
    setManualTax(18);
    setManualNotes('');
    setPatientGender('');
    setPatientAge('');
    setAmountInWords('');
    setThankYouMessage(clinicName ? `Thank you for choosing ${clinicName}.` : 'Thank you for choosing us.');
    setInvoiceModalTab('details');
    setPaymentAmount('');
    setPaymentMethod('UPI');
    setPaymentRef('');
    setPaymentNotes('');
    setPaymentReceipt('');
    setPaymentCollectedBy('');
    setInitialPaymentAmount('');
    setInitialPaymentMethod('UPI');
    setInitialPaymentRef('');
    setInitialPaymentNotes('');
    setEditingInvoiceId(null);
  };

  /* ── Manual: add/remove/update items ── */
  const addManualItem = () => setManualItems([...manualItems, { description: '', amount: 0 }]);
  const removeManualItem = (idx: number) => {
    if (manualItems.length === 1) {
      setManualItems([{ description: '', amount: 0 }]);
      return;
    }
    setManualItems(manualItems.filter((_, i) => i !== idx));
  };
  const updateManualItem = (idx: number, field: keyof InvoiceItem, value: string | number) => {
    const updated = [...manualItems];
    if (field === 'amount') updated[idx].amount = Number(value);
    else updated[idx].description = value as string;
    setManualItems(updated);
  };

  /* ── Save: appointment-based ── */
  const handleGenerateFromAppt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppt) return;

    const existingInv = editingInvoiceId ? invoices.find(i => i.id === editingInvoiceId) : null;
    const paidAmt = existingInv ? (existingInv.amountPaid || 0) : (Number(initialPaymentAmount) || 0);
    const initialPayments: PaymentTransaction[] = !existingInv && (Number(initialPaymentAmount) || 0) > 0 ? [{
      id: 'pay_' + Date.now(),
      date: new Date().toISOString().split('T')[0],
      amount: Number(initialPaymentAmount) || 0,
      method: initialPaymentMethod,
      refNo: initialPaymentRef,
      collectedBy: currentUserName,
      receiptNo: 'REC-' + Date.now().toString().slice(-6).toUpperCase(),
      notes: initialPaymentNotes
    }] : [];

    const paymentsList = existingInv ? (existingInv.payments || []) : initialPayments;
    const statusVal: Invoice['status'] = paidAmt >= finalAmount 
      ? 'Paid' 
      : paidAmt > 0 
        ? 'Partially Paid' 
        : 'Pending';
    
    const invoiceData = {
      appointmentId: selectedAppt.id,
      patientId: selectedAppt.patientId,
      treatmentCost,
      discount,
      tax,
      finalAmount,
      status: statusVal,
      date: new Date().toISOString().split('T')[0],
      patientGender,
      patientAge,
      amountInWords,
      thankYouMessage,
      amountPaid: paidAmt,
      payments: paymentsList,
    };

    // Update patient record with new age/gender if edited
    const patId = selectedAppt.patientId;
    const pat = patients.find(p => p.id === patId);
    if (pat) {
      const updates: Partial<Patient> = {};
      if (patientGender && patientGender !== pat.gender) updates.gender = patientGender as any;
      if (patientAge && patientAge !== pat.age) updates.age = patientAge;
      if (Object.keys(updates).length > 0) {
        updatePatient(patId, updates);
      }
    }

    if (editingInvoiceId) {
      updateInvoice(editingInvoiceId, invoiceData);
    } else {
      addInvoice({
        ...invoiceData,
        // eslint-disable-next-line react-hooks/purity
        id: 'inv' + Date.now(),
      });
    }
    resetModal();
  };

  /* ── Save: manual billing ── */
  const handleGenerateManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualPatientId || manualItems.every(i => !i.description && !i.amount)) return;
    
    const existingInv = editingInvoiceId ? invoices.find(i => i.id === editingInvoiceId) : null;
    const paidAmt = existingInv ? (existingInv.amountPaid || 0) : (Number(initialPaymentAmount) || 0);
    const initialPayments: PaymentTransaction[] = !existingInv && (Number(initialPaymentAmount) || 0) > 0 ? [{
      id: 'pay_' + Date.now(),
      date: new Date().toISOString().split('T')[0],
      amount: Number(initialPaymentAmount) || 0,
      method: initialPaymentMethod,
      refNo: initialPaymentRef,
      collectedBy: currentUserName,
      receiptNo: 'REC-' + Date.now().toString().slice(-6).toUpperCase(),
      notes: initialPaymentNotes
    }] : [];

    const paymentsList = existingInv ? (existingInv.payments || []) : initialPayments;
    const statusVal: Invoice['status'] = paidAmt >= manualFinal 
      ? 'Paid' 
      : paidAmt > 0 
        ? 'Partially Paid' 
        : 'Pending';

    const invoiceData = {
      patientId: manualPatientId,
      treatmentCost: manualSubtotal,
      discount: manualDiscount,
      tax: manualTax,
      finalAmount: manualFinal,
      status: statusVal,
      date: new Date().toISOString().split('T')[0],
      items: manualItems.filter(i => i.description || i.amount > 0),
      notes: manualNotes,
      patientGender,
      patientAge,
      amountInWords,
      thankYouMessage,
      amountPaid: paidAmt,
      payments: paymentsList,
    };

    // Update patient record with new age/gender if edited
    const pat = patients.find(p => p.id === manualPatientId);
    if (pat) {
      const updates: Partial<Patient> = {};
      if (patientGender && patientGender !== pat.gender) updates.gender = patientGender as any;
      if (patientAge && patientAge !== pat.age) updates.age = patientAge;
      if (Object.keys(updates).length > 0) {
        updatePatient(manualPatientId, updates);
      }
    }

    if (editingInvoiceId) {
      updateInvoice(editingInvoiceId, invoiceData);
    } else {
      addInvoice({
        ...invoiceData,
        // eslint-disable-next-line react-hooks/purity
        id: 'inv' + Date.now(),
      });
    }
    resetModal();
  };

  const openEditInvoice = (inv: Invoice) => {
    setEditingInvoiceId(inv.id);
    setPatientGender(inv.patientGender || '');
    setPatientAge(inv.patientAge || '');
    setAmountInWords(inv.amountInWords || '');
    setThankYouMessage(inv.thankYouMessage || (clinicName ? `Thank you for choosing ${clinicName}.` : 'Thank you for choosing us.'));
    
    if (inv.appointmentId) {
      setModalMode('appointment');
      setSelectedApptId(inv.appointmentId);
      setDiscount(inv.discount);
      setTax(inv.tax);
    } else {
      setModalMode('manual');
      setManualPatientId(inv.patientId);
      
      const patient = patients.find(p => p.id === inv.patientId);
      if (patient) {
        setManualPatientSearch(`${patient.name} (${patient.phone})`);
      } else {
        setManualPatientSearch('');
      }
      
      setManualItems(inv.items && inv.items.length > 0 ? inv.items : [{ description: '', amount: 0 }]);
      setManualDiscount(inv.discount);
      setManualTax(inv.tax);
      setManualNotes(inv.notes || '');
    }
    setInvoiceModal(true);
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInvoiceId || !paymentAmount) return;

    const invoice = invoices.find(i => i.id === editingInvoiceId);
    if (!invoice) return;

    const amt = Number(paymentAmount);
    if (amt <= 0) return;

    const newPayment: PaymentTransaction = {
      id: 'pay_' + Date.now(),
      date: new Date().toISOString().split('T')[0],
      amount: amt,
      method: paymentMethod,
      refNo: paymentRef || '',
      collectedBy: paymentCollectedBy || currentUserName,
      receiptNo: paymentReceipt || 'REC-' + Date.now().toString().slice(-6).toUpperCase(),
      notes: paymentNotes || ''
    };

    const updatedPayments = [...(invoice.payments || []), newPayment];
    updatedPayments.sort((a, b) => a.date.localeCompare(b.date));

    const totalPaid = updatedPayments.reduce((sum, p) => sum + p.amount, 0);
    const finalAmt = invoice.finalAmount;
    const newStatus: Invoice['status'] = totalPaid >= finalAmt 
      ? 'Paid' 
      : totalPaid > 0 
        ? 'Partially Paid' 
        : 'Pending';

    updateInvoice(invoice.id, {
      payments: updatedPayments,
      amountPaid: totalPaid,
      status: newStatus
    });

    setPaymentAmount('');
    setPaymentRef('');
    setPaymentNotes('');
    setPaymentReceipt('');
    setPaymentCollectedBy(currentUserName);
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


  /* ── PDF Download (shared) ── */
  const handleDownloadPDF = async (inv: Invoice, template: 'nexora' | 'novatech', watermark: boolean) => {
    const patient = patients.find(p => p.id === inv.patientId);
    const appt = inv.appointmentId ? appointments.find(a => a.id === inv.appointmentId) : null;
    await generateInvoicePDF(
      inv,
      patient,
      appt,
      { clinicName, clinicAddress, clinicPhone, clinicUPI },
      template,
      watermark
    );
  };

  const generateInvoicePDF_old = async (inv: any, theme: any, watermark: any) => {
    const patient = patients.find(p => p.id === inv.patientId);
    const appt = inv.appointmentId ? appointments.find(a => a.id === inv.appointmentId) : null;
    
    const doc = null as any;
    const autoTable = null as any;
    const QRCode = null as any;
    const docWidth = 210;
    const docHeight = 297;

    let headerBg: any[] = [], accentColor: any[] = [];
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
    
    // Clinic Name
    doc.setFont("helvetica", "bold");
    doc.setFontSize(26);
    doc.setTextColor(255, 255, 255);
    doc.text((clinicName || 'Clinic').toUpperCase(), 15, 22);
    

    
    // Clinic Details (Right)
    doc.setFontSize(9);
    doc.setTextColor(203, 213, 225); // slate-300
    const addressStr = clinicAddress || 'Address not set';
    const addressLines = addressStr.split(',').map(s => s.trim());
    doc.text(addressLines[0] || '', docWidth - 15, 18, { align: 'right' });
    if (addressLines.length > 1) {
      doc.text(addressLines.slice(1).join(', '), docWidth - 15, 23, { align: 'right' });
    }
    doc.text(`Phone: ${clinicPhone || 'Not set'}`, docWidth - 15, 29, { align: 'right' });
    doc.text(`UPI: ${clinicUPI || 'Not set'}`, docWidth - 15, 35, { align: 'right' });

    // ======== INVOICE TITLE & DETAILS ========
    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(24);
    doc.text('INVOICE', 15, 65);
    
    doc.setFontSize(10);
    // Invoice details box
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(docWidth - 85, 55, 70, 30, 2, 2, 'FD');
    
    doc.setFont("helvetica", "bold");
    doc.setTextColor(100, 116, 139);
    doc.text('Invoice No:', docWidth - 80, 63);
    doc.text('Date:', docWidth - 80, 71);
    doc.text('Status:', docWidth - 80, 79);
    
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(`#INV-${inv.id.slice(-6).toUpperCase()}`, docWidth - 45, 63);
    doc.text(new Date(inv.date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }), docWidth - 45, 71);
    
    doc.setFont("helvetica", "bold");
    const statusColor = inv.status === 'Paid' ? [16, 185, 129] : [245, 158, 11];
    doc.setTextColor(statusColor[0], statusColor[1], statusColor[2]);
    doc.text(inv.status.toUpperCase(), docWidth - 45, 79);

    // ======== BILL TO SECTION ========
    doc.setTextColor(100, 116, 139);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text('BILLED TO:', 15, 80);
    
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(12);
    doc.text(patient?.name || 'Unknown Patient', 15, 86);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    let billY = 92;
    if (patient?.phone) { doc.text(`Phone: ${patient.phone}`, 15, billY); billY += 5; }
    if (patient?.email) { doc.text(`Email: ${patient.email}`, 15, billY); billY += 5; }
    if (appt?.date) {
        let displayDate = appt.date;
        try {
            displayDate = new Date(appt.date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        } catch(e) { /* keep original */ }
        doc.text(`Treatment Date: ${displayDate}`, 15, billY);
    }

    // ======== ITEMS TABLE ========
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let tableData: any[] = [];

    if (appt) {
      tableData = appt.treatments.map((t: any, index: number) => [
        index + 1,
        `Tooth #${t.toothNumber} - ${t.notes}`, 
        `Rs. ${t.cost.toLocaleString('en-IN')}`
      ]);
    } else if (inv.items && inv.items.length > 0) {
      tableData = inv.items.map((item: any, index: number) => [
        index + 1,
        item.description || 'Service',
        `Rs. ${item.amount.toLocaleString('en-IN')}`
      ]);
    } else {
      tableData = [[1, 'General Dental Treatment', `Rs. ${inv.treatmentCost.toLocaleString('en-IN')}`]];
    }

    autoTable(doc, {
      startY: 110,
      head: [['#', 'Description of Services', 'Amount']],
      body: tableData,
      theme: 'plain',
      headStyles: { 
        fillColor: [248, 250, 252], 
        textColor: [100, 116, 139],
        fontStyle: 'bold',
        halign: 'left',
        lineWidth: { bottom: 0.5 },
        lineColor: [226, 232, 240]
      },
      columnStyles: { 
        0: { cellWidth: 15, halign: 'center' },
        1: { halign: 'left' },
        2: { cellWidth: 45, halign: 'right', fontStyle: 'bold' } 
      },
      styles: { 
        font: 'helvetica',
        fontSize: 10, 
        cellPadding: 8,
        textColor: [15, 23, 42]
      },
      bodyStyles: {
        lineWidth: { bottom: 0.5 },
        lineColor: [241, 245, 249]
      }
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let finalY = (doc as any).lastAutoTable.finalY + 15;

    if (finalY + 60 > doc.internal.pageSize.getHeight()) {
      doc.addPage();
      finalY = 20;
    }
    
    // ======== TOTALS SECTION ========
    doc.setFontSize(10);
    
    let currentY = finalY;
    
    doc.setTextColor(100, 116, 139);
    doc.text('Subtotal:', docWidth - 75, currentY);
    doc.setTextColor(15, 23, 42);
    doc.text(`Rs. ${inv.treatmentCost.toLocaleString('en-IN')}`, docWidth - 15, currentY, { align: 'right' });
    currentY += 8;
    
    if (inv.discount > 0) {
      const discAmt = (inv.treatmentCost * inv.discount) / 100;
      doc.setTextColor(100, 116, 139);
      doc.text(`Discount (${inv.discount}%):`, docWidth - 75, currentY);
      doc.setTextColor(16, 185, 129);
      doc.text(`- Rs. ${discAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, docWidth - 15, currentY, { align: 'right' });
      currentY += 8;
    }
    
    if (inv.tax > 0) {
      const taxableAmount = inv.treatmentCost - ((inv.treatmentCost * inv.discount) / 100);
      const taxAmt = (taxableAmount * inv.tax) / 100;
      doc.setTextColor(100, 116, 139);
      doc.text(`Taxes (${inv.tax}%):`, docWidth - 75, currentY);
      doc.setTextColor(15, 23, 42);
      doc.text(`+ Rs. ${taxAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, docWidth - 15, currentY, { align: 'right' });
      currentY += 8;
    }
    
    currentY += 4;
    doc.setFillColor(accentColor[0], accentColor[1], accentColor[2]);
    doc.roundedRect(docWidth - 85, currentY, 70, 14, 2, 2, 'F');
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(255, 255, 255);
    doc.text('Total Amount:', docWidth - 80, currentY + 9);
    doc.text(`Rs. ${inv.finalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, docWidth - 20, currentY + 9, { align: 'right' });
    
    // ======== LEFT SIDE NOTES & QR ========
    let leftY = finalY;
    
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.setFont("helvetica", "normal");
    doc.text(`Thank you for choosing ${clinicName || 'us'}.`, 15, leftY);
    leftY += 6;
    if (inv.notes) {
      doc.setTextColor(15, 23, 42);
      doc.text(`Note: ${inv.notes}`, 15, leftY);
      leftY += 10;
    }

    const upiId = clinicUPI || 'smilesync@upi';
    const upiName = clinicName || 'Clinic';
    const upiAmount = inv.finalAmount.toFixed(2);
    const upiTxnNote = `INV-${inv.id.slice(-6).toUpperCase()}`;
    const upiUrl = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(upiName)}&am=${upiAmount}&cu=INR&tn=${encodeURIComponent(upiTxnNote)}`;

    try {
      const qrDataUrl = await QRCode.toDataURL(upiUrl, {
        width: 150,
        margin: 0,
        color: { dark: '#0f172a', light: '#ffffff' },
        errorCorrectionLevel: 'M',
      });

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(15, leftY, 90, 35, 2, 2, 'FD');
      
      doc.addImage(qrDataUrl, 'PNG', 20, leftY + 5, 25, 25);
      
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text('Scan to Pay via UPI', 50, leftY + 12);
      
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`UPI ID: ${upiId}`, 50, leftY + 18);
      doc.text('GPay, PhonePe, Paytm accepted.', 50, leftY + 24);
      
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (err) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(`Pay via UPI: ${upiId}`, 15, leftY + 10);
    }
    
    // ======== FOOTER ========
    const pageHeight = doc.internal.pageSize.getHeight();
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(148, 163, 184);
    doc.text(`${clinicName || 'Clinic'} • Generated by SmileSync Management System`, docWidth / 2, pageHeight - 15, { align: 'center' });

    doc.save(`${(clinicName || 'Clinic').replace(/\s+/g, '_')}_Invoice_${inv.id.slice(-6).toUpperCase()}.pdf`);
  };

  // Summary stats
  const handleSendWhatsApp = (inv: Invoice) => {
    const patient = patients.find(p => p.id === inv.patientId);
    if (!patient || !patient.phone) {
      alert("Patient phone number not found.");
      return;
    }
    
    // Clean phone number (remove spaces, plus, etc.)
    let phoneStr = patient.phone.replace(/[^0-9]/g, '');
    if (phoneStr.length === 10) {
      phoneStr = '91' + phoneStr; // Assuming India as default if 10 digits
    }

    const message = `Hello ${patient.name},

This is regarding your recent visit to ${clinicName}.
Invoice No: #INV-${inv.id.slice(-6).toUpperCase()}
Amount: ₹${inv.finalAmount.toLocaleString('en-IN')}
Status: ${inv.status}

Thank you for choosing ${clinicName}!`;

    const encodedMessage = encodeURIComponent(message);
    const url = `https://wa.me/${phoneStr}?text=${encodedMessage}`;
    window.open(url, '_blank');
  };
  const totalRevenue = invoices.reduce((a, i) => {
    const paid = i.status === 'Paid' ? i.finalAmount : i.status === 'Pending' ? 0 : (i.amountPaid || 0);
    return a + paid;
  }, 0);
  const totalPending = invoices.reduce((a, i) => {
    const due = i.status === 'Paid' ? 0 : i.status === 'Pending' ? i.finalAmount : Math.max(0, i.finalAmount - (i.amountPaid || 0));
    return a + due;
  }, 0);

  /* ── Filtered & sorted invoices ── */
  const filteredInvoices = useMemo(() => {
    let result = [...invoices];

    // Search by patient name
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(inv => {
        const patient = patients.find(p => p.id === inv.patientId);
        return (patient?.name || '').toLowerCase().includes(q)
          || inv.id.toLowerCase().includes(q);
      });
    }

    // Filter by status
    if (statusFilter !== 'All') {
      result = result.filter(inv => inv.status === statusFilter);
    }

    // Sort
    result.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'date') {
        cmp = a.date.localeCompare(b.date);
      } else {
        cmp = a.finalAmount - b.finalAmount;
      }
      return sortDir === 'desc' ? -cmp : cmp;
    });

    return result;
  }, [invoices, patients, searchQuery, statusFilter, sortBy, sortDir]);

  return (
    <div style={{ padding: '0.25rem 0.5rem' }}>
      <div className="page-header" style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 className="page-title" style={{ fontSize: '2.25rem', fontWeight: 800, letterSpacing: '-0.03em', marginBottom: '0.5rem', color: 'var(--on-surface)' }}>Billing & Invoices</h1>
          <p className="page-subtitle" style={{ fontSize: '1rem', color: 'var(--on-surface-variant)', opacity: 0.8 }}>
            {activeTab === 'invoices' ? `${clinicName} — ${invoices.length} total records` : 'Manage your clinic subscription'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '1rem' }}>
          {activeTab === 'invoices' && (
            <>
              <button 
                className="btn" 
                onClick={() => { setModalMode('manual'); setInvoiceModal(true); }}
                style={{ 
                  background: 'var(--surface-container-low)', 
                  border: '1px solid var(--outline-variant)',
                  color: 'var(--on-surface)',
                  fontWeight: 700,
                  padding: '0.75rem 1.25rem',
                  borderRadius: '1rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  boxShadow: '0 2px 8px var(--shadow-color, rgba(0,0,0,0.04))',
                  transition: 'all 0.2s'
                }}
              >
                <Edit3 size={18} /> Manual Entry
              </button>
              <button 
                className="btn btn-primary" 
                onClick={() => { setModalMode('appointment'); setInvoiceModal(true); }}
                style={{ 
                  fontWeight: 700,
                  padding: '0.75rem 1.5rem',
                  borderRadius: '1rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  boxShadow: '0 8px 16px var(--primary-shadow, rgba(14, 165, 233, 0.2))'
                }}
              >
                <Plus size={20} /> Create Invoice
              </button>
            </>
          )}
        </div>
      </div>

      {/* ── Tab Switcher ── */}
      <div style={{
        display: 'flex',
        gap: '0.5rem',
        marginBottom: '2rem',
        borderBottom: '1px solid var(--outline-variant)',
        paddingBottom: '0.5rem'
      }}>
        <button
          onClick={() => setActiveTab('invoices')}
          style={{
            background: 'transparent',
            border: 'none',
            padding: '0.5rem 1rem',
            fontSize: '1rem',
            fontWeight: activeTab === 'invoices' ? 800 : 600,
            color: activeTab === 'invoices' ? 'var(--primary)' : 'var(--on-surface-variant)',
            borderBottom: activeTab === 'invoices' ? '2px solid var(--primary)' : '2px solid transparent',
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
        >
          Patient Invoices
        </button>
        <button
          onClick={() => setActiveTab('payments')}
          style={{
            background: 'transparent',
            border: 'none',
            padding: '0.5rem 1rem',
            fontSize: '1rem',
            fontWeight: activeTab === 'payments' ? 800 : 600,
            color: activeTab === 'payments' ? 'var(--primary)' : 'var(--on-surface-variant)',
            borderBottom: activeTab === 'payments' ? '2px solid var(--primary)' : '2px solid transparent',
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
        >
          Payments History Log
        </button>
        <button
          onClick={() => setActiveTab('subscription')}
          style={{
            background: 'transparent',
            border: 'none',
            padding: '0.5rem 1rem',
            fontSize: '1rem',
            fontWeight: activeTab === 'subscription' ? 800 : 600,
            color: activeTab === 'subscription' ? 'var(--primary)' : 'var(--on-surface-variant)',
            borderBottom: activeTab === 'subscription' ? '2px solid var(--primary)' : '2px solid transparent',
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
        >
          My Subscription
        </button>
      </div>

      {activeTab === 'invoices' && (
        <>
          {/* ── Stats Section ── */}
      <div className="grid grid-3 gap-6" style={{ marginBottom: '2.5rem' }}>
        {[
          { label: 'Total Revenue', value: totalRevenue, icon: <IndianRupee size={24} />, color: 'var(--success)', bg: 'var(--success-bg)' },
          { label: 'Pending Collections', value: totalPending, icon: <Receipt size={24} />, color: 'var(--warning)', bg: 'var(--warning-bg)' },
          { label: 'Total Issued', value: invoices.length, icon: <FileDown size={24} />, color: 'var(--primary)', bg: 'var(--info-bg)', isCount: true },
        ].map((stat, i) => (
          <div key={i} className="card stat-card" style={{ 
            padding: '1.75rem', 
            borderRadius: '1.5rem', 
            border: '1px solid var(--outline-variant)',
            background: 'var(--surface-container-lowest)',
            display: 'flex', 
            alignItems: 'center', 
            gap: '1.25rem',
            boxShadow: '0 10px 30px -10px var(--shadow-color, rgba(0,0,0,0.05))',
            transition: 'transform 0.2s'
          }}>
            <div className="stat-icon" style={{ 
              background: stat.bg, 
              color: stat.color,
              width: '56px',
              height: '56px',
              borderRadius: '1rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              {stat.icon}
            </div>
            <div>
              <p className="stat-label" style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--on-surface-variant)', marginBottom: '0.25rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {stat.label}
              </p>
              <h3 className="stat-value" style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0, color: 'var(--on-surface)' }}>
                {stat.isCount ? stat.value : `₹${stat.value.toLocaleString()}`}
              </h3>
            </div>
          </div>
        ))}
      </div>

      {/* ── Search / Filter / Sort Toolbar ── */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
        marginBottom: '1.25rem',
        flexWrap: 'wrap',
      }}>
        {/* Search */}
        <div className="billing-search-container" style={{
          flex: '1 1 280px',
          position: 'relative',
          maxWidth: '400px',
        }}>
          <Search size={18} style={{
            position: 'absolute',
            left: '1rem',
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--on-surface-variant)',
            opacity: 0.5,
          }} />
          <input
            className="form-input"
            placeholder="Search by patient name or invoice ID..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            style={{
              paddingLeft: '2.75rem',
              borderRadius: '1rem',
              border: '1px solid var(--outline-variant)',
              background: 'white',
              fontSize: '0.9rem',
              height: '2.75rem',
            }}
          />
        </div>

        {/* Status Filter Pills */}
        <div style={{
          display: 'flex',
          gap: '0.35rem',
          background: 'var(--surface-container-low)',
          padding: '0.3rem',
          borderRadius: '0.75rem',
          border: '1px solid var(--outline-variant)',
        }}>
          {(['All', 'Paid', 'Pending'] as const).map(status => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              style={{
                border: 'none',
                padding: '0.45rem 0.85rem',
                borderRadius: '0.5rem',
                fontWeight: 700,
                fontSize: '0.78rem',
                cursor: 'pointer',
                transition: 'all 0.2s',
                background: statusFilter === status ? 'white' : 'transparent',
                color: statusFilter === status
                  ? (status === 'Paid' ? 'var(--success)' : status === 'Pending' ? 'var(--warning)' : 'var(--on-surface)')
                  : 'var(--on-surface-variant)',
                boxShadow: statusFilter === status ? '0 2px 8px rgba(0,0,0,0.06)' : 'none',
              }}
            >
              {status === 'Paid' ? '● Paid' : status === 'Pending' ? '● Unpaid' : 'All'}
            </button>
          ))}
        </div>

        {/* Sort Control */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.4rem',
          marginLeft: 'auto',
        }}>
          <SlidersHorizontal size={15} style={{ color: 'var(--on-surface-variant)', opacity: 0.6 }} />
          <select
            className="form-select"
            value={sortBy}
            onChange={e => setSortBy(e.target.value as 'date' | 'amount')}
            style={{
              border: '1px solid var(--outline-variant)',
              borderRadius: '0.75rem',
              padding: '0.45rem 0.75rem',
              fontSize: '0.82rem',
              fontWeight: 600,
              minWidth: 'auto',
              width: 'auto',
              height: '2.75rem',
              background: 'white',
              color: 'var(--on-surface)',
            }}
          >
            <option value="date">Sort by Date</option>
            <option value="amount">Sort by Amount</option>
          </select>
          <button
            onClick={() => setSortDir(d => d === 'desc' ? 'asc' : 'desc')}
            className="btn btn-icon btn-sm"
            title={sortDir === 'desc' ? 'Newest first' : 'Oldest first'}
            style={{
              width: '2.75rem',
              height: '2.75rem',
              borderRadius: '0.75rem',
              background: 'white',
              border: '1px solid var(--outline-variant)',
              color: 'var(--on-surface)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {sortDir === 'desc' ? <ArrowDown size={16} /> : <ArrowUp size={16} />}
          </button>
        </div>
      </div>

      {/* ── Table Section ── */}
      <div className="card" style={{ 
        padding: 0, 
        overflow: 'hidden', 
        borderRadius: '1.5rem', 
        border: '1px solid var(--outline-variant)',
        background: 'var(--surface-container-lowest)',
        boxShadow: '0 4px 20px var(--shadow-color, rgba(0,0,0,0.03))'
      }}>
        <div className="table-wrapper" style={{ border: 'none', borderRadius: 0 }}>
          <table style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%' }}>
            <thead>
              <tr style={{ background: 'var(--surface-container)', borderBottom: '1px solid var(--outline-variant)' }}>
                {['ID', 'Issue Date', 'Patient Name', 'Type', 'Subtotal', 'Discount', 'Payable', 'Paid', 'Due', 'Status', 'Actions'].map((h, i) => (
                  <th key={i} style={{ 
                    padding: '1.25rem 1.5rem', 
                    fontSize: '0.75rem', 
                    fontWeight: 800, 
                    color: 'var(--on-surface-variant)', 
                    textTransform: 'uppercase', 
                    letterSpacing: '0.05em',
                    textAlign: 'left'
                  }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody style={{ fontSize: '0.9rem' }}>
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={11} style={{ padding: '5rem 2rem', textAlign: 'center' }}>
                    <div style={{ opacity: 0.4, marginBottom: '1rem', color: 'var(--on-surface-variant)' }}><Receipt size={48} /></div>
                    <p style={{ fontWeight: 600, color: 'var(--on-surface-variant)' }}>
                      {invoices.length === 0 ? 'No invoice history available.' : 'No invoices match your filters.'}
                    </p>
                    {(searchQuery || statusFilter !== 'All') && invoices.length > 0 && (
                      <button
                        className="btn btn-sm"
                        onClick={() => { setSearchQuery(''); setStatusFilter('All'); }}
                        style={{
                          marginTop: '0.75rem',
                          background: 'var(--info-bg)',
                          color: 'var(--primary)',
                          border: '1px solid var(--outline-variant)',
                          fontWeight: 600,
                          borderRadius: '0.75rem',
                        }}
                      >
                        Clear Filters
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filteredInvoices.map(inv => {
                  const patient = patients.find(p => p.id === inv.patientId);
                  const isManual = !inv.appointmentId;
                  return (
                    <tr key={inv.id} style={{ borderBottom: '1px solid var(--outline-variant)', transition: 'background 0.2s', color: 'var(--on-surface)' }} className="hover-row">
                      <td style={{ padding: '1.25rem 1.5rem', fontFamily: 'monospace' }}>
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
                            fontSize: 'inherit',
                            textDecoration: 'underline'
                          }}
                          title="View Invoice Preview"
                        >
                          #{inv.id.slice(-6).toUpperCase()}
                        </button>
                      </td>

                      <td style={{ padding: '1.25rem 1.5rem', color: 'var(--on-surface-variant)', fontWeight: 500 }}>{inv.date}</td>
                      <td style={{ padding: '1.25rem 1.5rem', fontWeight: 600 }}>{patient?.name || 'Unknown'}</td>
                      <td style={{ padding: '1.25rem 1.5rem' }}>
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.35rem 0.75rem',
                          borderRadius: '0.75rem',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          background: isManual ? 'rgba(139, 92, 246, 0.12)' : 'var(--info-bg)',
                          color: isManual ? '#a78bfa' : 'var(--primary)',
                          border: `1px solid ${isManual ? 'rgba(139, 92, 246, 0.2)' : 'var(--outline-variant)'}`
                        }}>
                          {isManual ? <Plus size={12} /> : <Receipt size={12} />}
                          {isManual ? 'Manual' : 'System'}
                        </span>
                      </td>
                      <td style={{ padding: '1.25rem 1.5rem', fontWeight: 500 }}>₹{inv.treatmentCost.toLocaleString()}</td>
                      <td style={{ padding: '1.25rem 1.5rem', color: inv.discount > 0 ? 'var(--success)' : 'var(--on-surface-variant)', fontWeight: 600 }}>{inv.discount}%</td>
                      <td style={{ padding: '1.25rem 1.5rem', fontWeight: 800, fontSize: '1rem' }}>₹{inv.finalAmount.toLocaleString()}</td>
                      <td style={{ padding: '1.25rem 1.5rem', fontWeight: 600, color: 'var(--success)' }}>
                        ₹{(inv.status === 'Paid' ? inv.finalAmount : inv.status === 'Pending' ? 0 : (inv.amountPaid || 0)).toLocaleString()}
                      </td>
                      <td style={{ padding: '1.25rem 1.5rem', fontWeight: 700, color: (inv.status === 'Paid' ? 0 : inv.status === 'Pending' ? inv.finalAmount : Math.max(0, inv.finalAmount - (inv.amountPaid || 0))) > 0 ? 'var(--danger)' : 'var(--on-surface-variant)' }}>
                        ₹{(inv.status === 'Paid' ? 0 : inv.status === 'Pending' ? inv.finalAmount : Math.max(0, inv.finalAmount - (inv.amountPaid || 0))).toLocaleString()}
                      </td>
                      <td style={{ padding: '1.25rem 1.5rem' }}>
                        <select
                          className="status-select"
                          style={{
                            background: inv.status === 'Paid' 
                              ? 'var(--success-bg)' 
                              : inv.status === 'Partially Paid' 
                                ? '#f3e8ff' 
                                : 'var(--warning-bg)',
                            color: inv.status === 'Paid' 
                              ? 'var(--success)' 
                              : inv.status === 'Partially Paid' 
                                ? '#7e22ce' 
                                : 'var(--warning)',
                            borderRadius: '0.75rem',
                            padding: '0.4rem 0.75rem',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            border: 'none',
                            cursor: 'pointer',
                            WebkitAppearance: 'none'
                          }}
                          value={inv.status}
                          onChange={e => {
                            const newStatus = e.target.value as Invoice['status'];
                            if (newStatus === 'Paid') {
                              updateInvoice(inv.id, { status: 'Paid', amountPaid: inv.finalAmount });
                            } else if (newStatus === 'Pending') {
                              updateInvoice(inv.id, { status: 'Pending', amountPaid: 0 });
                            } else if (newStatus === 'Partially Paid') {
                              openEditInvoice(inv);
                              setInvoiceModalTab('history');
                            }
                          }}
                        >
                          <option value="Paid">● Paid</option>
                          <option value="Partially Paid">● Partial</option>
                          <option value="Pending">● Unpaid</option>
                        </select>
                      </td>
                      <td style={{ padding: '1.25rem 1.5rem' }}>
                        <div style={{ display: 'flex', gap: '0.4rem' }}>
                          <button 
                            className="btn btn-sm btn-icon" 
                            onClick={() => openEditInvoice(inv)}
                            style={{ padding: '0.5rem', borderRadius: '0.75rem', background: 'var(--surface-container-high)', color: 'var(--on-surface)' }}
                            title="Edit Invoice"
                          >
                            <Edit3 size={18} />
                          </button>
                          <button 
                            className="btn btn-sm btn-icon" 
                            onClick={() => setDownloadInv(inv)}
                            style={{ padding: '0.5rem', borderRadius: '0.75rem', background: 'var(--surface-container-high)', color: 'var(--on-surface)' }}
                            title="Download PDF"
                          >
                            <FileDown size={18} />
                          </button>
                          <button 
                            className="btn btn-sm btn-icon" 
                            onClick={() => handleSendWhatsApp(inv)}
                            style={{ padding: '0.5rem', borderRadius: '0.75rem', background: '#dcfce7', color: '#16a34a' }}
                            title="Send to WhatsApp"
                          >
                            <MessageCircle size={18} />
                          </button>
                          <button 
                            className="btn btn-sm btn-icon" 
                            onClick={() => { if (confirm(`Delete invoice #${inv.id.slice(-6).toUpperCase()}? This cannot be undone.`)) deleteInvoice(inv.id); }}
                            style={{ padding: '0.5rem', borderRadius: '0.75rem', background: 'var(--danger-bg, rgba(239,68,68,0.08))', color: 'var(--danger)' }}
                            title="Delete invoice"
                          >
                            <Trash2 size={18} />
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
      </div>
        </>
      )}

      {activeTab === 'payments' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Toolbar and filter for Payments */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            flexWrap: 'wrap'
          }}>
            <div style={{ display: 'flex', gap: '0.35rem', background: 'var(--surface-container-low)', padding: '0.3rem', borderRadius: '0.75rem', border: '1px solid var(--outline-variant)' }}>
              {(['All Time', 'This Week', 'Today'] as const).map(period => (
                <button
                  key={period}
                  onClick={() => setPaymentPeriodFilter(period)}
                  style={{
                    border: 'none',
                    padding: '0.45rem 0.85rem',
                    borderRadius: '0.5rem',
                    fontWeight: 700,
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    background: paymentPeriodFilter === period ? 'white' : 'transparent',
                    color: paymentPeriodFilter === period ? 'var(--primary)' : 'var(--on-surface-variant)',
                    boxShadow: paymentPeriodFilter === period ? '0 2px 8px rgba(0,0,0,0.06)' : 'none',
                  }}
                >
                  {period}
                </button>
              ))}
            </div>
            
            <div style={{ flex: 1, minWidth: '280px', position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--on-surface-variant)', opacity: 0.5 }} />
              <input
                className="form-input"
                placeholder="Search payments by Patient, Receipt, Method..."
                value={paymentSearchQuery}
                onChange={e => setPaymentSearchQuery(e.target.value)}
                style={{ paddingLeft: '2.5rem', borderRadius: '0.75rem', height: '2.5rem', border: '1px solid var(--outline-variant)' }}
              />
            </div>
          </div>

          {/* Payments Table */}
          <div className="card" style={{ 
            padding: 0, 
            overflow: 'hidden', 
            borderRadius: '1.5rem', 
            border: '1px solid var(--outline-variant)',
            background: 'var(--surface-container-lowest)',
            boxShadow: '0 4px 20px var(--shadow-color, rgba(0,0,0,0.03))'
          }}>
            <div className="table-wrapper" style={{ border: 'none', borderRadius: 0 }}>
              <table style={{ borderCollapse: 'separate', borderSpacing: 0, width: '100%' }}>
                <thead>
                  <tr style={{ background: 'var(--surface-container)', borderBottom: '1px solid var(--outline-variant)' }}>
                    {['Date', 'Invoice #', 'Patient Name', 'Amount', 'Method', 'Receipt #', 'Ref #', 'Collected By', 'Notes'].map((h, i) => (
                      <th key={i} style={{ 
                        padding: '1.25rem 1.5rem', 
                        fontSize: '0.75rem', 
                        fontWeight: 800, 
                        color: 'var(--on-surface-variant)', 
                        textTransform: 'uppercase', 
                        letterSpacing: '0.05em',
                        textAlign: 'left'
                      }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody style={{ fontSize: '0.9rem' }}>
                  {filteredPaymentsList.length === 0 ? (
                    <tr>
                      <td colSpan={9} style={{ padding: '5rem 2rem', textAlign: 'center', color: 'var(--on-surface-variant)' }}>
                        <div style={{ opacity: 0.4, marginBottom: '1rem' }}><IndianRupee size={48} /></div>
                        <p style={{ fontWeight: 600 }}>No payments found matching your criteria.</p>
                      </td>
                    </tr>
                  ) : (
                    filteredPaymentsList.map((p, idx) => (
                      <tr key={p.id || idx} style={{ borderBottom: '1px solid var(--outline-variant)', transition: 'background 0.2s', color: 'var(--on-surface)' }} className="hover-row">
                        <td style={{ padding: '1.25rem 1.5rem', fontWeight: 600 }}>{p.date}</td>
                        <td style={{ padding: '1.25rem 1.5rem', fontFamily: 'monospace', fontWeight: 700, color: 'var(--primary)' }}>
                          #{p.invoiceId.slice(-6).toUpperCase()}
                        </td>
                        <td style={{ padding: '1.25rem 1.5rem', fontWeight: 600 }}>{p.patientName}</td>
                        <td style={{ padding: '1.25rem 1.5rem', fontWeight: 800, color: 'var(--success)' }}>₹{p.amount.toLocaleString()}</td>
                        <td style={{ padding: '1.25rem 1.5rem' }}>
                          <span style={{
                            padding: '0.35rem 0.75rem',
                            borderRadius: '0.75rem',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            background: 'var(--info-bg)',
                            color: 'var(--primary)'
                          }}>{p.method}</span>
                        </td>
                        <td style={{ padding: '1.25rem 1.5rem', fontFamily: 'monospace', fontWeight: 600 }}>{p.receiptNo}</td>
                        <td style={{ padding: '1.25rem 1.5rem' }}>{p.refNo || '-'}</td>
                        <td style={{ padding: '1.25rem 1.5rem', fontWeight: 500 }}>{p.collectedBy}</td>
                        <td style={{ padding: '1.25rem 1.5rem', color: 'var(--on-surface-variant)' }}>{p.notes || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'subscription' && (
        <div style={{ animation: 'fadeSlideIn 0.35s cubic-bezier(0.4, 0, 0.2, 1) forwards' }}>
          <SubscriptionTab />
        </div>
      )}

      <style jsx>{`
        .hover-row:hover {
          background: var(--surface-container-low);
        }
        @keyframes fadeSlideIn {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>

      {/* ═══ Invoice Modal ═══ */}
      {invoiceModal && (
        <div className="modal-overlay" onClick={resetModal} style={{ background: 'var(--scrim-color, rgba(15, 23, 42, 0.4))', backdropFilter: 'blur(8px)' }}>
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
                    {editingInvoiceId ? 'Edit Invoice' : modalMode === 'manual' ? 'Manual Billing' : 'Create Invoice'}
                  </h2>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--on-surface-variant)', opacity: 0.8 }}>
                    {modalMode === 'manual' ? 'Generate a custom bill' : 'Bill from a completed visit'}
                  </p>
                </div>
              </div>
              <button 
                className="btn btn-icon" 
                onClick={resetModal} 
                style={{ 
                  background: 'var(--surface-container-high, #e2e8f0)', 
                  borderRadius: '12px', 
                  padding: '8px' 
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* ── Tab Switcher ── */}
            {editingInvoiceId ? (
              <div style={{
                display: 'flex',
                gap: '0.35rem',
                borderRadius: '1rem',
                background: 'var(--surface-container, #f1f5f9)',
                padding: '0.4rem',
                margin: '0 1.75rem 1.5rem',
                border: '1px solid var(--outline-variant, #e2e8f0)'
              }}>
                <button
                  type="button"
                  onClick={() => setInvoiceModalTab('details')}
                  style={{
                    flex: 1,
                    padding: '0.8rem 1rem',
                    borderRadius: '0.75rem',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                    background: invoiceModalTab === 'details' ? 'var(--surface-container-lowest, #fff)' : 'transparent',
                    color: invoiceModalTab === 'details' ? 'var(--primary)' : 'var(--on-surface-variant, #64748b)',
                    boxShadow: invoiceModalTab === 'details' ? '0 4px 15px rgba(0,0,0,0.06)' : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                  }}
                >
                  <Receipt size={16} /> Bill Details
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInvoiceModalTab('history');
                    setPaymentCollectedBy(currentUserName);
                  }}
                  style={{
                    flex: 1,
                    padding: '0.8rem 1rem',
                    borderRadius: '0.75rem',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                    background: invoiceModalTab === 'history' ? 'var(--surface-container-lowest, #fff)' : 'transparent',
                    color: invoiceModalTab === 'history' ? 'var(--primary)' : 'var(--on-surface-variant, #64748b)',
                    boxShadow: invoiceModalTab === 'history' ? '0 4px 15px rgba(0,0,0,0.06)' : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                  }}
                >
                  <IndianRupee size={16} /> Payment History
                </button>
              </div>
            ) : (
              <div style={{
                display: 'flex',
                gap: '0.35rem',
                borderRadius: '1rem',
                background: 'var(--surface-container, #f1f5f9)',
                padding: '0.4rem',
                margin: '0 1.75rem 1.5rem',
                border: '1px solid var(--outline-variant, #e2e8f0)'
              }}>
                <button
                  type="button"
                  onClick={() => setModalMode('appointment')}
                  style={{
                    flex: 1,
                    padding: '0.8rem 1rem',
                    borderRadius: '0.75rem',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                    background: modalMode === 'appointment' ? 'var(--surface-container-lowest, #fff)' : 'transparent',
                    color: modalMode === 'appointment' ? 'var(--primary)' : 'var(--on-surface-variant, #64748b)',
                    boxShadow: modalMode === 'appointment' ? '0 4px 15px rgba(0,0,0,0.06)' : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem'
                  }}
                >
                  <Receipt size={16} /> From Visit
                </button>
                <button
                  type="button"
                  onClick={() => setModalMode('manual')}
                  style={{
                    flex: 1,
                    padding: '0.8rem 1rem',
                    borderRadius: '0.75rem',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                    background: modalMode === 'manual' ? 'var(--surface-container-lowest, #fff)' : 'transparent',
                    color: modalMode === 'manual' ? '#8b5cf6' : 'var(--on-surface-variant, #64748b)',
                    boxShadow: modalMode === 'manual' ? '0 4px 15px rgba(139, 92, 246, 0.1)' : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem'
                  }}
                >
                  <Plus size={16} /> Manual
                </button>
              </div>
            )}

            {editingInvoiceId && invoiceModalTab === 'history' ? (
              <div style={{ padding: '0 1.75rem 1.75rem' }}>
                {(() => {
                  const inv = invoices.find(i => i.id === editingInvoiceId);
                  if (!inv) return <p>Invoice not found.</p>;
                  const paid = inv.amountPaid || 0;
                  const total = inv.finalAmount;
                  const due = Math.max(0, total - paid);
                  
                  return (
                    <div>
                      {/* Summary Banner */}
                      <div style={{
                        background: 'var(--surface-container-low)',
                        borderRadius: '1.25rem',
                        padding: '1.25rem',
                        border: '1px solid var(--outline-variant)',
                        marginBottom: '1.5rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.5rem'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ color: 'var(--on-surface-variant)', fontWeight: 650, fontSize: '0.9rem' }}>Invoice Total</span>
                          <span style={{ fontWeight: 800, fontSize: '0.95rem' }}>₹{total.toLocaleString()}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ color: 'var(--success)', fontWeight: 650, fontSize: '0.9rem' }}>Total Paid</span>
                          <span style={{ fontWeight: 800, color: 'var(--success)', fontSize: '0.95rem' }}>₹{paid.toLocaleString()}</span>
                        </div>
                        <div style={{ height: '1px', background: 'var(--outline-variant)', margin: '0.25rem 0' }} />
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ color: due > 0 ? 'var(--danger)' : 'var(--on-surface-variant)', fontWeight: 800, fontSize: '1rem' }}>Balance Due</span>
                          <span style={{ fontWeight: 900, color: due > 0 ? 'var(--danger)' : 'var(--on-surface)', fontSize: '1.25rem' }}>₹{due.toLocaleString()}</span>
                        </div>
                      </div>

                      {/* Payment History List */}
                      <h4 style={{ fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--on-surface-variant)', marginBottom: '0.75rem', letterSpacing: '0.05em' }}>
                        Payment Transactions
                      </h4>
                      {(!inv.payments || inv.payments.length === 0) ? (
                        <div style={{ padding: '1.5rem', textAlign: 'center', background: 'var(--surface-container-lowest)', borderRadius: '1rem', border: '1.5px dashed var(--outline-variant)', color: 'var(--on-surface-variant)', marginBottom: '1.5rem' }}>
                          No payment transactions recorded yet.
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.5rem', maxHeight: '200px', overflowY: 'auto', paddingRight: '0.25rem' }}>
                          {inv.payments.map((p, idx) => (
                            <div key={p.id || idx} style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              padding: '0.75rem 1rem',
                              background: 'var(--surface-container-lowest)',
                              border: '1px solid var(--outline-variant)',
                              borderRadius: '0.875rem'
                            }}>
                              <div>
                                <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>₹{p.amount.toLocaleString()}</div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--on-surface-variant)', marginTop: '0.15rem' }}>
                                  {p.date} • <span style={{ textTransform: 'uppercase', fontWeight: 600 }}>{p.method}</span>
                                </div>
                                {p.notes && <div style={{ fontSize: '0.72rem', color: 'var(--on-surface-variant)', fontStyle: 'italic', marginTop: '0.15rem' }}>Note: {p.notes}</div>}
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <div style={{ textAlign: 'right', fontSize: '0.75rem', color: 'var(--on-surface-variant)' }}>
                                  <div style={{ fontWeight: 600 }}>{p.receiptNo}</div>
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

                      {/* Add New Payment Form */}
                      {due > 0 ? (
                        <form onSubmit={handleRecordPayment} style={{
                          background: 'var(--surface-container-low)',
                          border: '1px solid var(--outline-variant)',
                          borderRadius: '1.25rem',
                          padding: '1.25rem',
                          marginTop: '1.5rem'
                        }}>
                          <h4 style={{ margin: '0 0 1rem', fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--on-surface)' }}>
                            Record New Payment
                          </h4>
                          <div className="grid grid-2 gap-3">
                            <div className="form-group" style={{ marginBottom: 0 }}>
                              <label className="form-label" style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 850 }}>Amount Paid Today (₹) *</label>
                              <input
                                type="number"
                                required
                                min="0.01"
                                step="any"
                                max={due}
                                className="form-input"
                                placeholder="0.00"
                                value={paymentAmount}
                                onChange={e => setPaymentAmount(e.target.value ? Number(e.target.value) : '')}
                                style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }}
                              />
                            </div>
                            <div className="form-group" style={{ marginBottom: 0 }}>
                              <label className="form-label" style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 850 }}>Payment Method</label>
                              <select
                                className="form-select"
                                value={paymentMethod}
                                onChange={e => setPaymentMethod(e.target.value)}
                                style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }}
                              >
                                <option value="UPI">UPI</option>
                                <option value="Cash">Cash</option>
                                <option value="Card">Card</option>
                                <option value="Bank Transfer">Bank Transfer</option>
                                <option value="Other">Other</option>
                              </select>
                            </div>
                          </div>
                          <div className="grid grid-2 gap-3" style={{ marginTop: '0.75rem' }}>
                            <div className="form-group" style={{ marginBottom: 0 }}>
                              <label className="form-label" style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 850 }}>Ref / Txn Number</label>
                              <input
                                type="text"
                                className="form-input"
                                placeholder="e.g. UPI Ref Id"
                                value={paymentRef}
                                onChange={e => setPaymentRef(e.target.value)}
                                style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }}
                              />
                            </div>
                            <div className="form-group" style={{ marginBottom: 0 }}>
                              <label className="form-label" style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 850 }}>Payment Notes</label>
                              <input
                                type="text"
                                className="form-input"
                                placeholder="e.g. Second installment"
                                value={paymentNotes}
                                onChange={e => setPaymentNotes(e.target.value)}
                                style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }}
                              />
                            </div>
                          </div>
                          
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.25rem' }}>
                            <button type="button" className="btn" onClick={resetModal} style={{ borderRadius: '0.75rem', fontWeight: 600 }}>Cancel</button>
                            <button type="submit" className="btn btn-primary" style={{ background: 'var(--primary)', borderRadius: '0.75rem', fontWeight: 700 }}>
                              Record Payment
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div style={{
                          background: 'rgba(34, 197, 94, 0.08)',
                          border: '1.5px solid rgba(34, 197, 94, 0.2)',
                          color: '#15803d',
                          borderRadius: '1.25rem',
                          padding: '1.25rem',
                          textAlign: 'center',
                          fontWeight: 700,
                          fontSize: '0.9rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.5rem',
                          marginTop: '1rem'
                        }}>
                          <span>🎉</span> This invoice is fully paid! No outstanding balance.
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            ) : (
              <>
                {/* ═══ Appointment-based form ═══ */}
                {modalMode === 'appointment' && (
                  <form onSubmit={handleGenerateFromAppt} style={{ padding: '0 1.75rem 1.75rem' }}>
                <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                  <label className="form-label" style={{ 
                    fontSize: '0.72rem', 
                    textTransform: 'uppercase', 
                    letterSpacing: '0.08em', 
                    fontWeight: 800, 
                    color: 'var(--on-surface-variant)',
                    marginBottom: '0.6rem',
                    display: 'block'
                  }}>Select Completed Appointment</label>
                  <select 
                    required 
                    className="form-select" 
                    value={selectedApptId} 
                    onChange={e => setSelectedApptId(e.target.value)} 
                    style={{ 
                      borderRadius: '1rem', 
                      border: '1.5px solid var(--outline-variant)',
                      height: '3.2rem',
                      fontSize: '0.95rem',
                      padding: '0 1rem'
                    }}
                  >
                    <option value="">Search visits...</option>
                    {billableAppointments.map(a => {
                      const patient = patients.find(p => p.id === a.patientId);
                      return <option key={a.id} value={a.id}>{a.date} — {patient?.name} ({a.treatmentType})</option>;
                    })}
                  </select>
                </div>

                {selectedAppt && (
                  <>
                    <div className="invoice-summary" style={{ 
                      margin: '1.5rem 0', 
                      padding: '1.5rem', 
                      background: 'var(--surface-container-lowest)', 
                      borderRadius: '1.25rem', 
                      border: '1px solid var(--outline-variant)',
                      boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)'
                    }}>
                      <div className="invoice-row" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                        <span style={{ color: 'var(--on-surface-variant)', fontWeight: 600 }}>Treatment value ({selectedAppt?.treatments?.length || 0} items)</span>
                        <strong style={{ fontWeight: 800, fontSize: '1.1rem' }}>₹{treatmentCost.toLocaleString()}</strong>
                      </div>

                      <div className="grid grid-2 gap-5" style={{ margin: '1.25rem 0' }}>
                        <div className="form-group" style={{ margin: 0 }}>
                          <label className="form-label" style={{ fontSize: '0.68rem', textTransform: 'uppercase', fontWeight: 800, color: 'var(--on-surface-variant)' }}>Discount (%)</label>
                          <input type="number" min="0" max="100" className="form-input" value={discount} onChange={e => setDiscount(Number(e.target.value))} style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }} />
                        </div>
                        <div className="form-group" style={{ margin: 0 }}>
                          <label className="form-label" style={{ fontSize: '0.68rem', textTransform: 'uppercase', fontWeight: 800, color: 'var(--on-surface-variant)' }}>Tax (%)</label>
                          <input type="number" min="0" className="form-input" value={tax} onChange={e => setTax(Number(e.target.value))} style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }} />
                        </div>
                      </div>

                      <div className="grid grid-2 gap-5" style={{ margin: '1.25rem 0' }}>
                        <div className="form-group" style={{ margin: 0 }}>
                          <label className="form-label" style={{ fontSize: '0.68rem', textTransform: 'uppercase', fontWeight: 800, color: 'var(--on-surface-variant)' }}>Patient Gender</label>
                          <select className="form-select" value={patientGender} onChange={e => setPatientGender(e.target.value)} style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)', height: '2.8rem', padding: '0 0.75rem' }}>
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                            <option value="Other">Other</option>
                          </select>
                        </div>
                        <div className="form-group" style={{ margin: 0 }}>
                          <label className="form-label" style={{ fontSize: '0.68rem', textTransform: 'uppercase', fontWeight: 800, color: 'var(--on-surface-variant)' }}>Patient Age</label>
                          <input type="text" className="form-input" value={patientAge} onChange={e => setPatientAge(e.target.value)} placeholder="Age (e.g. 28)" style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }} />
                        </div>
                      </div>

                      <div className="form-group" style={{ margin: '1.25rem 0 0' }}>
                        <label className="form-label" style={{ fontSize: '0.68rem', textTransform: 'uppercase', fontWeight: 800, color: 'var(--on-surface-variant)' }}>Amount in Words</label>
                        <input type="text" className="form-input" value={amountInWords} onChange={e => setAmountInWords(e.target.value)} placeholder="Rupees... Only" style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }} />
                      </div>

                      <div className="form-group" style={{ margin: '1.25rem 0 0' }}>
                        <label className="form-label" style={{ fontSize: '0.68rem', textTransform: 'uppercase', fontWeight: 800, color: 'var(--on-surface-variant)' }}>Thank You Message</label>
                        <input type="text" className="form-input" value={thankYouMessage} onChange={e => setThankYouMessage(e.target.value)} placeholder="Thank you message" style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }} />
                      </div>

                      <div style={{ height: '1.5px', background: 'var(--outline-variant)', margin: '1.25rem 0', opacity: 0.5 }} />

                      {discount > 0 && (
                        <div className="invoice-row" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
                          <span style={{ color: 'var(--on-surface-variant)', fontSize: '0.92rem', fontWeight: 500 }}>Discount ({discount}%)</span>
                          <span style={{ color: 'var(--success)', fontWeight: 700 }}>-₹{discountAmount.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="invoice-row" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
                        <span style={{ color: 'var(--on-surface-variant)', fontSize: '0.92rem', fontWeight: 500 }}>Govt. Tax ({tax}%)</span>
                        <span style={{ fontWeight: 700 }}>+₹{taxAmount.toFixed(2)}</span>
                      </div>

                      <div className="invoice-row" style={{ 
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
                        <span style={{ fontWeight: 900, fontSize: '1.5rem' }}>₹{finalAmount.toFixed(2)}</span>
                      </div>
                    </div>

                    {!editingInvoiceId && (
                      <div style={{
                        background: 'var(--surface-container-low)',
                        border: '1px solid var(--outline-variant)',
                        borderRadius: '1.25rem',
                        padding: '1.25rem',
                        marginTop: '1.5rem',
                        marginBottom: '1.5rem'
                      }}>
                        <h4 style={{ margin: '0 0 1rem', fontSize: '0.85rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--on-surface)' }}>
                          Record Payment Received Today (Optional)
                        </h4>
                        <div className="grid grid-2 gap-3">
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label" style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 850 }}>Amount Paid Today (₹)</label>
                            <input
                              type="number"
                              className="form-input"
                              placeholder="0.00"
                              value={initialPaymentAmount}
                              onChange={e => setInitialPaymentAmount(e.target.value ? Number(e.target.value) : '')}
                              style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }}
                            />
                          </div>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label" style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 850 }}>Payment Method</label>
                            <select
                              className="form-select"
                              value={initialPaymentMethod}
                              onChange={e => setInitialPaymentMethod(e.target.value)}
                              style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }}
                            >
                              <option value="UPI">UPI</option>
                              <option value="Cash">Cash</option>
                              <option value="Card">Card</option>
                              <option value="Bank Transfer">Bank Transfer</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                        </div>
                        <div className="grid grid-2 gap-3" style={{ marginTop: '0.75rem' }}>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label" style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 850 }}>Ref / Txn Number</label>
                            <input
                              type="text"
                              className="form-input"
                              placeholder="e.g. UPI Ref Id"
                              value={initialPaymentRef}
                              onChange={e => setInitialPaymentRef(e.target.value)}
                              style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }}
                            />
                          </div>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label" style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 850 }}>Payment Notes</label>
                            <input
                              type="text"
                              className="form-input"
                              placeholder="e.g. Paid half today"
                              value={initialPaymentNotes}
                              onChange={e => setInitialPaymentNotes(e.target.value)}
                              style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.85rem' }}>
                      <button type="button" className="btn" onClick={resetModal} style={{ borderRadius: '1rem', fontWeight: 700, padding: '0.8rem 1.75rem', background: 'var(--surface-container)' }}>Cancel</button>
                      <button type="submit" className="btn btn-primary" style={{ flex: 1, borderRadius: '1rem', fontWeight: 800, padding: '0.8rem 1.5rem', fontSize: '1.05rem', boxShadow: '0 8px 16px rgba(14, 165, 233, 0.25)' }}>
                        {editingInvoiceId ? 'Save Changes' : 'Confirm & Create'}
                      </button>
                    </div>
                  </>
                )}

                {!selectedAppt && billableAppointments.length === 0 && (
                  <div className="empty-state" style={{ 
                    padding: '3rem 2rem', 
                    background: 'var(--surface-container-lowest)', 
                    borderRadius: '1.5rem', 
                    border: '2px dashed var(--outline-variant)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    gap: '1rem'
                  }}>
                    <div style={{ padding: '1rem', borderRadius: '50%', background: 'var(--surface-container)', color: 'var(--on-surface-variant)', opacity: 0.6 }}>
                      <Receipt size={32} strokeWidth={1.5} />
                    </div>
                    <div>
                      <p style={{ color: 'var(--on-surface)', fontWeight: 700, margin: '0 0 0.4rem', fontSize: '1rem' }}>No ready visits found</p>
                      <p style={{ fontSize: '0.85rem', color: 'var(--on-surface-variant)', margin: 0, maxWidth: '240px', lineHeight: 1.5 }}>
                        Only appointments marked as <b>Completed</b> can be billed.
                      </p>
                    </div>
                  </div>
                )}
              </form>
            )}

            {/* ═══ Manual Billing form ═══ */}
            {modalMode === 'manual' && (
              <form onSubmit={handleGenerateManual} style={{ padding: '0 1.5rem 1.5rem' }}>
                {/* Patient select */}
                <div className="form-group" style={{ position: 'relative' }}>
                  <label className="form-label" style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700, color: 'var(--on-surface-variant)' }}>Patient</label>
                  <div style={{ position: 'relative' }}>
                    <Search size={16} style={{
                      position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)',
                      color: 'var(--on-surface-variant)', opacity: 0.45, pointerEvents: 'none',
                    }} />
                    <input
                      className="form-input"
                      placeholder="Search patient by name or phone..."
                      value={manualPatientSearch}
                      onChange={e => {
                        setManualPatientSearch(e.target.value);
                        setManualPatientDropdownOpen(true);
                        if (manualPatientId) {
                          const sel = patients.find(p => p.id === manualPatientId);
                          if (sel && e.target.value !== `${sel.name} (${sel.phone})`) {
                            setManualPatientId('');
                          }
                        }
                      }}
                      onFocus={() => setManualPatientDropdownOpen(true)}
                      style={{
                        borderRadius: '0.75rem',
                        border: '1.5px solid var(--outline-variant)',
                        paddingLeft: '2.5rem',
                        paddingRight: '2rem',
                        borderColor: manualPatientId ? 'var(--success)' : undefined,
                      }}
                    />
                    <ChevronDown size={16} style={{
                      position: 'absolute', right: '0.85rem', top: '50%', transform: `translateY(-50%) rotate(${manualPatientDropdownOpen ? 180 : 0}deg)`,
                      color: 'var(--on-surface-variant)', opacity: 0.4, pointerEvents: 'none', transition: 'transform 0.2s',
                    }} />
                    <input type="text" required value={manualPatientId || ''} onChange={() => {}} style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }} tabIndex={-1} />
                  </div>

                  {/* Dropdown */}
                  {manualPatientDropdownOpen && (
                    <>
                      <div style={{ position: 'fixed', inset: 0, zIndex: 99 }} onClick={() => setManualPatientDropdownOpen(false)} />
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
                            onClick={openBillingAddPatientModal}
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
                        {filteredPatients.length === 0 && manualPatientSearch && (
                          <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--on-surface-variant)', fontSize: '0.85rem' }}>
                            No patients found
                          </div>
                        )}
                        {filteredPatients.map(p => (
                          <div
                            key={p.id}
                            onClick={() => {
                              setManualPatientId(p.id);
                              setManualPatientSearch(`${p.name} (${p.phone})`);
                              setManualPatientDropdownOpen(false);
                            }}
                            style={{
                              padding: '0.65rem 1rem',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.75rem',
                              transition: 'background 0.15s',
                              background: manualPatientId === p.id ? 'rgba(14, 165, 233, 0.08)' : 'transparent',
                              borderBottom: '1px solid rgba(0,0,0,0.04)',
                            }}
                            onMouseEnter={e => (e.currentTarget.style.background = 'rgba(14, 165, 233, 0.06)')}
                            onMouseLeave={e => (e.currentTarget.style.background = manualPatientId === p.id ? 'rgba(14, 165, 233, 0.08)' : 'transparent')}
                          >
                            <div style={{
                              width: '32px', height: '32px', borderRadius: '8px',
                              background: 'linear-gradient(135deg, var(--primary), var(--secondary, #a855f7))',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              color: 'white', fontWeight: 700, fontSize: '0.8rem', flexShrink: 0,
                            }}>{p.name.charAt(0).toUpperCase()}</div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--on-surface)' }}>{p.name}</div>
                              <div style={{ fontSize: '0.72rem', color: 'var(--on-surface-variant)' }}>{p.phone || 'No phone'}</div>
                            </div>
                            {manualPatientId === p.id && <div style={{ color: 'var(--success)', fontWeight: 700 }}>✓</div>}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* Line Items */}
                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700, color: 'var(--on-surface-variant)', marginBottom: '0.75rem', display: 'block' }}>Line Items</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {manualItems.map((item, idx) => (
                      <div key={idx} style={{ 
                        position: 'relative',
                        display: 'flex', 
                        gap: '0.75rem', 
                        alignItems: 'center',
                        padding: manualItems.length > 1 ? '0.75rem' : '0',
                        paddingRight: manualItems.length > 1 ? '2.75rem' : '0',
                        background: manualItems.length > 1 ? 'var(--surface-container-low, #f8fafc)' : 'transparent',
                        borderRadius: manualItems.length > 1 ? '0.875rem' : '0',
                        border: manualItems.length > 1 ? '1px solid var(--outline-variant, rgba(0,0,0,0.06))' : 'none',
                      }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <input
                            className="form-input"
                            placeholder="Description (e.g. Dental Cleaning)"
                            value={item.description}
                            onChange={e => updateManualItem(idx, 'description', e.target.value)}
                            required
                            style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }}
                          />
                        </div>
                        <div style={{ width: '100px', flexShrink: 0 }}>
                          <div style={{ position: 'relative' }}>
                            <span style={{ position: 'absolute', left: '0.6rem', top: '50%', transform: 'translateY(-50%)', fontWeight: 600, color: 'var(--on-surface-variant)', fontSize: '0.85rem' }}>₹</span>
                            <input
                              className="form-input"
                              type="number"
                              min="0"
                              placeholder="0"
                              value={item.amount || ''}
                              onChange={e => updateManualItem(idx, 'amount', e.target.value)}
                              required
                              style={{ paddingLeft: '1.6rem', paddingRight: '0.5rem', borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }}
                            />
                          </div>
                        </div>
                        {manualItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeManualItem(idx)}
                            title="Remove this item"
                            style={{ 
                              position: 'absolute',
                              top: '50%',
                              right: '0.5rem',
                              transform: 'translateY(-50%)',
                              width: '28px',
                              height: '28px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              background: '#fee2e2',
                              border: '1.5px solid #fca5a5',
                              borderRadius: '50%', 
                              color: '#dc2626',
                              cursor: 'pointer',
                              transition: 'all 0.15s',
                              padding: 0,
                            }}
                            onMouseEnter={e => { e.currentTarget.style.background = '#fecaca'; e.currentTarget.style.borderColor = '#f87171'; }}
                            onMouseLeave={e => { e.currentTarget.style.background = '#fee2e2'; e.currentTarget.style.borderColor = '#fca5a5'; }}
                          >
                            <X size={14} strokeWidth={2.5} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={addManualItem}
                    style={{ 
                      marginTop: '1rem', 
                      background: 'var(--info-bg)', 
                      color: 'var(--primary)', 
                      fontSize: '0.8rem', 
                      fontWeight: 700,
                      borderRadius: '0.75rem',
                      padding: '0.5rem 1rem',
                      border: '1.5px solid var(--primary-opacity, rgba(14, 165, 233, 0.2))'
                    }}
                  >
                    <Plus size={16} /> Add Another Service
                  </button>
                </div>

                {/* Notes */}
                <div className="form-group" style={{ marginTop: '1.5rem' }}>
                  <label className="form-label" style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700, color: 'var(--on-surface-variant)' }}>Notes (optional)</label>
                  <textarea
                    className="form-textarea"
                    rows={2}
                    placeholder="Any internal notes for this invoice..."
                    value={manualNotes}
                    onChange={e => setManualNotes(e.target.value)}
                    style={{ borderRadius: '0.875rem', border: '1.5px solid var(--outline-variant)', padding: '0.875rem' }}
                  />
                </div>

                {/* Summary Panel */}
                <div style={{ 
                  margin: '1.5rem 0', 
                  padding: '1.25rem', 
                  background: 'var(--surface-container-lowest)', 
                  borderRadius: '1.25rem', 
                  border: '1.5px solid var(--outline-variant)',
                  boxShadow: '0 4px 20px rgba(0,0,0,0.02)'
                }}>
                  <div className="grid grid-2 gap-6" style={{ marginBottom: '1.25rem' }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 700 }}>Discount (%)</label>
                      <input type="number" min="0" max="100" className="form-input" value={manualDiscount} onChange={e => setManualDiscount(Number(e.target.value))} style={{ borderRadius: '0.6rem' }} />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 700 }}>Tax (%)</label>
                      <input type="number" min="0" className="form-input" value={manualTax} onChange={e => setManualTax(Number(e.target.value))} style={{ borderRadius: '0.6rem' }} />
                    </div>
                  </div>

                  <div className="grid grid-2 gap-6" style={{ marginBottom: '1.25rem' }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 700 }}>Patient Gender</label>
                      <select className="form-select" value={patientGender} onChange={e => setPatientGender(e.target.value)} style={{ borderRadius: '0.6rem', border: '1px solid var(--outline-variant)', height: '2.5rem', padding: '0 0.5rem' }}>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 700 }}>Patient Age</label>
                      <input type="text" className="form-input" value={patientAge} onChange={e => setPatientAge(e.target.value)} placeholder="Age (e.g. 28)" style={{ borderRadius: '0.6rem' }} />
                    </div>
                  </div>

                  <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                    <label className="form-label" style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 700 }}>Amount in Words</label>
                    <input type="text" className="form-input" value={amountInWords} onChange={e => setAmountInWords(e.target.value)} placeholder="Rupees... Only" style={{ borderRadius: '0.6rem' }} />
                  </div>

                  <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                    <label className="form-label" style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 700 }}>Thank You Message</label>
                    <input type="text" className="form-input" value={thankYouMessage} onChange={e => setThankYouMessage(e.target.value)} placeholder="Thank you message" style={{ borderRadius: '0.6rem' }} />
                  </div>

                  <div style={{ height: '1px', background: 'var(--outline-variant)', margin: '1rem 0' }} />

                  <div className="invoice-row" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                    <span style={{ color: 'var(--on-surface-variant)', fontWeight: 500 }}>Subtotal ({manualItems.filter(i => i.amount > 0).length} items)</span>
                    <strong style={{ fontWeight: 600 }}>₹{manualSubtotal.toLocaleString()}</strong>
                  </div>
                  {manualDiscount > 0 && (
                    <div className="invoice-row" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem' }}>Discount ({manualDiscount}%)</span>
                      <span style={{ color: 'var(--success)', fontWeight: 600 }}>-₹{manualDiscountAmt.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="invoice-row" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
                    <span style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem' }}>Tax ({manualTax}%)</span>
                    <span style={{ fontWeight: 600 }}>+₹{manualTaxAmt.toFixed(2)}</span>
                  </div>

                  <div className="invoice-row" style={{ 
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center', 
                    background: 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)', 
                    color: 'white', 
                    padding: '1.125rem', 
                    borderRadius: '1rem',
                    boxShadow: '0 8px 24px rgba(139, 92, 246, 0.25)'
                  }}>
                    <span style={{ fontWeight: 600, fontSize: '1rem' }}>Final Amount</span>
                    <span style={{ fontWeight: 800, fontSize: '1.4rem' }}>₹{manualFinal.toFixed(2)}</span>
                  </div>
                </div>

                {!editingInvoiceId && (
                  <div style={{
                    background: 'var(--surface-container-low)',
                    border: '1px solid var(--outline-variant)',
                    borderRadius: '1.25rem',
                    padding: '1.25rem',
                    marginTop: '1.5rem',
                    marginBottom: '1.5rem'
                  }}>
                    <h4 style={{ margin: '0 0 1rem', fontSize: '0.85rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--on-surface)' }}>
                      Record Payment Received Today (Optional)
                    </h4>
                    <div className="grid grid-2 gap-3">
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 850 }}>Amount Paid Today (₹)</label>
                        <input
                          type="number"
                          className="form-input"
                          placeholder="0.00"
                          value={initialPaymentAmount}
                          onChange={e => setInitialPaymentAmount(e.target.value ? Number(e.target.value) : '')}
                          style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }}
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 850 }}>Payment Method</label>
                        <select
                          className="form-select"
                          value={initialPaymentMethod}
                          onChange={e => setInitialPaymentMethod(e.target.value)}
                          style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }}
                        >
                          <option value="UPI">UPI</option>
                          <option value="Cash">Cash</option>
                          <option value="Card">Card</option>
                          <option value="Bank Transfer">Bank Transfer</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-2 gap-3" style={{ marginTop: '0.75rem' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 850 }}>Ref / Txn Number</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="e.g. UPI Ref Id"
                          value={initialPaymentRef}
                          onChange={e => setInitialPaymentRef(e.target.value)}
                          style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }}
                        />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 850 }}>Payment Notes</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="e.g. Paid half today"
                          value={initialPaymentNotes}
                          onChange={e => setInitialPaymentNotes(e.target.value)}
                          style={{ borderRadius: '0.75rem', border: '1.5px solid var(--outline-variant)' }}
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
                  <button type="button" className="btn" onClick={resetModal} style={{ borderRadius: '0.75rem', fontWeight: 600, padding: '0.75rem 1.5rem' }}>Cancel</button>
                  <button type="submit" className="btn btn-primary" style={{ background: '#8b5cf6', borderRadius: '0.75rem', fontWeight: 700, padding: '0.75rem 2rem' }}>
                    Generate Manual Invoice
                  </button>
                </div>
              </form>
            )}
              </>
            )}
          </div>
        </div>
      )}
      {/* ═══ PDF Settings Modal ═══ */}
      {downloadInv && (
        <div className="modal-overlay" onClick={() => setDownloadInv(null)} style={{ background: 'var(--scrim-color, rgba(15, 23, 42, 0.4))', backdropFilter: 'blur(8px)' }}>
          <div className="modal-content" style={{ maxWidth: '400px', margin: '1rem', borderRadius: '1.5rem' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title" style={{ fontSize: '1.25rem', fontWeight: 800 }}>Print / Download Options</h2>
              <button className="btn btn-icon" onClick={() => setDownloadInv(null)}><X size={20} /></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
              <div className="form-group">
                <label className="form-label">Invoice Template</label>
                <select className="form-select" value={pdfTemplate} onChange={e => setPdfTemplate(e.target.value as any)}>
                  <option value="nexora">Nexora (Modern Gradient - Purple/Indigo)</option>
                  <option value="novatech">NovaTech (Sleek Clean - Navy/Green)</option>
                </select>
              </div>
              <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input type="checkbox" id="watermarkCheck" checked={pdfWatermark} onChange={e => setPdfWatermark(e.target.checked)} style={{ cursor: 'pointer', width: '1.1rem', height: '1.1rem' }} />
                <label htmlFor="watermarkCheck" style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--on-surface)' }}>Add Clinic Watermark</label>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem' }}>
              <button className="btn" style={{ flex: 1, background: 'var(--surface-container-low)' }} onClick={() => setDownloadInv(null)}>Cancel</button>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => { handleDownloadPDF(downloadInv, pdfTemplate, pdfWatermark); setDownloadInv(null); }}>
                <FileDown size={18} /> Download
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ Add New Patient Full Modal ═══ */}
      {showBillingAddPatientModal && (
        <div className="modal-overlay" onClick={() => setShowBillingAddPatientModal(false)} style={{ zIndex: 1100 }}>
          <div className="modal-content" style={{ width: '600px', maxHeight: '90vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Add New Patient</h2>
              <button className="btn btn-icon" onClick={() => setShowBillingAddPatientModal(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleAddNewPatient}>
              <div className="grid grid-2 gap-4">
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label className="form-label">Full Name *</label>
                  <input
                    required
                    className="form-input"
                    value={billingNewPatientForm.name || ''}
                    onChange={e => setBillingNewPatientForm({ ...billingNewPatientForm, name: e.target.value })}
                    placeholder="Patient name"
                    autoFocus
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <input
                    className="form-input"
                    value={billingNewPatientForm.phone || ''}
                    onChange={e => setBillingNewPatientForm({ ...billingNewPatientForm, phone: e.target.value })}
                    placeholder="9876543210"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Email</label>
                  <input
                    type="email"
                    className="form-input"
                    value={billingNewPatientForm.email || ''}
                    onChange={e => setBillingNewPatientForm({ ...billingNewPatientForm, email: e.target.value })}
                    placeholder="patient@email.com"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Date of Birth</label>
                  <input
                    type="date"
                    className="form-input"
                    value={billingNewPatientForm.dob || ''}
                    onChange={e => setBillingNewPatientForm({ ...billingNewPatientForm, dob: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Gender</label>
                  <select
                    className="form-select"
                    value={billingNewPatientForm.gender || ''}
                    onChange={e => setBillingNewPatientForm({ ...billingNewPatientForm, gender: e.target.value })}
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
                    value={billingNewPatientForm.address || ''}
                    onChange={e => setBillingNewPatientForm({ ...billingNewPatientForm, address: e.target.value })}
                    placeholder="Full address"
                  />
                </div>
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label className="form-label">Medical History</label>
                  <textarea
                    className="form-textarea"
                    rows={2}
                    value={billingNewPatientForm.medicalHistory || ''}
                    onChange={e => setBillingNewPatientForm({ ...billingNewPatientForm, medicalHistory: e.target.value })}
                    placeholder="Pre-existing conditions..."
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Allergies</label>
                  <input
                    className="form-input"
                    value={billingNewPatientForm.allergies || ''}
                    onChange={e => setBillingNewPatientForm({ ...billingNewPatientForm, allergies: e.target.value })}
                    placeholder="Known allergies"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Blood Group</label>
                  <select
                    className="form-select"
                    value={billingNewPatientForm.bloodGroup || ''}
                    onChange={e => setBillingNewPatientForm({ ...billingNewPatientForm, bloodGroup: e.target.value })}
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
                <button type="button" className="btn" onClick={() => setShowBillingAddPatientModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary"><UserPlus size={16} /> Add & Select Patient</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═══ Invoice Preview Modal ═══ */}
      {previewInvoice && (() => {
        const inv = invoices.find(i => i.id === previewInvoice.id) || previewInvoice;
        const patient = patients.find(p => p.id === inv.patientId);

        const appt = inv.appointmentId ? appointments.find(a => a.id === inv.appointmentId) : null;
        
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
                    background: 'var(--info-bg)', 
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
                    onClick={() => { setDownloadInv(inv); }}
                    style={{ 
                      borderRadius: '1rem',
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      background: 'white',
                      border: '1px solid var(--outline-variant)'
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
                      border: '1px solid rgba(21, 128, 61, 0.15)'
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
                        setInvoiceModalTab('history');
                      }}
                      style={{ 
                        borderRadius: '1rem',
                        fontWeight: 700,
                        background: 'var(--primary)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.4rem'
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
                      background: 'var(--surface-container-high)'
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

export default function BillingPage() {
  return (
    <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center' }}>Loading billing...</div>}>
      <BillingPageContent />
    </Suspense>
  );
}
