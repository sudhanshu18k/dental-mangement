'use client';

import React from 'react';
import { CreditCard, X, Crown, Loader2, CheckCircle, Eye } from 'lucide-react';
import { SubscriptionPlan } from '@/types';

interface AdminAssignPlanModalProps {
  assignModal: { userId: string; clinicId: string; email: string; name?: string } | null;
  onClose: () => void;
  plans: SubscriptionPlan[];
  assignPlanId: string;
  setAssignPlanId: (id: string) => void;
  assignCycle: 'monthly' | 'yearly';
  setAssignCycle: (cycle: 'monthly' | 'yearly') => void;
  assignPaymentMethod: 'upi' | 'cash';
  setAssignPaymentMethod: (m: 'upi' | 'cash') => void;
  assignPaymentAmount: string;
  setAssignPaymentAmount: (amount: string) => void;
  assignPaymentDate: string;
  setAssignPaymentDate: (date: string) => void;
  assignUpiRef: string;
  setAssignUpiRef: (ref: string) => void;
  savingAssign: boolean;
  handleAssignPlan: () => void;
}

export const AdminAssignPlanModal: React.FC<AdminAssignPlanModalProps> = ({
  assignModal,
  onClose,
  plans,
  assignPlanId,
  setAssignPlanId,
  assignCycle,
  setAssignCycle,
  assignPaymentMethod,
  setAssignPaymentMethod,
  assignPaymentAmount,
  setAssignPaymentAmount,
  assignPaymentDate,
  setAssignPaymentDate,
  assignUpiRef,
  setAssignUpiRef,
  savingAssign,
  handleAssignPlan,
}) => {
  if (!assignModal) return null;

  const activePlans = plans.filter(p => p.isActive);

  return (
    <div 
      style={{ 
        position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', 
        background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', padding: '1rem' 
      }} 
      onClick={onClose}
    >
      <div 
        className="animate-slide-up" 
        style={{ width: '440px', maxWidth: '100%', background: '#ffffff', borderRadius: '1.25rem', boxShadow: '0 20px 40px -8px rgba(0, 0, 0, 0.3)', overflow: 'hidden' }} 
        onClick={e => e.stopPropagation()}
      >
        <div style={{ padding: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0f172a' }}>
              <CreditCard size={16} strokeWidth={2.5} />
            </div>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, color: '#0f172a', letterSpacing: '-0.02em' }}>
              Assign Plan & Pay
            </h2>
          </div>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#94a3b8', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}>
            <X size={20} />
          </button>
        </div>

        <div style={{ padding: '0 1.5rem 1.5rem 1.5rem' }}>
          <div style={{ padding: '1rem', background: '#f8fafc', border: '1px solid #f1f5f9', borderRadius: '0.75rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', flexShrink: 0 }}>
              <Eye size={18} />
            </div>
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.9rem', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>{assignModal.email}</div>
              <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 500 }}>ID: {assignModal.clinicId.slice(0, 10)}...</div>
            </div>
          </div>

          {activePlans.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem 1rem', background: '#f8fafc', borderRadius: '0.75rem', border: '1px dashed #cbd5e1' }}>
              <Crown size={28} style={{ marginBottom: '0.75rem', color: '#cbd5e1' }} />
              <p style={{ color: '#64748b', fontWeight: 500, margin: 0, fontSize: '0.9rem' }}>No active plans available.</p>
            </div>
          ) : (
            <>
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>Select Plan</label>
                <select
                  value={assignPlanId}
                  onChange={e => setAssignPlanId(e.target.value)}
                  style={{ width: '100%', padding: '0.85rem 1rem', borderRadius: '0.75rem', border: '1px solid #cbd5e1', background: '#ffffff', fontSize: '0.9rem', fontWeight: 600, color: '#0f172a', outline: 'none', cursor: 'pointer', appearance: 'none', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}
                >
                  {activePlans.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} — ₹{p.monthlyPrice}/mo · ₹{p.yearlyPrice}/yr
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>Billing Cycle</label>
                <div style={{ display: 'flex', background: '#f1f5f9', padding: '0.25rem', borderRadius: '0.75rem' }}>
                  <button
                    onClick={() => setAssignCycle('monthly')}
                    style={{
                      flex: 1, padding: '0.6rem', borderRadius: '0.5rem', border: 'none',
                      background: assignCycle === 'monthly' ? '#ffffff' : 'transparent', cursor: 'pointer', textAlign: 'center', transition: 'all 0.2s',
                      boxShadow: assignCycle === 'monthly' ? '0 2px 8px rgba(0,0,0,0.08)' : 'none'
                    }}
                  >
                    <div style={{ fontWeight: 700, color: assignCycle === 'monthly' ? '#0f172a' : '#64748b', fontSize: '0.85rem' }}>Monthly</div>
                    <div style={{ fontSize: '0.75rem', color: assignCycle === 'monthly' ? '#475569' : '#94a3b8', marginTop: '0.1rem', fontWeight: 500 }}>
                      ₹{plans.find(p => p.id === assignPlanId)?.monthlyPrice.toLocaleString() || 0}
                    </div>
                  </button>
                  <button
                    onClick={() => setAssignCycle('yearly')}
                    style={{
                      flex: 1, padding: '0.6rem', borderRadius: '0.5rem', border: 'none',
                      background: assignCycle === 'yearly' ? '#ffffff' : 'transparent', cursor: 'pointer', textAlign: 'center', transition: 'all 0.2s',
                      boxShadow: assignCycle === 'yearly' ? '0 2px 8px rgba(0,0,0,0.08)' : 'none'
                    }}
                  >
                    <div style={{ fontWeight: 700, color: assignCycle === 'yearly' ? '#0f172a' : '#64748b', fontSize: '0.85rem' }}>Yearly</div>
                    <div style={{ fontSize: '0.75rem', color: assignCycle === 'yearly' ? '#475569' : '#94a3b8', marginTop: '0.1rem', fontWeight: 500 }}>
                      ₹{plans.find(p => p.id === assignPlanId)?.yearlyPrice.toLocaleString() || 0}
                    </div>
                  </button>
                </div>
              </div>

              <div style={{ borderTop: '1px solid #f1f5f9', margin: '1.5rem -1.5rem', padding: '1.5rem 1.5rem 0 1.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                  <h4 style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>Payment Details</h4>
                  <span style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 600, background: '#f1f5f9', padding: '0.2rem 0.5rem', borderRadius: '1rem' }}>Optional</span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <div style={{ display: 'flex', background: '#f1f5f9', padding: '0.25rem', borderRadius: '0.75rem' }}>
                      <button
                        type="button"
                        onClick={() => setAssignPaymentMethod('upi')}
                        style={{
                          flex: 1, padding: '0.5rem', border: 'none', borderRadius: '0.5rem',
                          background: assignPaymentMethod === 'upi' ? '#ffffff' : 'transparent', 
                          color: assignPaymentMethod === 'upi' ? '#0f172a' : '#64748b',
                          fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', transition: 'all 0.2s',
                          boxShadow: assignPaymentMethod === 'upi' ? '0 2px 8px rgba(0,0,0,0.08)' : 'none'
                        }}
                      >
                        UPI
                      </button>
                      <button
                        type="button"
                        onClick={() => setAssignPaymentMethod('cash')}
                        style={{
                          flex: 1, padding: '0.5rem', border: 'none', borderRadius: '0.5rem',
                          background: assignPaymentMethod === 'cash' ? '#ffffff' : 'transparent', 
                          color: assignPaymentMethod === 'cash' ? '#0f172a' : '#64748b',
                          fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', transition: 'all 0.2s',
                          boxShadow: assignPaymentMethod === 'cash' ? '0 2px 8px rgba(0,0,0,0.08)' : 'none'
                        }}
                      >
                        Cash
                      </button>
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 600, color: '#64748b', marginBottom: '0.3rem' }}>Amount (₹)</label>
                    <input 
                      type="number" 
                      style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '0.75rem', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: 600, outline: 'none' }}
                      value={assignPaymentAmount}
                      onChange={e => setAssignPaymentAmount(e.target.value)}
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 600, color: '#64748b', marginBottom: '0.3rem' }}>Date</label>
                    <input 
                      type="date" 
                      style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '0.75rem', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: 600, outline: 'none', color: 'var(--on-surface)' }}
                      value={assignPaymentDate}
                      onChange={e => setAssignPaymentDate(e.target.value)}
                    />
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <input 
                      type="text" 
                      style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '0.75rem', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: 500, outline: 'none' }}
                      value={assignUpiRef}
                      onChange={e => setAssignUpiRef(e.target.value)}
                      placeholder={assignPaymentMethod === 'upi' ? "UPI Reference ID (e.g. 1234567890)" : "Receipt Note (e.g. Cash Receipt #123)"}
                    />
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '2rem' }}>
                <button onClick={onClose} style={{ flex: 1, padding: '0.85rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', background: '#ffffff', color: '#475569', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', transition: 'all 0.2s' }}>
                  Cancel
                </button>
                <button 
                  onClick={handleAssignPlan} 
                  disabled={savingAssign} 
                  style={{ 
                    flex: 2, padding: '0.85rem', borderRadius: '0.75rem', border: 'none', background: '#0f172a', color: '#ffffff', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', transition: 'all 0.2s',
                    display: 'flex', alignItems: 'center', justifyItems: 'center', justifyContent: 'center', gap: '0.5rem',
                    boxShadow: '0 8px 16px rgba(15,23,42,0.2)', opacity: savingAssign ? 0.7 : 1
                  }}
                >
                  {savingAssign ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <CheckCircle size={16} />}
                  {savingAssign ? 'Processing...' : 'Activate Plan'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
