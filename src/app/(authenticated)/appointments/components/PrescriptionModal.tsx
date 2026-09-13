'use client';

import React, { useState, useEffect } from 'react';
import { Appointment, RxItem } from '@/types';
import { X, Stethoscope, Plus, FileText, Printer } from 'lucide-react';

interface PrescriptionModalProps {
  appointmentId: string | null;
  appointments: Appointment[];
  onClose: () => void;
  onSave: (apptId: string, data: { prescription: RxItem[]; notes: string; diagnosis: string }) => void;
  onPrint: (apptWithRx: Appointment) => void;
}

export const PrescriptionModal: React.FC<PrescriptionModalProps> = ({
  appointmentId,
  appointments,
  onClose,
  onSave,
  onPrint,
}) => {
  const [rxItems, setRxItems] = useState<RxItem[]>([]);
  const [rxNotes, setRxNotes] = useState('');
  const [rxDiagnosis, setRxDiagnosis] = useState('');

  useEffect(() => {
    if (appointmentId) {
      const appt = appointments.find(a => a.id === appointmentId);
      if (appt) {
        setRxItems(appt.prescription || []);
        setRxNotes(appt.notes || '');
        setRxDiagnosis(appt.diagnosis || '');
      }
    }
  }, [appointmentId, appointments]);

  if (!appointmentId) return null;

  const addRxItem = () => {
    setRxItems([...rxItems, { medicineName: '', dosage: '', frequency: '', duration: '', instructions: '' }]);
  };

  const updateRxItem = (idx: number, field: keyof RxItem, val: string) => {
    const updated = [...rxItems];
    updated[idx] = { ...updated[idx], [field]: val };
    setRxItems(updated);
  };

  const removeRxItem = (idx: number) => {
    setRxItems(rxItems.filter((_, i) => i !== idx));
  };

  const handleSave = () => {
    onSave(appointmentId, { prescription: rxItems, notes: rxNotes, diagnosis: rxDiagnosis });
    onClose();
  };

  const handlePrint = () => {
    const appt = appointments.find(a => a.id === appointmentId);
    if (appt) {
      onPrint({ ...appt, prescription: rxItems, notes: rxNotes, diagnosis: rxDiagnosis });
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" style={{ width: '800px', maxWidth: '95vw', padding: 0 }} onClick={e => e.stopPropagation()}>
        <div className="modal-header" style={{ padding: '1.5rem', borderBottom: '1px solid var(--outline-variant)' }}>
          <div>
            <h2 className="modal-title">Prescription & Clinical Notes</h2>
            <p className="modal-subtitle">Add medications and visit details</p>
          </div>
          <button className="btn btn-icon" onClick={onClose}><X size={20} /></button>
        </div>

        <div className="modal-body" style={{ maxHeight: '70vh', overflowY: 'auto', padding: '1.5rem' }}>
          {/* Diagnosis */}
          <div style={{ marginBottom: '1.5rem' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--on-surface)', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Stethoscope size={18} style={{ color: 'var(--primary)' }} /> Diagnosis
            </h3>
            <input
              className="form-input"
              style={{ borderRadius: '0.75rem', background: 'white' }}
              value={rxDiagnosis}
              onChange={e => setRxDiagnosis(e.target.value)}
              placeholder="e.g. Acute Pulpitis, Dental Caries, Gingivitis"
            />
          </div>

          {/* Prescription Items */}
          <div style={{ marginBottom: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--on-surface)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Plus size={18} style={{ color: 'var(--primary)' }} /> Medicines
              </h3>
              <button className="btn btn-sm btn-outline" onClick={addRxItem}>
                <Plus size={14} /> Add Medicine
              </button>
            </div>

            <div className="table-wrapper" style={{ border: '1px solid var(--outline-variant)', borderRadius: '0.75rem', overflowX: 'auto', background: 'white' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', minWidth: '750px' }}>
                <thead>
                  <tr style={{ background: 'var(--surface-container-low)', textAlign: 'left' }}>
                    <th style={{ padding: '0.75rem 0.5rem', width: '50px', textAlign: 'center' }}></th>
                    <th style={{ padding: '0.75rem 0.5rem', fontSize: '0.75rem', fontWeight: 800, width: '28%', color: 'var(--on-surface-variant)' }}>MEDICINE NAME</th>
                    <th style={{ padding: '0.75rem 0.5rem', fontSize: '0.75rem', fontWeight: 800, width: '15%', color: 'var(--on-surface-variant)' }}>DOSAGE</th>
                    <th style={{ padding: '0.75rem 0.5rem', fontSize: '0.75rem', fontWeight: 800, width: '15%', color: 'var(--on-surface-variant)' }}>FREQ</th>
                    <th style={{ padding: '0.75rem 0.5rem', fontSize: '0.75rem', fontWeight: 800, width: '12%', color: 'var(--on-surface-variant)' }}>DUR</th>
                    <th style={{ padding: '0.75rem 0.5rem', fontSize: '0.75rem', fontWeight: 800, width: '25%', color: 'var(--on-surface-variant)' }}>NOTES</th>
                  </tr>
                </thead>
                <tbody>
                  {rxItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ padding: '2rem', textAlign: 'center', color: 'var(--on-surface-variant)', fontSize: '0.88rem', background: 'white' }}>
                        No medicines added. Click &quot;Add Medicine&quot; to start.
                      </td>
                    </tr>
                  ) : (
                    rxItems.map((item, idx) => (
                      <tr key={idx} style={{ background: 'white', borderTop: '1px solid var(--outline-variant)' }}>
                        <td style={{ padding: '0.35rem', textAlign: 'center' }}>
                          <button 
                            type="button"
                            onClick={() => removeRxItem(idx)}
                            style={{ 
                              width: '28px',
                              height: '28px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              background: 'rgba(239, 68, 68, 0.1)', 
                              color: 'var(--danger)', 
                              border: '1px solid rgba(239, 68, 68, 0.2)',
                              borderRadius: '0.4rem',
                              cursor: 'pointer',
                            }}
                            title="Remove row"
                          >
                            <X size={14} strokeWidth={3} />
                          </button>
                        </td>
                        <td style={{ padding: '0.35rem' }}>
                          <input className="form-input" style={{ width: '100%', border: '1px solid var(--outline-variant)', background: 'var(--surface-container-low)', fontSize: '0.8rem', height: '2.4rem', padding: '0 0.5rem' }} value={item.medicineName} onChange={e => updateRxItem(idx, 'medicineName', e.target.value)} placeholder="Medicine Name" />
                        </td>
                        <td style={{ padding: '0.35rem' }}>
                          <input className="form-input" style={{ width: '100%', border: '1px solid var(--outline-variant)', background: 'var(--surface-container-low)', fontSize: '0.8rem', height: '2.4rem', padding: '0 0.5rem' }} value={item.dosage} onChange={e => updateRxItem(idx, 'dosage', e.target.value)} placeholder="1 tab" />
                        </td>
                        <td style={{ padding: '0.35rem' }}>
                          <input className="form-input" style={{ width: '100%', border: '1px solid var(--outline-variant)', background: 'var(--surface-container-low)', fontSize: '0.8rem', height: '2.4rem', padding: '0 0.5rem' }} value={item.frequency} onChange={e => updateRxItem(idx, 'frequency', e.target.value)} placeholder="1-0-1" />
                        </td>
                        <td style={{ padding: '0.35rem' }}>
                          <input className="form-input" style={{ width: '100%', border: '1px solid var(--outline-variant)', background: 'var(--surface-container-low)', fontSize: '0.8rem', height: '2.4rem', padding: '0 0.5rem' }} value={item.duration} onChange={e => updateRxItem(idx, 'duration', e.target.value)} placeholder="5d" />
                        </td>
                        <td style={{ padding: '0.35rem' }}>
                          <input className="form-input" style={{ width: '100%', border: '1px solid var(--outline-variant)', background: 'var(--surface-container-low)', fontSize: '0.8rem', height: '2.4rem', padding: '0 0.5rem' }} value={item.instructions} onChange={e => updateRxItem(idx, 'instructions', e.target.value)} placeholder="Eat after food" />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Notes */}
          <div>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--on-surface)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <FileText size={18} style={{ color: 'var(--primary)' }} /> Clinical Notes
            </h3>
            <textarea
              className="form-textarea"
              rows={4}
              value={rxNotes}
              onChange={e => setRxNotes(e.target.value)}
              placeholder="Record diagnosis, observations, or general advice for the patient..."
              style={{ borderRadius: '0.75rem', background: 'white' }}
            />
          </div>
        </div>

        <div className="modal-footer" style={{ borderTop: '1px solid var(--outline-variant)', padding: '1.25rem 1.5rem', display: 'flex', justifyContent: 'space-between', background: 'var(--surface-container-lowest)' }}>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button 
              className="btn btn-outline" 
              onClick={handlePrint}
              disabled={rxItems.length === 0 && !rxNotes && !rxDiagnosis}
            >
              <Printer size={16} /> Print Prescription
            </button>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" onClick={handleSave}>Save Rx & Notes</button>
          </div>
        </div>
      </div>
    </div>
  );
};
