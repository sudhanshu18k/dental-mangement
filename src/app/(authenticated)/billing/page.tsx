'use client';

import React, { useState, useMemo } from 'react';
import { useInvoicesStore } from '@/store/useInvoicesStore';
import { usePatientsStore } from '@/store/usePatientsStore';
import { useAppointmentsStore } from '@/store/useAppointmentsStore';
import { useClinicStore } from '@/store/useClinicStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Invoice, PaymentTransaction } from '@/types';
import { Receipt, IndianRupee, Sparkles, Plus, Edit3, Stethoscope } from 'lucide-react';
import { generateInvoicePDF, InvoiceTemplateId } from '@/lib/invoicePdf';

import SubscriptionTab from '@/components/SubscriptionTab';
import BillingStats from './components/BillingStats';
import { InvoicesTab } from './components/InvoicesTab';
import { PaymentsTab } from './components/PaymentsTab';
import { InvoiceFormModal } from './components/InvoiceFormModal';
import QuickPaymentModal from './components/QuickPaymentModal';
import InvoicePreviewModal from './components/InvoicePreviewModal';
import PdfDownloadModal from './components/PdfDownloadModal';
import InvoiceSettingsModal from './components/InvoiceSettingsModal';
import { useSyncInvoices, useSyncPatients } from '@/hooks/data';

