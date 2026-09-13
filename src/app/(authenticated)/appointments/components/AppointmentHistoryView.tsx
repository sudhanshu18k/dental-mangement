'use client';

import React, { useState, useMemo } from 'react';
import { Appointment, Patient, Invoice } from '@/types';
import { Globe, Link as LinkIcon, Eye, Edit2, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { getPatientBalance } from '../utils/appointmentHelpers';

interface AppointmentHistoryViewProps {
  appointments: Appointment[];
  patients: Patient[];
  invoices: Invoice[];
  onStatusChange: (appt: Appointment, newStatus: Appointment['status']) => void;
  onOpenPrescription: (appt: Appointment) => void;
  onQuickView: (appt: Appointment) => void;
  onEdit: (appt: Appointment) => void;
  onDelete: (apptId: string) => void;
}

export const AppointmentHistoryView: React.FC<AppointmentHistoryViewProps> = ({
  appointments,
  patients,
  invoices,
  onStatusChange,
  onOpenPrescription,
  onQuickView,
  onEdit,
  onDelete,
}) => {
  const [historyPage, setHistoryPage] = useState(1);
  const historyPerPage = 15;

  const sortedAppointments = useMemo(() => {
    return [...appointments].sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  }, [appointments]);

  const historyTotalPages = Math.ceil(sortedAppointments.length / historyPerPage) || 1;
  const historyStartIdx = (historyPage - 1) * historyPerPage;
  const historyPaginated = sortedAppointments.slice(historyStartIdx, historyStartIdx + historyPerPage);

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      <div className="table-wrapper" style={{ border: 'none', borderRadius: 0 }}>
        <table>
          <thead>
            <tr>
              <th>Date & Time</th>
              <th>Patient</th>
              <th>Treatment</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {historyPaginated.length === 0 ? (
              <tr><td colSpan={5} className="empty-state">No appointments found.</td></tr>
            ) : (
              historyPaginated.map(a => {
                const patient = patients.find(p => p.id === a.patientId);
                const statusColor = a.status === 'Completed' ? '#10b981' : a.status === 'Cancelled' ? '#ef4444' : '#0ea5e9';
                const statusBg = a.status === 'Completed' ? '#ecfdf5' : a.status === 'Cancelled' ? '#fef2f2' : '#f0f9ff';
                const hasRx = (a.prescription && a.prescription.length > 0) || a.notes || a.diagnosis;
                const balanceDue = patient ? getPatientBalance(patient.id, invoices) : 0;

                return (
                  <tr key={a.id}>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--on-surface)' }}>
                        {new Date(a.date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}
                      </div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{a.time}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
                        {patient?.name || 'Unknown'}
                        {balanceDue > 0 && (
                          <span style={{
                            fontSize: '0.65rem',
                            fontWeight: 700,
                            padding: '0.1rem 0.45rem',
                            borderRadius: '0.4rem',
                            background: '#fef2f2',
                            color: '#ef4444',
                            border: '1px solid rgba(239, 68, 68, 0.15)',
                            display: 'inline-flex',
                            alignItems: 'center',
                          }}>
                            Balance Due: ₹{balanceDue.toLocaleString()}
                          </span>
                        )}
                        {a.source === 'online_booking' && (
                          <span style={{
                            fontSize: '0.65rem',
                            fontWeight: 700,
                            padding: '0.1rem 0.45rem',
                            borderRadius: '0.4rem',
                            background: '#e0f2fe',
                            color: '#0369a1',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.2rem',
                          }}>
                            <Globe size={10} /> Online
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{patient?.phone}</div>
                    </td>
                    <td>{a.treatmentType || '-'}</td>
                    <td>
                      <select
                        value={a.status}
                        onChange={e => onStatusChange(a, e.target.value as Appointment['status'])}
                        style={{
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          padding: '0.2rem 0.6rem',
                          borderRadius: '1rem',
                          background: statusBg,
                          color: statusColor,
                          border: 'none',
                          cursor: 'pointer',
                          textTransform: 'capitalize'
                        }}
                      >
                        <option value="Scheduled">Scheduled</option>
                        <option value="Completed">Completed</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        {a.status === 'Completed' && (
                          <button 
                            className="btn btn-sm" 
                            onClick={() => onOpenPrescription(a)}
                            style={{ 
                              background: '#e0f2fe', 
                              color: '#0ea5e9',
                              padding: '0.3rem 0.6rem',
                              borderRadius: '0.5rem',
                              fontWeight: 600,
                              fontSize: '0.78rem',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              border: 'none',
                              cursor: 'pointer'
                            }}
                          >
                            <LinkIcon size={14} /> {hasRx ? 'Rx' : 'Add Rx'}
                          </button>
                        )}
                        <button className="btn btn-icon" style={{ color: 'var(--primary)' }} title="Quick View" onClick={() => onQuickView(a)}><Eye size={16} /></button>
                        <button className="btn btn-icon" style={{ color: 'var(--warning)' }} title="Edit" onClick={() => onEdit(a)}><Edit2 size={16} /></button>
                        <button className="btn btn-icon btn-danger" title="Delete" onClick={() => { if(confirm('Delete appointment?')) onDelete(a.id); }}><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      
      {/* Pagination */}
      {sortedAppointments.length > 0 && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '0.85rem 1.25rem', borderTop: '1px solid var(--outline-variant)',
          background: 'rgba(0,0,0,0.01)', fontSize: '0.82rem', color: 'var(--on-surface-variant)',
        }}>
          <div>
            Showing <strong style={{ color: 'var(--on-surface)' }}>{historyStartIdx + 1}–{Math.min(historyStartIdx + historyPerPage, sortedAppointments.length)}</strong> of <strong style={{ color: 'var(--on-surface)' }}>{sortedAppointments.length}</strong> appointments
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            <button
              onClick={() => setHistoryPage(p => Math.max(1, p - 1))}
              disabled={historyPage <= 1}
              style={{
                width: '32px', height: '32px', borderRadius: '0.5rem',
                border: '1px solid var(--outline-variant)', background: 'white',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: historyPage <= 1 ? 'not-allowed' : 'pointer',
                opacity: historyPage <= 1 ? 0.4 : 1,
              }}
            ><ChevronLeft size={16} /></button>
            <div style={{ padding: '0 0.5rem', fontWeight: 600 }}>Page {historyPage} of {historyTotalPages}</div>
            <button
              onClick={() => setHistoryPage(p => Math.min(historyTotalPages, p + 1))}
              disabled={historyPage >= historyTotalPages}
              style={{
                width: '32px', height: '32px', borderRadius: '0.5rem',
                border: '1px solid var(--outline-variant)', background: 'white',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: historyPage >= historyTotalPages ? 'not-allowed' : 'pointer',
                opacity: historyPage >= historyTotalPages ? 0.4 : 1,
              }}
            ><ChevronRight size={16} /></button>
          </div>
        </div>
      )}
    </div>
  );
};
