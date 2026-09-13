'use client';

import React, { useState, useMemo } from 'react';
import { usePatientsStore, useAppointmentsStore, useFollowUpsStore, useClinicStore } from '@/store';
import {
  Bell, CheckCircle, XCircle, MessageCircle, Clock, AlertTriangle,
  CalendarCheck, Stethoscope, Phone, Plus, X, Edit2, Trash2,
  Send, Filter, FileText, RefreshCw, Eye, Zap, History
} from 'lucide-react';
import { orderBy } from 'firebase/firestore';
import { FollowUp, FollowUpTemplate, FollowUpType, FollowUpStatus } from '@/types';
import { useClinicCollection } from '@/hooks/useClinicCollection';

type TabFilter = 'all' | FollowUpType;
type StatusFilter = 'all' | FollowUpStatus;

export default function FollowUpsPage() {
  const patients = usePatientsStore((s) => s.patients);
  const appointments = useAppointmentsStore((s) => s.appointments);
  const followUpTemplates = useFollowUpsStore((s) => s.followUpTemplates);
  const updateFollowUp = useFollowUpsStore((s) => s.updateFollowUp);
  const deleteFollowUp = useFollowUpsStore((s) => s.deleteFollowUp);
  const addFollowUpTemplate = useFollowUpsStore((s) => s.addFollowUpTemplate);
  const updateFollowUpTemplate = useFollowUpsStore((s) => s.updateFollowUpTemplate);
  const deleteFollowUpTemplate = useFollowUpsStore((s) => s.deleteFollowUpTemplate);
  const activeClinicId = useClinicStore((s) => s.activeClinicId);
  const activeClinic = useClinicStore((s) => s.activeClinic);
  const generateFollowUpsForAppointment = useAppointmentsStore((s) => s.generateFollowUpsForAppointment);

  // Load ALL follow-ups (not just pending) for the full management view
  const { data: followUps } = useClinicCollection<FollowUp>({
    clinicId: activeClinicId,
    collectionName: 'followUps',
    constraints: [orderBy('dueDate', 'desc')],
    pageSize: 200,
  });

  const [activeTab, setActiveTab] = useState<TabFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedTemplate, setSelectedTemplate] = useState<Record<string, string>>({});

  // Template modal state
  const [templateModal, setTemplateModal] = useState<'list' | 'add' | 'edit' | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<Partial<FollowUpTemplate>>({});

  // Preview modal
  const [previewFollowUp, setPreviewFollowUp] = useState<FollowUp | null>(null);

  // History modal
  const [patientHistoryModalId, setPatientHistoryModalId] = useState<string | null>(null);

  const today = new Date().toISOString().split('T')[0];

  // Filter follow-ups
  const filtered = useMemo(() => {
    let list = [...followUps];
    if (activeTab !== 'all') list = list.filter(f => f.type === activeTab);
    if (statusFilter !== 'all') list = list.filter(f => f.status === statusFilter);
    // Sort: overdue first, then by due date
    list.sort((a, b) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (a.status !== 'pending' && b.status === 'pending') return 1;
      return a.dueDate.localeCompare(b.dueDate);
    });
    return list;
  }, [followUps, activeTab, statusFilter]);

  // Stats
  const stats = useMemo(() => {
    const dueToday = followUps.filter(f => f.dueDate <= today && f.status === 'pending').length;
    const pending = followUps.filter(f => f.status === 'pending').length;
    const sent = followUps.filter(f => f.status === 'sent').length;
    const overdue = followUps.filter(f => f.dueDate < today && f.status === 'pending').length;
    return { dueToday, pending, sent, overdue };
  }, [followUps, today]);

  // Get patient info
  const getPatient = (id: string) => patients.find(p => p.id === id);
  const getAppointment = (id: string) => appointments.find(a => a.id === id);

  // Type labels & colors
  const typeConfig: Record<FollowUpType, { label: string; color: string; bg: string; icon: React.ElementType }> = {
    post_treatment: { label: 'Post Treatment', color: '#e11d48', bg: '#fff1f2', icon: Stethoscope },
    routine_checkup: { label: 'Routine Checkup', color: '#d97706', bg: '#fef9c3', icon: CalendarCheck },
    missed_appointment: { label: 'Missed Appointment', color: '#2563eb', bg: '#eff6ff', icon: Phone },
  };

  const statusConfig: Record<FollowUpStatus, { label: string; color: string; bg: string }> = {
    pending: { label: 'Pending', color: '#d97706', bg: '#fef3c7' },
    sent: { label: 'Sent', color: '#059669', bg: '#d1fae5' },
    dismissed: { label: 'Dismissed', color: '#6b7280', bg: '#f3f4f6' },
  };

  // Helper: compute human-readable time interval between two dates
  const computeTimeSinceVisit = (fromDateStr: string, toDateStr: string): string => {
    const from = new Date(fromDateStr + 'T00:00:00');
    const to = new Date(toDateStr + 'T00:00:00');
    const diffMs = to.getTime() - from.getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays <= 0) return 'today';
    if (diffDays === 1) return '1 day';
    if (diffDays < 7) return `${diffDays} days`;
    if (diffDays < 14) return '1 week';
    if (diffDays < 30) return `${Math.round(diffDays / 7)} weeks`;
    if (diffDays < 60) return '1 month';
    if (diffDays < 365) return `${Math.round(diffDays / 30)} months`;
    if (diffDays < 730) return '1 year';
    return `${Math.round(diffDays / 365)} years`;
  };

  // Helper: auto-match templates with treatment type or type defaults
  const getBestTemplateId = (fu: FollowUp) => {
    // 1. Try exact treatmentType match first (case-insensitive)
    if (fu.treatmentType) {
      const match = followUpTemplates.find(
        t => t.type === fu.type && 
        t.treatmentType?.toLowerCase().trim() === fu.treatmentType?.toLowerCase().trim()
      );
      if (match) return match.id;
    }
    // 2. Try partial match
    if (fu.treatmentType) {
      const fuTreatment = fu.treatmentType.toLowerCase();
      const match = followUpTemplates.find(
        t => t.type === fu.type && 
        t.treatmentType &&
        (fuTreatment.includes(t.treatmentType.toLowerCase()) ||
         t.treatmentType.toLowerCase().includes(fuTreatment))
      );
      if (match) return match.id;
    }
    // 3. Fallback to default template of that type
    const defaultMatch = followUpTemplates.find(t => t.type === fu.type && t.isDefault);
    if (defaultMatch) return defaultMatch.id;

    // 4. Fallback to first available template of that type
    const typeMatch = followUpTemplates.find(t => t.type === fu.type);
    return typeMatch?.id || '';
  };

  // Build WhatsApp message from template
  const buildMessage = (followUp: FollowUp, templateId?: string) => {
    const patient = getPatient(followUp.patientId);
    const appt = getAppointment(followUp.appointmentId);
    const finalTemplateId = templateId || selectedTemplate[followUp.id] || getBestTemplateId(followUp);
    const template = followUpTemplates.find(t => t.id === finalTemplateId);

    if (!template || !patient) return '';

    const clinicName = activeClinic?.name || 'Our Clinic';
    const timeSinceVisit = appt?.date
      ? computeTimeSinceVisit(appt.date, followUp.dueDate)
      : '';

    const msg = template.message
      .replace(/\{\{patientName\}\}/g, patient.name)
      .replace(/\{\{clinicName\}\}/g, clinicName)
      .replace(/\{\{treatmentType\}\}/g, followUp.treatmentType || appt?.treatmentType || 'your treatment')
      .replace(/\{\{appointmentDate\}\}/g, appt?.date ? new Date(appt.date).toLocaleDateString('en-IN', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : '')
      .replace(/\{\{followUpDate\}\}/g, new Date(followUp.dueDate).toLocaleDateString('en-IN', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }))
      .replace(/\{\{timeSinceVisit\}\}/g, timeSinceVisit);

    return msg;
  };

  // Send WhatsApp
  const sendWhatsApp = (followUp: FollowUp) => {
    const patient = getPatient(followUp.patientId);
    if (!patient?.phone) {
      alert('This patient has no phone number on file.');
      return;
    }

    const finalTemplateId = selectedTemplate[followUp.id] || getBestTemplateId(followUp);
    if (!finalTemplateId) {
      alert('No template found. Please create a template first.');
      return;
    }

    const message = buildMessage(followUp, finalTemplateId);
    const cleanPhone = patient.phone.replace(/[^0-9+]/g, '');
    const whatsappPhone = cleanPhone.startsWith('+') ? cleanPhone.slice(1) : (cleanPhone.startsWith('91') ? cleanPhone : '91' + cleanPhone);
    window.open(`https://wa.me/${whatsappPhone}?text=${encodeURIComponent(message)}`, '_blank');

    // Mark as sent
    updateFollowUp(followUp.id, { status: 'sent', sentAt: new Date().toISOString(), templateId: finalTemplateId });
  };

  // Send SMS
  const sendSMS = (followUp: FollowUp) => {
    const patient = getPatient(followUp.patientId);
    if (!patient?.phone) {
      alert('This patient has no phone number on file.');
      return;
    }

    const finalTemplateId = selectedTemplate[followUp.id] || getBestTemplateId(followUp);
    if (!finalTemplateId) {
      alert('No template found. Please create a template first.');
      return;
    }

    const message = buildMessage(followUp, finalTemplateId);
    const cleanPhone = patient.phone.replace(/[^0-9+]/g, '');
    
    // Check if user is on mobile for proper SMS URL separator
    const isMobile = typeof window !== 'undefined' && /Android|iPhone/i.test(window.navigator.userAgent);
    const separator = isMobile ? '&' : '?';
    
    window.open(`sms:${cleanPhone}${separator}body=${encodeURIComponent(message)}`, '_blank');

    // Mark as sent
    updateFollowUp(followUp.id, { status: 'sent', sentAt: new Date().toISOString(), templateId: finalTemplateId });
  };

  // Mark sent / dismiss
  const markSent = (id: string) => updateFollowUp(id, { status: 'sent', sentAt: new Date().toISOString() });
  const dismiss = (id: string) => updateFollowUp(id, { status: 'dismissed', dismissedAt: new Date().toISOString() });

  // Generate follow-ups for all recent completed/cancelled appointments
  const generateAll = () => {
    const relevantAppts = appointments.filter(a => a.status === 'Completed' || a.status === 'Cancelled');
    if (relevantAppts.length === 0) {
      alert('No completed or cancelled appointments to generate follow-ups for.');
      return;
    }
    relevantAppts.forEach(a => generateFollowUpsForAppointment(a));
  };

  // Template CRUD
  const openAddTemplate = () => {
    setEditingTemplate({ type: 'post_treatment', message: '', name: '', isDefault: false });
    setTemplateModal('add');
  };
  const openEditTemplate = (t: FollowUpTemplate) => {
    setEditingTemplate({ ...t });
    setTemplateModal('edit');
  };
  const saveTemplate = () => {
    if (!editingTemplate.name || !editingTemplate.message) return;
    if (templateModal === 'add') {
      addFollowUpTemplate({
        ...(editingTemplate as FollowUpTemplate),
        id: '',
        createdAt: new Date().toISOString(),
      });
    } else if (templateModal === 'edit' && editingTemplate.id) {
      updateFollowUpTemplate(editingTemplate.id, editingTemplate);
    }
    setTemplateModal('list');
    setEditingTemplate({});
  };

  // Preview message modal
  const previewMessage = (followUp: FollowUp) => {
    const templateId = selectedTemplate[followUp.id] || getBestTemplateId(followUp);
    if (!templateId) {
      alert('No template found. Please create a template first.');
      return;
    }
    setPreviewFollowUp(followUp);
  };

  // Insert placeholder into template message
  const insertPlaceholder = (placeholder: string) => {
    setEditingTemplate(prev => ({
      ...prev,
      message: (prev.message || '') + placeholder,
    }));
  };

  const tabs: { key: TabFilter; label: string; icon: React.ElementType }[] = [
    { key: 'all', label: 'All', icon: Filter },
    { key: 'post_treatment', label: 'Post Treatment', icon: Stethoscope },
    { key: 'routine_checkup', label: 'Routine Checkup', icon: CalendarCheck },
    { key: 'missed_appointment', label: 'Missed', icon: Phone },
  ];

  return (
    <div className="animate-fade-in">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Follow-ups</h1>
          <p className="page-subtitle">{followUps.length} total follow-ups</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="btn" style={{ background: 'white', border: '1px solid rgba(0,0,0,0.06)' }} onClick={() => setTemplateModal('list')}>
            <FileText size={17} /> Templates
          </button>
          <button className="btn" style={{ background: 'white', border: '1px solid rgba(0,0,0,0.06)' }} onClick={generateAll}>
            <RefreshCw size={17} /> Generate
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-4 gap-6 mb-12">
        {[
          { title: 'Due Today', value: stats.dueToday, icon: Bell, accent: '#0ea5e9' },
          { title: 'Pending', value: stats.pending, icon: Clock, accent: '#d97706' },
          { title: 'Sent', value: stats.sent, icon: CheckCircle, accent: '#059669' },
          { title: 'Overdue', value: stats.overdue, icon: AlertTriangle, accent: '#e11d48' },
        ].map((stat, i) => (
          <div key={i} className="stat-card">
            <div className="stat-icon" style={{ background: stat.accent }}>
              <stat.icon size={24} strokeWidth={2.5} color="white" />
            </div>
            <div className="stat-content">
              <p className="stat-label">{stat.title}</p>
              <h3 className="stat-value">{stat.value}</h3>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs & Status Filter */}
      <div className="followup-controls">
        <div className="followup-tabs">
          {tabs.map(tab => (
            <button
              key={tab.key}
              className={`followup-tab ${activeTab === tab.key ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              <tab.icon size={15} />
              {tab.label}
            </button>
          ))}
        </div>
        <div className="followup-status-filter">
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as StatusFilter)}
            className="followup-status-select"
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="sent">Sent</option>
            <option value="dismissed">Dismissed</option>
          </select>
        </div>
      </div>

      {/* Follow-up List */}
      <div className="followup-list">
        {filtered.length === 0 ? (
          <div className="followup-empty card" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
            <Bell size={64} strokeWidth={1} style={{ color: 'var(--primary)', opacity: 0.2, marginBottom: '1.5rem' }} />
            <h3 style={{ marginBottom: '0.5rem' }}>All Caught Up!</h3>
            <p style={{ color: 'var(--on-surface-variant)', marginBottom: '2rem' }}>No follow-ups match your current filters.</p>
            <button className="btn btn-primary" onClick={generateAll}>
              <RefreshCw size={16} /> Generate Follow-ups
            </button>
          </div>
        ) : (
          filtered.map(fu => {
            const patient = getPatient(fu.patientId);
            const tc = typeConfig[fu.type];
            const sc = statusConfig[fu.status];
            const isOverdue = fu.dueDate < today && fu.status === 'pending';
            const TypeIcon = tc.icon;

            return (
              <div key={fu.id} className={`followup-card ${isOverdue ? 'followup-card-overdue' : ''}`}>
                <div className="followup-card-left">
                  <div className="followup-patient-header">
                    <div className="followup-type-badge" style={{ background: tc.bg, color: tc.color }}>
                      <TypeIcon size={14} />
                      {tc.label}
                    </div>
                    <div className="followup-patient-name">{patient?.name || 'Unknown Patient'}</div>
                    
                    {fu.notes && (
                      <div style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        color: 'var(--primary)',
                        padding: '0.25rem 0.6rem',
                        background: 'var(--info-bg)',
                        borderRadius: '0.5rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.3rem',
                      }}>
                        <Zap size={10} fill="currentColor" /> {fu.notes}
                      </div>
                    )}
                  </div>

                  <div className="followup-meta">
                    <div className="followup-meta-item">
                      <Phone size={14} /> {patient?.phone || 'No phone'}
                    </div>
                    {fu.treatmentType && (
                      <div className="followup-meta-item">
                        <Stethoscope size={14} /> {fu.treatmentType}
                      </div>
                    )}
                    <div className={`followup-meta-item followup-due ${isOverdue ? 'overdue' : ''}`}>
                      <Clock size={14} />
                      {fu.status === 'pending' ? (
                        <input
                          type="date"
                          className="followup-date-input"
                          value={fu.dueDate}
                          onChange={e => {
                            if (e.target.value) {
                              updateFollowUp(fu.id, { dueDate: e.target.value });
                            }
                          }}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            fontWeight: 700,
                            fontSize: '0.82rem',
                            color: isOverdue ? '#e11d48' : 'inherit',
                            cursor: 'pointer',
                            padding: '0.15rem 0.3rem',
                            borderRadius: '0.4rem',
                            outline: 'none',
                          }}
                          onFocus={e => { e.target.style.background = 'var(--surface-container-low)'; e.target.style.boxShadow = '0 0 0 2px var(--primary-container)'; }}
                          onBlur={e => { e.target.style.background = 'transparent'; e.target.style.boxShadow = 'none'; }}
                        />
                      ) : (
                        <span>{new Date(fu.dueDate + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                      )}
                      {isOverdue && <span className="overdue-badge">OVERDUE</span>}
                    </div>
                  </div>
                </div>

                <div className="followup-card-right">
                  {fu.status === 'pending' && (
                    <>
                      <select
                        className="followup-template-select"
                        value={selectedTemplate[fu.id] || getBestTemplateId(fu)}
                        onChange={e => setSelectedTemplate(prev => ({ ...prev, [fu.id]: e.target.value }))}
                      >
                        <option value="">Choose template...</option>
                        {followUpTemplates.filter(t => t.type === fu.type).map(t => (
                          <option key={t.id} value={t.id}>{t.name}</option>
                        ))}
                        <option disabled>───────────</option>
                        {followUpTemplates.filter(t => t.type !== fu.type).map(t => (
                          <option key={t.id} value={t.id}>{t.name} ({typeConfig[t.type]?.label})</option>
                        ))}
                      </select>

                      <button
                        className="followup-action-btn followup-history-btn"
                        onClick={() => setPatientHistoryModalId(fu.patientId)}
                        title="Patient History"
                      >
                        <History size={18} />
                      </button>

                      <button
                        className="followup-action-btn followup-preview-btn"
                        onClick={() => previewMessage(fu)}
                        title="Preview Message"
                      >
                        <Eye size={18} />
                      </button>

                      <button
                        className="followup-action-btn followup-whatsapp-btn"
                        onClick={() => sendWhatsApp(fu)}
                        title="Send via WhatsApp"
                      >
                        <MessageCircle size={18} />
                        <span>WhatsApp</span>
                      </button>

                      <button
                        className="followup-action-btn"
                        onClick={() => sendSMS(fu)}
                        title="Send via SMS"
                        style={{
                          background: 'rgba(var(--primary-rgb, 0, 97, 163), 0.08)',
                          color: 'var(--primary)',
                          borderColor: 'rgba(var(--primary-rgb, 0, 97, 163), 0.15)',
                        }}
                      >
                        <Send size={18} />
                      </button>

                      <button
                        className="followup-action-btn followup-sent-btn"
                        onClick={() => markSent(fu.id)}
                        title="Mark as Sent"
                      >
                        <CheckCircle size={18} />
                      </button>

                      <button
                        className="followup-action-btn followup-dismiss-btn"
                        onClick={() => dismiss(fu.id)}
                        title="Dismiss"
                      >
                        <XCircle size={18} />
                      </button>
                    </>
                  )}

                  {fu.status !== 'pending' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <span className="followup-status-badge" style={{ background: sc.bg, color: sc.color }}>
                        {sc.label}
                      </span>
                      {fu.sentAt && (
                        <span style={{ fontSize: '0.75rem', color: 'var(--on-surface-variant)', fontWeight: 600 }}>
                          {new Date(fu.sentAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                        </span>
                      )}
                      <button
                        className="followup-action-btn followup-history-btn"
                        onClick={() => setPatientHistoryModalId(fu.patientId)}
                        title="Patient History"
                      >
                        <History size={18} />
                      </button>
                      <button
                        className="followup-action-btn"
                        onClick={() => deleteFollowUp(fu.id)}
                        title="Delete"
                        style={{ color: '#ef4444', border: 'none', background: 'transparent' }}
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* ═══ Preview Modal ═══ */}
      {previewFollowUp && (
        <div className="modal-overlay" onClick={() => setPreviewFollowUp(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h2 className="modal-title"><Eye size={20} /> Message Preview</h2>
              <button className="btn btn-icon" onClick={() => setPreviewFollowUp(null)}><X size={20} /></button>
            </div>
            <div className="followup-preview-box">
              <div className="followup-preview-header">
                <MessageCircle size={16} color="#25D366" />
                <span>WhatsApp Message</span>
              </div>
              <div className="followup-preview-body">
                {buildMessage(previewFollowUp, selectedTemplate[previewFollowUp.id] || getBestTemplateId(previewFollowUp))}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem' }}>
              <button className="btn btn-whatsapp" style={{ flex: 1 }} onClick={() => { sendWhatsApp(previewFollowUp); setPreviewFollowUp(null); }}>
                <MessageCircle size={16} /> Send via WhatsApp
              </button>
              <button className="btn" style={{ background: 'rgba(var(--primary-rgb, 0, 97, 163), 0.08)', color: 'var(--primary)', border: '1px solid rgba(var(--primary-rgb, 0, 97, 163), 0.15)', flex: 1 }} onClick={() => { sendSMS(previewFollowUp); setPreviewFollowUp(null); }}>
                <Send size={16} /> Send via SMS
              </button>
              <button className="btn" style={{ background: '#f1f5f9' }} onClick={() => setPreviewFollowUp(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ Patient History Modal ═══ */}
      {patientHistoryModalId && (
        <div className="modal-overlay" onClick={() => setPatientHistoryModalId(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '600px', width: '100%' }}>
            <div className="modal-header">
              <h2 className="modal-title">
                <History size={20} /> Patient Follow-up History
              </h2>
              <button className="btn btn-icon" onClick={() => setPatientHistoryModalId(null)}><X size={20} /></button>
            </div>
            <div className="followup-history-list" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.5rem' }}>
              {(() => {
                const history = followUps
                  .filter(f => f.patientId === patientHistoryModalId && f.status !== 'pending')
                  .sort((a, b) => b.dueDate.localeCompare(a.dueDate));
                const patientName = getPatient(patientHistoryModalId)?.name || 'Unknown Patient';

                if (history.length === 0) {
                  return (
                    <div className="followup-empty" style={{ padding: '3rem 2rem', background: 'var(--surface-container-lowest)', borderRadius: '1rem', textAlign: 'center' }}>
                      <Clock size={40} style={{ color: 'var(--on-surface-variant)', opacity: 0.3, marginBottom: '1rem' }} />
                      <p style={{ color: 'var(--on-surface-variant)', fontWeight: 600 }}>No past follow-ups recorded for {patientName}.</p>
                    </div>
                  );
                }

                return (
                  <>
                    <p style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--on-surface-variant)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Past Follow-ups for {patientName}
                    </p>
                    {history.map(h => {
                      const tc = typeConfig[h.type] || { label: 'Unknown', color: '#000', bg: '#eee' };
                      const sc = statusConfig[h.status] || { label: 'Unknown', color: '#000', bg: '#eee' };
                      return (
                        <div key={h.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.25rem', background: 'var(--surface-container-lowest)', border: '1px solid var(--outline-variant)', borderRadius: '1rem', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
                              <span style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: tc.color, background: tc.bg, padding: '0.2rem 0.6rem', borderRadius: '1rem' }}>
                                {tc.label}
                              </span>
                              <span style={{ fontSize: '0.8rem', color: 'var(--on-surface-variant)', fontWeight: 600 }}>
                                Due: {new Date(h.dueDate + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                              </span>
                            </div>
                            {h.treatmentType && <div style={{ fontSize: '0.85rem', color: 'var(--on-surface)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Stethoscope size={14} color="var(--primary)" /> {h.treatmentType}</div>}
                            {h.notes && <div style={{ fontSize: '0.8rem', color: 'var(--on-surface-variant)', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Zap size={14} color="#d97706" /> {h.notes}</div>}
                          </div>
                          <div>
                            <span style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: sc.color, background: sc.bg, padding: '0.3rem 0.85rem', borderRadius: '1rem' }}>
                              {sc.label}
                            </span>
                            <div style={{ fontSize: '0.7rem', color: 'var(--on-surface-variant)', fontWeight: 600, marginTop: '0.5rem', textAlign: 'right' }}>
                              {h.status === 'sent' && h.sentAt ? new Date(h.sentAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''}
                              {h.status === 'dismissed' && h.dismissedAt ? new Date(h.dismissedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* ═══ Templates Modal ═══ */}
      {templateModal && (
        <div className="modal-overlay" onClick={() => { setTemplateModal(null); setEditingTemplate({}); }}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '640px', width: '100%' }}>
            {templateModal === 'list' && (
              <>
                <div className="modal-header">
                  <h2 className="modal-title"><FileText size={20} /> Message Templates</h2>
                  <button className="btn btn-icon" onClick={() => setTemplateModal(null)}><X size={20} /></button>
                </div>
                <div style={{ marginBottom: '1rem' }}>
                  <button className="btn btn-primary btn-sm" onClick={openAddTemplate}>
                    <Plus size={14} /> New Template
                  </button>
                </div>
                <div className="followup-template-list">
                  {followUpTemplates.length === 0 ? (
                    <div className="followup-empty" style={{ padding: '2rem' }}>
                      <FileText size={32} strokeWidth={1} />
                      <p>No templates yet. Create one to get started!</p>
                    </div>
                  ) : (
                    followUpTemplates.map(t => (
                      <div key={t.id} className="followup-template-item">
                        <div className="followup-template-item-left">
                          <div className="followup-template-name">{t.name}</div>
                          <div className="followup-type-badge" style={{
                            background: typeConfig[t.type]?.bg || '#f3f4f6',
                            color: typeConfig[t.type]?.color || '#6b7280',
                            fontSize: '0.7rem',
                            padding: '0.15rem 0.5rem',
                          }}>
                            {typeConfig[t.type]?.label || t.type}
                          </div>
                          <div className="followup-template-preview">{t.message.slice(0, 100)}...</div>
                        </div>
                        <div style={{ display: 'flex', gap: '0.4rem', flexShrink: 0 }}>
                          <button className="btn btn-icon" style={{ color: 'var(--warning)' }} onClick={() => openEditTemplate(t)}>
                            <Edit2 size={15} />
                          </button>
                          {!t.isDefault && (
                            <button className="btn btn-icon" style={{ color: '#ef4444' }} onClick={() => { if (confirm('Delete this template?')) deleteFollowUpTemplate(t.id); }}>
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}

            {(templateModal === 'add' || templateModal === 'edit') && (
              <>
                <div className="modal-header">
                  <h2 className="modal-title"><FileText size={20} /> {templateModal === 'add' ? 'New' : 'Edit'} Template</h2>
                  <button className="btn btn-icon" onClick={() => setTemplateModal('list')}><X size={20} /></button>
                </div>
                <form onSubmit={e => { e.preventDefault(); saveTemplate(); }}>
                  <div className="form-group">
                    <label className="form-label">Template Name</label>
                    <input
                      className="form-input"
                      placeholder="e.g. Post Extraction Follow-up"
                      value={editingTemplate.name || ''}
                      onChange={e => setEditingTemplate(prev => ({ ...prev, name: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Type</label>
                    <select
                      className="form-select"
                      value={editingTemplate.type || 'post_treatment'}
                      onChange={e => setEditingTemplate(prev => ({ ...prev, type: e.target.value as FollowUpType }))}
                    >
                      <option value="post_treatment">Post Treatment</option>
                      <option value="routine_checkup">Routine Checkup</option>
                      <option value="missed_appointment">Missed Appointment</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Treatment Type (Optional)</label>
                    <input
                      className="form-input"
                      placeholder="e.g. Root Canal, Extraction (leave blank for all)"
                      value={editingTemplate.treatmentType || ''}
                      onChange={e => setEditingTemplate(prev => ({ ...prev, treatmentType: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Message Template</label>
                    <div className="followup-placeholder-bar">
                      {['{{patientName}}', '{{clinicName}}', '{{treatmentType}}', '{{appointmentDate}}', '{{followUpDate}}', '{{timeSinceVisit}}'].map(p => (
                        <button key={p} type="button" className="followup-placeholder-btn" onClick={() => insertPlaceholder(p)}>
                          {p.replace(/\{\{|\}\}/g, '')}
                        </button>
                      ))}
                    </div>
                    <textarea
                      className="form-textarea"
                      rows={5}
                      placeholder="Type your message template here..."
                      value={editingTemplate.message || ''}
                      onChange={e => setEditingTemplate(prev => ({ ...prev, message: e.target.value }))}
                      required
                      style={{ marginTop: '0.5rem' }}
                    />
                  </div>

                  {/* Live Preview */}
                  {editingTemplate.message && (
                    <div className="followup-preview-box" style={{ marginBottom: '1.5rem' }}>
                      <div className="followup-preview-header">
                        <Eye size={14} />
                        <span>Live Preview</span>
                      </div>
                      <div className="followup-preview-body">
                        {(editingTemplate.message || '')
                          .replace(/\{\{patientName\}\}/g, 'Rajesh Kumar')
                          .replace(/\{\{clinicName\}\}/g, activeClinic?.name || 'SmileSync Dental')
                          .replace(/\{\{treatmentType\}\}/g, 'Root Canal')
                          .replace(/\{\{appointmentDate\}\}/g, 'Monday, April 25, 2026')
                          .replace(/\{\{followUpDate\}\}/g, 'Tuesday, May 2, 2026')
                          .replace(/\{\{timeSinceVisit\}\}/g, '1 week')}
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '0.75rem' }}>
                    <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                      {templateModal === 'add' ? 'Create Template' : 'Save Changes'}
                    </button>
                    <button type="button" className="btn" style={{ background: '#f1f5f9' }} onClick={() => setTemplateModal('list')}>
                      Back
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
