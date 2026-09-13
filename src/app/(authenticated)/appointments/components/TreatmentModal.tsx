'use client';

import React, { useState } from 'react';
import { Appointment, Treatment } from '@/types';
import { X, Stethoscope } from 'lucide-react';

interface TreatmentModalProps {
  appointmentId: string | null;
  appointments: Appointment[];
  onClose: () => void;
  onSave: (apptId: string, treatment: Partial<Treatment>) => void;
}

export const TreatmentModal: React.FC<TreatmentModalProps> = ({
  appointmentId,
  appointments,
  onClose,
  onSave,
}) => {
  const [newTreatment, setNewTreatment] = useState<Partial<Treatment>>({});

  if (!appointmentId) return null;
  const appt = appointments.find(a => a.id === appointmentId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(appointmentId, newTreatment);
    setNewTreatment({});
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="appt-modal" style={{ width: '500px' }} onClick={e => e.stopPropagation()}>
        <div className="appt-modal-header">
          <h2 className="appt-modal-title"><Stethoscope size={22} color="var(--primary)" /> Add Treatment</h2>
          <button className="btn btn-icon" onClick={onClose}><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="appt-modal-body">
          <div className="form-group">
            <label className="appt-label">Tooth Number</label>
            <input required className="form-input" placeholder="e.g. 14, 26" value={newTreatment.toothNumber || ''} onChange={e => setNewTreatment({ ...newTreatment, toothNumber: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="appt-label">Treatment Notes</label>
            <textarea required className="form-textarea" rows={3} placeholder="Describe the treatment procedure..." value={newTreatment.notes || ''} onChange={e => setNewTreatment({ ...newTreatment, notes: e.target.value })} />
          </div>
          <div className="grid grid-2 gap-4">
            <div className="form-group">
              <label className="appt-label">Cost (₹)</label>
              <input type="number" required min="0" className="form-input" placeholder="1000" value={newTreatment.cost ?? ''} onChange={e => setNewTreatment({ ...newTreatment, cost: Number(e.target.value) })} />
            </div>
            <div className="form-group">
              <label className="appt-label">Follow-up Date</label>
              <input type="date" className="form-input" value={newTreatment.followUpDate || ''} onChange={e => setNewTreatment({ ...newTreatment, followUpDate: e.target.value })} />
            </div>
          </div>
          {appt?.treatmentType === 'Implant' && (
            <div className="form-group">
              <label className="appt-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><rect x="7" y="7" width="3" height="3"></rect><rect x="14" y="7" width="3" height="3"></rect><rect x="7" y="14" width="3" height="3"></rect><rect x="14" y="14" width="3" height="3"></rect></svg>
                Implant QR Code Number
              </label>
              <input className="form-input" placeholder="Scan or enter QR code number..." value={newTreatment.qrCode || ''} onChange={e => setNewTreatment({ ...newTreatment, qrCode: e.target.value })} />
            </div>
          )}
          <div className="appt-modal-footer">
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary">Add Treatment</button>
          </div>
        </form>
      </div>
    </div>
  );
};
