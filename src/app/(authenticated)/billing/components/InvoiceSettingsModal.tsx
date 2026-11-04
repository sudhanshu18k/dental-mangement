'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useClinicStore, useAuthStore } from '@/store';
import { Clinic } from '@/types';
import { useUser } from '@clerk/nextjs';
import { db } from '@/lib/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { isSuperAdminEmail } from '@/lib/admin';
import {
  X, Sparkles, Check, AlertCircle, Save, Hash,
  Stethoscope, BadgeCheck, Mail, ShieldCheck,
  Receipt, ArrowRight, FileText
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

  const isSuperAdmin = isSuperAdminEmail(user?.primaryEmailAddress?.emailAddress) || isSuperAdminEmail(userData?.email);
  const userRole = userData?.clinics?.find((c) => c.clinicId === activeClinicId)?.role;
  const isOwnerOrAdmin = userRole === 'owner' || userRole === 'admin' || isSuperAdmin;

  // Active sub-tab
  const [activeTab, setActiveTab] = useState<'numbering' | 'credentials'>('numbering');

  // Series form states
  const [prefix, setPrefix] = useState('SMILE');
  const [includeYear, setIncludeYear] = useState(true);
  const [nextNumber, setNextNumber] = useState(1);
  const [paddingDigits, setPaddingDigits] = useState(3);

  // Practitioner & Tax states
  const [doctorName, setDoctorName] = useState('');
  const [doctorRegNo, setDoctorRegNo] = useState('');
  const [clinicEmail, setClinicEmail] = useState('');
  const [clinicGSTIN, setClinicGSTIN] = useState('');

  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Load clinic settings into local state
  useEffect(() => {
    if (activeClinic) {
      if (activeClinic.invoiceSettings) {
        const s = activeClinic.invoiceSettings;
        if (s.prefix !== undefined) setPrefix(s.prefix);
        if (s.includeYear !== undefined) setIncludeYear(s.includeYear);
        if (s.nextNumber !== undefined) setNextNumber(s.nextNumber);
        if (s.paddingDigits !== undefined) setPaddingDigits(s.paddingDigits);
        if (s.doctorName) setDoctorName(s.doctorName);
        if (s.doctorRegNo) setDoctorRegNo(s.doctorRegNo);
        if (s.clinicEmail) setClinicEmail(s.clinicEmail);
        if (s.gstin) setClinicGSTIN(s.gstin);
      } else if (activeClinic.name) {
        const clean = activeClinic.name.replace(/[^a-zA-Z]/g, '').slice(0, 6).toUpperCase();
        if (clean) setPrefix(clean);
      }

      // Root clinic fallbacks
      if (activeClinic.doctorName) setDoctorName(activeClinic.doctorName);
      if (activeClinic.doctorRegNo) setDoctorRegNo(activeClinic.doctorRegNo);
      if (activeClinic.email) setClinicEmail(activeClinic.email);
      if (activeClinic.gstin) setClinicGSTIN(activeClinic.gstin);
    }
  }, [activeClinic]);

  // Derived live preview of next invoice number
  const livePreview = useMemo(() => {
    const cleanPrefix = (prefix || 'INV').trim().toUpperCase();
    const currentYear = new Date().getFullYear();
    const padded = String(Math.max(1, Number(nextNumber) || 1)).padStart(paddingDigits, '0');
    return includeYear ? `${cleanPrefix}-${currentYear}-${padded}` : `${cleanPrefix}-${padded}`;
  }, [prefix, includeYear, nextNumber, paddingDigits]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClinicId) return;
    if (!isOwnerOrAdmin) {
      setMsg({ type: 'error', text: 'Only clinic owners or administrators can modify invoice settings.' });
      return;
    }

    setSaving(true);
    setMsg(null);

    try {
      const cleanPrefix = (prefix || 'INV').trim().toUpperCase();
      const settingsPayload = {
        prefix: cleanPrefix,
        includeYear: !!includeYear,
        nextNumber: Math.max(1, Number(nextNumber) || 1),
        paddingDigits: Number(paddingDigits) || 3,
        doctorName: doctorName.trim() || null,
        doctorRegNo: doctorRegNo.trim() || null,
        clinicEmail: clinicEmail.trim() || null,
        gstin: clinicGSTIN.trim() || null,
      };

      await updateDoc(doc(db, 'clinics', activeClinicId), {
        'invoiceSettings.prefix': settingsPayload.prefix,
        'invoiceSettings.includeYear': settingsPayload.includeYear,
        'invoiceSettings.nextNumber': settingsPayload.nextNumber,
        'invoiceSettings.paddingDigits': settingsPayload.paddingDigits,
        'invoiceSettings.doctorName': settingsPayload.doctorName,
        'invoiceSettings.doctorRegNo': settingsPayload.doctorRegNo,
        'invoiceSettings.clinicEmail': settingsPayload.clinicEmail,
        'invoiceSettings.gstin': settingsPayload.gstin,
        // Also update root fields so both settings tabs stay 100% in sync
        doctorName: settingsPayload.doctorName,
        doctorRegNo: settingsPayload.doctorRegNo,
        email: settingsPayload.clinicEmail,
        gstin: settingsPayload.gstin,
      });

      setMsg({ type: 'success', text: 'Saved successfully!' });
      setTimeout(() => {
        setMsg(null);
        onClose();
      }, 850);
    } catch (err) {
      console.error('Failed to update invoice settings:', err);
      setMsg({ type: 'error', text: 'Failed to save settings. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.48)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        zIndex: 1100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.25rem',
        animation: 'modalFadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#ffffff',
          color: '#0f172a',
          width: '100%',
          maxWidth: '510px',
          borderRadius: '24px',
          boxShadow: '0 25px 60px -15px rgba(15, 23, 42, 0.25), 0 0 0 1px rgba(226, 232, 240, 0.9)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
        }}
      >
        {/* Header */}
        <div style={{
          padding: '1.4rem 1.6rem 1.1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid #f1f5f9'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div style={{
              width: '42px',
              height: '42px',
              borderRadius: '13px',
              background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 6px 16px -2px rgba(2, 132, 199, 0.35)'
            }}>
              <Receipt size={21} strokeWidth={2.4} />
            </div>
            <div>
              <h3 style={{
                margin: 0,
                fontSize: '1.15rem',
                fontWeight: 800,
                color: '#0f172a',
                letterSpacing: '-0.025em'
              }}>
                Invoice Settings
              </h3>
              <p style={{ margin: '0.15rem 0 0', fontSize: '0.8rem', color: '#64748b', fontWeight: 500 }}>
                Configure numbering series & doctor credentials for bills.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '10px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#64748b',
              transition: 'all 0.15s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#f1f5f9';
              e.currentTarget.style.color = '#0f172a';
              e.currentTarget.style.borderColor = '#cbd5e1';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#f8fafc';
              e.currentTarget.style.color = '#64748b';
              e.currentTarget.style.borderColor = '#e2e8f0';
            }}
          >
            <X size={16} strokeWidth={2.5} />
          </button>
        </div>

        {/* Refined Segmented Control (Apple / Linear style) */}
        <div style={{ padding: '0.85rem 1.6rem 0.25rem' }}>
          <div style={{
            background: '#f1f5f9',
            padding: '3px',
            borderRadius: '12px',
            display: 'flex',
            gap: '3px',
            border: '1px solid #e2e8f0'
          }}>
            <button
              type="button"
              onClick={() => setActiveTab('numbering')}
              style={{
                flex: 1,
                padding: '0.55rem 0.85rem',
                borderRadius: '9px',
                border: 'none',
                fontWeight: 700,
                fontSize: '0.82rem',
                cursor: 'pointer',
                background: activeTab === 'numbering' ? '#ffffff' : 'transparent',
                color: activeTab === 'numbering' ? '#0f172a' : '#64748b',
                boxShadow: activeTab === 'numbering' ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem',
                transition: 'all 0.15s ease'
              }}
            >
              <Hash size={14} strokeWidth={2.4} color={activeTab === 'numbering' ? '#0284c7' : '#94a3b8'} />
              <span>Series & Sequence</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('credentials')}
              style={{
                flex: 1,
                padding: '0.55rem 0.85rem',
                borderRadius: '9px',
                border: 'none',
                fontWeight: 700,
                fontSize: '0.82rem',
                cursor: 'pointer',
                background: activeTab === 'credentials' ? '#ffffff' : 'transparent',
                color: activeTab === 'credentials' ? '#0f172a' : '#64748b',
                boxShadow: activeTab === 'credentials' ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.45rem',
                transition: 'all 0.15s ease'
              }}
            >
              <Stethoscope size={14} strokeWidth={2.4} color={activeTab === 'credentials' ? '#0284c7' : '#94a3b8'} />
              <span>Doctor & Tax Info</span>
            </button>
          </div>
        </div>

        {/* Form Body - Sleek, Compact, Zero Scrollbars */}
        <form onSubmit={handleSave} style={{ padding: '1rem 1.6rem 1.5rem' }}>
          {activeTab === 'numbering' ? (
            <>
              {/* Executive Dark Ticket Hero Preview */}
              <div style={{
                background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
                borderRadius: '16px',
                padding: '1.1rem 1.25rem',
                marginBottom: '1.15rem',
                color: '#ffffff',
                boxShadow: '0 8px 24px -6px rgba(15, 23, 42, 0.35)',
                position: 'relative',
                overflow: 'hidden'
              }}>
                {/* Ambient glow highlight */}
                <div style={{
                  position: 'absolute',
                  top: '-40px',
                  right: '-40px',
                  width: '120px',
                  height: '120px',
                  background: 'radial-gradient(circle, rgba(14, 165, 233, 0.25) 0%, transparent 70%)',
                  borderRadius: '50%',
                  pointerEvents: 'none'
                }} />

                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '0.4rem'
                }}>
                  <div style={{
                    fontSize: '0.66rem',
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    color: '#38bdf8',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem'
                  }}>
                    <Sparkles size={12} /> Next Bill Number
                  </div>
                  <span style={{
                    fontSize: '0.65rem',
                    fontWeight: 700,
                    padding: '0.2rem 0.55rem',
                    borderRadius: '999px',
                    background: 'rgba(56, 189, 248, 0.15)',
                    color: '#7dd3fc',
                    border: '1px solid rgba(56, 189, 248, 0.25)'
                  }}>
                    Auto Sequence
                  </span>
                </div>

                <div style={{
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                  fontSize: '1.45rem',
                  fontWeight: 800,
                  color: '#ffffff',
                  letterSpacing: '0.05em'
                }}>
                  {livePreview}
                </div>
              </div>

              {/* Input Grid: Prefix, Next Sequence, Padding */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: '1.2fr 1fr 1.2fr',
                gap: '0.75rem',
                marginBottom: '1rem'
              }}>
                {/* Prefix */}
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: '#64748b',
                    marginBottom: '0.35rem'
                  }}>
                    Series Prefix
                  </label>
                  <input
                    type="text"
                    value={prefix}
                    maxLength={10}
                    disabled={!isOwnerOrAdmin}
                    onChange={(e) => setPrefix(e.target.value.toUpperCase())}
                    placeholder="SMILE"
                    style={{
                      width: '100%',
                      height: '42px',
                      padding: '0 0.85rem',
                      borderRadius: '11px',
                      border: '1.5px solid #e2e8f0',
                      background: '#ffffff',
                      fontSize: '0.92rem',
                      fontWeight: 700,
                      fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                      color: '#0f172a',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                    onFocus={(e) => (e.currentTarget.style.borderColor = '#0284c7')}
                    onBlur={(e) => (e.currentTarget.style.borderColor = '#e2e8f0')}
                  />
                </div>

                {/* Next Sequence Number */}
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: '#64748b',
                    marginBottom: '0.35rem'
                  }}>
                    Start At #
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={nextNumber}
                    disabled={!isOwnerOrAdmin}
                    onChange={(e) => setNextNumber(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    style={{
                      width: '100%',
                      height: '42px',
                      padding: '0 0.85rem',
                      borderRadius: '11px',
                      border: '1.5px solid #e2e8f0',
                      background: '#ffffff',
                      fontSize: '0.92rem',
                      fontWeight: 700,
                      color: '#0f172a',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                    onFocus={(e) => (e.currentTarget.style.borderColor = '#0284c7')}
                    onBlur={(e) => (e.currentTarget.style.borderColor = '#e2e8f0')}
                  />
                </div>

                {/* Padding Digits */}
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: '#64748b',
                    marginBottom: '0.35rem'
                  }}>
                    Zero Padding
                  </label>
                  <select
                    value={paddingDigits}
                    disabled={!isOwnerOrAdmin}
                    onChange={(e) => setPaddingDigits(Number(e.target.value))}
                    style={{
                      width: '100%',
                      height: '42px',
                      padding: '0 0.75rem',
                      borderRadius: '11px',
                      border: '1.5px solid #e2e8f0',
                      background: '#ffffff',
                      fontSize: '0.85rem',
                      fontWeight: 600,
                      color: '#0f172a',
                      outline: 'none',
                      cursor: 'pointer',
                      boxSizing: 'border-box'
                    }}
                    onFocus={(e) => (e.currentTarget.style.borderColor = '#0284c7')}
                    onBlur={(e) => (e.currentTarget.style.borderColor = '#e2e8f0')}
                  >
                    <option value="3">3 Digits (001)</option>
                    <option value="4">4 Digits (0001)</option>
                    <option value="5">5 Digits (00001)</option>
                  </select>
                </div>
              </div>

              {/* Include Year Switch Row */}
              <div
                onClick={() => isOwnerOrAdmin && setIncludeYear(!includeYear)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0.85rem 1rem',
                  background: '#f8fafc',
                  borderRadius: '14px',
                  border: '1px solid #e2e8f0',
                  cursor: isOwnerOrAdmin ? 'pointer' : 'default',
                  marginBottom: '1.25rem',
                  transition: 'background 0.15s ease'
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.86rem', color: '#0f172a' }}>
                    Include Calendar Year
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.1rem' }}>
                    Formats as &quot;-{new Date().getFullYear()}-&quot; between prefix and sequence
                  </div>
                </div>

                {/* Modern Switch */}
                <div
                  style={{
                    width: '44px',
                    height: '24px',
                    borderRadius: '999px',
                    background: includeYear ? '#0284c7' : '#cbd5e1',
                    padding: '2px',
                    display: 'flex',
                    alignItems: 'center',
                    transition: 'background 0.2s ease',
                    flexShrink: 0
                  }}
                >
                  <div style={{
                    width: '20px',
                    height: '20px',
                    borderRadius: '50%',
                    background: '#ffffff',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.15)',
                    transform: includeYear ? 'translateX(20px)' : 'translateX(0px)',
                    transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
                  }} />
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Doctor Credentials Inputs with Integrated Icon Inputs */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                {/* Doctor Name */}
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: '#64748b',
                    marginBottom: '0.35rem'
                  }}>
                    Doctor / Practitioner Name
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <Stethoscope size={15} color="#0284c7" style={{ position: 'absolute', left: '12px', pointerEvents: 'none' }} />
                    <input
                      type="text"
                      value={doctorName}
                      disabled={!isOwnerOrAdmin}
                      onChange={(e) => setDoctorName(e.target.value)}
                      placeholder="Dr. Jitesh Sharma, BDS"
                      style={{
                        width: '100%',
                        height: '42px',
                        padding: '0 0.85rem 0 36px',
                        borderRadius: '11px',
                        border: '1.5px solid #e2e8f0',
                        background: '#ffffff',
                        fontSize: '0.86rem',
                        fontWeight: 600,
                        color: '#0f172a',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                      onFocus={(e) => (e.currentTarget.style.borderColor = '#0284c7')}
                      onBlur={(e) => (e.currentTarget.style.borderColor = '#e2e8f0')}
                    />
                  </div>
                </div>

                {/* Council Reg No */}
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: '#64748b',
                    marginBottom: '0.35rem'
                  }}>
                    Dental Council Reg. No.
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <BadgeCheck size={15} color="#10b981" style={{ position: 'absolute', left: '12px', pointerEvents: 'none' }} />
                    <input
                      type="text"
                      value={doctorRegNo}
                      disabled={!isOwnerOrAdmin}
                      onChange={(e) => setDoctorRegNo(e.target.value)}
                      placeholder="e.g. DCI-A-12345"
                      style={{
                        width: '100%',
                        height: '42px',
                        padding: '0 0.85rem 0 36px',
                        borderRadius: '11px',
                        border: '1.5px solid #e2e8f0',
                        background: '#ffffff',
                        fontSize: '0.86rem',
                        fontWeight: 600,
                        color: '#0f172a',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                      onFocus={(e) => (e.currentTarget.style.borderColor = '#0284c7')}
                      onBlur={(e) => (e.currentTarget.style.borderColor = '#e2e8f0')}
                    />
                  </div>
                </div>
              </div>

              {/* Email & GSTIN */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.9rem' }}>
                {/* Clinic Email */}
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: '#64748b',
                    marginBottom: '0.35rem'
                  }}>
                    Clinic Email
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <Mail size={15} color="#6366f1" style={{ position: 'absolute', left: '12px', pointerEvents: 'none' }} />
                    <input
                      type="email"
                      value={clinicEmail}
                      disabled={!isOwnerOrAdmin}
                      onChange={(e) => setClinicEmail(e.target.value)}
                      placeholder="clinic@example.com"
                      style={{
                        width: '100%',
                        height: '42px',
                        padding: '0 0.85rem 0 36px',
                        borderRadius: '11px',
                        border: '1.5px solid #e2e8f0',
                        background: '#ffffff',
                        fontSize: '0.86rem',
                        fontWeight: 600,
                        color: '#0f172a',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                      onFocus={(e) => (e.currentTarget.style.borderColor = '#0284c7')}
                      onBlur={(e) => (e.currentTarget.style.borderColor = '#e2e8f0')}
                    />
                  </div>
                </div>

                {/* GSTIN */}
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: '#64748b',
                    marginBottom: '0.35rem'
                  }}>
                    GSTIN / Tax ID (Optional)
                  </label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <Hash size={15} color="#f59e0b" style={{ position: 'absolute', left: '12px', pointerEvents: 'none' }} />
                    <input
                      type="text"
                      value={clinicGSTIN}
                      disabled={!isOwnerOrAdmin}
                      onChange={(e) => setClinicGSTIN(e.target.value.toUpperCase())}
                      placeholder="07AAAAA0000A1Z5"
                      style={{
                        width: '100%',
                        height: '42px',
                        padding: '0 0.85rem 0 36px',
                        borderRadius: '11px',
                        border: '1.5px solid #e2e8f0',
                        background: '#ffffff',
                        fontSize: '0.86rem',
                        fontWeight: 600,
                        color: '#0f172a',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                      onFocus={(e) => (e.currentTarget.style.borderColor = '#0284c7')}
                      onBlur={(e) => (e.currentTarget.style.borderColor = '#e2e8f0')}
                    />
                  </div>
                </div>
              </div>

              {/* Refined Legal Notice Badge */}
              <div style={{
                padding: '0.75rem 0.95rem',
                borderRadius: '12px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                marginBottom: '1.25rem',
                fontSize: '0.75rem',
                color: '#475569',
                lineHeight: 1.4
              }}>
                <div style={{
                  width: '26px',
                  height: '26px',
                  borderRadius: '7px',
                  background: '#e0f2fe',
                  color: '#0284c7',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <ShieldCheck size={15} />
                </div>
                <span>
                  Doctor credentials & Dental Council Registration No. are automatically embedded onto all invoice slips & digital receipts.
                </span>
              </div>
            </>
          )}

          {/* Feedback message */}
          {msg && (
            <div style={{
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
              marginBottom: '1rem'
            }}>
              {msg.type === 'success' ? <Check size={15} /> : <AlertCircle size={15} />}
              <span>{msg.text}</span>
            </div>
          )}

          {/* Footer Action Buttons */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: '0.65rem',
            paddingTop: '0.25rem'
          }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '0.65rem 1.15rem',
                borderRadius: '11px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                color: '#64748b',
                fontWeight: 700,
                fontSize: '0.84rem',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#f1f5f9';
                e.currentTarget.style.color = '#0f172a';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = '#f8fafc';
                e.currentTarget.style.color = '#64748b';
              }}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving || !isOwnerOrAdmin}
              style={{
                padding: '0.65rem 1.4rem',
                borderRadius: '11px',
                background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                color: '#ffffff',
                border: 'none',
                fontWeight: 700,
                fontSize: '0.84rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                cursor: isOwnerOrAdmin ? 'pointer' : 'not-allowed',
                boxShadow: '0 4px 14px rgba(2, 132, 199, 0.35)',
                transition: 'all 0.15s ease',
                opacity: saving ? 0.7 : 1
              }}
              onMouseEnter={(e) => {
                if (!saving && isOwnerOrAdmin) {
                  e.currentTarget.style.transform = 'translateY(-1px)';
                  e.currentTarget.style.boxShadow = '0 6px 18px rgba(2, 132, 199, 0.45)';
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 4px 14px rgba(2, 132, 199, 0.35)';
              }}
            >
              <Save size={15} />
              <span>{saving ? 'Saving...' : 'Save Settings'}</span>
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
