'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useInvoicesStore } from '@/store/useInvoicesStore';
import { usePatientsStore } from '@/store/usePatientsStore';
import { useAppointmentsStore } from '@/store/useAppointmentsStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useClinicStore } from '@/store/useClinicStore';
import { Invoice, InvoiceItem, Patient, PaymentTransaction } from '@/types';
import { IndianRupee, X, Receipt, Plus, Search, ChevronDown, UserPlus, Trash2 } from 'lucide-react';
import { convertNumberToWords } from '@/lib/invoicePdf';
import BillingAddPatientModal from './BillingAddPatientModal';

interface InvoiceFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingInvoiceId?: string | null;
  initialTab?: 'details' | 'history';
  initialMode?: 'appointment' | 'manual';
}

export const InvoiceFormModal: React.FC<InvoiceFormModalProps> = ({
  isOpen,
  onClose,
  editingInvoiceId,
  initialTab = 'details',
  initialMode = 'appointment'
}) => {
  const invoices = useInvoicesStore(state => state.invoices);
  const addInvoice = useInvoicesStore(state => state.addInvoice);
  const updateInvoice = useInvoicesStore(state => state.updateInvoice);

  const patients = usePatientsStore(state => state.patients);
  const updatePatient = usePatientsStore(state => state.updatePatient);

  const appointments = useAppointmentsStore(state => state.appointments);

  const userData = useAuthStore(state => state.userData);
  const currentUserName = userData?.name || 'Clinic Staff';

  const activeClinic = useClinicStore(state => state.activeClinic);
  const clinicName = activeClinic?.name || 'SmileSync Dental Clinic';

  // Tab & mode state
  const [invoiceModalTab, setInvoiceModalTab] = useState<'details' | 'history'>(initialTab);
  const [modalMode, setModalMode] = useState<'appointment' | 'manual'>(initialMode);

  // Appointment-based billing state
  const [selectedApptId, setSelectedApptId] = useState('');
  const [discount, setDiscount] = useState(0);
  const [tax, setTax] = useState(18);

  // Manual billing state
  const [manualPatientId, setManualPatientId] = useState('');
  const [manualItems, setManualItems] = useState<InvoiceItem[]>([{ description: '', amount: 0 }]);
  const [manualDiscount, setManualDiscount] = useState(0);
  const [manualTax, setManualTax] = useState(18);
  const [manualNotes, setManualNotes] = useState('');

  // Extra fields
  const [patientGender, setPatientGender] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [amountInWords, setAmountInWords] = useState('');
  const [thankYouMessage, setThankYouMessage] = useState('Thank you for choosing us.');

  // Recording new payment state (inside history tab)
  const [paymentAmount, setPaymentAmount] = useState<number | ''>('');
  const [paymentMethod, setPaymentMethod] = useState<string>('UPI');
  const [paymentRef, setPaymentRef] = useState<string>('');
  const [paymentNotes, setPaymentNotes] = useState<string>('');
  const [paymentReceipt, setPaymentReceipt] = useState<string>('');
  const [paymentCollectedBy, setPaymentCollectedBy] = useState<string>('');

  // Initial payment states for new invoice creation
  const [initialPaymentAmount, setInitialPaymentAmount] = useState<number | ''>('');
  const [initialPaymentMethod, setInitialPaymentMethod] = useState<string>('UPI');
  const [initialPaymentRef, setInitialPaymentRef] = useState<string>('');
  const [initialPaymentNotes, setInitialPaymentNotes] = useState<string>('');

  // Manual patient search combobox state
  const [manualPatientSearch, setManualPatientSearch] = useState('');
  const [manualPatientDropdownOpen, setManualPatientDropdownOpen] = useState(false);
  const [showBillingAddPatientModal, setShowBillingAddPatientModal] = useState(false);

  // Initialize or reset when modal opens or editingInvoiceId changes
  useEffect(() => {
    if (!isOpen) return;

    setInvoiceModalTab(initialTab);

    if (editingInvoiceId) {
      const inv = invoices.find(i => i.id === editingInvoiceId);
      if (inv) {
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
          setManualPatientSearch(patient ? `${patient.name} (${patient.phone})` : '');
          setManualItems(inv.items && inv.items.length > 0 ? inv.items : [{ description: '', amount: 0 }]);
          setManualDiscount(inv.discount);
          setManualTax(inv.tax);
          setManualNotes(inv.notes || '');
        }
      }
    } else {
      setModalMode(initialMode);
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
      setManualPatientSearch('');
      setManualPatientDropdownOpen(false);
    }
  }, [isOpen, editingInvoiceId, initialTab, initialMode, invoices, patients, clinicName]);

  // Derived: appointment-based
  const billableAppointments = useMemo(() => 
    appointments.filter(a => a.status === 'Completed' && (!invoices.some(i => i.appointmentId === a.id) || a.id === selectedApptId)),
    [appointments, invoices, selectedApptId]
  );

  const selectedAppt = appointments.find(a => a.id === selectedApptId);
  const treatmentCost = selectedAppt?.treatments.reduce((acc, t) => acc + t.cost, 0) || 0;
  const discountAmount = treatmentCost * discount / 100;
  const taxAmount = (treatmentCost - discountAmount) * tax / 100;
  const finalAmount = treatmentCost - discountAmount + taxAmount;

  // Derived: manual
  const manualSubtotal = manualItems.reduce((acc, item) => acc + (item.amount || 0), 0);
  const manualDiscountAmt = manualSubtotal * manualDiscount / 100;
  const manualTaxAmt = (manualSubtotal - manualDiscountAmt) * manualTax / 100;
  const manualFinal = manualSubtotal - manualDiscountAmt + manualTaxAmt;

  // Filtered patients for combobox
  const filteredPatients = useMemo(() => {
    if (!manualPatientSearch.trim()) return patients;
    const q = manualPatientSearch.toLowerCase();
    return patients.filter(p =>
      (p.name || '').toLowerCase().includes(q) ||
      (p.phone || '').toLowerCase().includes(q)
    );
  }, [patients, manualPatientSearch]);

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
        id: 'inv' + Date.now(),
      });
    }
    onClose();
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
        id: 'inv' + Date.now(),
      });
    }
    onClose();
  };

  /* ── Record payment transaction in History tab ── */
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

  /* ── Cancel payment transaction in History tab ── */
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

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose} style={{ background: 'var(--scrim-color, rgba(15, 23, 42, 0.4))', backdropFilter: 'blur(8px)' }}>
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
            onClick={onClose} 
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
                        <button type="button" className="btn" onClick={onClose} style={{ borderRadius: '0.75rem', fontWeight: 600 }}>Cancel</button>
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
                      <button type="button" className="btn" onClick={onClose} style={{ borderRadius: '1rem', fontWeight: 700, padding: '0.8rem 1.75rem', background: 'var(--surface-container)' }}>Cancel</button>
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
                            onClick={() => {
                              setManualPatientDropdownOpen(false);
                              setShowBillingAddPatientModal(true);
                            }}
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
                  <button type="button" className="btn" onClick={onClose} style={{ borderRadius: '0.75rem', fontWeight: 600, padding: '0.75rem 1.5rem' }}>Cancel</button>
                  <button type="submit" className="btn btn-primary" style={{ background: '#8b5cf6', borderRadius: '0.75rem', fontWeight: 700, padding: '0.75rem 2rem' }}>
                    Generate Manual Invoice
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>

      {/* Embedded Full "Add New Patient" Modal */}
      <BillingAddPatientModal
        isOpen={showBillingAddPatientModal}
        onClose={() => setShowBillingAddPatientModal(false)}
        initialName={manualPatientSearch.trim()}
        onPatientAdded={(newPatient) => {
          setManualPatientId(newPatient.id);
          setManualPatientSearch(`${newPatient.name} (${newPatient.phone || 'New'})`);
          setManualPatientDropdownOpen(false);
          setShowBillingAddPatientModal(false);
        }}
      />
    </div>
  );
};
