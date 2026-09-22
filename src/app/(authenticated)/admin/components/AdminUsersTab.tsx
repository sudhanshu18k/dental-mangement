import React, { useState } from 'react';
import { ChevronDown, MessageCircle, Shield, Zap, CheckCircle, Unlock, Lock, X, Trash2, Users, CalendarDays, ChevronLeft, ChevronRight, MoreHorizontal, Mail, Phone, Search, Building, Send, Copy, ExternalLink, Edit3, Clock, Sparkles } from 'lucide-react';
import { AdminStats } from '../types';

interface AdminUsersTabProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  filterPill: string;
  setFilterPill: (pill: string) => void;
  filteredStats: AdminStats[];
  openAssignModal: (stat: AdminStats) => void;
  handleApprovePayment: (stat: AdminStats) => void;
  handleApproveTrial: (clinicId: string, days: number) => void;
  handleToggleUserLock: (userId: string, isLocked: boolean) => void;
  handleDeactivatePlan: (clinicId: string) => void;
  handleDeleteUserClinic: (userId: string, clinicId: string) => void;
  formatDate: (d: string) => string;
  getStatusColor: (status: string) => { bg: string, text: string };
  fetchCountsForClinics: (clinicIds: string[]) => void;
  waPhone?: string;
}

export function getUserActivityStatus(lastSeenAt?: string) {
  if (!lastSeenAt) return { isOnline: false, label: 'Offline' };
  const diffMs = Date.now() - new Date(lastSeenAt).getTime();
  if (isNaN(diffMs) || diffMs < 0) return { isOnline: false, label: 'Offline' };
  const diffMins = Math.floor(diffMs / (1000 * 60));
  if (diffMins < 5) return { isOnline: true, label: 'Online' };
  if (diffMins < 60) return { isOnline: false, label: `${diffMins}m ago` };
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return { isOnline: false, label: `${diffHours}h ago` };
  const diffDays = Math.floor(diffHours / 24);
  return { isOnline: false, label: `${diffDays}d ago` };
}

// ─── WhatsApp Template Helpers ───

interface WhatsAppTemplate {
  id: string;
  label: string;
  emoji: string;
  color: string;
  bg: string;
  buildMessage: (user: AdminStats) => string;
}

