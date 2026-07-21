import React from 'react';
import { AlertTriangle, CreditCard } from 'lucide-react';
import { AdminStats } from '../types';

interface AdminExpiringTabProps {
  stats: AdminStats[];
  openAssignModal: (stat: AdminStats) => void;
  formatDate: (d: string) => string;
  getStatusColor: (status: string) => { bg: string, text: string };
}

export function AdminExpiringTab({
  stats,
  openAssignModal,
  formatDate,
  getStatusColor
}: AdminExpiringTabProps) {
  const thStyle = { padding: '1.5rem', background: '#ffffff', color: 'var(--on-surface-variant)', fontSize: '0.8rem', borderBottom: '1px solid #f1f5f9', fontWeight: 700, textAlign: 'left' as const };
  const tdStyle = { padding: '1.25rem 1.5rem', fontSize: '0.9rem', color: 'var(--on-surface-variant)', textAlign: 'left' as const };

  const expiring = stats.filter(s => {
    if (!s.subEndDate || s.subEndDate === '-') return false;
    try {
      const d = Math.ceil((new Date(s.subEndDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      return d >= 0 && d <= 7;
    } catch { return false; }
  });

  return (
    <div>
      <h2 style={{ fontSize: '1.3rem', fontWeight: 700, marginBottom: '1.5rem', color: 'var(--on-surface)' }}>
        <AlertTriangle size={20} style={{ verticalAlign: 'middle', marginRight: '0.5rem', color: '#f59e0b' }} />
        Expiring Within 7 Days
      </h2>
      <div className="table-wrapper card" style={{ padding: 0, borderRadius: '1.5rem' }}>
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr>
              <th style={thStyle}>USER INFO</th>
              <th style={thStyle}>CLINIC</th>
              <th style={thStyle}>STATUS</th>
              <th style={thStyle}>EXPIRES</th>
              <th style={thStyle}>DAYS LEFT</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>ACTION</th>
            </tr>
          </thead>
          <tbody>
            {expiring.length === 0 ? (
              <tr><td colSpan={6} style={{ textAlign: 'center', padding: '3rem', color: '#94a3b8' }}>No users expiring soon 🎉</td></tr>
            ) : (
              expiring.map((s, i) => {
                const daysLeft = Math.ceil((new Date(s.subEndDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                const sc = getStatusColor(s.subStatus);
                return (
                  <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '1.25rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                      <span style={{ fontWeight: 700, color: 'var(--on-surface)', fontSize: '0.9rem' }}>{s.name || 'Unknown User'}</span>
                      <span style={{ fontSize: '0.8rem', color: 'var(--on-surface-variant)', fontWeight: 500 }}>{s.email}</span>
                      {s.phone && <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{s.phone}</span>}
                    </td>
                    <td style={tdStyle}>{s.clinicName}</td>
                    <td style={tdStyle}>
                      <span style={{ background: sc.bg, color: sc.text, padding: '0.15rem 0.6rem', borderRadius: '1rem', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase' }}>{s.subStatus}</span>
                    </td>
                    <td style={tdStyle}>{formatDate(s.subEndDate)}</td>
                    <td style={tdStyle}>
                      <span style={{ fontWeight: 800, color: daysLeft <= 2 ? '#ef4444' : '#f59e0b', fontSize: '1.1rem' }}>{daysLeft}</span>
                      <span style={{ fontSize: '0.75rem', color: '#94a3b8', marginLeft: '0.3rem' }}>days</span>
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>
                      <button
                        onClick={() => openAssignModal(s)}
                        style={{ background: '#059669', color: '#fff', border: 'none', padding: '0.4rem 1rem', borderRadius: '0.5rem', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                      >
                        <CreditCard size={14} /> Renew
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
