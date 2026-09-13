'use client';

import React from 'react';
import { CreditCard, CheckCircle, Trash2 } from 'lucide-react';
import { PaymentRecord } from '@/types';
import { AdminStats } from '../types';

interface AdminPaymentsTabProps {
  stats: AdminStats[];
  payments: PaymentRecord[];
  handleApprovePayment: (stat: AdminStats) => void;
  handleDeletePayment: (paymentId: string) => void;
}

const thStyle: React.CSSProperties = {
  padding: '1.25rem 1.5rem',
  background: '#ffffff',
  color: 'var(--on-surface-variant)',
  fontSize: '0.8rem',
  borderBottom: '1px solid #f1f5f9',
  fontWeight: 700,
  textAlign: 'left',
};

export const AdminPaymentsTab: React.FC<AdminPaymentsTabProps> = ({
  stats,
  payments,
  handleApprovePayment,
  handleDeletePayment,
}) => {
  const pendingApprovals = stats.filter(s => s.subStatus === 'pending' && s.paymentDetailsSubmitted);

  return (
    <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: 'linear-gradient(135deg, rgba(5,150,105,0.1), rgba(16,185,129,0.1))', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CreditCard size={28} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0 }}>Payment Records</h2>
            <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem', margin: '0.2rem 0 0 0' }}>Proofs of payment (UPI/Cash) linked to subscriptions.</p>
          </div>
        </div>
        <div style={{ background: '#f0fdf4', color: '#059669', padding: '0.75rem 1.5rem', borderRadius: '1rem', fontWeight: 800, fontSize: '1.1rem' }}>
          Total: ₹{payments.reduce((sum, p) => sum + p.amount, 0).toLocaleString()}
        </div>
      </div>

      {/* Pending Approvals Section */}
      {pendingApprovals.length > 0 && (
        <div style={{ 
          background: 'rgba(99, 102, 241, 0.03)', 
          border: '1px dashed rgba(99, 102, 241, 0.3)', 
          borderRadius: '1.5rem', 
          padding: '1.5rem',
          marginBottom: '1rem' 
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
            <span style={{ display: 'inline-block', width: '8px', height: '8px', background: 'var(--primary)', borderRadius: '50%', animation: 'ping 1.5s infinite' }}></span>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#4f46e5', margin: 0 }}>
              Pending Payment Verifications ({pendingApprovals.length})
            </h3>
          </div>
          <div className="table-wrapper" style={{ padding: 0, border: '1px solid rgba(99,102,241,0.1)', background: '#fff', borderRadius: '1rem', overflow: 'hidden' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%' }}>
              <thead>
                <tr style={{ background: 'rgba(99, 102, 241, 0.05)', borderBottom: '1px solid rgba(99, 102, 241, 0.1)' }}>
                  <th style={{ ...thStyle, color: '#4f46e5', fontWeight: 800 }}>CLINIC / OWNER</th>
                  <th style={{ ...thStyle, color: '#4f46e5', fontWeight: 800 }}>ASSIGNED PLAN</th>
                  <th style={{ ...thStyle, color: '#4f46e5', fontWeight: 800 }}>SUBMITTED DETAILS</th>
                  <th style={{ ...thStyle, color: '#4f46e5', fontWeight: 800 }}>TRANSACTION ID</th>
                  <th style={{ ...thStyle, color: '#4f46e5', fontWeight: 800, textAlign: 'center' }}>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {pendingApprovals.map((s, idx) => (
                  <tr key={s.clinicId} style={{ borderBottom: idx === pendingApprovals.length - 1 ? 'none' : '1px solid #f1f5f9' }}>
                    <td style={{ padding: '1.25rem 1.5rem' }}>
                      <div style={{ fontWeight: 800, color: 'var(--on-surface)', fontSize: '0.9rem' }}>{s.clinicName}</div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 500 }}>{s.name || 'Owner'} ({s.email})</div>
                      {s.phone && <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{s.phone}</div>}
                    </td>
                    <td style={{ padding: '1.25rem 1.5rem' }}>
                      <div style={{ fontWeight: 700, color: 'var(--on-surface)' }}>{s.subscriptionPlanName || 'Plan template'}</div>
                      <div style={{ fontSize: '0.78rem', color: '#64748b', textTransform: 'capitalize' }}>{s.subscriptionPlanCycle} Cycle</div>
                    </td>
                    <td style={{ padding: '1.25rem 1.5rem' }}>
                      <div style={{ fontWeight: 800, color: '#059669', fontSize: '1rem' }}>₹{s.submittedPaymentAmount}</div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b', textTransform: 'capitalize' }}>Method: {s.submittedPaymentMethod}</div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Date: {s.submittedPaymentDate}</div>
                      {s.submittedPromoCode && (
                        <div style={{ display: 'inline-block', padding: '0.1rem 0.4rem', background: '#ffe4e6', color: '#e11d48', borderRadius: '0.25rem', fontSize: '0.65rem', fontWeight: 800, marginTop: '0.25rem' }}>
                          Promo: {s.submittedPromoCode}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '1.25rem 1.5rem', fontFamily: 'monospace', fontSize: '0.85rem', fontWeight: 600, color: '#475569' }}>
                      {s.submittedUpiRef || '—'}
                    </td>
                    <td style={{ padding: '1.25rem 1.5rem', textAlign: 'center' }}>
                      <button
                        onClick={() => handleApprovePayment(s)}
                        style={{ 
                          background: '#10b981', 
                          color: '#fff', 
                          border: 'none', 
                          padding: '0.5rem 1rem', 
                          borderRadius: '0.5rem', 
                          fontSize: '0.8rem', 
                          fontWeight: 700, 
                          cursor: 'pointer', 
                          display: 'inline-flex', 
                          alignItems: 'center', 
                          gap: '0.3rem', 
                          boxShadow: '0 4px 12px rgba(16,185,129,0.15)',
                          transition: 'all 0.2s'
                        }}
                      >
                        <CheckCircle size={14} /> Approve & Activate
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Historical Payments Table */}
      <div className="table-wrapper card" style={{ padding: 0, borderRadius: '1.5rem' }}>
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr>
              <th style={thStyle}>DATE</th>
              <th style={thStyle}>CLINIC / USER</th>
              <th style={thStyle}>PLAN</th>
              <th style={thStyle}>AMOUNT</th>
              <th style={thStyle}>METHOD & REF</th>
              <th style={thStyle}>RECORDED BY</th>
              <th style={thStyle}></th>
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 ? (
              <tr><td colSpan={7} style={{ textAlign: 'center', padding: '3rem', color: '#94a3b8' }}>No payment records found.</td></tr>
            ) : (
              payments.map(p => (
                <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.9rem', fontWeight: 600, color: '#475569' }}>
                    {new Date(p.paidAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </td>
                  <td style={{ padding: '1.25rem 1.5rem' }}>
                    <div style={{ fontWeight: 700, color: 'var(--on-surface)' }}>{p.clinicName}</div>
                    <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{p.email}</div>
                  </td>
                  <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.85rem', fontWeight: 600, color: '#64748b' }}>
                    {p.planName}
                  </td>
                  <td style={{ padding: '1.25rem 1.5rem', fontSize: '1rem', fontWeight: 800, color: '#059669' }}>
                    ₹{p.amount.toLocaleString()}
                  </td>
                  <td style={{ padding: '1.25rem 1.5rem' }}>
                    <div style={{ display: 'inline-block', padding: '0.2rem 0.6rem', borderRadius: '1rem', background: '#f1f5f9', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#475569' }}>
                      {p.paymentMethod}
                    </div>
                    {p.transactionId ? (
                      <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '0.3rem', fontFamily: 'monospace' }}>{p.transactionId}</div>
                    ) : (
                      <div style={{ fontSize: '0.75rem', color: '#cbd5e1', marginTop: '0.3rem', fontStyle: 'italic' }}>No Reference</div>
                    )}
                  </td>
                  <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.8rem', color: '#94a3b8' }}>
                    {p.recordedBy?.split('@')[0] || 'admin'}
                  </td>
                  <td style={{ padding: '1.25rem 1.5rem', textAlign: 'right' }}>
                    <button 
                      onClick={() => handleDeletePayment(p.id)}
                      style={{
                        background: '#fee2e2', color: '#ef4444', border: 'none', padding: '0.5rem', borderRadius: '0.5rem',
                        cursor: 'pointer', transition: 'all 0.2s', display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
                      }}
                      title="Delete Payment Record"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