function getDaysUntilExpiry(endDate: string): number {
  if (!endDate || endDate === '-') return -1;
  const diff = new Date(endDate).getTime() - Date.now();
  if (isNaN(diff)) return -1;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function getWhatsAppTemplates(user: AdminStats): WhatsAppTemplate[] {
  const name = user.name || user.clinicName || 'Doctor';
  const daysLeft = getDaysUntilExpiry(user.subEndDate);
  const daysLeftStr = daysLeft > 0 ? `${daysLeft} day${daysLeft !== 1 ? 's' : ''}` : 'soon';

  return [
    {
      id: 'trial_expiring',
      label: 'Trial Expiring Reminder',
      emoji: '⏰',
      color: '#f59e0b',
      bg: 'rgba(245,158,11,0.08)',
      buildMessage: () =>
        `Hi ${name}! ⏰\n\nYour SmileSync free trial expires in *${daysLeftStr}*. Don't lose your clinic data — upgrade now to keep managing patients, appointments, and invoices seamlessly.\n\n💳 Upgrade today and get full access to all premium features!\n\nNeed help choosing a plan? Just reply here and we'll guide you.`,
    },
    {
      id: 'payment_approved',
      label: 'Payment Approved Welcome',
      emoji: '🎉',
      color: '#10b981',
      bg: 'rgba(16,185,129,0.08)',
      buildMessage: () =>
        `Hi ${name}! 🎉\n\nGreat news — your payment has been confirmed and your SmileSync subscription is now *active*!\n\nHere's what you can do now:\n✅ Add unlimited patients\n✅ Schedule appointments\n✅ Generate professional invoices\n✅ Track follow-ups\n\nIf you need any help, just send us a message. Welcome aboard! 🚀`,
    },
    {
      id: 'feature_release',
      label: 'Feature Release Announcement',
      emoji: '✨',
      color: '#8b5cf6',
      bg: 'rgba(139,92,246,0.08)',
      buildMessage: () =>
        `Hi ${name}! ✨\n\nWe've just released exciting new features on SmileSync:\n\n🆕 *Smart Follow-Up Reminders* — Automatic patient follow-up tracking\n📊 *Enhanced Dashboard* — New analytics to grow your practice\n📱 *Improved Mobile Experience* — Faster and smoother on all devices\n\nLog in now to explore these updates. We'd love to hear your feedback!`,
    },
    {
      id: 'inactivity_checkin',
      label: 'Inactivity Check-in',
      emoji: '👋',
      color: '#0ea5e9',
      bg: 'rgba(14,165,233,0.08)',
      buildMessage: () =>
        `Hi ${name}! 👋\n\nWe noticed you haven't logged into SmileSync recently. Do you need help setting up your clinic?\n\nWe can:\n🎯 Walk you through adding your first patient\n📅 Help you set up appointment scheduling\n💰 Show you how to generate invoices\n\nJust reply "Help" and we'll get you started in under 2 minutes! 😊`,
    },
  ];
}

function buildWhatsAppUrl(phone: string, message: string): string {
  const cleanPhone = phone.replace(/[^0-9+]/g, '');
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

// ─── WhatsApp Outreach Drawer Component ───

function WhatsAppOutreachSection({ user, waPhone }: { user: AdminStats; waPhone?: string }) {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [editedMessage, setEditedMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const templates = getWhatsAppTemplates(user);
  const phone = user.phone || waPhone || '';

  const handleSelectTemplate = (tmpl: WhatsAppTemplate) => {
    if (selectedTemplateId === tmpl.id) {
      setSelectedTemplateId(null);
      setEditedMessage('');
      setIsEditing(false);
    } else {
      setSelectedTemplateId(tmpl.id);
      setEditedMessage(tmpl.buildMessage(user));
      setIsEditing(false);
      setCopied(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(editedMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = editedMessage;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const selectedTemplate = templates.find(t => t.id === selectedTemplateId);

  return (
    <div>
      <h4 style={{ fontSize: '0.7rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <MessageCircle size={14} /> WhatsApp Outreach
      </h4>

      {/* Template Buttons */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: selectedTemplateId ? '1rem' : '0' }}>
        {templates.map(tmpl => {
          const isActive = selectedTemplateId === tmpl.id;
          return (
            <button
              key={tmpl.id}
              onClick={() => handleSelectTemplate(tmpl)}
              style={{
                background: isActive ? tmpl.bg : '#f8fafc',
                border: isActive ? `2px solid ${tmpl.color}` : '2px solid transparent',
                borderRadius: '0.85rem',
                padding: '0.75rem 0.85rem',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                textAlign: 'left',
              }}
              onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.background = '#f1f5f9'; }}
              onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.background = '#f8fafc'; }}
            >
              <span style={{ fontSize: '1.1rem' }}>{tmpl.emoji}</span>
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: isActive ? tmpl.color : '#475569', lineHeight: 1.3 }}>
                  {tmpl.label}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Expanded Template Editor */}
      {selectedTemplate && (
        <div style={{
          background: '#ffffff',
          border: `1px solid ${selectedTemplate.color}20`,
          borderRadius: '1rem',
          overflow: 'hidden',
          animation: 'fadeIn 0.3s ease',
          boxShadow: `0 4px 20px ${selectedTemplate.color}10`
        }}>
          {/* Template header */}
          <div style={{
            padding: '0.85rem 1rem',
            background: selectedTemplate.bg,
            borderBottom: `1px solid ${selectedTemplate.color}15`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '1rem' }}>{selectedTemplate.emoji}</span>
              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: selectedTemplate.color }}>
                {selectedTemplate.label}
              </span>
            </div>
            <button
              onClick={() => setIsEditing(!isEditing)}
              style={{
                background: 'rgba(255,255,255,0.8)',
                border: 'none',
                borderRadius: '0.5rem',
                padding: '0.3rem 0.6rem',
                fontSize: '0.68rem',
                fontWeight: 700,
                color: '#64748b',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem',
                transition: 'all 0.15s'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#ffffff'; e.currentTarget.style.color = '#0f172a'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.8)'; e.currentTarget.style.color = '#64748b'; }}
            >
              <Edit3 size={11} />
              {isEditing ? 'Preview' : 'Edit'}
            </button>
          </div>

          {/* Message content */}
          <div style={{ padding: '1rem' }}>
            {isEditing ? (
              <textarea
                value={editedMessage}
                onChange={(e) => setEditedMessage(e.target.value)}
                style={{
                  width: '100%',
                  minHeight: '160px',
                  padding: '0.85rem',
                  border: '1px solid #e2e8f0',
                  borderRadius: '0.75rem',
                  fontSize: '0.82rem',
                  fontWeight: 500,
                  color: 'var(--on-surface)',
                  lineHeight: 1.6,
                  resize: 'vertical',
                  outline: 'none',
                  fontFamily: 'inherit',
                  background: '#fafafa'
                }}
                onFocus={(e) => { e.currentTarget.style.borderColor = selectedTemplate.color; e.currentTarget.style.boxShadow = `0 0 0 3px ${selectedTemplate.color}15`; }}
                onBlur={(e) => { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.boxShadow = 'none'; }}
              />
            ) : (
              <div style={{
                fontSize: '0.82rem',
                color: '#475569',
                lineHeight: 1.7,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                background: '#f8fafc',
                padding: '0.85rem',
                borderRadius: '0.75rem',
                border: '1px solid #f1f5f9',
                maxHeight: '200px',
                overflowY: 'auto'
              }}>
                {editedMessage}
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div style={{
            padding: '0.75rem 1rem 1rem',
            display: 'flex',
            gap: '0.5rem'
          }}>
            {/* Send via WhatsApp */}
            {phone ? (
              <a
                href={buildWhatsAppUrl(phone, editedMessage)}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  flex: 2,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  background: '#25D366',
                  color: '#ffffff',
                  border: 'none',
                  padding: '0.75rem 1rem',
                  borderRadius: '0.75rem',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  textDecoration: 'none',
                  transition: 'all 0.2s',
                  boxShadow: '0 4px 15px rgba(37,211,102,0.25)'
                }}
                onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 6px 20px rgba(37,211,102,0.35)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 4px 15px rgba(37,211,102,0.25)'; }}
              >
                <Send size={15} />
                Send via WhatsApp
                <ExternalLink size={12} style={{ opacity: 0.6 }} />
              </a>
            ) : (
              <div style={{
                flex: 2,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                background: '#f8fafc',
                color: '#94a3b8',
                padding: '0.75rem',
                borderRadius: '0.75rem',
                fontSize: '0.8rem',
                fontWeight: 600,
                border: '1px dashed #e2e8f0'
              }}>
                <Phone size={14} />
                No phone number
              </div>
            )}

            {/* Copy button */}
            <button
              onClick={handleCopy}
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                background: copied ? '#d1fae5' : '#f8fafc',
                color: copied ? '#059669' : '#475569',
                border: `1px solid ${copied ? '#bbf7d0' : '#e2e8f0'}`,
                padding: '0.75rem',
                borderRadius: '0.75rem',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => { if (!copied) { e.currentTarget.style.background = '#f1f5f9'; e.currentTarget.style.color = '#0f172a'; } }}
              onMouseLeave={(e) => { if (!copied) { e.currentTarget.style.background = '#f8fafc'; e.currentTarget.style.color = '#475569'; } }}
            >
              {copied ? <><CheckCircle size={14} /> Copied!</> : <><Copy size={14} /> Copy</>}
            </button>
          </div>
        </div>
      )}

      {/* No phone warning */}
      {!phone && (
        <div style={{
          marginTop: '0.75rem',
          padding: '0.6rem 0.85rem',
          background: '#fffbeb',
          border: '1px solid #fef3c7',
          borderRadius: '0.75rem',
          fontSize: '0.72rem',
          color: '#92400e',
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          gap: '0.4rem'
        }}>
          <Clock size={13} />
          No phone number on file. You can still copy the message and send manually.
        </div>
      )}
    </div>
  );
}

export function AdminUsersTab({
  searchQuery,
  setSearchQuery,
  filterPill,
  setFilterPill,
  filteredStats,
  openAssignModal,
  handleApprovePayment,
  handleApproveTrial,
  handleToggleUserLock,
  handleDeactivatePlan,
  handleDeleteUserClinic,
  formatDate,
  getStatusColor,
  fetchCountsForClinics,
  waPhone
}: AdminUsersTabProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedUserClinicId, setSelectedUserClinicId] = useState<string | null>(null);

  const selectedUser = selectedUserClinicId
    ? filteredStats.find(s => s.clinicId === selectedUserClinicId) || null
    : null;

  const itemsPerPage = 10;
  const totalPages = Math.ceil(filteredStats.length / itemsPerPage);
  
  // Reset page when filters change
  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterPill]);

  const currentData = filteredStats.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Lazy-load counts for the currently visible clinics
  React.useEffect(() => {
    const visibleIds = currentData.map(d => d.clinicId);
    if (visibleIds.length > 0) {
      fetchCountsForClinics(visibleIds);
    }
  }, [currentData, fetchCountsForClinics]);

  const closePanel = () => setSelectedUserClinicId(null);

  return (
    <>
      {/* Search and Filter Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1.5rem' }}>
        <div style={{ position: 'relative', width: '100%', maxWidth: '400px' }}>
          <Search size={18} style={{ position: 'absolute', left: '1.25rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input 
            type="text" 
            placeholder="Search by email or clinic name..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ 
              width: '100%', 
              padding: '0.85rem 1.25rem 0.85rem 3rem', 
              borderRadius: '2rem', 
              border: '1px solid rgba(0,0,0,0.05)', 
              background: '#ffffff', 
              fontSize: '0.95rem', 
              fontWeight: 500,
              color: 'var(--on-surface)', 
              outline: 'none', 
              boxShadow: '0 4px 15px rgba(0,0,0,0.03)',
              transition: 'all 0.2s'
            }}
            onFocus={(e) => { e.currentTarget.style.boxShadow = '0 4px 20px rgba(14,165,233,0.1)'; e.currentTarget.style.borderColor = 'rgba(14,165,233,0.2)'; }}
            onBlur={(e) => { e.currentTarget.style.boxShadow = '0 4px 15px rgba(0,0,0,0.03)'; e.currentTarget.style.borderColor = 'rgba(0,0,0,0.05)'; }}
          />
        </div>
        
        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', background: '#f8fafc', padding: '0.4rem', borderRadius: '2rem', border: '1px solid rgba(0,0,0,0.03)' }}>
          {['All', 'Active', 'Trial', 'Pending', 'Expired', 'Locked'].map(pill => (
            <button 
              key={pill}
              onClick={() => setFilterPill(pill)}
              style={{ 
                background: filterPill === pill ? '#ffffff' : 'transparent',
                color: filterPill === pill ? 'var(--primary)' : '#64748b',
                padding: '0.5rem 1.25rem',
                borderRadius: '1.5rem',
                border: 'none',
                cursor: 'pointer',
                fontSize: '0.85rem',
                fontWeight: filterPill === pill ? 800 : 600,
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                boxShadow: filterPill === pill ? '0 4px 15px rgba(0, 0, 0, 0.05)' : 'none'
              }}
              onMouseEnter={(e) => { if (filterPill !== pill) e.currentTarget.style.color = '#334155'; }}
              onMouseLeave={(e) => { if (filterPill !== pill) e.currentTarget.style.color = '#64748b'; }}
            >
              {pill}
            </button>
          ))}
        </div>
      </div>

      {/* Main Table */}
      <div className="table-wrapper card" style={{ padding: 0, borderRadius: '1.5rem', overflow: 'hidden', border: '1px solid rgba(0,0,0,0.03)', boxShadow: '0 10px 40px rgba(0,0,0,0.02)' }}>
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr>
              <th style={{ padding: '1.25rem 1.5rem', background: '#f8fafc', color: '#64748b', fontSize: '0.75rem', borderBottom: '1px solid rgba(0,0,0,0.05)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left' }}>User / Clinic</th>
              <th style={{ padding: '1.25rem 1.5rem', background: '#f8fafc', color: '#64748b', fontSize: '0.75rem', borderBottom: '1px solid rgba(0,0,0,0.05)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left' }}>Contact</th>
              <th style={{ padding: '1.25rem 1.5rem', background: '#f8fafc', color: '#64748b', fontSize: '0.75rem', borderBottom: '1px solid rgba(0,0,0,0.05)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left' }}>Metrics</th>
              <th style={{ padding: '1.25rem 1.5rem', background: '#f8fafc', color: '#64748b', fontSize: '0.75rem', borderBottom: '1px solid rgba(0,0,0,0.05)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'left' }}>Status</th>
              <th style={{ padding: '1.25rem 1.5rem', background: '#f8fafc', color: '#64748b', fontSize: '0.75rem', borderBottom: '1px solid rgba(0,0,0,0.05)', textAlign: 'right', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {currentData.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', padding: '4rem', color: 'var(--on-surface-variant)', fontWeight: 500 }}>
                  <Users size={48} style={{ opacity: 0.2, margin: '0 auto 1rem' }} />
                  No users match your criteria.
                </td>
              </tr>
            ) : (
              currentData.map((stat, idx) => {
                const sc = getStatusColor(stat.subStatus);
                const isLast = idx === currentData.length - 1;
                
                const activity = getUserActivityStatus(stat.lastSeenAt);
                return (
                  <tr 
                    key={idx} 
                    onClick={() => setSelectedUserClinicId(stat.clinicId)}
                    style={{ 
                      background: '#ffffff', 
                      borderBottom: isLast ? 'none' : '1px solid #f1f5f9',
                      cursor: 'pointer',
                      transition: 'background 0.2s ease'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = '#f8fafc'}
                    onMouseLeave={(e) => e.currentTarget.style.background = '#ffffff'}
                  >
                    <td style={{ padding: '1.25rem 1.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div style={{ position: 'relative', width: '42px', height: '42px', borderRadius: '12px', background: 'linear-gradient(135deg, rgba(14,165,233,0.1), rgba(56,189,248,0.1))', color: '#0ea5e9', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <span style={{ fontSize: '1.2rem', fontWeight: 800 }}>{(stat.name || 'U').charAt(0).toUpperCase()}</span>
                          <span 
                            title={activity.isOnline ? 'Online' : `Last active ${activity.label}`}
                            style={{
                              position: 'absolute', bottom: '-2px', right: '-2px',
                              width: '12px', height: '12px', borderRadius: '50%',
                              background: activity.isOnline ? '#10b981' : '#cbd5e1',
                              border: '2px solid #ffffff',
                              boxShadow: activity.isOnline ? '0 0 8px rgba(16,185,129,0.6)' : 'none'
                            }}
                          />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 800, color: 'var(--on-surface)', fontSize: '0.95rem' }}>{stat.name || 'Unknown User'}</span>
                            <span style={{
                              background: activity.isOnline ? '#d1fae5' : '#f1f5f9',
                              color: activity.isOnline ? '#059669' : '#64748b',
                              padding: '0.1rem 0.5rem', borderRadius: '1rem',
                              fontSize: '0.65rem', fontWeight: 800, textTransform: 'uppercase',
                              display: 'inline-flex', alignItems: 'center', gap: '0.25rem'
                            }}>
                              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: activity.isOnline ? '#10b981' : '#94a3b8' }} />
                              {activity.isOnline ? 'Active Now' : activity.label}
                            </span>
                            {stat.isSuperAdmin && (
                              <span style={{ background: '#ffe4e6', color: '#e11d48', padding: '0.15rem 0.5rem', borderRadius: '1rem', fontSize: '0.65rem', fontWeight: 800, textTransform: 'uppercase' }}>
                                 Admin
                              </span>
                            )}
                          </div>
                          <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                            <Building size={13} /> {stat.clinicName}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '1.25rem 1.5rem' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--on-surface-variant)' }}>
                          <Mail size={14} />
                          <span style={{ fontSize: '0.8rem', fontWeight: 500 }}>{stat.email}</span>
                        </div>
                        {stat.phone && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--on-surface-variant)' }}>
                            <Phone size={14} />
                            <span style={{ fontSize: '0.8rem', fontWeight: 500 }}>{stat.phone}</span>
                          </div>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: '1.25rem 1.5rem' }}>
                      <div style={{ display: 'flex', gap: '1rem' }}>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Patients</span>
                          <span style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--on-surface)' }}>{stat.patientCount}</span>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Appts</span>
                          <span style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--on-surface)' }}>{stat.appointmentCount}</span>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '1.25rem 1.5rem' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', alignItems: 'flex-start' }}>
                        {/* Premium Soft Badge */}
                        <span style={{ 
                          background: sc.bg, 
                          color: sc.text, 
                          padding: '0.3rem 0.8rem', 
                          borderRadius: '2rem', 
                          fontSize: '0.75rem', 
                          fontWeight: 800, 
                          textTransform: 'uppercase', 
                          letterSpacing: '0.05em',
                          boxShadow: `0 4px 12px ${sc.text}25`, // Subtle glow
                          border: `1px solid ${sc.text}15`
                        }}>
                          {stat.subStatus}
                        </span>
                        {(stat.subStatus === 'active' || stat.subStatus === 'trial') && stat.subEndDate && stat.subEndDate !== '-' && (
                          <span style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 600, marginTop: '0.2rem' }}>
                            Exp: {formatDate(stat.subEndDate)}
                          </span>
                        )}
                        {stat.subStatus === 'expired' && stat.subEndDate && stat.subEndDate !== '-' && (
                          <span style={{ fontSize: '0.7rem', color: '#f87171', fontWeight: 600, marginTop: '0.2rem' }}>
                            Exp: {formatDate(stat.subEndDate)}
                          </span>
                        )}
                      </div>
                    </td>
                    <td style={{ padding: '1.25rem 1.5rem', textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', justifyContent: 'flex-end' }}>
                        <button 
                          title="Open WhatsApp Outreach"
                          style={{ 
                            background: '#dcfce7', border: '1px solid #bbf7d0', color: '#16a34a', padding: '0.45rem 0.8rem', 
                            borderRadius: '2rem', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer',
                            display: 'inline-flex', alignItems: 'center', gap: '0.35rem', transition: 'all 0.2s',
                            boxShadow: '0 2px 6px rgba(22,163,74,0.1)'
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = '#bbf7d0'; e.currentTarget.style.transform = 'translateY(-1px)'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = '#dcfce7'; e.currentTarget.style.transform = 'translateY(0)'; }}
                          onClick={(e) => { e.stopPropagation(); setSelectedUserClinicId(stat.clinicId); }}
                        >
                          <MessageCircle size={13} /> Outreach
                        </button>
                        <button 
                          style={{ 
                            background: '#f1f5f9', border: 'none', color: '#475569', padding: '0.45rem 0.9rem', 
                            borderRadius: '2rem', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer',
                            display: 'inline-flex', alignItems: 'center', gap: '0.4rem', transition: 'all 0.2s'
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = '#e2e8f0'; e.currentTarget.style.color = '#0f172a'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = '#f1f5f9'; e.currentTarget.style.color = '#475569'; }}
                          onClick={(e) => { e.stopPropagation(); setSelectedUserClinicId(stat.clinicId); }}
                        >
                          Details <ChevronRight size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.25rem 1.5rem', background: '#f8fafc', borderTop: '1px solid #f1f5f9' }}>
            <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 500 }}>
              Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, filteredStats.length)} of {filteredStats.length} users
            </span>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                style={{ 
                  width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center', 
                  borderRadius: '50%', border: '1px solid #e2e8f0', background: currentPage === 1 ? '#f1f5f9' : '#ffffff',
                  color: currentPage === 1 ? '#94a3b8' : 'var(--on-surface)', cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                  transition: 'all 0.2s'
                }}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                style={{ 
                  width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center', 
                  borderRadius: '50%', border: '1px solid #e2e8f0', background: currentPage === totalPages ? '#f1f5f9' : '#ffffff',
                  color: currentPage === totalPages ? '#94a3b8' : 'var(--on-surface)', cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                  transition: 'all 0.2s'
                }}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ═════════════════════════════════════════════════════
          SLIDE-OVER DETAIL PANEL
          ═════════════════════════════════════════════════════ */}
      {/* Backdrop */}
      {selectedUser && (
        <div 
          onClick={closePanel}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.3)', backdropFilter: 'blur(4px)', zIndex: 999, animation: 'fadeIn 0.3s ease' }} 
        />
      )}
      
      {/* Panel */}
      <div style={{
        position: 'fixed', top: 0, right: 0, bottom: 0, width: '100%', maxWidth: '450px',
        background: '#ffffff', zIndex: 1000, boxShadow: '-10px 0 40px rgba(0,0,0,0.1)',
        transform: selectedUser ? 'translateX(0)' : 'translateX(100%)',
        transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
        display: 'flex', flexDirection: 'column',
        overflowY: 'auto'
      }}>
        {selectedUser && (
          <>
            {/* Panel Header */}
            <div style={{ padding: '2.5rem 2rem 2rem 2rem', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', background: '#ffffff', position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '6px', background: 'var(--primary)' }} />
              <div>
                <h2 style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--on-surface)', margin: '0 0 0.75rem 0', letterSpacing: '-0.02em' }}>{selectedUser.name || 'User Profile'}</h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <span style={{ 
                    background: getStatusColor(selectedUser.subStatus).bg, 
                    color: getStatusColor(selectedUser.subStatus).text, 
                    padding: '0.35rem 0.85rem', borderRadius: '2rem', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase',
                    boxShadow: `0 4px 12px ${getStatusColor(selectedUser.subStatus).text}30`,
                    border: `1px solid ${getStatusColor(selectedUser.subStatus).text}20`
                  }}>
                    {selectedUser.subStatus}
                  </span>
                  {selectedUser.isLocked && (
                    <span style={{ background: '#fee2e2', color: '#ef4444', padding: '0.35rem 0.85rem', borderRadius: '2rem', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '0.3rem', boxShadow: '0 4px 12px rgba(239,68,68,0.2)' }}>
                      <Lock size={12} /> Locked
                    </span>
                  )}
                </div>
              </div>
              <button 
                onClick={closePanel}
                style={{ background: '#f8fafc', border: '1px solid #e2e8f0', width: '38px', height: '38px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', cursor: 'pointer', transition: 'all 0.2s', boxShadow: '0 2px 5px rgba(0,0,0,0.02)' }}
                onMouseEnter={(e) => { e.currentTarget.style.background = '#f1f5f9'; e.currentTarget.style.color = '#0f172a'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = '#f8fafc'; e.currentTarget.style.color = '#64748b'; }}
              >
                <X size={18} strokeWidth={2.5} />
              </button>
            </div>

            <div style={{ padding: '2rem', flex: 1, display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
              
              {/* Contact Info */}
              <div>
                <h4 style={{ fontSize: '0.7rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Mail size={14} /> Contact Information</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', background: '#f8fafc', padding: '1.25rem', borderRadius: '1rem', border: '1px solid #f1f5f9' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#ffffff', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
                      <Mail size={16} />
                    </div>
                    <a href={`mailto:${selectedUser.email}`} style={{ fontSize: '0.95rem', color: 'var(--on-surface)', fontWeight: 600, textDecoration: 'none' }}>{selectedUser.email}</a>
                  </div>
                  {selectedUser.phone && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#ffffff', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
                        <Phone size={16} />
                      </div>
                      <a href={`tel:${selectedUser.phone}`} style={{ fontSize: '0.95rem', color: 'var(--on-surface)', fontWeight: 600, textDecoration: 'none' }}>{selectedUser.phone}</a>
                      <a href={`https://wa.me/${selectedUser.phone.replace(/[^0-9]/g, '')}`} target="_blank" rel="noopener noreferrer" style={{ color: '#25D366', display: 'flex', alignItems: 'center', marginLeft: 'auto', padding: '0.4rem', background: '#dcfce7', borderRadius: '8px' }} title="WhatsApp">
                        <MessageCircle size={18} strokeWidth={2.5} />
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {/* WhatsApp Outreach Templates */}
              <WhatsAppOutreachSection user={selectedUser} waPhone={waPhone} />

              {/* Clinic Data */}
              <div>
                <h4 style={{ fontSize: '0.7rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Building size={14} /> Clinic Workspace</h4>
                <div style={{ background: 'linear-gradient(145deg, #ffffff, #f8fafc)', border: '1px solid #f1f5f9', borderRadius: '1.25rem', padding: '1.5rem', boxShadow: '0 8px 25px rgba(0,0,0,0.02)' }}>
                  <div style={{ fontWeight: 800, color: 'var(--on-surface)', fontSize: '1.1rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--primary)' }} />
                    {selectedUser.clinicName}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                    <div style={{ background: '#ffffff', padding: '1rem', borderRadius: '1rem', boxShadow: '0 2px 10px rgba(0,0,0,0.02)', border: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <div style={{ fontSize: '1.5rem', fontWeight: 900, color: 'var(--primary)', marginBottom: '0.2rem' }}>{selectedUser.patientCount}</div>
                      <div style={{ fontSize: '0.65rem', color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Patients</div>
                    </div>
                    <div style={{ background: '#ffffff', padding: '1rem', borderRadius: '1rem', boxShadow: '0 2px 10px rgba(0,0,0,0.02)', border: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#0ea5e9', marginBottom: '0.2rem' }}>{selectedUser.appointmentCount}</div>
                      <div style={{ fontSize: '0.65rem', color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Appts</div>
                    </div>
                    <div style={{ background: '#ffffff', padding: '1rem', borderRadius: '1rem', boxShadow: '0 2px 10px rgba(0,0,0,0.02)', border: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#10b981', marginBottom: '0.2rem' }}>{selectedUser.invoiceCount}</div>
                      <div style={{ fontSize: '0.65rem', color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Invoices</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Subscription Data */}
              <div>
                <h4 style={{ fontSize: '0.7rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Shield size={14} /> Subscription Details</h4>
                <div style={{ display: 'flex', flexDirection: 'column', background: 'linear-gradient(145deg, #1e293b, #0f172a)', borderRadius: '1.25rem', padding: '1.5rem', boxShadow: '0 10px 30px rgba(15,23,42,0.15)', color: '#ffffff', position: 'relative', overflow: 'hidden' }}>
                  
                  {/* Decorative background element */}
                  <div style={{ position: 'absolute', top: '-20px', right: '-20px', opacity: 0.1, transform: 'rotate(15deg)' }}>
                    <Shield size={120} />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', position: 'relative', zIndex: 1 }}>
                    <div>
                      <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.2rem' }}>Current Plan</div>
                      <div style={{ fontSize: '1.25rem', fontWeight: 800 }}>{selectedUser.subPlan || 'Free Trial'}</div>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.1)', padding: '0.5rem 1rem', borderRadius: '2rem', fontSize: '0.75rem', fontWeight: 700, backdropFilter: 'blur(10px)' }}>
                      {selectedUser.subscriptionPlanCycle || 'Trial'}
                    </div>
                  </div>
                  
                  <div style={{ height: '1px', background: 'rgba(255,255,255,0.1)', margin: '0 0 1.25rem 0' }} />
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative', zIndex: 1 }}>
                    <div style={{ fontSize: '0.85rem', color: '#cbd5e1', fontWeight: 600 }}>Valid Until</div>
                    <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#38bdf8' }}>{formatDate(selectedUser.subEndDate)}</div>
                  </div>
                </div>
              </div>

              {/* Pending Payment Alert */}
              {selectedUser.subStatus === 'pending' && selectedUser.paymentDetailsSubmitted && (
                <div style={{ padding: '1.25rem', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '1.25rem', boxShadow: '0 8px 25px rgba(22,163,74,0.05)' }}>
                  <div style={{ color: '#166534', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', fontSize: '0.95rem' }}>
                    <Zap size={18} fill="currentColor" /> Payment Needs Approval
                  </div>
                  <div style={{ color: '#14532d', fontSize: '0.85rem', lineHeight: '1.6', marginBottom: '1.25rem', fontWeight: 500, background: '#ffffff', padding: '1rem', borderRadius: '0.75rem', border: '1px solid #dcfce7' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                      <span style={{ color: '#166534', opacity: 0.8 }}>Amount:</span> <b>₹{selectedUser.submittedPaymentAmount}</b>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                      <span style={{ color: '#166534', opacity: 0.8 }}>Method:</span> <b>{selectedUser.submittedPaymentMethod?.toUpperCase()}</b>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                      <span style={{ color: '#166534', opacity: 0.8 }}>Ref / UTR:</span> <b>{selectedUser.submittedUpiRef}</b>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#166534', opacity: 0.8 }}>Date:</span> <b>{selectedUser.submittedPaymentDate}</b>
                    </div>
                    {selectedUser.submittedPromoCode && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.25rem' }}>
                        <span style={{ color: '#166534', opacity: 0.8 }}>Promo:</span> <b style={{ color: '#0ea5e9' }}>{selectedUser.submittedPromoCode}</b>
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => { handleApprovePayment(selectedUser); closePanel(); }}
                    style={{ width: '100%', background: 'linear-gradient(135deg, #10b981, #059669)', color: '#fff', border: 'none', padding: '1rem', borderRadius: '1rem', fontSize: '0.9rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', transition: 'all 0.2s', boxShadow: '0 4px 15px rgba(16, 185, 129, 0.3)' }}
                    onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 6px 20px rgba(16, 185, 129, 0.4)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 4px 15px rgba(16, 185, 129, 0.3)'; }}
                  >
                    <CheckCircle size={18} fill="currentColor" /> Approve Payment & Activate
                  </button>
                </div>
              )}

              {/* Quick Actions */}
              <div style={{ marginTop: 'auto', paddingTop: '1rem', paddingBottom: '1rem' }}>
                <h4 style={{ fontSize: '0.7rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Zap size={14} /> Quick Actions</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  
                  <button
                    onClick={() => { openAssignModal(selectedUser); closePanel(); }}
                    style={{ background: 'linear-gradient(135deg, var(--primary), #0284c7)', color: '#ffffff', border: 'none', padding: '1rem', borderRadius: '1rem', fontSize: '0.9rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', transition: 'all 0.2s', boxShadow: '0 4px 15px rgba(14,165,233,0.3)' }}
                    onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 6px 20px rgba(14,165,233,0.4)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 4px 15px rgba(14,165,233,0.3)'; }}
                  >
                    <Zap size={16} fill="currentColor" /> Assign / Renew Plan Manually
                  </button>

                  {(selectedUser.subStatus === 'pending' || selectedUser.subStatus === 'trial') && !selectedUser.subscriptionPlanName && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                      <button
                        onClick={() => { handleApproveTrial(selectedUser.clinicId, 7); closePanel(); }}
                        style={{ background: '#fffbeb', color: '#d97706', border: '1px solid #fef3c7', padding: '1rem', borderRadius: '1rem', fontSize: '0.85rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', transition: 'all 0.2s' }}
                        onMouseEnter={(e) => { e.currentTarget.style.background = '#fef3c7'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = '#fffbeb'; e.currentTarget.style.transform = 'translateY(0)'; }}
                      >
                        <CheckCircle size={16} /> 7d Trial
                      </button>
                      <button
                        onClick={() => { handleApproveTrial(selectedUser.clinicId, 30); closePanel(); }}
                        style={{ background: '#fffbeb', color: '#d97706', border: '1px solid #fef3c7', padding: '1rem', borderRadius: '1rem', fontSize: '0.85rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', transition: 'all 0.2s' }}
                        onMouseEnter={(e) => { e.currentTarget.style.background = '#fef3c7'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = '#fffbeb'; e.currentTarget.style.transform = 'translateY(0)'; }}
                      >
                        <CheckCircle size={16} /> 30d Trial
                      </button>
                    </div>
                  )}

                  {(selectedUser.subStatus === 'active' || selectedUser.subStatus === 'trial' || selectedUser.subStatus === 'manual') && (
                    <button
                      onClick={() => { handleDeactivatePlan(selectedUser.clinicId); closePanel(); }}
                      style={{ background: '#f8fafc', color: '#475569', border: '1px solid #e2e8f0', padding: '1rem', borderRadius: '1rem', fontSize: '0.9rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', transition: 'all 0.2s' }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = '#f1f5f9'; e.currentTarget.style.color = '#0f172a'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = '#f8fafc'; e.currentTarget.style.color = '#475569'; }}
                    >
                      <X size={16} /> Deactivate Current Plan
                    </button>
                  )}

                  <button 
                    style={{ background: selectedUser.isLocked ? '#ecfdf5' : '#fff1f2', color: selectedUser.isLocked ? '#10b981' : '#e11d48', border: 'none', padding: '1rem', borderRadius: '1rem', fontSize: '0.9rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', transition: 'all 0.2s' }}
                    onClick={() => { handleToggleUserLock(selectedUser.userId, selectedUser.isLocked); closePanel(); }}
                    onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = selectedUser.isLocked ? '0 4px 15px rgba(16,185,129,0.2)' : '0 4px 15px rgba(225,29,72,0.2)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'none'; }}
                  >
                    {selectedUser.isLocked ? <><Unlock size={16} /> Unlock Account Access</> : <><Lock size={16} /> Lock Account Access</>}
                  </button>

                  <div style={{ height: '1px', background: '#f1f5f9', margin: '0.5rem 0' }} />

                  <button 
                    style={{ background: '#ffffff', color: '#ef4444', border: '1px solid #fee2e2', padding: '1rem', borderRadius: '1rem', fontSize: '0.85rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', transition: 'all 0.2s' }}
                    onClick={() => { handleDeleteUserClinic(selectedUser.userId, selectedUser.clinicId); closePanel(); }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = '#fef2f2'; e.currentTarget.style.borderColor = '#fca5a5'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = '#ffffff'; e.currentTarget.style.borderColor = '#fee2e2'; }}
                  >
                    <Trash2 size={16} /> Delete User & Clinic Data
                  </button>
                </div>
              </div>
            </div>

          </>
        )}
      </div>
    </>
  );
}
