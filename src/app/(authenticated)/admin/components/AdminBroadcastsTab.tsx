'use client';

import React from 'react';
import { MessageCircle, Users, Send, Loader2, Trash2, AlertTriangle } from 'lucide-react';
import { BroadcastNotification } from '@/types';

interface AdminBroadcastsTabProps {
  broadcastAudience: string;
  setBroadcastAudience: (val: string) => void;
  broadcastTitle: string;
  setBroadcastTitle: (val: string) => void;
  broadcastMessage: string;
  setBroadcastMessage: (val: string) => void;
  broadcastShowAsPopup: boolean;
  setBroadcastShowAsPopup: (val: boolean) => void;
  sendingBroadcast: boolean;
  handleSendBroadcast: () => void;
  broadcastHistory: BroadcastNotification[];
  handleDeleteBroadcast: (id: string) => void;
}

export const AdminBroadcastsTab: React.FC<AdminBroadcastsTabProps> = ({
  broadcastAudience,
  setBroadcastAudience,
  broadcastTitle,
  setBroadcastTitle,
  broadcastMessage,
  setBroadcastMessage,
  broadcastShowAsPopup,
  setBroadcastShowAsPopup,
  sendingBroadcast,
  handleSendBroadcast,
  broadcastHistory,
  handleDeleteBroadcast,
}) => {
  return (
    <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: 'linear-gradient(135deg, rgba(99,102,241,0.1), rgba(168,85,247,0.1))', color: '#6366f1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <MessageCircle size={28} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0 }}>Broadcast Announcements</h2>
            <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem', margin: '0.2rem 0 0 0' }}>Send in-app notifications to selected groups.</p>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: '2rem', alignItems: 'start' }}>
        {/* Composer */}
        <div className="card" style={{ padding: '2.5rem', borderRadius: '1.5rem', background: '#fff', border: '1px solid #f1f5f9', boxShadow: '0 10px 40px rgba(0,0,0,0.03)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2rem' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '12px', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6366f1' }}>
              <MessageCircle size={20} />
            </div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0 }}>Compose Message</h3>
          </div>
          
          <div style={{ marginBottom: '1.75rem' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>
              Target Audience
            </label>
            <div style={{ position: 'relative' }}>
              <select 
                value={broadcastAudience} 
                onChange={e => setBroadcastAudience(e.target.value)}
                style={{ width: '100%', padding: '1rem 1.25rem', borderRadius: '1rem', border: '1px solid #e2e8f0', fontSize: '0.95rem', color: 'var(--on-surface)', backgroundColor: '#f8fafc', outline: 'none', appearance: 'none', cursor: 'pointer', fontWeight: 600 }}
              >
                <option value="All">All Users</option>
                <option value="Active">Active Subscription</option>
                <option value="Trial">Trial Users</option>
                <option value="Expiring">Expiring Soon (≤ 7 days)</option>
                <option value="Expired">Expired Users</option>
              </select>
              <div style={{ position: 'absolute', right: '1.25rem', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: '#94a3b8' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
              </div>
            </div>
            <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Users size={14} /> This will send an in-app notification to the selected clinics.
            </div>
          </div>

          <div style={{ marginBottom: '1.75rem' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>
              Notification Title
            </label>
            <input 
              type="text" 
              value={broadcastTitle}
              onChange={e => setBroadcastTitle(e.target.value)}
              placeholder="e.g. System Maintenance on Sunday"
              style={{ width: '100%', padding: '1rem 1.25rem', borderRadius: '1rem', border: '1px solid #e2e8f0', fontSize: '0.95rem', color: 'var(--on-surface)', backgroundColor: '#f8fafc', outline: 'none', fontWeight: 500 }}
            />
          </div>

          <div style={{ marginBottom: '2.5rem' }}>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>
              Message Content
            </label>
            <textarea 
              value={broadcastMessage}
              onChange={e => setBroadcastMessage(e.target.value)}
              placeholder="Write your announcement here..."
              rows={6}
              style={{ width: '100%', padding: '1.25rem', borderRadius: '1rem', border: '1px solid #e2e8f0', fontSize: '0.95rem', color: 'var(--on-surface)', backgroundColor: '#f8fafc', outline: 'none', resize: 'vertical', lineHeight: '1.6' }}
            />
          </div>

          {/* Pop-up Modal Toggle */}
          <div style={{ marginBottom: '2.5rem' }}>
            <div 
              onClick={() => setBroadcastShowAsPopup(!broadcastShowAsPopup)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '1rem',
                padding: '1.25rem 1.5rem',
                borderRadius: '1rem',
                border: broadcastShowAsPopup ? '2px solid #f59e0b' : '1px solid #e2e8f0',
                background: broadcastShowAsPopup ? 'linear-gradient(135deg, rgba(245,158,11,0.06), rgba(251,191,36,0.06))' : '#f8fafc',
                cursor: 'pointer',
                transition: 'all 0.25s ease',
                userSelect: 'none' as const
              }}
            >
              <div style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: broadcastShowAsPopup ? 'linear-gradient(135deg, #f59e0b, #d97706)' : '#e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: broadcastShowAsPopup ? '#fff' : '#94a3b8',
                flexShrink: 0,
                transition: 'all 0.25s ease'
              }}>
                <AlertTriangle size={20} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '0.95rem', fontWeight: 800, color: broadcastShowAsPopup ? '#92400e' : 'var(--on-surface)', marginBottom: '0.2rem' }}>
                  Critical Pop-up Modal
                </div>
                <div style={{ fontSize: '0.8rem', color: '#64748b', lineHeight: 1.5 }}>
                  Shows as a blocking modal on clinic login until dismissed.
                </div>
              </div>
              {/* Custom toggle switch */}
              <div style={{
                width: '48px',
                height: '26px',
                borderRadius: '13px',
                background: broadcastShowAsPopup ? 'linear-gradient(135deg, #f59e0b, #d97706)' : '#cbd5e1',
                position: 'relative',
                transition: 'all 0.25s ease',
                flexShrink: 0,
                boxShadow: broadcastShowAsPopup ? '0 2px 8px rgba(245,158,11,0.3)' : 'none'
              }}>
                <div style={{
                  width: '22px',
                  height: '22px',
                  borderRadius: '50%',
                  background: '#fff',
                  position: 'absolute',
                  top: '2px',
                  left: broadcastShowAsPopup ? '24px' : '2px',
                  transition: 'left 0.25s ease',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.15)'
                }} />
              </div>
            </div>
          </div>

          <button 
            onClick={handleSendBroadcast}
            disabled={sendingBroadcast || !broadcastTitle.trim() || !broadcastMessage.trim()}
            style={{ 
              width: '100%', padding: '1.1rem', borderRadius: '1rem', border: 'none', 
              background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)', color: 'white',
              fontSize: '1rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
              opacity: (sendingBroadcast || !broadcastTitle.trim() || !broadcastMessage.trim()) ? 0.6 : 1,
              boxShadow: '0 8px 20px rgba(99,102,241,0.25)', transition: 'all 0.2s'
            }}
          >
            {sendingBroadcast ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
            Send Broadcast
          </button>
        </div>

        {/* History */}
        <div className="card" style={{ padding: '2rem', borderRadius: '1.5rem', background: '#fff', border: '1px solid #f1f5f9', boxShadow: '0 4px 20px rgba(0,0,0,0.02)', maxHeight: '700px', overflowY: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0 }}>Past Broadcasts</h3>
            <div style={{ padding: '0.3rem 0.75rem', background: '#f1f5f9', color: '#64748b', borderRadius: '1rem', fontSize: '0.75rem', fontWeight: 700 }}>
              {broadcastHistory.length} Sent
            </div>
          </div>

          {broadcastHistory.length === 0 ? (
            <div style={{ padding: '4rem 1rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#cbd5e1' }}>
                <MessageCircle size={24} />
              </div>
              <span style={{ color: '#94a3b8', fontSize: '0.9rem', fontWeight: 500 }}>No broadcasts sent yet.</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {broadcastHistory.map(b => (
                <div key={b.id} style={{ 
                  padding: '1.25rem', borderRadius: '1rem', background: '#f8fafc', 
                  border: '1px solid #f1f5f9', borderLeft: '4px solid #6366f1',
                  transition: 'all 0.2s', position: 'relative'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#6366f1', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        To: {b.targetGroup} ({b.recipientCount})
                      </div>
                      {b.showAsPopup && (
                        <div style={{
                          fontSize: '0.6rem',
                          fontWeight: 800,
                          color: '#92400e',
                          background: 'linear-gradient(135deg, rgba(245,158,11,0.15), rgba(251,191,36,0.15))',
                          padding: '0.2rem 0.6rem',
                          borderRadius: '0.5rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.25rem',
                          textTransform: 'uppercase',
                          letterSpacing: '0.03em',
                          border: '1px solid rgba(245,158,11,0.2)'
                        }}>
                          <AlertTriangle size={10} />
                          Pop-up
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 600 }}>
                        {new Date(b.sentAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </span>
                      <button
                        onClick={() => handleDeleteBroadcast(b.id)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#94a3b8',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '0.2rem',
                          borderRadius: '50%',
                          transition: 'all 0.2s'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.color = '#ef4444';
                          e.currentTarget.style.background = '#fee2e2';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.color = '#94a3b8';
                          e.currentTarget.style.background = 'transparent';
                        }}
                        title="Delete broadcast record"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--on-surface)', marginBottom: '0.5rem', wordBreak: 'break-word' }}>
                    {b.title}
                  </div>
                  <div style={{ 
                    fontSize: '0.85rem', color: '#64748b', lineHeight: '1.5',
                    wordBreak: 'break-word', overflowWrap: 'anywhere'
                  }}>
                    {b.message}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
