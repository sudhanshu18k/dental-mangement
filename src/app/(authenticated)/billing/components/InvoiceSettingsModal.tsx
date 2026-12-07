'use client';

import React, { useState, useEffect } from 'react';
import { useClinicStore, useAuthStore } from '@/store';
import { useUser } from '@clerk/nextjs';
import { db } from '@/lib/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { isSuperAdminEmail } from '@/lib/admin';
import {
  X, Check, AlertCircle, Save, Hash,
  Stethoscope, BadgeCheck, Mail, ShieldCheck
} from 'lucide-react';

interface InvoiceSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function InvoiceSettingsModal({ isOpen, onClose }: InvoiceSettingsModalProps) {
  const { user } = useUser();
  const activeClinicId = useClinicStore((s) => s.activeClinicId);
  const activeClinic = useClinicStore((s) => s.activeClinic);
  const userData = useAuthStore((s) => s.userData);

  const isSuperAdmin =
    isSuperAdminEmail(user?.primaryEmailAddress?.emailAddress) ||
    isSuperAdminEmail(userData?.email);
  const userRole = userData?.clinics?.find((c) => c.clinicId === activeClinicId)?.role;
  const isOwnerOrAdmin =
    userRole === 'owner' ||
    userRole === 'admin' ||
    (Boolean(user?.id) && activeClinic?.ownerId === user?.id) ||
    isSuperAdmin;

