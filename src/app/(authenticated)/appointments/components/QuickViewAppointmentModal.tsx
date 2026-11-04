'use client';

import React from 'react';
import { Appointment, Patient } from '@/types';
import { Eye, X, Edit2, AlertTriangle, FlaskConical } from 'lucide-react';
import { useLabOrdersStore } from '@/store';
import { getPendingLabOrderForAppointment } from '../utils/appointmentHelpers';

interface QuickViewAppointmentModalProps {
  appointment: Appointment | null;
  patient?: Patient;
  onClose: () => void;
  onEdit: (appt: Appointment) => void;
}

export const QuickViewAppointmentModal: React.FC<QuickViewAppointmentModalProps> = ({
  appointment,
  patient,
  onClose,
  onEdit,
}) => {
  if (!appointment) return null;

  const apptCost = (appointment.treatments || []).reduce((s, t) => s + (t.cost || 0), 0);
  const dateObj = new Date(appointment.date + 'T00:00:00');

  const labOrders = useLabOrdersStore((s) => s.labOrders);
  const pendingLabOrder = appointment ? getPendingLabOrderForAppointment(appointment, labOrders) : null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="appt-modal" style={{ maxWidth: '500px', width: '90%' }} onClick={e => e.stopPropagation()}>
        <div className="appt-modal-header" style={{ borderBottom: '1px solid var(--outline-variant)', paddingBottom: '1rem', marginBottom: '1rem' }}>
          <h2 className="appt-modal-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Eye size={22} color="var(--primary)" /> Appointment Details
          </h2>
          <button className="btn btn-icon" onClick={onClose}><X size={20} /></button>
        </div>
        <div style={{ padding: '0 1.5rem 1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: '0 0 0.25rem 0', color: 'var(--on-surface)' }}>{patient?.name || 'Unknown'}</h3>
              <div style={{ fontSize: '0.85rem', color: 'var(--on-surface-variant)' }}>{patient?.phone || 'No phone'}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontWeight: 700, color: 'var(--primary)', fontSize: '0.95rem' }}>{dateObj.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
              <div style={{ fontSize: '0.85rem', color: 'var(--on-surface-variant)', fontWeight: 600 }}>{appointment.time}</div>
            </div>
          </div>

          {pendingLabOrder && (
            <div style={{
              background: '#fff1f2',
              border: '1px solid #fecdd3',
              borderRadius: '0.75rem',
              padding: '0.75rem 1rem',
              marginBottom: '1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem'
            }}>
              <AlertTriangle size={18} color="#e11d48" style={{ flexShrink: 0 }} />
              <div style={{ fontSize: '0.8rem', color: '#9f1239', lineHeight: 1.4 }}>
                <strong>⚠️ Pending Lab Order:</strong> {pendingLabOrder.prostheticType} (Tooth #{pendingLabOrder.toothNumber}) from <strong>{pendingLabOrder.labName}</strong> is not received yet. (Expected: {pendingLabOrder.expectedDate}).
              </div>
            </div>
          )}

          <div style={{ 
            background: 'var(--surface-container-lowest)', 
            border: '1px solid var(--outline-variant)', 
            borderRadius: '0.75rem', 
            padding: '1rem', 
            marginBottom: '1.25rem' 
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--on-surface-variant)', fontWeight: 600, textTransform: 'uppercase' }}>Treatment</span>
              <span style={{ fontWeight: 700 }}>{appointment.treatmentType || 'N/A'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--on-surface-variant)', fontWeight: 600, textTransform: 'uppercase' }}>Status</span>
              <span style={{ 
                fontWeight: 700, 
                color: appointment.status === 'Completed' ? '#10b981' : appointment.status === 'Cancelled' ? '#ef4444' : '#0ea5e9',
                background: appointment.status === 'Completed' ? '#ecfdf5' : appointment.status === 'Cancelled' ? '#fef2f2' : '#f0f9ff',
                padding: '0.2rem 0.6rem',
                borderRadius: '1rem',
                fontSize: '0.75rem'
              }}>{appointment.status}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--on-surface-variant)', fontWeight: 600, textTransform: 'uppercase' }}>Total Cost</span>
              <span style={{ fontWeight: 800 }}>₹{apptCost.toLocaleString()}</span>
            </div>
          </div>

          {appointment.notes && (
            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--on-surface-variant)', textTransform: 'uppercase', marginBottom: '0.5rem', letterSpacing: '0.05em' }}>Doctor&apos;s Notes</div>
              <div style={{ 
                background: 'rgba(14, 165, 233, 0.05)', 
                borderLeft: '3px solid var(--primary)', 
                padding: '0.85rem 1rem', 
                borderRadius: '0 0.5rem 0.5rem 0',
                fontSize: '0.9rem',
                lineHeight: '1.6',
                color: 'var(--on-surface)'
              }}>
                {appointment.notes}
              </div>
            </div>
          )}
          
          {appointment.treatments && appointment.treatments.length > 0 && (
            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--on-surface-variant)', textTransform: 'uppercase', marginBottom: '0.5rem', letterSpacing: '0.05em' }}>Teeth Addressed</div>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                {appointment.treatments.map(t => (
                  <span key={t.id} style={{
                    background: 'white', border: '1px solid var(--outline-variant)', padding: '0.3rem 0.75rem',
                    borderRadius: '1rem', fontSize: '0.8rem', fontWeight: 600, boxShadow: '0 1px 2px rgba(0,0,0,0.05)', color: 'var(--on-surface)'
                  }}>Tooth #{t.toothNumber}</span>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
            <button className="btn" onClick={onClose}>Close</button>
            <button className="btn btn-primary" style={{ marginLeft: '0.75rem' }} onClick={() => {
              onClose();
              onEdit(appointment);
            }}>
              <Edit2 size={16} style={{ marginRight: '0.4rem' }} /> Edit Appointment
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
