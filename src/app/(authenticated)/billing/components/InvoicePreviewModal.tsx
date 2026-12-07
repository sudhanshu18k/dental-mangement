'use client';

import React from 'react';
import { X, Receipt, FileDown, MessageCircle, Trash2 } from 'lucide-react';
import { Invoice } from '@/types';
import { usePatientsStore, useAppointmentsStore, useInvoicesStore } from '@/store';
import {
  sendWhatsAppDueReminder,
  sendWhatsAppFullReceipt,
  cancelPaymentTransaction,
} from '../utils/billingHelpers';

interface InvoicePreviewModalProps {
  invoice: Invoice | null;
  onClose: () => void;
  clinicName: string;
  clinicAddress: string;
  clinicPhone: string;
  clinicUPI: string;
  clinicEmail?: string;
  doctorName?: string;
  doctorRegNo?: string;
  gstin?: string;
  onDownloadPdf: (inv: Invoice) => void;
  onRecordPayment: (inv: Invoice) => void;
}

export default function InvoicePreviewModal({
  invoice,
  onClose,
  clinicName,
  clinicAddress,
  clinicPhone,
  clinicUPI,
  clinicEmail,
  doctorName,
  doctorRegNo,
  gstin,
  onDownloadPdf,
  onRecordPayment,
}: InvoicePreviewModalProps) {
  const patients = usePatientsStore((s) => s.patients);
  const appointments = useAppointmentsStore((s) => s.appointments);
  const invoices = useInvoicesStore((s) => s.invoices);
  const updateInvoice = useInvoicesStore((s) => s.updateInvoice);

  if (!invoice) return null;

  const inv = invoices.find((i) => i.id === invoice.id) || invoice;
  const patient = patients.find((p) => p.id === inv.patientId);
  const appt = inv.appointmentId ? appointments.find((a) => a.id === inv.appointmentId) : null;

  const displayPaidVal =
    inv.status === 'Paid' ? inv.finalAmount : inv.status === 'Pending' ? 0 : inv.amountPaid || 0;
  const displayDueVal =
    inv.status === 'Paid'
      ? 0
      : inv.status === 'Pending'
      ? inv.finalAmount
      : Math.max(0, inv.finalAmount - (inv.amountPaid || 0));

  let itemsData: { id: number; description: string; amount: number }[] = [];
  if (appt) {
    itemsData = appt.treatments.map((t, idx) => ({
      id: idx + 1,
      description: `Tooth #${t.toothNumber} - ${t.notes}`,
      amount: t.cost,
    }));
  } else if (inv.items && inv.items.length > 0) {
    itemsData = inv.items.map((item, idx) => ({
      id: idx + 1,
      description: item.description || 'Service',
      amount: item.amount,
    }));
  } else {
    itemsData = [{ id: 1, description: 'General Dental Treatment', amount: inv.treatmentCost }];
  }

  const isFullyPaid = inv.status === 'Paid';
  const isPartiallyPaid = inv.status === 'Partially Paid';

  const handleWhatsAppClick = () => {
    if (patient) {
      if (displayDueVal > 0) {
        sendWhatsAppDueReminder(inv, patient, clinicName, clinicUPI);
      } else {
        sendWhatsAppFullReceipt(inv, patient, clinicName);
      }
    }
  };

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      style={{
        background: 'var(--scrim-color, rgba(15, 23, 42, 0.4))',
        backdropFilter: 'blur(8px)',
        zIndex: 1050,
      }}
    >
      <div
        className="modal-content"
        style={{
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
          flexDirection: 'column',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div
          className="modal-header"
          style={{
            padding: '1.5rem 1.75rem 1.25rem',
            borderBottom: '1px solid var(--outline-variant)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: 'var(--info-bg)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(14, 165, 233, 0.15)',
              }}
            >
              <Receipt size={22} />
            </div>
            <div>
              <h2
                className="modal-title"
                style={{
                  fontSize: '1.35rem',
                  fontWeight: 800,
                  margin: 0,
                  color: 'var(--on-surface)',
                }}
              >
                Invoice Receipt
              </h2>
              <p
                style={{
                  margin: 0,
                  fontSize: '0.8rem',
                  color: 'var(--on-surface-variant)',
                  opacity: 0.8,
                }}
              >
                #INV-{inv.id.slice(-6).toUpperCase()} • {inv.date}
              </p>
            </div>
          </div>
          <button
            className="btn btn-icon"
            onClick={onClose}
            style={{
              background: 'var(--surface-container-high, #e2e8f0)',
              borderRadius: '12px',
              padding: '8px',
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Body - 2 Columns Scrollable */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1.2fr 1fr',
            overflowY: 'auto',
            flex: 1,
          }}
        >
          {/* Left Column: Digital Receipt */}
          <div
            style={{
              padding: '1.75rem',
              borderRight: '1px solid var(--outline-variant)',
              background: 'var(--surface-container-low, #f8fafc)',
            }}
          >
            <div
              style={{
                background: 'white',
                borderRadius: '1.25rem',
                boxShadow: '0 4px 20px rgba(0,0,0,0.02)',
                border: '1px solid var(--outline-variant)',
                padding: '1.5rem',
                position: 'relative',
              }}
            >
              {/* Receipt Header */}
              <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
                <h3
                  style={{
                    margin: 0,
                    fontSize: '1.25rem',
                    fontWeight: 900,
                    color: 'var(--primary)',
                    letterSpacing: '0.05em',
                  }}
                >
                  {(clinicName || 'SmileSync').toUpperCase()}
                </h3>
                {(doctorName || doctorRegNo) && (
                  <p
                    style={{
                      margin: '0.2rem 0 0',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: 'var(--on-surface)',
                    }}
                  >
                    {doctorName}
                    {doctorName && doctorRegNo ? ' • ' : ''}
                    {doctorRegNo ? `Reg: ${doctorRegNo}` : ''}
                  </p>
                )}
                <p
                  style={{
                    margin: '0.25rem 0 0',
                    fontSize: '0.75rem',
                    color: 'var(--on-surface-variant)',
                    opacity: 0.8,
                  }}
                >
                  {clinicAddress || 'Address not set'}
                </p>
                <p
                  style={{
                    margin: '0.15rem 0 0',
                    fontSize: '0.75rem',
                    color: 'var(--on-surface-variant)',
                    opacity: 0.8,
                  }}
                >
                  Phone: {clinicPhone || 'Not set'}
                  {clinicEmail ? ` • ${clinicEmail}` : ''}
                </p>
                {gstin && (
                  <p
                    style={{
                      margin: '0.15rem 0 0',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: 'var(--on-surface-variant)',
                    }}
                  >
                    GSTIN: {gstin}
                  </p>
                )}
              </div>

              {/* Dotted Divider */}
              <div
                style={{
                  borderTop: '2.5px dashed var(--outline-variant)',
                  margin: '1.25rem 0',
                }}
              />

              {/* Billed To */}
              <div style={{ marginBottom: '1.25rem' }}>
                <span
                  style={{
                    fontSize: '0.65rem',
                    fontWeight: 850,
                    textTransform: 'uppercase',
                    color: 'var(--on-surface-variant)',
                    letterSpacing: '0.05em',
                    display: 'block',
                    marginBottom: '0.35rem',
                  }}
                >
                  Billed To
                </span>
                <strong
                  style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--on-surface)' }}
                >
                  {patient?.name || 'Unknown Patient'}
                </strong>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.5rem 1rem',
                    marginTop: '0.25rem',
                    fontSize: '0.78rem',
                    color: 'var(--on-surface-variant)',
                  }}
                >
                  {patient?.phone && <span>Phone: {patient.phone}</span>}
                  {(patient?.gender || inv.patientGender) && (
                    <span>Gender: {inv.patientGender || patient?.gender}</span>
                  )}
                  {(patient?.age || inv.patientAge) && (
                    <span>Age: {inv.patientAge || patient?.age}</span>
                  )}
                </div>
              </div>

              {/* Dotted Divider */}
              <div
                style={{
                  borderTop: '2.5px dashed var(--outline-variant)',
                  margin: '1.25rem 0',
                }}
              />

              {/* Items List */}
              <div style={{ marginBottom: '1.25rem' }}>
                <span
                  style={{
                    fontSize: '0.65rem',
                    fontWeight: 850,
                    textTransform: 'uppercase',
                    color: 'var(--on-surface-variant)',
                    letterSpacing: '0.05em',
                    display: 'block',
                    marginBottom: '0.5rem',
                  }}
                >
                  Description of Services
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  {itemsData.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        fontSize: '0.85rem',
                      }}
                    >
                      <span
                        style={{
                          color: 'var(--on-surface)',
                          fontWeight: 550,
                          flex: 1,
                          paddingRight: '1rem',
                        }}
                      >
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
              <div
                style={{
                  borderTop: '2.5px dashed var(--outline-variant)',
                  margin: '1.25rem 0',
                }}
              />

              {/* Totals Breakdown */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem',
                  fontSize: '0.85rem',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    color: 'var(--on-surface-variant)',
                  }}
                >
                  <span>Subtotal</span>
                  <span>₹{inv.treatmentCost.toLocaleString()}</span>
                </div>
                {inv.discount > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      color: 'var(--success)',
                    }}
                  >
                    <span>Discount ({inv.discount}%)</span>
                    <span>-₹{(((inv.treatmentCost * inv.discount) / 100)).toLocaleString()}</span>
                  </div>
                )}
                {inv.tax > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      color: 'var(--on-surface-variant)',
                    }}
                  >
                    <span>Tax ({inv.tax}%)</span>
                    <span>
                      +₹
                      {(
                        ((inv.treatmentCost - (inv.treatmentCost * inv.discount) / 100) * inv.tax) /
                        100
                      ).toLocaleString()}
                    </span>
                  </div>
                )}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontWeight: 800,
                    fontSize: '0.95rem',
                    color: 'var(--on-surface)',
                    marginTop: '0.25rem',
                  }}
                >
                  <span>Total Payable</span>
                  <span>₹{inv.finalAmount.toLocaleString()}</span>
                </div>

                <div
                  style={{
                    height: '1px',
                    background: 'var(--outline-variant)',
                    margin: '0.25rem 0',
                  }}
                />

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    color: 'var(--success)',
                    fontWeight: 750,
                  }}
                >
                  <span>Amount Paid</span>
                  <span>₹{displayPaidVal.toLocaleString()}</span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    color: displayDueVal > 0 ? 'var(--danger)' : 'var(--on-surface-variant)',
                    fontWeight: 800,
                  }}
                >
                  <span>Balance Due</span>
                  <span>₹{displayDueVal.toLocaleString()}</span>
                </div>
              </div>

              {/* Payment Status Stamp */}
              <div
                style={{
                  position: 'absolute',
                  bottom: '2.5rem',
                  right: '1.5rem',
                  transform: 'rotate(-8deg) scale(1.1)',
                  opacity: 0.08,
                  border: `4px double ${
                    isFullyPaid
                      ? 'var(--success)'
                      : isPartiallyPaid
                      ? 'var(--primary)'
                      : 'var(--danger)'
                  }`,
                  color: isFullyPaid
                    ? 'var(--success)'
                    : isPartiallyPaid
                    ? 'var(--primary)'
                    : 'var(--danger)',
                  padding: '0.35rem 0.85rem',
                  borderRadius: '0.5rem',
                  fontSize: '1.2rem',
                  fontWeight: 900,
                  textTransform: 'uppercase',
                  letterSpacing: '0.1em',
                  pointerEvents: 'none',
                }}
              >
                {inv.status}
              </div>
            </div>
          </div>

          {/* Right Column: Transactions History */}
          <div
            style={{
              padding: '1.75rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.5rem',
            }}
          >
            {/* Status Card */}
            <div
              style={{
                background: isFullyPaid
                  ? 'rgba(34, 197, 94, 0.06)'
                  : isPartiallyPaid
                  ? 'rgba(79, 70, 229, 0.06)'
                  : 'rgba(239, 68, 68, 0.06)',
                border: `1.5px solid ${
                  isFullyPaid
                    ? 'rgba(34, 197, 94, 0.15)'
                    : isPartiallyPaid
                    ? 'rgba(79, 70, 229, 0.15)'
                    : 'rgba(239, 68, 68, 0.15)'
                }`,
                borderRadius: '1.25rem',
                padding: '1rem 1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <span
                  style={{
                    fontSize: '0.72rem',
                    textTransform: 'uppercase',
                    fontWeight: 800,
                    color: 'var(--on-surface-variant)',
                    letterSpacing: '0.05em',
                  }}
                >
                  Payment Status
                </span>
                <div
                  style={{
                    fontSize: '1.1rem',
                    fontWeight: 800,
                    color: isFullyPaid ? '#16a34a' : isPartiallyPaid ? '#4f46e5' : '#dc2626',
                    marginTop: '0.15rem',
                  }}
                >
                  {inv.status}
                </div>
              </div>
              <span style={{ fontSize: '1.75rem' }}>
                {isFullyPaid ? '✅' : isPartiallyPaid ? '⏳' : '❌'}
              </span>
            </div>

            {/* Past Transactions Log */}
            <div>
              <h4
                style={{
                  margin: '0 0 0.75rem',
                  fontSize: '0.78rem',
                  fontWeight: 850,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: 'var(--on-surface)',
                }}
              >
                Transactions Log
              </h4>
              {!inv.payments || inv.payments.length === 0 ? (
                <div
                  style={{
                    padding: '2rem 1.5rem',
                    textAlign: 'center',
                    background: 'var(--surface-container-low)',
                    borderRadius: '1.25rem',
                    border: '1.5px dashed var(--outline-variant)',
                    color: 'var(--on-surface-variant)',
                  }}
                >
                  No payments recorded yet.
                </div>
              ) : (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.65rem',
                    maxHeight: '250px',
                    overflowY: 'auto',
                    paddingRight: '0.25rem',
                  }}
                >
                  {inv.payments.map((p, idx) => (
                    <div
                      key={p.id || idx}
                      style={{
                        padding: '0.75rem 1rem',
                        background: 'var(--surface-container-low)',
                        border: '1px solid var(--outline-variant)',
                        borderRadius: '1rem',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontWeight: 800,
                            fontSize: '0.9rem',
                            color: 'var(--success)',
                          }}
                        >
                          +₹{p.amount.toLocaleString()}
                        </div>
                        <div
                          style={{
                            fontSize: '0.72rem',
                            color: 'var(--on-surface-variant)',
                            marginTop: '0.15rem',
                          }}
                        >
                          {p.date} •{' '}
                          <span style={{ textTransform: 'uppercase', fontWeight: 700 }}>
                            {p.method}
                          </span>
                        </div>
                        {p.notes && (
                          <div
                            style={{
                              fontSize: '0.7rem',
                              fontStyle: 'italic',
                              color: 'var(--on-surface-variant)',
                              marginTop: '0.15rem',
                            }}
                          >
                            &quot;{p.notes}&quot;
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div
                          style={{
                            textAlign: 'right',
                            fontSize: '0.72rem',
                            color: 'var(--on-surface-variant)',
                          }}
                        >
                          <div style={{ fontWeight: 700, fontFamily: 'monospace' }}>
                            {p.receiptNo}
                          </div>
                          {p.refNo && <div style={{ opacity: 0.8 }}>Ref: {p.refNo}</div>}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            cancelPaymentTransaction(inv, p.id || '', idx, updateInvoice)
                          }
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
                            transition: 'background 0.2s',
                          }}
                          title="Cancel Payment Transaction"
                          onMouseEnter={(e) =>
                            (e.currentTarget.style.background = 'rgba(239, 68, 68, 0.08)')
                          }
                          onMouseLeave={(e) => (e.currentTarget.style.background = 'none')}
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
        <div
          className="modal-footer"
          style={{
            padding: '1.25rem 1.75rem',
            borderTop: '1px solid var(--outline-variant)',
            background: 'var(--surface-container-low, #f8fafc)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
          }}
        >
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button
              className="btn"
              onClick={() => onDownloadPdf(inv)}
              style={{
                borderRadius: '1rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                background: 'white',
                border: '1px solid var(--outline-variant)',
              }}
            >
              <FileDown size={18} /> PDF Invoice
            </button>
            <button
              className="btn"
              onClick={handleWhatsAppClick}
              style={{
                borderRadius: '1rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
                background: isFullyPaid ? '#f0fdf4' : '#dcfce7',
                color: isFullyPaid ? '#15803d' : '#16a34a',
                border: isFullyPaid
                  ? '1px solid rgba(21, 128, 61, 0.15)'
                  : '1px solid rgba(22, 163, 74, 0.25)',
              }}
            >
              {isFullyPaid ? <Receipt size={18} /> : <MessageCircle size={18} />}
              {isFullyPaid ? 'Receipt / Thank You' : 'WhatsApp Reminder'}
            </button>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            {!isFullyPaid && (
              <button
                className="btn btn-primary"
                onClick={() => onRecordPayment(inv)}
                style={{
                  borderRadius: '1rem',
                  fontWeight: 700,
                  background: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                }}
              >
                Record Payment
              </button>
            )}
            <button
              className="btn"
              onClick={onClose}
              style={{
                borderRadius: '1rem',
                fontWeight: 700,
                background: 'var(--surface-container-high)',
              }}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