  // Practitioner & Tax states
  const [doctorName, setDoctorName] = useState('');
  const [doctorRegNo, setDoctorRegNo] = useState('');
  const [clinicEmail, setClinicEmail] = useState('');
  const [clinicGSTIN, setClinicGSTIN] = useState('');

  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMsg(null);
      setFocusedField(null);
    }
  }, [isOpen]);

  // Load clinic credentials into local state
  useEffect(() => {
    if (activeClinic) {
      const s = activeClinic.invoiceSettings;
      setDoctorName(s?.doctorName || activeClinic.doctorName || '');
      setDoctorRegNo(s?.doctorRegNo || activeClinic.doctorRegNo || '');
      setClinicEmail(s?.clinicEmail || activeClinic.email || '');
      setClinicGSTIN(s?.gstin || activeClinic.gstin || '');
    }
  }, [activeClinic]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClinicId) return;
    if (!isOwnerOrAdmin) {
      setMsg({ type: 'error', text: 'Only clinic owners or administrators can modify these settings.' });
      return;
    }

    const trimmedEmail = clinicEmail.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setMsg({ type: 'error', text: 'Please enter a valid clinic email address.' });
      return;
    }

    setSaving(true);
    setMsg(null);

    try {
      const payload = {
        doctorName: doctorName.trim() || null,
        doctorRegNo: doctorRegNo.trim() || null,
        clinicEmail: trimmedEmail || null,
        gstin: clinicGSTIN.trim() || null,
      };

      await updateDoc(doc(db, 'clinics', activeClinicId), {
        'invoiceSettings.doctorName': payload.doctorName,
        'invoiceSettings.doctorRegNo': payload.doctorRegNo,
        'invoiceSettings.clinicEmail': payload.clinicEmail,
        'invoiceSettings.gstin': payload.gstin,
        doctorName: payload.doctorName,
        doctorRegNo: payload.doctorRegNo,
        email: payload.clinicEmail,
        gstin: payload.gstin,
      });

      setMsg({ type: 'success', text: 'Doctor & Tax info saved!' });
      setTimeout(() => {
        setMsg(null);
        onClose();
      }, 800);
    } catch (err) {
      console.error('Failed to update doctor & tax settings:', err);
      setMsg({ type: 'error', text: 'Failed to save settings. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  const getFieldWrapperStyle = (fieldKey: string): React.CSSProperties => {
    const isFocused = focusedField === fieldKey;
    return {
      display: 'flex',
      alignItems: 'center',
      gap: '0.6rem',
      height: '44px',
      padding: '0 0.85rem',
      borderRadius: '12px',
      border: isFocused
        ? '1.5px solid var(--primary, #4f46e5)'
        : '1.5px solid #cbd5e1',
      background: isOwnerOrAdmin ? '#ffffff' : '#f8fafc',
      boxShadow: isFocused
        ? '0 0 0 3px rgba(var(--primary-rgb, 79, 70, 229), 0.14)'
        : '0 1px 2px rgba(15, 23, 42, 0.03)',
      transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
    };
  };

  const innerInputStyle: React.CSSProperties = {
    flex: 1,
    width: '100%',
    minWidth: 0,
    height: '100%',
    border: 'none',
    outline: 'none',
    background: 'transparent',
    fontSize: '0.88rem',
    fontWeight: 600,
    color: '#0f172a',
    padding: 0,
    margin: 0,
    fontFamily: 'inherit',
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '0.72rem',
    fontWeight: 800,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    color: '#475569',
    marginBottom: '0.4rem',
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.5)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        zIndex: 1100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.25rem',
        animation: 'modalFadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#ffffff',
          color: '#0f172a',
          width: '100%',
          maxWidth: '560px',
          borderRadius: '24px',
          boxShadow: '0 25px 70px -15px rgba(15, 23, 42, 0.28), 0 0 0 1px rgba(226, 232, 240, 0.9)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '1.35rem 1.5rem 1.15rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #f1f5f9',
            background: '#ffffff',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '14px',
                background: 'rgba(var(--primary-rgb, 79, 70, 229), 0.12)',
                color: 'var(--primary, #4f46e5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Stethoscope size={21} strokeWidth={2.3} />
            </div>
            <div>
              <h3
                style={{
                  margin: 0,
                  fontSize: '1.18rem',
                  fontWeight: 900,
                  color: '#0f172a',
                  letterSpacing: '-0.025em',
                }}
              >
                Doctor &amp; Tax Info
              </h3>
              <p style={{ margin: '0.15rem 0 0', fontSize: '0.8rem', color: '#64748b', fontWeight: 500 }}>
                Practitioner credentials &amp; GSTIN printed on invoice headers &amp; receipts.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '10px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#64748b',
            }}
          >
            <X size={16} strokeWidth={2.5} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} style={{ padding: '1.4rem 1.5rem', background: '#fcfcfd' }}>
          {/* Live Credential Preview Card */}
          <div
            style={{
              background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
              borderRadius: '16px',
              padding: '1rem 1.2rem',
              marginBottom: '1.25rem',
              color: '#ffffff',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '1rem',
              flexWrap: 'wrap',
              boxShadow: '0 8px 22px -6px rgba(15, 23, 42, 0.35)',
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.66rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#38bdf8' }}>
                INVOICE HEADER PREVIEW
              </div>
              <div style={{ fontSize: '1rem', fontWeight: 800, marginTop: '0.2rem', color: '#ffffff' }}>
                {doctorName.trim() || 'Dr. Practitioner Name'}
              </div>
              <div style={{ fontSize: '0.76rem', color: '#cbd5e1', marginTop: '0.15rem' }}>
                {doctorRegNo.trim() ? `Reg: ${doctorRegNo.trim()}` : 'Council Reg. No. not set'}
                {clinicEmail.trim() ? `  •  ${clinicEmail.trim()}` : ''}
              </div>
            </div>

            {clinicGSTIN.trim() && (
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  background: 'rgba(255, 255, 255, 0.12)',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  color: '#f8fafc',
                  padding: '0.3rem 0.65rem',
                  borderRadius: '8px',
                  letterSpacing: '0.03em',
                }}
              >
                GSTIN: {clinicGSTIN.trim()}
              </span>
            )}
          </div>

          {/* 2x2 Input Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.9rem', marginBottom: '0.9rem' }}>
            <div>
              <label style={labelStyle}>Doctor / Practitioner Name</label>
              <div style={getFieldWrapperStyle('doctorName')}>
                <Stethoscope size={16} style={{ color: 'var(--primary, #4f46e5)', flexShrink: 0 }} />
                <input
                  type="text"
                  value={doctorName}
                  disabled={!isOwnerOrAdmin}
                  onFocus={() => setFocusedField('doctorName')}
                  onBlur={() => setFocusedField(null)}
                  onChange={(e) => setDoctorName(e.target.value)}
                  placeholder="Dr. Jitesh Sharma, BDS"
                  style={innerInputStyle}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>Council Reg No</label>
              <div style={getFieldWrapperStyle('doctorRegNo')}>
                <BadgeCheck size={16} color="#10b981" style={{ flexShrink: 0 }} />
                <input
                  type="text"
                  value={doctorRegNo}
                  disabled={!isOwnerOrAdmin}
                  onFocus={() => setFocusedField('doctorRegNo')}
                  onBlur={() => setFocusedField(null)}
                  onChange={(e) => setDoctorRegNo(e.target.value)}
                  placeholder="e.g. DCI-A-12345"
                  style={innerInputStyle}
                />
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.9rem', marginBottom: '1.1rem' }}>
            <div>
              <label style={labelStyle}>Clinic Email</label>
              <div style={getFieldWrapperStyle('clinicEmail')}>
                <Mail size={16} color="#6366f1" style={{ flexShrink: 0 }} />
                <input
                  type="text"
                  inputMode="email"
                  autoComplete="off"
                  data-lpignore="true"
                  value={clinicEmail}
                  disabled={!isOwnerOrAdmin}
                  onFocus={() => setFocusedField('clinicEmail')}
                  onBlur={() => setFocusedField(null)}
                  onChange={(e) => setClinicEmail(e.target.value)}
                  placeholder="clinic@example.com"
                  style={innerInputStyle}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>GSTIN / Tax ID</label>
              <div style={getFieldWrapperStyle('clinicGSTIN')}>
                <Hash size={16} color="#f59e0b" style={{ flexShrink: 0 }} />
                <input
                  type="text"
                  value={clinicGSTIN}
                  disabled={!isOwnerOrAdmin}
                  onFocus={() => setFocusedField('clinicGSTIN')}
                  onBlur={() => setFocusedField(null)}
                  onChange={(e) => setClinicGSTIN(e.target.value.toUpperCase())}
                  placeholder="07AAAAA0000A1Z5"
                  style={innerInputStyle}
                />
              </div>
            </div>
          </div>

          {/* Info Notice */}
          <div
            style={{
              padding: '0.75rem 0.95rem',
              borderRadius: '12px',
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              marginBottom: '1.15rem',
              fontSize: '0.76rem',
              color: '#475569',
              lineHeight: 1.4,
            }}
          >
            <div
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '8px',
                background: 'rgba(var(--primary-rgb, 79, 70, 229), 0.1)',
                color: 'var(--primary, #4f46e5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <ShieldCheck size={15} />
            </div>
            <span>
              Saved credentials automatically appear on all exported PDF invoices and digital receipts.
            </span>
          </div>

          {!isOwnerOrAdmin && (
            <div
              style={{
                padding: '0.65rem 0.9rem',
                borderRadius: '10px',
                background: '#fffbeb',
                border: '1px solid #fde68a',
                color: '#92400e',
                fontSize: '0.78rem',
                fontWeight: 600,
                marginBottom: '1rem',
              }}
            >
              Only the clinic owner or an admin can edit these credentials.
            </div>
          )}

          {/* Feedback message */}
          {msg && (
            <div
              style={{
                padding: '0.7rem 0.95rem',
                borderRadius: '11px',
                background: msg.type === 'success' ? '#f0fdf4' : '#fef2f2',
                border: `1px solid ${msg.type === 'success' ? '#86efac' : '#fecaca'}`,
                color: msg.type === 'success' ? '#166534' : '#991b1b',
                fontSize: '0.8rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                marginBottom: '1rem',
              }}
            >
              {msg.type === 'success' ? <Check size={15} /> : <AlertCircle size={15} />}
              <span>{msg.text}</span>
            </div>
          )}

          {/* Footer Action Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.65rem', paddingTop: '0.25rem' }}>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
              style={{ padding: '0.62rem 1.2rem', borderRadius: '12px', fontSize: '0.85rem' }}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving || !isOwnerOrAdmin}
              className="btn btn-primary"
              style={{
                padding: '0.62rem 1.4rem',
                borderRadius: '12px',
                fontSize: '0.85rem',
                fontWeight: 800,
                opacity: saving || !isOwnerOrAdmin ? 0.65 : 1,
                cursor: isOwnerOrAdmin ? 'pointer' : 'not-allowed',
              }}
            >
              <Save size={15} />
              <span>{saving ? 'Saving...' : 'Save Info'}</span>
            </button>
          </div>
        </form>
      </div>

      <style jsx global>{`
        @keyframes modalFadeIn {
          from {
            opacity: 0;
            transform: scale(0.96) translateY(6px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }
      `}</style>
    </div>
  );
}
