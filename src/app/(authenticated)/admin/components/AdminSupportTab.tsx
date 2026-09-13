'use client';

import React from 'react';
import { Headset, CheckCircle, AlertTriangle, Trash2, ChevronDown, Loader2 } from 'lucide-react';
import { SupportTicket } from '@/types';

interface AdminSupportTabProps {
  tickets: SupportTicket[];
  resolvingId: string | null;
  handleClearAllTickets: () => void;
  handleUpdateTicketStatus: (id: string, status: 'open' | 'in_progress' | 'resolved') => void;
  handleDeleteTicket: (id: string) => void;
  handleResolveTicket: (id: string) => void;
}

export const AdminSupportTab: React.FC<AdminSupportTabProps> = ({
  tickets,
  resolvingId,
  handleClearAllTickets,
  handleUpdateTicketStatus,
  handleDeleteTicket,
  handleResolveTicket,
}) => {
  return (
    <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '2rem', animation: 'fadeIn 0.5s ease' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: 'linear-gradient(135deg, rgba(139,92,246,0.1), rgba(99,102,241,0.1))', color: '#8b5cf6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Headset size={28} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0 }}>Support Tickets</h2>
            <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem', margin: '0.2rem 0 0 0' }}>Manage and resolve issues reported by clinic owners.</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <div style={{ background: '#ffffff', border: '1px solid rgba(16,185,129,0.2)', color: '#059669', padding: '0.75rem 1.25rem', borderRadius: '1rem', fontSize: '0.9rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
            <CheckCircle size={18} /> {tickets.filter(t => t.status === 'resolved').length} Resolved
          </div>
          <div style={{ background: '#ffffff', border: '1px solid rgba(239,68,68,0.2)', color: '#dc2626', padding: '0.75rem 1.25rem', borderRadius: '1rem', fontSize: '0.9rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
            <AlertTriangle size={18} /> {tickets.filter(t => t.status === 'open' || t.status === 'in_progress').length} Active
          </div>
          {tickets.length > 0 && (
            <button
              onClick={handleClearAllTickets}
              style={{
                background: '#fee2e2',
                border: '1px solid rgba(239,68,68,0.2)',
                color: '#dc2626',
                padding: '0.75rem 1.25rem',
                borderRadius: '1rem',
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
              title="Clear all tickets"
            >
              <Trash2 size={18} /> Clear All
            </button>
          )}
        </div>
      </div>

      {tickets.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '6rem 2rem', background: '#fff', borderRadius: '1.5rem', boxShadow: '0 10px 40px rgba(0,0,0,0.02)' }}>
          <Headset size={64} color="#e2e8f0" style={{ marginBottom: '1.5rem' }} />
          <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--on-surface)' }}>Inbox Zero 🎉</h3>
          <p style={{ color: '#64748b', marginTop: '0.5rem' }}>No support tickets have been submitted yet. Everything is running smoothly!</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {tickets.map((ticket) => (
            <div key={ticket.id} style={{ background: '#ffffff', borderRadius: '1.25rem', padding: '1.5rem 2rem', display: 'grid', gridTemplateColumns: '250px 1fr auto', gap: '2rem', alignItems: 'center', boxShadow: '0 4px 20px rgba(0,0,0,0.02)', border: ticket.status === 'resolved' ? '1px solid transparent' : '1px solid rgba(139,92,246,0.1)', transition: 'all 0.2s', position: 'relative', overflow: 'hidden' }}>
              {ticket.status !== 'resolved' && <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '4px', background: 'linear-gradient(to bottom, #8b5cf6, #6366f1)' }} />}
              
              {/* Column 1: Info */}
              <div>
                <div style={{ fontWeight: 800, color: 'var(--on-surface)', fontSize: '0.95rem', marginBottom: '0.3rem' }}>
                  {new Date(ticket.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </div>
                <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>{ticket.clinicName}</div>
                <div style={{ fontSize: '0.8rem', color: '#8b5cf6', fontWeight: 600, marginTop: '0.2rem' }}>{ticket.userEmail}</div>
              </div>

              {/* Column 2: Subject & Description */}
              <div>
                <h4 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--on-surface)', margin: '0 0 0.5rem 0' }}>{ticket.subject}</h4>
                <p style={{ fontSize: '0.9rem', color: '#64748b', lineHeight: 1.6, margin: 0, whiteSpace: 'pre-wrap' }}>{ticket.description}</p>
              </div>

              {/* Column 3: Actions */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.75rem' }}>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <div style={{ position: 'relative' }}>
                    <select 
                      value={ticket.status} 
                      onChange={(e) => handleUpdateTicketStatus(ticket.id, e.target.value as 'open' | 'in_progress' | 'resolved')}
                      style={{
                        padding: '0.6rem 2.5rem 0.6rem 1.25rem', borderRadius: '2rem', border: 'none',
                        fontSize: '0.8rem', fontWeight: 800, cursor: 'pointer', appearance: 'none',
                        background: ticket.status === 'resolved' ? '#d1fae5' : ticket.status === 'in_progress' ? '#fef3c7' : '#fee2e2',
                        color: ticket.status === 'resolved' ? '#059669' : ticket.status === 'in_progress' ? '#d97706' : '#dc2626',
                        textTransform: 'uppercase', letterSpacing: '0.05em', outline: 'none'
                      }}
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                    </select>
                    <ChevronDown size={14} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: ticket.status === 'resolved' ? '#059669' : ticket.status === 'in_progress' ? '#d97706' : '#dc2626' }} />
                  </div>

                  <button
                    onClick={() => handleDeleteTicket(ticket.id)}
                    style={{
                      background: '#fee2e2',
                      color: '#ef4444',
                      border: 'none',
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.2s'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = '#ef4444';
                      e.currentTarget.style.color = '#ffffff';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = '#fee2e2';
                      e.currentTarget.style.color = '#ef4444';
                    }}
                    title="Delete ticket"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                {ticket.status !== 'resolved' && (
                  <button 
                    onClick={() => handleResolveTicket(ticket.id)}
                    disabled={resolvingId === ticket.id}
                    style={{ 
                      background: '#fff', border: '1px solid #e2e8f0', color: '#059669', 
                      padding: '0.5rem 1.25rem', borderRadius: '2rem', fontSize: '0.85rem', fontWeight: 700,
                      display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', transition: 'all 0.2s',
                      opacity: resolvingId === ticket.id ? 0.6 : 1
                    }}
                  >
                    {resolvingId === ticket.id ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <CheckCircle size={16} />}
                    Mark Resolved
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
