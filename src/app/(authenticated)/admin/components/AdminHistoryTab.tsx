'use client';

import React from 'react';
import { History, Search, Trash2 } from 'lucide-react';
import { SubscriptionHistoryEntry } from '@/types';

interface AdminHistoryTabProps {
  history: SubscriptionHistoryEntry[];
  historyFilter: string;
  setHistoryFilter: (v: string) => void;
  handleClearHistory: () => void;
}

export const AdminHistoryTab: React.FC<AdminHistoryTabProps> = ({
  history,
  historyFilter,
  setHistoryFilter,
  handleClearHistory,
}) => {
  const filtered = historyFilter.trim()
    ? history.filter(h => h.email.toLowerCase().includes(historyFilter.toLowerCase()))
    : history;

  return (
    <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '2rem', animation: 'fadeIn 0.5s ease' }}>
      {/* Header & Filter */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: 'linear-gradient(135deg, rgba(245,158,11,0.1), rgba(217,119,6,0.1))', color: '#d97706', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <History size={28} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0 }}>Subscription History</h2>
            <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem', margin: '0.2rem 0 0 0' }}>Audit log of all billing and plan changes.</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <div style={{ position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: '1.25rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input
              value={historyFilter}
              onChange={e => setHistoryFilter(e.target.value)}
              placeholder="Search by email..."
              style={{ 
                padding: '1rem 1.5rem 1rem 3rem', borderRadius: '2rem', border: 'none', background: '#ffffff', 
                fontSize: '0.95rem', fontWeight: 600, color: 'var(--on-surface)', outline: 'none', width: '320px', 
                boxShadow: '0 4px 15px rgba(0,0,0,0.03)', transition: 'all 0.2s' 
              }}
            />
          </div>
          {history.length > 0 && (
            <button
              onClick={handleClearHistory}
              style={{
                background: '#fee2e2',
                border: '1px solid rgba(239,68,68,0.2)',
                color: '#dc2626',
                padding: '0.85rem 1.25rem',
                borderRadius: '2rem',
                fontSize: '0.9rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                boxShadow: '0 4px 15px rgba(220,38,38,0.05)',
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#fca5a5';
                e.currentTarget.style.color = '#991b1b';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = '#fee2e2';
                e.currentTarget.style.color = '#dc2626';
              }}
              title="Clear history"
            >
              <Trash2 size={18} /> Clear History
            </button>
          )}
        </div>
      </div>

      <div style={{ background: '#ffffff', borderRadius: '1.5rem', padding: 0, overflow: 'hidden', boxShadow: '0 10px 40px rgba(0,0,0,0.03)' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: '800px' }}>
            <thead>
              <tr>
                <th style={{ padding: '1.5rem', background: '#f8fafc', color: '#64748b', fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>Date & Time</th>
                <th style={{ padding: '1.5rem', background: '#f8fafc', color: '#64748b', fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>Clinic Email</th>
                <th style={{ padding: '1.5rem', background: '#f8fafc', color: '#64748b', fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>Action</th>
                <th style={{ padding: '1.5rem', background: '#f8fafc', color: '#64748b', fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>Plan Details</th>
                <th style={{ padding: '1.5rem', background: '#f8fafc', color: '#64748b', fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>Amount</th>
                <th style={{ padding: '1.5rem', background: '#f8fafc', color: '#64748b', fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>Performed By</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '5rem 2rem', color: '#94a3b8' }}>
                    <History size={48} style={{ marginBottom: '1rem', opacity: 0.2 }} />
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--on-surface)' }}>No Records Found</h3>
                    <p style={{ fontSize: '0.9rem', marginTop: '0.5rem' }}>{historyFilter ? 'Try a different search term.' : 'Your audit log is currently empty.'}</p>
                  </td>
                </tr>
              ) : (
                filtered.map((h, idx) => {
                  const actionColors: Record<string, { bg: string; text: string }> = {
                    plan_assigned: { bg: '#dbeafe', text: '#1d4ed8' },
                    activated: { bg: '#d1fae5', text: '#059669' },
                    deactivated: { bg: '#fee2e2', text: '#dc2626' },
                    locked: { bg: '#fce7f3', text: '#be185d' },
                    expired: { bg: '#fee2e2', text: '#b91c1c' },
                    trial_started: { bg: '#fef3c7', text: '#d97706' },
                    plan_created: { bg: '#e0e7ff', text: '#4338ca' },
                    plan_deleted: { bg: '#fef2f2', text: '#991b1b' },
                  };
                  const ac = actionColors[h.action] || { bg: '#f1f5f9', text: '#64748b' };
                  const isLast = idx === filtered.length - 1;
                  
                  return (
                    <tr key={h.id} style={{ borderBottom: isLast ? 'none' : '1px solid rgba(0,0,0,0.03)', transition: 'background 0.2s', cursor: 'default' }} className="hover:bg-slate-50">
                      <td style={{ padding: '1.25rem 1.5rem', whiteSpace: 'nowrap' }}>
                        <div style={{ fontWeight: 800, color: 'var(--on-surface)', fontSize: '0.9rem' }}>
                          {new Date(h.timestamp).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600, marginTop: '0.2rem' }}>
                          {new Date(h.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>
                      <td style={{ padding: '1.25rem 1.5rem', fontWeight: 700, color: 'var(--on-surface)', fontSize: '0.9rem' }}>
                        {h.email}
                        {h.note && <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 500, marginTop: '0.25rem', maxWidth: '200px', whiteSpace: 'normal', lineHeight: 1.4 }}>{h.note}</div>}
                      </td>
                      <td style={{ padding: '1.25rem 1.5rem' }}>
                        <span style={{
                          background: ac.bg, color: ac.text,
                          padding: '0.4rem 0.8rem', borderRadius: '2rem',
                          fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.02em', whiteSpace: 'nowrap'
                        }}>
                          {h.action.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.9rem', fontWeight: 600, color: '#475569' }}>
                        {h.planName || '—'}
                      </td>
                      <td style={{ padding: '1.25rem 1.5rem' }}>
                        {h.amount ? (
                          <div style={{ fontWeight: 800, color: 'var(--primary)', fontSize: '1rem' }}>
                            ₹{h.amount.toLocaleString()}
                            {h.cycle && <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600, marginLeft: '0.2rem' }}>/{h.cycle === 'monthly' ? 'mo' : 'yr'}</span>}
                          </div>
                        ) : <span style={{ color: '#cbd5e1', fontWeight: 600 }}>—</span>}
                      </td>
                      <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.85rem', fontWeight: 600, color: '#94a3b8' }}>
                        {h.performedBy?.split('@')[0] || 'System Automated'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
