'use client';

import React, { useState, useEffect, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { Appointment, Patient, Invoice } from '@/types';
import { X, Search, ChevronDown, UserPlus, AlertTriangle, Plus } from 'lucide-react';
import { getSmartFollowUpDate, getPatientBalance } from '../utils/appointmentHelpers';
import { AppointmentAddPatientModal } from './AppointmentAddPatientModal';

const ToothSelector = dynamic(() => import('@/components/ToothSelector'), {
  loading: () => <div className="p-4 text-center text-sm text-slate-400">Loading tooth selector...</div>,
  ssr: false,
});

interface ModalState extends Partial<Appointment> {
  tempTeeth?: string[];
  tempCost?: number;
  tempFollowUpDate?: string;
  tempQrCode?: string;
  tempQrCodes?: string[];
}

interface AppointmentFormModalProps {
  isOpen: boolean;
  mode: 'add' | 'edit' | null;
  initialAppointment?: ModalState;
  patients: Patient[];
  invoices: Invoice[];
  onClose: () => void;
  onSave: (apptData: Appointment, isEdit: boolean) => void;
  onAddPatient: (patient: Patient) => void;
}

export const AppointmentFormModal: React.FC<AppointmentFormModalProps> = ({
  isOpen,
  mode,
  initialAppointment,
  patients,
  invoices,
  onClose,
  onSave,
  onAddPatient,
}) => {
  const [current, setCurrent] = useState<ModalState>({});
  const [patientSearch, setPatientSearch] = useState('');
  const [patientDropdownOpen, setPatientDropdownOpen] = useState(false);
  const [showAddPatientModal, setShowAddPatientModal] = useState(false);

  useEffect(() => {
    if (isOpen && initialAppointment) {
      setCurrent({ ...initialAppointment });
      if (initialAppointment.patientId) {
        const p = patients.find(pat => pat.id === initialAppointment.patientId);
        setPatientSearch(p ? `${p.name} (${p.phone})` : '');
      } else {
        setPatientSearch('');
      }
      setPatientDropdownOpen(false);
    }
  }, [isOpen, initialAppointment, patients]);

  const filteredPatients = useMemo(() => {
    if (!patientSearch.trim()) return patients;
    const q = patientSearch.toLowerCase();
    return patients.filter(p =>
      (p.name || '').toLowerCase().includes(q) ||
      (p.phone || '').toLowerCase().includes(q)
    );
  }, [patients, patientSearch]);

  if (!isOpen || !mode) return null;

  const handleAddNewPatient = (newPatient: Patient) => {
    onAddPatient(newPatient);
    setCurrent(prev => ({ ...prev, patientId: newPatient.id }));
    setPatientSearch(`${newPatient.name} (${newPatient.phone || 'New'})`);
    setPatientDropdownOpen(false);
    setShowAddPatientModal(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!current.patientId) {
      alert('Please select a patient from the dropdown or add a new one.');
      return;
    }
    if (!current.date) {
      alert('Please select a valid date.');
      return;
    }
    if (!current.time) {
      alert('Please select a valid time.');
      return;
    }

    const treatmentsToSave = [...(current.treatments || [])];

    if (mode === 'add' && current.tempTeeth && current.tempTeeth.length > 0 && current.treatmentType) {
      const totalCost = current.tempCost || 0;
      const teethCount = current.tempTeeth.length;
      const costPerTooth = Math.floor(totalCost / teethCount);
      const remainder = totalCost - costPerTooth * teethCount;

      current.tempTeeth.forEach((tooth, idx) => {
        treatmentsToSave.push({
          id: 't' + Date.now() + idx,
          toothNumber: tooth,
          notes: current.treatmentType!,
          cost: costPerTooth + (idx === teethCount - 1 ? remainder : 0),
          followUpDate: current.tempFollowUpDate || '',
          ...(current.tempQrCode ? { qrCode: current.tempQrCode } : {}),
          ...(current.tempQrCodes && current.tempQrCodes.some((c: string) => c.trim() !== '') ? { qrCodes: current.tempQrCodes.filter((c: string) => c.trim() !== '') } : {})
        });
      });
    }

    const apptData: Appointment = {
      id: current.id || 'a' + Date.now(),
      patientId: current.patientId!,
      date: current.date!,
      time: current.time!,
      treatmentType: current.treatmentType || '',
      status: current.status || 'Scheduled',
      treatments: treatmentsToSave,
      followUpDate: current.tempFollowUpDate || '',
      notes: current.notes || ''
    };

    onSave(apptData, mode === 'edit');
    onClose();
  };

  const patientBalance = current.patientId ? getPatientBalance(current.patientId, invoices) : 0;

  return (
    <>
      <div className="modal-overlay" onClick={onClose}>
        <div className="appt-modal" onClick={e => e.stopPropagation()}>
          <div className="appt-modal-header">
            <div>
              <h2 className="appt-modal-title">
                {mode === 'edit' ? 'Edit Appointment' : 'New Appointment'}
              </h2>
              <p className="appt-modal-subtitle">Fill in the details to schedule</p>
            </div>
            <button className="btn btn-icon" onClick={onClose}><X size={20} /></button>
          </div>

          <form onSubmit={handleSubmit} className="appt-modal-body">
            <div className="form-group" style={{ position: 'relative' }}>
              <label className="appt-label">Patient</label>
              <div style={{ position: 'relative' }}>
                <Search size={16} style={{
                  position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)',
                  color: 'var(--on-surface-variant)', opacity: 0.45, pointerEvents: 'none',
                }} />
                <input
                  className="form-input"
                  placeholder="Search by name or phone..."
                  value={patientSearch}
                  onChange={e => {
                    setPatientSearch(e.target.value);
                    setPatientDropdownOpen(true);
                    if (current.patientId) {
                      const sel = patients.find(p => p.id === current.patientId);
                      if (sel && e.target.value !== `${sel.name} (${sel.phone})`) {
                        setCurrent({ ...current, patientId: '' });
                      }
                    }
                  }}
                  onFocus={() => setPatientDropdownOpen(true)}
                  style={{
                    paddingLeft: '2.5rem',
                    paddingRight: '2rem',
                    borderColor: current.patientId ? 'var(--success)' : undefined,
                    transition: 'border-color 0.2s',
                  }}
                />
                <ChevronDown size={16} style={{
                  position: 'absolute', right: '0.85rem', top: '50%', transform: `translateY(-50%) rotate(${patientDropdownOpen ? 180 : 0}deg)`,
                  color: 'var(--on-surface-variant)', opacity: 0.4, pointerEvents: 'none', transition: 'transform 0.2s',
                }} />
                <input type="text" value={current.patientId || ''} onChange={() => {}} style={{ position: 'absolute', opacity: 0, width: 0, height: 0, pointerEvents: 'none' }} tabIndex={-1} />
              </div>

              {/* Dropdown */}
              {patientDropdownOpen && (
                <>
                  <div style={{ position: 'fixed', inset: 0, zIndex: 99 }} onClick={() => setPatientDropdownOpen(false)} />
                  <div style={{
                    position: 'absolute',
                    top: '100%',
                    left: 0, right: 0,
                    marginTop: '0.3rem',
                    background: 'white',
                    border: '1px solid var(--outline-variant)',
                    borderRadius: '0.875rem',
                    boxShadow: '0 12px 32px rgba(0,0,0,0.1)',
                    maxHeight: '320px',
                    overflowY: 'auto',
                    zIndex: 100,
                  }}>
                    {/* Sticky Header Wrapper */}
                    <div style={{
                      position: 'sticky',
                      top: 0,
                      background: 'white',
                      padding: '0.5rem',
                      zIndex: 10,
                      borderBottom: '1px solid var(--outline-variant)'
                    }}>
                      <div
                        onClick={() => {
                          setPatientDropdownOpen(false);
                          setShowAddPatientModal(true);
                        }}
                        style={{
                          padding: '0.7rem 0.85rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.7rem',
                          borderRadius: '0.75rem',
                          background: 'linear-gradient(135deg, rgba(14, 165, 233, 0.08), rgba(168, 85, 247, 0.08))',
                          border: '1px dashed rgba(14, 165, 233, 0.3)',
                          color: 'var(--primary)',
                          transition: 'all 0.2s ease',
                        }}
                        onMouseEnter={e => {
                          e.currentTarget.style.background = 'linear-gradient(135deg, rgba(14, 165, 233, 0.15), rgba(168, 85, 247, 0.15))';
                          e.currentTarget.style.border = '1px dashed rgba(14, 165, 233, 0.5)';
                          e.currentTarget.style.transform = 'scale(1.01)';
                        }}
                        onMouseLeave={e => {
                          e.currentTarget.style.background = 'linear-gradient(135deg, rgba(14, 165, 233, 0.08), rgba(168, 85, 247, 0.08))';
                          e.currentTarget.style.border = '1px dashed rgba(14, 165, 233, 0.3)';
                          e.currentTarget.style.transform = 'scale(1)';
                        }}
                      >
                        <div style={{
                          width: '32px', height: '32px', borderRadius: '8px',
                          background: 'linear-gradient(135deg, var(--primary, #0ea5e9), #a855f7)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          flexShrink: 0,
                        }}>
                          <UserPlus size={15} style={{ color: 'white' }} />
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--on-surface)', lineHeight: 1.2 }}>Add new patient</div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--on-surface-variant)', fontWeight: 500 }}>Register & select instantly</div>
                        </div>
                      </div>
                    </div>

                    {/* Patient list */}
                    {filteredPatients.length === 0 && patientSearch && (
                      <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--on-surface-variant)', fontSize: '0.85rem' }}>
                        No patients found
                      </div>
                    )}
                    {filteredPatients.map(p => (
                      <div
                        key={p.id}
                        onClick={() => {
                          setCurrent({ ...current, patientId: p.id });
                          setPatientSearch(`${p.name} (${p.phone})`);
                          setPatientDropdownOpen(false);
                        }}
                        style={{
                          padding: '0.65rem 1rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.75rem',
                          transition: 'background 0.15s',
                          background: current.patientId === p.id ? 'rgba(14, 165, 233, 0.08)' : 'transparent',
                          borderBottom: '1px solid rgba(0,0,0,0.04)',
                        }}
                        onMouseEnter={e => (e.currentTarget.style.background = 'rgba(14, 165, 233, 0.06)')}
                        onMouseLeave={e => (e.currentTarget.style.background = current.patientId === p.id ? 'rgba(14, 165, 233, 0.08)' : 'transparent')}
                      >
                        <div style={{
                          width: '32px', height: '32px', borderRadius: '8px',
                          background: 'linear-gradient(135deg, var(--primary), var(--secondary, #a855f7))',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          color: 'white', fontWeight: 700, fontSize: '0.8rem', flexShrink: 0,
                        }}>
                          {p.name.charAt(0).toUpperCase()}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--on-surface)' }}>{p.name}</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--on-surface-variant)' }}>{p.phone || 'No phone'}</div>
                        </div>
                        {current.patientId === p.id && (
                          <div style={{ color: 'var(--success)', flexShrink: 0, fontWeight: 700 }}>✓</div>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {current.patientId && patientBalance > 0 && (
              <div style={{
                background: '#fef2f2',
                border: '1px solid #fee2e2',
                borderRadius: '0.75rem',
                padding: '0.75rem 1rem',
                marginBottom: '1.25rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                color: '#991b1b',
                fontSize: '0.85rem',
                lineHeight: '1.4'
              }}>
                <AlertTriangle size={18} style={{ color: '#ef4444', flexShrink: 0 }} />
                <div>
                  <span style={{ fontWeight: 700 }}>Previous Balance Owed: ₹{patientBalance.toLocaleString()}</span>. 
                  Please remind the patient to clear their outstanding balance.
                </div>
              </div>
            )}

            <div className="grid grid-2 gap-4">
              <div className="form-group">
                <label className="appt-label">Date</label>
                <input type="date" className="form-input" value={current.date || ''} onChange={e => setCurrent({ ...current, date: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="appt-label">Time</label>
                <input type="time" className="form-input" value={current.time || ''} onChange={e => setCurrent({ ...current, time: e.target.value })} />
              </div>
            </div>

            <div className="form-group">
              <label className="appt-label">Treatment Type</label>
              <select className="form-select" value={current.treatmentType || ''} onChange={e => {
                const treatment = e.target.value;
                setCurrent(prev => {
                  const updated = { ...prev, treatmentType: treatment };
                  if (treatment && mode === 'add') {
                    const suggestion = getSmartFollowUpDate(treatment, prev.date || new Date().toISOString().split('T')[0]);
                    if (suggestion) {
                      updated.tempFollowUpDate = suggestion.date;
                    }
                  }
                  return updated;
                });
              }}>
                <option value="">Select treatment...</option>
                <optgroup label="General">
                  <option value="Consultation">Consultation</option>
                  <option value="Checkup">Checkup</option>
                  <option value="X-Ray">X-Ray</option>
                </optgroup>
                <optgroup label="Preventive">
                  <option value="Cleaning">Cleaning</option>
                  <option value="Scaling">Scaling</option>
                  <option value="Polishing">Polishing</option>
                  <option value="Deep Cleaning">Deep Cleaning</option>
                  <option value="Fluoride">Fluoride Treatment</option>
                  <option value="Sealant">Sealant</option>
                </optgroup>
                <optgroup label="Restorative">
                  <option value="Filling">Filling</option>
                  <option value="Root Canal">Root Canal</option>
                  <option value="Crown">Crown</option>
                  <option value="Bridge">Bridge</option>
                  <option value="Veneer">Veneer</option>
                  <option value="Denture">Denture</option>
                  <option value="Inlay">Inlay/Onlay</option>
                </optgroup>
                <optgroup label="Surgery">
                  <option value="Extraction">Extraction</option>
                  <option value="Wisdom Tooth">Wisdom Tooth</option>
                  <option value="Implant">Implant</option>
                  <option value="Gum Surgery">Gum Surgery</option>
                  <option value="Surgery">Other Surgery</option>
                </optgroup>
                <optgroup label="Orthodontics">
                  <option value="Braces">Braces</option>
                  <option value="Aligner">Aligner</option>
                  <option value="Retainer">Retainer</option>
                </optgroup>
                <optgroup label="Cosmetic">
                  <option value="Whitening">Whitening</option>
                  <option value="Bonding">Bonding</option>
                </optgroup>
              </select>
            </div>

            {/* Follow-Up Options */}
            {mode === 'add' && (
              <div className="form-group">
                <label className="appt-label">Follow-up Schedule</label>
                
                {/* Smart Suggestion Card */}
                {current.treatmentType && (() => {
                  const suggestion = getSmartFollowUpDate(current.treatmentType, current.date || new Date().toISOString().split('T')[0]);
                  if (!suggestion) return null;
                  return (
                    <div style={{
                      position: 'relative',
                      background: 'linear-gradient(135deg, rgba(22, 163, 74, 0.06), rgba(22, 163, 74, 0.01))',
                      border: '1px solid rgba(22, 163, 74, 0.2)',
                      borderRadius: '0.875rem',
                      padding: '1rem',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '0.85rem',
                      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.6)',
                      marginBottom: '0.75rem',
                    }}>
                      <div style={{
                        width: '32px', height: '32px', borderRadius: '8px',
                        background: 'linear-gradient(135deg, #22c55e, #16a34a)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: 'white', flexShrink: 0,
                        boxShadow: '0 2px 8px rgba(22, 163, 74, 0.25)'
                      }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/><circle cx="12" cy="12" r="4"/></svg>
                      </div>
                      <div style={{ flex: 1, minWidth: 0, paddingTop: '0.1rem' }}>
                        <div style={{ fontWeight: 800, fontSize: '0.75rem', color: '#15803d', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.3rem' }}>
                          Smart Suggestion
                        </div>
                        <div style={{ fontSize: '0.85rem', color: '#166534', lineHeight: 1.4 }}>
                          Best follow-up for <strong>{current.treatmentType}</strong> is <strong>{suggestion.label}</strong>
                          <div style={{ marginTop: '0.2rem', color: '#15803d', opacity: 0.85, fontWeight: 500 }}>
                            {new Date(suggestion.date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                          </div>
                        </div>
                      </div>
                      {current.tempFollowUpDate !== suggestion.date ? (
                        <button
                          type="button"
                          onClick={() => setCurrent({ ...current, tempFollowUpDate: suggestion.date })}
                          style={{
                            flexShrink: 0, background: 'white', color: '#16a34a',
                            border: '1px solid rgba(22, 163, 74, 0.4)', borderRadius: '2rem', padding: '0.4rem 1rem',
                            fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer',
                            boxShadow: '0 2px 4px rgba(22, 163, 74, 0.08)',
                            transition: 'all 0.2s',
                            marginTop: '0.2rem'
                          }}
                          onMouseEnter={e => { e.currentTarget.style.background = '#16a34a'; e.currentTarget.style.color = 'white'; e.currentTarget.style.borderColor = '#16a34a'; }}
                          onMouseLeave={e => { e.currentTarget.style.background = 'white'; e.currentTarget.style.color = '#16a34a'; e.currentTarget.style.borderColor = 'rgba(22, 163, 74, 0.4)'; }}
                        >
                          Apply
                        </button>
                      ) : (
                        <div style={{ 
                          flexShrink: 0, display: 'flex', alignItems: 'center', gap: '0.3rem', 
                          color: '#16a34a', fontWeight: 700, fontSize: '0.75rem', 
                          background: '#dcfce7', padding: '0.35rem 0.8rem', borderRadius: '2rem',
                          marginTop: '0.2rem'
                        }}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                          Applied
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Quick Presets & Custom Date */}
                <div style={{ 
                  background: 'var(--surface-container-low, #f8fafc)',
                  border: '1px solid var(--outline-variant, #e2e8f0)',
                  borderRadius: '0.875rem',
                  padding: '1rem',
                }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--on-surface-variant)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.8rem' }}>
                    Quick Select
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                    {[
                      { label: 'None', days: -1 },
                      { label: '3 Days', days: 3 },
                      { label: '1 Week', days: 7 },
                      { label: '2 Weeks', days: 14 },
                      { label: '1 Month', days: 30 },
                      { label: '3 Months', days: 90 },
                      { label: '6 Months', days: 180 }
                    ].map(preset => {
                      const baseDate = current.date || new Date().toISOString().split('T')[0];
                      let targetDate = '';
                      if (preset.days >= 0) {
                        const base = new Date(baseDate + 'T00:00:00');
                        base.setDate(base.getDate() + preset.days);
                        targetDate = base.toISOString().split('T')[0];
                      }
                      const isSelected = preset.days === -1 ? current.tempFollowUpDate === '' : current.tempFollowUpDate === targetDate;
                      
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setCurrent({ ...current, tempFollowUpDate: targetDate })}
                          style={{
                            padding: '0.45rem 1rem',
                            borderRadius: '2rem',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            border: isSelected ? 'none' : '1px solid var(--outline-variant)',
                            background: isSelected ? 'var(--primary)' : 'white',
                            color: isSelected ? 'white' : 'var(--on-surface-variant)',
                            cursor: 'pointer',
                            boxShadow: isSelected ? '0 4px 10px rgba(14, 165, 233, 0.25)' : '0 1px 2px rgba(0,0,0,0.03)',
                            transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                            transform: isSelected ? 'translateY(-1px)' : 'none'
                          }}
                          onMouseEnter={e => { if (!isSelected) e.currentTarget.style.background = 'var(--surface-container-high, #f1f5f9)'; }}
                          onMouseLeave={e => { if (!isSelected) e.currentTarget.style.background = 'white'; }}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--on-surface-variant)', whiteSpace: 'nowrap' }}>
                      Exact Date:
                    </div>
                    <input 
                      type="date" 
                      style={{
                        padding: '0.45rem 0.75rem',
                        fontSize: '0.82rem',
                        borderRadius: '0.6rem',
                        border: '1px solid var(--outline-variant)',
                        background: 'white',
                        width: '100%',
                        boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.02)',
                        color: 'var(--on-surface)',
                        fontWeight: 500
                      }}
                      value={current.tempFollowUpDate || ''} 
                      onChange={e => setCurrent({ ...current, tempFollowUpDate: e.target.value })} 
                    />
                  </div>
                </div>
              </div>
            )}

            {mode === 'add' && (
              <>
                <div className="form-group">
                  <label className="appt-label">Select Teeth</label>
                  <div className="appt-tooth-chart-wrap">
                    <ToothSelector
                      selectedTeeth={current.tempTeeth}
                      onSelect={(num) => {
                        const currentTeeth = current.tempTeeth || [];
                        setCurrent({
                          ...current,
                          tempTeeth: currentTeeth.includes(num)
                            ? currentTeeth.filter(t => t !== num)
                            : [...currentTeeth, num],
                        });
                      }}
                      onQuickAction={(_actionId, actionLabel, fdiTeeth) => {
                        const actionText = `[Teeth ${fdiTeeth.join(', ')}: ${actionLabel}]`;
                        const currentNotes = current.notes || '';
                        const newNotes = currentNotes ? `${currentNotes}\n${actionText}` : actionText;
                        setCurrent({ ...current, notes: newNotes });
                      }}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="appt-label">Total Cost (₹)</label>
                  <input type="number" min="0" className="form-input" placeholder="0" value={current.tempCost ?? ''} onChange={e => setCurrent({ ...current, tempCost: Number(e.target.value) })} />
                </div>

                <div className="form-group" style={{ marginTop: '0.5rem' }}>
                  <label className="appt-label">Doctor&apos;s Notes</label>
                  <textarea 
                    className="form-textarea" 
                    rows={3} 
                    placeholder="Add any specific clinical notes, observations, or instructions..."
                    value={current.notes || ''} 
                    onChange={e => setCurrent({ ...current, notes: e.target.value })} 
                    style={{
                      resize: 'vertical',
                      minHeight: '80px',
                      borderRadius: '0.875rem',
                      padding: '0.85rem 1rem',
                      fontSize: '0.9rem',
                      lineHeight: '1.5',
                      border: '1.5px solid var(--outline-variant)',
                      background: 'var(--surface-container-lowest, #ffffff)',
                      transition: 'all 0.2s ease',
                    }}
                  />
                </div>
                
                {current.treatmentType === 'Implant' && (
                  <div className="form-group">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <label className="appt-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: 0 }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><rect x="7" y="7" width="3" height="3"></rect><rect x="14" y="7" width="3" height="3"></rect><rect x="7" y="14" width="3" height="3"></rect><rect x="14" y="14" width="3" height="3"></rect></svg>
                        Implant QR Code Number(s)
                      </label>
                      <button type="button" onClick={() => {
                        const currentCodes = current.tempQrCodes || [''];
                        setCurrent({ ...current, tempQrCodes: [...currentCodes, ''] });
                      }} style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                        <Plus size={12} strokeWidth={3} /> Add QR Code
                      </button>
                    </div>
                    
                    {(current.tempQrCodes || ['']).map((code: string, idx: number) => (
                      <div key={idx} style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.4rem' }}>
                        <input className="form-input" placeholder="Scan or enter QR code number..." value={code} onChange={e => {
                          const newCodes = [...(current.tempQrCodes || [''])];
                          newCodes[idx] = e.target.value;
                          setCurrent({ ...current, tempQrCodes: newCodes });
                        }} style={{ flex: 1 }} />
                        {((current.tempQrCodes || ['']).length > 1 || code) && (
                          <button type="button" onClick={() => {
                            const newCodes = [...(current.tempQrCodes || [''])];
                            if (newCodes.length === 1) {
                              newCodes[0] = '';
                            } else {
                              newCodes.splice(idx, 1);
                            }
                            setCurrent({ ...current, tempQrCodes: newCodes });
                          }} style={{
                            background: '#fee2e2', border: '1px solid #fca5a5', color: '#dc2626',
                            borderRadius: '0.5rem', padding: '0 0.6rem', cursor: 'pointer',
                          }}><X size={14} /></button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {mode === 'edit' && current.treatments && current.treatments.length > 0 && (
              <div className="form-group" style={{ marginTop: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
                  <label className="appt-label" style={{ margin: 0 }}>Treatments & Procedures ({current.treatments.length})</label>
                  <span style={{ fontSize: '0.75rem', color: 'var(--on-surface-variant)', fontWeight: 600 }}>Edit costs directly</span>
                </div>
                
                <div style={{
                  border: '1px solid var(--outline-variant)',
                  borderRadius: '0.875rem',
                  overflow: 'hidden'
                }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead style={{ background: 'var(--surface-container-low, #f8fafc)', borderBottom: '1px solid var(--outline-variant)' }}>
                      <tr>
                        <th style={{ padding: '0.75rem 1rem', fontSize: '0.75rem', fontWeight: 800, color: 'var(--on-surface-variant)', textTransform: 'uppercase' }}>Tooth</th>
                        <th style={{ padding: '0.75rem 1rem', fontSize: '0.75rem', fontWeight: 800, color: 'var(--on-surface-variant)', textTransform: 'uppercase' }}>Treatment</th>
                        <th style={{ padding: '0.75rem 1rem', fontSize: '0.75rem', fontWeight: 800, color: 'var(--on-surface-variant)', textTransform: 'uppercase', width: '120px' }}>Cost (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {current.treatments.map((t, idx) => (
                        <tr key={t.id} style={{ borderBottom: idx < current.treatments!.length - 1 ? '1px solid var(--outline-variant)' : 'none' }}>
                          <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', fontWeight: 600 }}>{t.toothNumber}</td>
                          <td style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', color: 'var(--on-surface)' }}>{t.notes || current.treatmentType || 'General'}</td>
                          <td style={{ padding: '0.5rem 1rem' }}>
                            <input
                              type="number"
                              min="0"
                              className="form-input"
                              style={{ padding: '0.35rem 0.5rem', height: 'auto', fontSize: '0.85rem', fontWeight: 700 }}
                              value={t.cost?.toString() || ''}
                              onChange={e => {
                                let val = e.target.value === '' ? 0 : Number(e.target.value);
                                if (val < 0) val = 0;
                                const newTreatments = [...current.treatments!];
                                newTreatments[idx] = { ...t, cost: val };
                                setCurrent({ ...current, treatments: newTreatments });
                              }}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot style={{ background: 'var(--surface-container-low, #f8fafc)', borderTop: '1px solid var(--outline-variant)' }}>
                      <tr>
                        <td colSpan={2} style={{ padding: '0.75rem 1rem', fontSize: '0.85rem', fontWeight: 800, textAlign: 'right', color: 'var(--on-surface)' }}>Total:</td>
                        <td style={{ padding: '0.75rem 1rem', fontSize: '0.95rem', fontWeight: 800, color: 'var(--primary)' }}>
                          ₹{(current.treatments || []).reduce((sum, t) => sum + (t.cost || 0), 0).toLocaleString()}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}

            <div className="appt-modal-footer">
              <button type="button" className="btn" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn btn-primary">{mode === 'edit' ? 'Update' : 'Schedule'}</button>
            </div>
          </form>
        </div>
      </div>

      <AppointmentAddPatientModal
        isOpen={showAddPatientModal}
        initialName={patientSearch.trim()}
        onClose={() => setShowAddPatientModal(false)}
        onAddPatient={handleAddNewPatient}
      />
    </>
  );
};