export default function BillingPage() {
  const activeClinicId = useClinicStore(state => state.activeClinicId);
  const ninetyDaysAgoStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 90);
    return d.toISOString().split('T')[0];
  }, []);

  /* ── Scoped Real-time Data Sync ── */
  useSyncInvoices(activeClinicId, { startDate: ninetyDaysAgoStr });
  useSyncPatients(activeClinicId);

  /* ── Zustand Global Stores ── */
  const invoices = useInvoicesStore(state => state.invoices);
  const patients = usePatientsStore(state => state.patients);
  const appointments = useAppointmentsStore(state => state.appointments);

  const activeClinic = useClinicStore(state => state.activeClinic);
  const clinicName = activeClinic?.name || 'SmileSync Dental Clinic';
  const clinicAddress = activeClinic?.address || '';
  const clinicPhone = activeClinic?.phone || '';
  const clinicUPI = activeClinic?.upi || '';

  const userData = useAuthStore(state => state.userData);
  const currentUserName = userData?.name || 'Clinic Staff';

  /* ── Page Navigation Tab ── */
  const [activeTab, setActiveTab] = useState<'invoices' | 'payments' | 'subscription'>('invoices');

  /* ── Modal Orchestration State ── */
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null);
  const [invoiceModalTab, setInvoiceModalTab] = useState<'details' | 'history'>('details');
  const [modalMode, setModalMode] = useState<'appointment' | 'manual'>('appointment');

  const [quickPayInvoice, setQuickPayInvoice] = useState<Invoice | null>(null);
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [downloadInv, setDownloadInv] = useState<Invoice | null>(null);
  const [invoiceSettingsOpen, setInvoiceSettingsOpen] = useState(false);

  const clinicEmail = activeClinic?.invoiceSettings?.clinicEmail || activeClinic?.email || '';
  const doctorName = activeClinic?.invoiceSettings?.doctorName || activeClinic?.doctorName || '';
  const doctorRegNo = activeClinic?.invoiceSettings?.doctorRegNo || activeClinic?.doctorRegNo || '';
  const clinicGstin = activeClinic?.invoiceSettings?.gstin || activeClinic?.gstin || '';
  const missingCredentials = !doctorName || !doctorRegNo;

  /* ── Derived KPI Calculations ── */
  const allPayments = useMemo(() => {
    const list: PaymentTransaction[] = [];
    invoices.forEach(inv => {
      if (inv.payments && Array.isArray(inv.payments)) {
        inv.payments.forEach(p => list.push(p));
      }
    });
    return list;
  }, [invoices]);

  const totalRevenue = useMemo(() => invoices.reduce((a, i) => {
    const paid = i.status === 'Paid' ? i.finalAmount : i.status === 'Pending' ? 0 : (i.amountPaid || 0);
    return a + paid;
  }, 0), [invoices]);

  const totalPending = useMemo(() => invoices.reduce((a, i) => {
    const due = i.status === 'Paid' ? 0 : i.status === 'Pending' ? i.finalAmount : Math.max(0, i.finalAmount - (i.amountPaid || 0));
    return a + due;
  }, 0), [invoices]);

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const todayPayments = useMemo(() => allPayments.filter(p => p.date === todayStr), [allPayments, todayStr]);
  const todayRevenue = useMemo(() => todayPayments.reduce((sum, p) => sum + p.amount, 0), [todayPayments]);
  const todayCash = useMemo(() => todayPayments.filter(p => p.method === 'Cash').reduce((sum, p) => sum + p.amount, 0), [todayPayments]);
  const todayUPI = useMemo(() => todayPayments.filter(p => p.method === 'UPI').reduce((sum, p) => sum + p.amount, 0), [todayPayments]);

  const partiallyPaidCount = useMemo(() => invoices.filter(i => i.status === 'Partially Paid').length, [invoices]);
  const paidCount = useMemo(() => invoices.filter(i => i.status === 'Paid').length, [invoices]);
  const unpaidCount = useMemo(() => invoices.filter(i => i.status === 'Pending' || i.status === 'Partially Paid').length, [invoices]);

  /* ── Modal Action Triggers ── */
  const openCreateInvoice = (mode: 'appointment' | 'manual') => {
    setEditingInvoiceId(null);
    setModalMode(mode);
    setInvoiceModalTab('details');
    setInvoiceModalOpen(true);
  };

  const openEditInvoice = (inv: Invoice, tab: 'details' | 'history' = 'details') => {
    setEditingInvoiceId(inv.id);
    setModalMode(inv.appointmentId ? 'appointment' : 'manual');
    setInvoiceModalTab(tab);
    setInvoiceModalOpen(true);
  };

  const handleDownloadPDF = async (inv: Invoice, template: InvoiceTemplateId, watermark: boolean) => {
    const patient = patients.find(p => p.id === inv.patientId);
    const appt = inv.appointmentId ? appointments.find(a => a.id === inv.appointmentId) : null;
    await generateInvoicePDF(
      inv,
      patient,
      appt,
      {
        clinicName,
        clinicAddress,
        clinicPhone,
        clinicUPI,
        clinicEmail: activeClinic?.invoiceSettings?.clinicEmail || activeClinic?.email,
        doctorName: activeClinic?.invoiceSettings?.doctorName || activeClinic?.doctorName,
        doctorRegNo: activeClinic?.invoiceSettings?.doctorRegNo || activeClinic?.doctorRegNo,
        gstin: activeClinic?.invoiceSettings?.gstin || activeClinic?.gstin,
      },
      template,
      watermark
    );
  };

  return (
    <div style={{ padding: '0.25rem 0.5rem' }}>
      {/* ── Modern Executive Header ── */}
      <div style={{
        marginBottom: '1.75rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        flexWrap: 'wrap',
        gap: '1.25rem'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.7rem',
              fontWeight: 800,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              color: '#0369a1',
              background: '#e0f2fe',
              padding: '0.2rem 0.65rem',
              borderRadius: '2rem'
            }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#0284c7', display: 'inline-block' }} />
              Financial Terminal
            </span>
            <span style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>•</span>
            <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>
              {clinicName}
            </span>
          </div>
          <h1 style={{
            fontSize: '2rem',
            fontWeight: 900,
            letterSpacing: '-0.03em',
            margin: '0 0 0.35rem 0',
            color: '#0f172a'
          }}>
            Billing & Invoices
          </h1>
          <p style={{ fontSize: '0.88rem', color: '#64748b', margin: 0, fontWeight: 500 }}>
            {activeTab === 'invoices' 
              ? `Real-time revenue tracking, invoice generation, and automated WhatsApp receipts.` 
              : activeTab === 'payments' 
                ? `Consolidated chronological ledger of all received transactions.`
                : 'Manage your clinic subscription tier and cloud licensing.'}
          </p>
        </div>

        {/* Header Action Buttons */}
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {activeTab === 'invoices' && (
            <>
              <button
                className="btn"
                onClick={() => setInvoiceSettingsOpen(true)}
                style={{
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  color: '#0f172a',
                  fontWeight: 700,
                  padding: '0.75rem 1.15rem',
                  borderRadius: '1rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  boxShadow: '0 2px 8px var(--shadow-color, rgba(0,0,0,0.04))',
                  position: 'relative',
                  transition: 'all 0.2s'
                }}
                title="Edit Doctor Name, Reg No, Clinic Email, GSTIN & Invoice Numbering"
              >
                <Stethoscope size={17} style={{ color: 'var(--primary, #0284c7)' }} />
                <span>Doctor &amp; GST Info</span>
                {missingCredentials && (
                  <span
                    style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '999px',
                      background: '#f59e0b',
                      display: 'inline-block',
                    }}
                  />
                )}
              </button>
              <button 
                className="btn" 
                onClick={() => openCreateInvoice('manual')}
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
                onClick={() => openCreateInvoice('appointment')}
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

      {/* ── Modern Segmented Tab Switcher ── */}
      <div style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '0.3rem',
        background: '#f1f5f9',
        borderRadius: '1.25rem',
        gap: '0.25rem',
        marginBottom: '1.75rem',
        border: '1px solid #e2e8f0',
        maxWidth: '100%',
        overflowX: 'auto'
      }}>
        <button
          type="button"
          onClick={() => setActiveTab('invoices')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.55rem 1.15rem',
            borderRadius: '1rem',
            border: 'none',
            fontSize: '0.85rem',
            fontWeight: activeTab === 'invoices' ? 800 : 600,
            background: activeTab === 'invoices' ? '#ffffff' : 'transparent',
            color: activeTab === 'invoices' ? '#0f172a' : '#64748b',
            boxShadow: activeTab === 'invoices' ? '0 2px 8px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)' : 'none',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
            whiteSpace: 'nowrap'
          }}
        >
          <Receipt size={16} strokeWidth={activeTab === 'invoices' ? 2.5 : 2} style={{ color: activeTab === 'invoices' ? '#0284c7' : '#94a3b8' }} />
          <span>Patient Invoices</span>
          <span style={{
            background: activeTab === 'invoices' ? '#0f172a' : '#e2e8f0',
            color: activeTab === 'invoices' ? '#ffffff' : '#64748b',
            fontSize: '0.72rem',
            fontWeight: 800,
            padding: '0.15rem 0.55rem',
            borderRadius: '1rem',
            transition: 'all 0.15s'
          }}>
            {invoices.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('payments')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.55rem 1.15rem',
            borderRadius: '1rem',
            border: 'none',
            fontSize: '0.85rem',
            fontWeight: activeTab === 'payments' ? 800 : 600,
            background: activeTab === 'payments' ? '#ffffff' : 'transparent',
            color: activeTab === 'payments' ? '#0f172a' : '#64748b',
            boxShadow: activeTab === 'payments' ? '0 2px 8px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)' : 'none',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
            whiteSpace: 'nowrap'
          }}
        >
          <IndianRupee size={16} strokeWidth={activeTab === 'payments' ? 2.5 : 2} style={{ color: activeTab === 'payments' ? '#10b981' : '#94a3b8' }} />
          <span>Payments History Log</span>
          <span style={{
            background: activeTab === 'payments' ? '#0f172a' : '#e2e8f0',
            color: activeTab === 'payments' ? '#ffffff' : '#64748b',
            fontSize: '0.72rem',
            fontWeight: 800,
            padding: '0.15rem 0.55rem',
            borderRadius: '1rem',
            transition: 'all 0.15s'
          }}>
            {allPayments.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('subscription')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.55rem 1.15rem',
            borderRadius: '1rem',
            border: 'none',
            fontSize: '0.85rem',
            fontWeight: activeTab === 'subscription' ? 800 : 600,
            background: activeTab === 'subscription' ? '#ffffff' : 'transparent',
            color: activeTab === 'subscription' ? '#0f172a' : '#64748b',
            boxShadow: activeTab === 'subscription' ? '0 2px 8px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)' : 'none',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
            whiteSpace: 'nowrap'
          }}
        >
          <Sparkles size={16} strokeWidth={activeTab === 'subscription' ? 2.5 : 2} style={{ color: activeTab === 'subscription' ? '#8b5cf6' : '#94a3b8' }} />
          <span>My Subscription</span>
        </button>
      </div>

      {/* ── Active Tab Content ── */}
      {activeTab === 'invoices' && (
        <>
          <BillingStats
            totalRevenue={totalRevenue}
            todayRevenue={todayRevenue}
            todayCash={todayCash}
            todayUPI={todayUPI}
            totalPending={totalPending}
            unpaidCount={unpaidCount}
            totalInvoicesCount={invoices.length}
            paidCount={paidCount}
            partiallyPaidCount={partiallyPaidCount}
          />
          <InvoicesTab
            onPreviewInvoice={(inv) => setPreviewInvoice(inv)}
            onEditInvoice={(inv) => openEditInvoice(inv, 'details')}
            onOpenQuickPay={(inv) => setQuickPayInvoice(inv)}
            onDownloadPdf={(inv) => setDownloadInv(inv)}
            onOpenHistory={(inv) => openEditInvoice(inv, 'history')}
          />
        </>
      )}

      {activeTab === 'payments' && (
        <PaymentsTab />
      )}

      {activeTab === 'subscription' && (
        <div style={{ animation: 'fadeSlideIn 0.35s cubic-bezier(0.4, 0, 0.2, 1) forwards' }}>
          <SubscriptionTab />
        </div>
      )}

      {/* ── Modals ── */}
      <InvoiceFormModal
        isOpen={invoiceModalOpen}
        onClose={() => setInvoiceModalOpen(false)}
        editingInvoiceId={editingInvoiceId}
        initialTab={invoiceModalTab}
        initialMode={modalMode}
      />

      <QuickPaymentModal
        invoice={quickPayInvoice}
        onClose={() => setQuickPayInvoice(null)}
        clinicUPI={clinicUPI}
        clinicName={clinicName}
        currentUserName={currentUserName}
      />

      <InvoicePreviewModal
        invoice={previewInvoice}
        onClose={() => setPreviewInvoice(null)}
        clinicName={clinicName}
        clinicAddress={clinicAddress}
        clinicPhone={clinicPhone}
        clinicUPI={clinicUPI}
        clinicEmail={clinicEmail}
        doctorName={doctorName}
        doctorRegNo={doctorRegNo}
        gstin={clinicGstin}
        onDownloadPdf={(inv) => {
          setPreviewInvoice(null);
          setDownloadInv(inv);
        }}
        onRecordPayment={(inv) => {
          setPreviewInvoice(null);
          openEditInvoice(inv, 'history');
        }}
      />

      <PdfDownloadModal
        invoice={downloadInv}
        onClose={() => setDownloadInv(null)}
        onDownload={handleDownloadPDF}
      />

      <InvoiceSettingsModal
        isOpen={invoiceSettingsOpen}
        onClose={() => setInvoiceSettingsOpen(false)}
      />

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
    </div>
  );
}
