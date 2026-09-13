'use client';

import React, { useState, useMemo } from 'react';
import { useInvoicesStore } from '@/store/useInvoicesStore';
import { usePatientsStore } from '@/store/usePatientsStore';
import { PaymentTransaction } from '@/types';
import { Search, IndianRupee } from 'lucide-react';

export const PaymentsTab: React.FC = () => {
  const invoices = useInvoicesStore(state => state.invoices);
  const patients = usePatientsStore(state => state.patients);

  const [paymentPeriodFilter, setPaymentPeriodFilter] = useState<'All Time' | 'This Week' | 'Today'>('All Time');
  const [paymentSearchQuery, setPaymentSearchQuery] = useState('');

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

  return (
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
  );
};
