'use client';

import React, { useState, useMemo } from 'react';
import { useInvoicesStore } from '@/store/useInvoicesStore';
import { usePatientsStore } from '@/store/usePatientsStore';
import { useClinicStore } from '@/store/useClinicStore';
import { Invoice } from '@/types';
import { 
  Search, SlidersHorizontal, ArrowDown, ArrowUp, 
  Receipt, Plus, IndianRupee, Eye, Edit3, FileDown, 
  MessageCircle, Trash2 
} from 'lucide-react';
import { sendWhatsAppDueReminder, sendWhatsAppFullReceipt } from '../utils/billingHelpers';

interface InvoicesTabProps {
  onPreviewInvoice: (inv: Invoice) => void;
  onEditInvoice: (inv: Invoice) => void;
  onOpenQuickPay: (inv: Invoice) => void;
  onDownloadPdf: (inv: Invoice) => void;
  onOpenHistory: (inv: Invoice) => void;
}

export const InvoicesTab: React.FC<InvoicesTabProps> = ({
  onPreviewInvoice,
  onEditInvoice,
  onOpenQuickPay,
  onDownloadPdf,
  onOpenHistory
}) => {
  const invoices = useInvoicesStore(state => state.invoices);
  const updateInvoice = useInvoicesStore(state => state.updateInvoice);
  const deleteInvoice = useInvoicesStore(state => state.deleteInvoice);
  const patients = usePatientsStore(state => state.patients);
  const activeClinic = useClinicStore(state => state.activeClinic);
  const clinicName = activeClinic?.name || 'SmileSync Dental Clinic';
  const clinicUpiId = activeClinic?.upi || '';

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Paid' | 'Partially Paid' | 'Pending'>('All');
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  /* ── Filtered & sorted invoices ── */
  const filteredInvoices = useMemo(() => {
    let result = [...invoices];

    // Search by patient name or invoice ID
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

  const handleSendWhatsAppReminder = (inv: Invoice) => {
    const patient = patients.find(p => p.id === inv.patientId);
    if (!patient) {
      alert("Patient details not found.");
      return;
    }
    sendWhatsAppDueReminder(inv, patient, clinicName, clinicUpiId);
  };

  const handleSendWhatsAppReceipt = (inv: Invoice) => {
    const patient = patients.find(p => p.id === inv.patientId);
    if (!patient) {
      alert("Patient details not found.");
      return;
    }
    sendWhatsAppFullReceipt(inv, patient, clinicName);
  };

  return (
    <>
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
          maxWidth: '380px',
        }}>
          <Search size={16} style={{
            position: 'absolute',
            left: '1rem',
            top: '50%',
            transform: 'translateY(-50%)',
            color: '#94a3b8',
          }} />
          <input
            placeholder="Search by patient name or invoice ID..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              paddingLeft: '2.6rem',
              paddingRight: '1rem',
              borderRadius: '0.85rem',
              border: '1px solid #e2e8f0',
              background: '#ffffff',
              fontSize: '0.86rem',
              height: '2.6rem',
              color: '#0f172a',
              outline: 'none',
              transition: 'all 0.15s ease',
              boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
            }}
            onFocus={(e) => { e.currentTarget.style.borderColor = '#0ea5e9'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(14, 165, 233, 0.15)'; }}
            onBlur={(e) => { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.03)'; }}
          />
        </div>

        {/* Status Filter Pills */}
        <div style={{
          display: 'flex',
          gap: '0.25rem',
          background: '#f1f5f9',
          padding: '0.25rem',
          borderRadius: '0.85rem',
          border: '1px solid #e2e8f0',
        }}>
          {(['All', 'Paid', 'Partially Paid', 'Pending'] as const).map(status => {
            const isSelected = statusFilter === status;
            const label = status === 'Paid' ? 'Paid' : status === 'Partially Paid' ? 'Partial' : status === 'Pending' ? 'Unpaid' : 'All';
            const dotColor = status === 'Paid' ? '#10b981' : status === 'Partially Paid' ? '#8b5cf6' : status === 'Pending' ? '#f59e0b' : null;
            return (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                style={{
                  border: 'none',
                  padding: '0.4rem 0.85rem',
                  borderRadius: '0.65rem',
                  fontWeight: isSelected ? 800 : 600,
                  fontSize: '0.78rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  background: isSelected ? '#ffffff' : 'transparent',
                  color: isSelected ? '#0f172a' : '#64748b',
                  boxShadow: isSelected ? '0 1px 4px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)' : 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem'
                }}
              >
                {dotColor && <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: dotColor }} />}
                {label}
              </button>
            );
          })}
        </div>

        {/* Sort Control */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.4rem',
          marginLeft: 'auto',
        }}>
          <SlidersHorizontal size={14} style={{ color: '#94a3b8' }} />
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as 'date' | 'amount')}
            style={{
              border: '1px solid #e2e8f0',
              borderRadius: '0.85rem',
              padding: '0 0.85rem',
              fontSize: '0.82rem',
              fontWeight: 700,
              height: '2.6rem',
              background: '#ffffff',
              color: '#1e293b',
              outline: 'none',
              cursor: 'pointer',
              boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
            }}
          >
            <option value="date">Sort by Date</option>
            <option value="amount">Sort by Amount</option>
          </select>
          <button
            onClick={() => setSortDir(d => d === 'desc' ? 'asc' : 'desc')}
            title={sortDir === 'desc' ? 'Newest first' : 'Oldest first'}
            style={{
              width: '2.6rem',
              height: '2.6rem',
              borderRadius: '0.85rem',
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              color: '#1e293b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
              transition: 'all 0.15s'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = '#f8fafc'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = '#ffffff'; }}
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
                  const paid = inv.status === 'Paid' ? inv.finalAmount : inv.status === 'Pending' ? 0 : (inv.amountPaid || 0);
                  const due = inv.status === 'Paid' ? 0 : inv.status === 'Pending' ? inv.finalAmount : Math.max(0, inv.finalAmount - (inv.amountPaid || 0));

                  return (
                    <tr key={inv.id} style={{ borderBottom: '1px solid var(--outline-variant)', transition: 'background 0.2s', color: 'var(--on-surface)' }} className="hover-row">
                      <td style={{ padding: '1.25rem 1.5rem', fontFamily: 'monospace' }}>
                        <button
                          onClick={() => onPreviewInvoice(inv)}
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
                        ₹{paid.toLocaleString()}
                      </td>
                      <td style={{ padding: '1.25rem 1.5rem', fontWeight: 700, color: due > 0 ? 'var(--danger)' : 'var(--on-surface-variant)' }}>
                        ₹{due.toLocaleString()}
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
                              onEditInvoice(inv);
                              onOpenHistory(inv);
                            }
                          }}
                        >
                          <option value="Paid">● Paid</option>
                          <option value="Partially Paid">● Partial</option>
                          <option value="Pending">● Unpaid</option>
                        </select>
                      </td>
                      <td style={{ padding: '1.25rem 1.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'nowrap' }}>
                          {due > 0 && (
                            <button 
                              onClick={() => onOpenQuickPay(inv)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                background: 'linear-gradient(135deg, #10b981, #059669)',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: '0.75rem',
                                padding: '0.45rem 0.85rem',
                                fontSize: '0.78rem',
                                fontWeight: 800,
                                cursor: 'pointer',
                                boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)',
                                transition: 'all 0.15s ease',
                                whiteSpace: 'nowrap'
                              }}
                              onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 6px 16px rgba(16, 185, 129, 0.35)'; }}
                              onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 4px 12px rgba(16, 185, 129, 0.25)'; }}
                              title={`Collect ₹${due.toLocaleString('en-IN')}`}
                            >
                              <IndianRupee size={13} strokeWidth={2.5} />
                              <span>Collect</span>
                            </button>
                          )}
                          <button 
                            className="btn btn-sm btn-icon" 
                            onClick={() => onPreviewInvoice(inv)}
                            style={{ padding: '0.5rem', borderRadius: '0.75rem', background: 'var(--surface-container-high, #f1f5f9)', color: 'var(--on-surface)' }}
                            title="View Invoice"
                          >
                            <Eye size={18} />
                          </button>
                          <button 
                            className="btn btn-sm btn-icon" 
                            onClick={() => onEditInvoice(inv)}
                            style={{ padding: '0.5rem', borderRadius: '0.75rem', background: 'var(--surface-container-high, #f1f5f9)', color: 'var(--on-surface)' }}
                            title="Edit Invoice"
                          >
                            <Edit3 size={18} />
                          </button>
                          <button 
                            className="btn btn-sm btn-icon" 
                            onClick={() => onDownloadPdf(inv)}
                            style={{ padding: '0.5rem', borderRadius: '0.75rem', background: 'var(--surface-container-high, #f1f5f9)', color: 'var(--on-surface)' }}
                            title="Download PDF"
                          >
                            <FileDown size={18} />
                          </button>
                          {due > 0 ? (
                            <button 
                              className="btn btn-sm btn-icon" 
                              onClick={() => handleSendWhatsAppReminder(inv)}
                              style={{ 
                                padding: '0.5rem', 
                                borderRadius: '0.75rem', 
                                background: '#dcfce7', 
                                color: '#16a34a',
                                border: '1px solid rgba(22, 163, 74, 0.3)',
                                transition: 'all 0.15s ease'
                              }}
                              title={`Send WhatsApp Due Reminder with UPI Link (Due: ₹${due.toLocaleString('en-IN')})`}
                            >
                              <MessageCircle size={18} />
                            </button>
                          ) : (
                            <button 
                              className="btn btn-sm btn-icon" 
                              onClick={() => handleSendWhatsAppReceipt(inv)}
                              style={{ 
                                padding: '0.5rem', 
                                borderRadius: '0.75rem', 
                                background: '#f0fdf4', 
                                color: '#15803d',
                                border: '1px solid rgba(21, 128, 61, 0.15)',
                                transition: 'all 0.15s ease'
                              }}
                              title="Send WhatsApp Paid Receipt & Thank You"
                            >
                              <Receipt size={18} />
                            </button>
                          )}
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
  );
};
