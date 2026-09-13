'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  IndianRupee,
  CheckCircle2,
  Check,
  MessageCircle,
  QrCode,
  Wallet,
  CreditCard,
  Landmark,
} from 'lucide-react';
import { Invoice, PaymentTransaction } from '@/types';
import { usePatientsStore, useInvoicesStore } from '@/store';
import { sendWhatsAppPaymentReceipt, sendWhatsAppDueReminder } from '../utils/billingHelpers';

interface QuickPaymentModalProps {
  invoice: Invoice | null;
  onClose: () => void;
  clinicUPI: string;
  clinicName: string;
  currentUserName: string;
}

export default function QuickPaymentModal({
  invoice,
  onClose,
  clinicUPI,
  clinicName,
  currentUserName,
}: QuickPaymentModalProps) {
  const patients = usePatientsStore((s) => s.patients);
  const updateInvoice = useInvoicesStore((s) => s.updateInvoice);

  const [quickPayAmount, setQuickPayAmount] = useState<number | ''>('');
  const [quickPayMethod, setQuickPayMethod] = useState<'UPI' | 'Cash' | 'Card' | 'Bank Transfer'>('UPI');
  const [quickPayRef, setQuickPayRef] = useState<string>('');
  const [quickPayReceiptNo, setQuickPayReceiptNo] = useState<string>('');
  const [quickPayNotes, setQuickPayNotes] = useState<string>('');
  const [sendWhatsAppReceipt, setSendWhatsAppReceipt] = useState<boolean>(true);
  const [isSubmittingQuickPay, setIsSubmittingQuickPay] = useState<boolean>(false);

  useEffect(() => {
    if (invoice) {
      const currentPaid =
        invoice.status === 'Paid'
          ? invoice.finalAmount
          : invoice.status === 'Pending'
          ? 0
          : invoice.amountPaid || 0;
      const due = Math.max(0, invoice.finalAmount - currentPaid);
      setQuickPayAmount(due);
      setQuickPayMethod('UPI');
      setQuickPayRef('');
      setQuickPayReceiptNo(`REC-${Date.now().toString().slice(-6)}`);
      setQuickPayNotes('');
      setSendWhatsAppReceipt(true);
    }
  }, [invoice]);

  if (!invoice) return null;

  const patient = patients.find((p) => p.id === invoice.patientId);
  const currentPaid =
    invoice.status === 'Paid'
      ? invoice.finalAmount
      : invoice.status === 'Pending'
      ? 0
      : invoice.amountPaid || 0;
  const totalDue = Math.max(0, invoice.finalAmount - currentPaid);
  const currentPayAmt = Number(quickPayAmount) || 0;
  const remainingAfterPay = Math.max(0, totalDue - currentPayAmt);

  const handleConfirmQuickPayment = async () => {
    const amt = Number(quickPayAmount);
    if (!amt || amt <= 0) {
      alert('Please enter a valid payment amount.');
      return;
    }

    if (amt > totalDue) {
      if (
        !window.confirm(
          `Payment amount (₹${amt}) exceeds the remaining balance (₹${totalDue}). Do you still want to proceed?`
        )
      ) {
        return;
      }
    }

    setIsSubmittingQuickPay(true);
    try {
      const receiptNo = quickPayReceiptNo.trim() || `REC-${Date.now().toString().slice(-6)}`;
      const newPayment: PaymentTransaction = {
        id: `PAY-${Date.now().toString().slice(-6)}`,
        amount: amt,
        date: new Date().toISOString().split('T')[0],
        method: quickPayMethod,
        refNo: quickPayRef.trim() || '',
        notes: quickPayNotes.trim() || '',
        receiptNo: receiptNo,
        collectedBy: currentUserName || 'Staff',
      };

      const updatedPayments = [...(invoice.payments || []), newPayment];
      updatedPayments.sort((a, b) => a.date.localeCompare(b.date));

      const totalPaid = updatedPayments.reduce((sum, p) => sum + p.amount, 0);
      const finalAmt = invoice.finalAmount;
      const newStatus: Invoice['status'] =
        totalPaid >= finalAmt ? 'Paid' : totalPaid > 0 ? 'Partially Paid' : 'Pending';

      const remainingDue = Math.max(0, finalAmt - totalPaid);

      updateInvoice(invoice.id, {
        payments: updatedPayments,
        amountPaid: totalPaid,
        status: newStatus,
      });

      if (sendWhatsAppReceipt && patient?.phone) {
        sendWhatsAppPaymentReceipt(
          invoice,
          patient,
          clinicName,
          amt,
          quickPayMethod,
          receiptNo,
          remainingDue
        );
      }

      onClose();
    } catch (err) {
      console.error(err);
      alert('Failed to record payment. Please try again.');
    } finally {
      setIsSubmittingQuickPay(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      style={{
        background: 'rgba(15, 23, 42, 0.6)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1100,
        padding: '1.25rem',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '460px',
          borderRadius: '1.5rem',
          background: '#ffffff',
          boxShadow: '0 25px 60px -15px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.04)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid #f1f5f9',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: '#ffffff',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #10b981, #059669)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(16,185,129,0.25)',
              }}
            >
              <IndianRupee size={20} strokeWidth={2.5} />
            </div>
            <div>
              <h3
                style={{
                  fontSize: '1.15rem',
                  fontWeight: 800,
                  margin: 0,
                  color: '#0f172a',
                  letterSpacing: '-0.02em',
                }}
              >
                Collect Payment
              </h3>
              <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>
                Invoice #{invoice.id.slice(-6).toUpperCase()} • {invoice.date}
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              color: '#64748b',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.15s',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Patient Banner & Compact Balance */}
        <div
          style={{
            padding: '0.85rem 1.5rem',
            background: '#f8fafc',
            borderBottom: '1px solid #f1f5f9',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <div
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '50%',
                background: '#e0f2fe',
                color: '#0284c7',
                fontSize: '0.75rem',
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {(patient?.name || 'P').charAt(0).toUpperCase()}
            </div>
            <div>
              <span
                style={{
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  color: '#0f172a',
                  display: 'block',
                  lineHeight: 1.2,
                }}
              >
                {patient?.name || 'Unknown Patient'}
              </span>
              {patient?.phone && (
                <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 500 }}>
                  {patient.phone}
                </span>
              )}
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <span
              style={{
                fontSize: '0.65rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                color: '#94a3b8',
                letterSpacing: '0.05em',
                display: 'block',
              }}
            >
              Balance Due
            </span>
            <span style={{ fontSize: '1rem', fontWeight: 900, color: '#ef4444' }}>
              ₹{totalDue.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {/* Body */}
        <div
          style={{
            padding: '1.25rem 1.5rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.15rem',
          }}
        >
          {/* Hero Currency Input Box */}
          <div
            style={{
              background: 'linear-gradient(180deg, #f8fafc 0%, #ffffff 100%)',
              border: '1.5px solid #e2e8f0',
              borderRadius: '1.25rem',
              padding: '1.25rem',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.75rem',
              boxShadow: '0 2px 8px rgba(0,0,0,0.02)',
            }}
          >
            <span
              style={{
                fontSize: '0.7rem',
                fontWeight: 800,
                color: '#64748b',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
              }}
            >
              Amount to Collect
            </span>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.35rem',
                width: '100%',
              }}
            >
              <span
                style={{
                  fontSize: '2rem',
                  fontWeight: 800,
                  color: '#059669',
                  userSelect: 'none',
                }}
              >
                ₹
              </span>
              <input
                type="number"
                min="1"
                step="any"
                value={quickPayAmount}
                onChange={(e) =>
                  setQuickPayAmount(e.target.value === '' ? '' : Number(e.target.value))
                }
                placeholder="0"
                autoFocus
                style={{
                  width: '220px',
                  border: 'none',
                  outline: 'none',
                  background: 'transparent',
                  fontSize: '2.5rem',
                  fontWeight: 900,
                  color: '#0f172a',
                  letterSpacing: '-0.03em',
                  textAlign: 'left',
                  padding: 0,
                  fontFamily: 'inherit',
                }}
              />
            </div>

            {/* Preset Quick-Fill Chips */}
            <div
              style={{
                display: 'flex',
                gap: '0.4rem',
                flexWrap: 'wrap',
                justifyContent: 'center',
              }}
            >
              <button
                type="button"
                onClick={() => setQuickPayAmount(totalDue)}
                style={{
                  background: quickPayAmount === totalDue ? '#10b981' : '#f1f5f9',
                  color: quickPayAmount === totalDue ? '#ffffff' : '#475569',
                  border: 'none',
                  borderRadius: '2rem',
                  padding: '0.35rem 0.75rem',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow:
                    quickPayAmount === totalDue ? '0 2px 8px rgba(16,185,129,0.3)' : 'none',
                }}
              >
                Full Due (₹{totalDue.toLocaleString('en-IN')})
              </button>
              {totalDue > 50 && (
                <button
                  type="button"
                  onClick={() => setQuickPayAmount(Math.round(totalDue / 2))}
                  style={{
                    background:
                      quickPayAmount === Math.round(totalDue / 2) ? '#10b981' : '#f1f5f9',
                    color:
                      quickPayAmount === Math.round(totalDue / 2) ? '#ffffff' : '#475569',
                    border: 'none',
                    borderRadius: '2rem',
                    padding: '0.35rem 0.75rem',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  50% (₹{Math.round(totalDue / 2).toLocaleString('en-IN')})
                </button>
              )}
            </div>

            {/* Dynamic Status Helper */}
            <div
              style={{
                fontSize: '0.74rem',
                fontWeight: 600,
                color: remainingAfterPay === 0 ? '#059669' : '#64748b',
              }}
            >
              {remainingAfterPay === 0 ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                  <CheckCircle2 size={13} /> Settle in full • Marked as Paid
                </span>
              ) : (
                <span>
                  Remaining balance after:{' '}
                  <strong>₹{remainingAfterPay.toLocaleString('en-IN')}</strong>
                </span>
              )}
            </div>
          </div>

          {/* Payment Method Selector */}
          <div>
            <label
              style={{
                fontSize: '0.72rem',
                fontWeight: 800,
                color: '#64748b',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                display: 'block',
                marginBottom: '0.45rem',
              }}
            >
              Payment Mode
            </label>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: '0.4rem',
              }}
            >
              {[
                { id: 'UPI', label: 'UPI / GPay', icon: <QrCode size={15} /> },
                { id: 'Cash', label: 'Cash', icon: <Wallet size={15} /> },
                { id: 'Card', label: 'Card', icon: <CreditCard size={15} /> },
                { id: 'Bank Transfer', label: 'Net Bank', icon: <Landmark size={15} /> },
              ].map((method) => {
                const isSelected = quickPayMethod === method.id;
                return (
                  <button
                    key={method.id}
                    type="button"
                    onClick={() => setQuickPayMethod(method.id as any)}
                    style={{
                      padding: '0.65rem 0.4rem',
                      borderRadius: '0.85rem',
                      border: isSelected ? '1.5px solid #0f172a' : '1px solid #e2e8f0',
                      background: isSelected ? '#0f172a' : '#ffffff',
                      color: isSelected ? '#ffffff' : '#475569',
                      fontWeight: 700,
                      fontSize: '0.76rem',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.3rem',
                      boxShadow: isSelected ? '0 4px 12px rgba(15,23,42,0.15)' : 'none',
                    }}
                  >
                    <span style={{ color: isSelected ? '#10b981' : '#64748b' }}>
                      {method.icon}
                    </span>
                    <span>{method.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Transaction Ref / Receipt No Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1.2fr 1fr',
              gap: '0.65rem',
            }}
          >
            <div>
              <label
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  color: '#64748b',
                  display: 'block',
                  marginBottom: '0.25rem',
                }}
              >
                {quickPayMethod === 'UPI'
                  ? 'UPI / UTR Ref'
                  : quickPayMethod === 'Card'
                  ? 'Card Last 4'
                  : 'Reference Note'}
              </label>
              <input
                type="text"
                value={quickPayRef}
                onChange={(e) => setQuickPayRef(e.target.value)}
                placeholder={quickPayMethod === 'UPI' ? 'e.g. 423489234892' : 'Optional'}
                style={{
                  width: '100%',
                  padding: '0.55rem 0.75rem',
                  borderRadius: '0.75rem',
                  border: '1px solid #e2e8f0',
                  fontSize: '0.8rem',
                  outline: 'none',
                  background: '#fafafa',
                  color: '#0f172a',
                }}
              />
            </div>
            <div>
              <label
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  color: '#64748b',
                  display: 'block',
                  marginBottom: '0.25rem',
                }}
              >
                Receipt #
              </label>
              <input
                type="text"
                value={quickPayReceiptNo}
                onChange={(e) => setQuickPayReceiptNo(e.target.value)}
                placeholder="REC-XXXXXX"
                style={{
                  width: '100%',
                  padding: '0.55rem 0.75rem',
                  borderRadius: '0.75rem',
                  border: '1px solid #e2e8f0',
                  fontSize: '0.8rem',
                  outline: 'none',
                  background: '#fafafa',
                  color: '#0f172a',
                  fontFamily: 'monospace',
                }}
              />
            </div>
          </div>

          {/* WhatsApp Receipt Toggle */}
          <div
            onClick={() => {
              if (patient?.phone) setSendWhatsAppReceipt(!sendWhatsAppReceipt);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.75rem 1rem',
              background:
                sendWhatsAppReceipt && patient?.phone ? 'rgba(37, 211, 102, 0.08)' : '#f8fafc',
              borderRadius: '1rem',
              border: `1px solid ${
                sendWhatsAppReceipt && patient?.phone ? 'rgba(37, 211, 102, 0.3)' : '#e2e8f0'
              }`,
              cursor: patient?.phone ? 'pointer' : 'default',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <div
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '50%',
                  background: '#25D366',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <MessageCircle size={16} />
              </div>
              <div>
                <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0f172a' }}>
                  Send WhatsApp Receipt
                </div>
                <div style={{ fontSize: '0.7rem', color: '#64748b' }}>
                  {patient?.phone
                    ? `Will open WhatsApp chat for ${patient.phone}`
                    : 'No phone number available'}
                </div>
              </div>
            </div>

            <div
              style={{
                width: '40px',
                height: '22px',
                borderRadius: '20px',
                background:
                  sendWhatsAppReceipt && patient?.phone ? '#25D366' : '#cbd5e1',
                padding: '2px',
                position: 'relative',
                flexShrink: 0,
              }}
            >
              <div
                style={{
                  width: '18px',
                  height: '18px',
                  borderRadius: '50%',
                  background: '#ffffff',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                  transform:
                    sendWhatsAppReceipt && patient?.phone ? 'translateX(18px)' : 'translateX(0)',
                  transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              />
            </div>
          </div>

          {/* Footer Buttons */}
          <div style={{ display: 'flex', gap: '0.65rem', marginTop: '0.25rem' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                flex: 1,
                padding: '0.85rem',
                borderRadius: '0.9rem',
                border: '1px solid #e2e8f0',
                background: '#ffffff',
                color: '#64748b',
                fontSize: '0.88rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSubmittingQuickPay || !quickPayAmount || Number(quickPayAmount) <= 0}
              onClick={handleConfirmQuickPayment}
              style={{
                flex: 2,
                padding: '0.85rem 1.25rem',
                borderRadius: '0.9rem',
                border: 'none',
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                color: '#ffffff',
                fontSize: '0.92rem',
                fontWeight: 800,
                cursor:
                  isSubmittingQuickPay || !quickPayAmount || Number(quickPayAmount) <= 0
                    ? 'not-allowed'
                    : 'pointer',
                opacity:
                  isSubmittingQuickPay || !quickPayAmount || Number(quickPayAmount) <= 0 ? 0.6 : 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem',
                boxShadow: '0 6px 20px -3px rgba(16, 185, 129, 0.4)',
              }}
            >
              <Check size={18} strokeWidth={2.5} />
              <span>
                {isSubmittingQuickPay
                  ? 'Processing...'
                  : `Confirm & Collect ₹${(Number(quickPayAmount) || 0).toLocaleString('en-IN')}`}
              </span>
            </button>
          </div>

          {/* OR Send Due Reminder via WhatsApp */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', margin: '0.2rem 0' }}>
            <div style={{ flex: 1, height: '1px', background: '#e2e8f0' }} />
            <span
              style={{
                fontSize: '0.68rem',
                fontWeight: 800,
                color: '#94a3b8',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
              }}
            >
              OR
            </span>
            <div style={{ flex: 1, height: '1px', background: '#e2e8f0' }} />
          </div>

          <button
            type="button"
            onClick={() => {
              if (patient) {
                sendWhatsAppDueReminder(invoice, patient, clinicName, clinicUPI);
              }
            }}
            style={{
              width: '100%',
              padding: '0.75rem 1rem',
              borderRadius: '0.9rem',
              border: '1.5px solid rgba(37, 211, 102, 0.35)',
              background: 'rgba(37, 211, 102, 0.05)',
              color: '#15803d',
              fontSize: '0.85rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
            }}
          >
            <MessageCircle size={17} color="#25D366" />
            <span>Send Due Reminder via WhatsApp</span>
          </button>
        </div>
      </div>
    </div>
  );
}
