'use client';

import React from 'react';
import { Appointment, Patient, Invoice, Clinic } from '@/types';
import { ChevronLeft, ChevronRight, MessageCircle, Plus, CalendarDays, Globe, Eye, Trash2 } from 'lucide-react';
import { pad, toDateStr, getTreatmentColor, getPatientBalance, sendWhatsAppReminder, getPendingLabOrderForAppointment } from '../utils/appointmentHelpers';
import { useLabOrdersStore } from '@/store';

interface AppointmentDailyViewProps {
  selectedDate: string;
  onSelectDate: (d: string) => void;
  appointments: Appointment[];
  patients: Patient[];
  invoices: Invoice[];
  activeClinic: Clinic | null;
  onStatusChange: (appt: Appointment, status: Appointment['status']) => void;
  onOpenAdd: (date?: string) => void;
  onOpenEdit: (appt: Appointment) => void;
  onQuickView: (appt: Appointment) => void;
  onDelete: (id: string) => void;
}

export const AppointmentDailyView: React.FC<AppointmentDailyViewProps> = ({
  selectedDate,
  onSelectDate,
  appointments,
  patients,
  invoices,
  activeClinic,
  onStatusChange,
  onOpenAdd,
  onOpenEdit,
  onQuickView,
  onDelete,
}) => {
  const now = new Date();
  const labOrders = useLabOrdersStore((s) => s.labOrders);
  const dailyDateStr = selectedDate;
  const dailyDateObj = new Date(dailyDateStr + 'T00:00:00');
  const dailyLabel = dailyDateObj.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const dailyIsToday = dailyDateStr === toDateStr(now.getFullYear(), now.getMonth(), now.getDate());

  const dailyAppts = appointments
    .filter(a => a.date === dailyDateStr)
    .sort((a, b) => a.time.localeCompare(b.time));

  // Generate time slots from 8 AM to 9 PM
  const timeSlots: string[] = [];
  for (let h = 8; h <= 21; h++) {
    timeSlots.push(`${pad(h)}:00`);
  }

  // Stats for this day
  const scheduled = dailyAppts.filter(a => a.status === 'Scheduled').length;
  const completed = dailyAppts.filter(a => a.status === 'Completed').length;
  const cancelled = dailyAppts.filter(a => a.status === 'Cancelled').length;
  const totalRevenue = dailyAppts.reduce((s, a) => s + (a.treatments || []).reduce((t, tr) => t + (tr.cost || 0), 0), 0);

  // Navigate days
  const goPrevDay = () => {
    const d = new Date(dailyDateStr + 'T00:00:00');
    d.setDate(d.getDate() - 1);
    onSelectDate(d.toISOString().split('T')[0]);
  };
  const goNextDay = () => {
    const d = new Date(dailyDateStr + 'T00:00:00');
    d.setDate(d.getDate() + 1);
    onSelectDate(d.toISOString().split('T')[0]);
  };
  const goTodayDaily = () => {
    onSelectDate(toDateStr(now.getFullYear(), now.getMonth(), now.getDate()));
  };

  // Current time marker
  const nowHour = now.getHours();
  const nowMin = now.getMinutes();
  const currentTimePercent = dailyIsToday ? ((nowHour - 8) * 60 + nowMin) / (13 * 60) * 100 : -1;

  return (
    <div>
      {/* Day Navigation */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <button onClick={goPrevDay} style={{
            width: '36px', height: '36px', borderRadius: '0.75rem', border: '1px solid var(--outline-variant)',
            background: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
          }}><ChevronLeft size={18} /></button>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0 }}>
            {dailyLabel}
          </h2>
          <button onClick={goNextDay} style={{
            width: '36px', height: '36px', borderRadius: '0.75rem', border: '1px solid var(--outline-variant)',
            background: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
          }}><ChevronRight size={18} /></button>
          {!dailyIsToday && (
            <button onClick={goTodayDaily} style={{
              padding: '0.4rem 0.85rem', borderRadius: '0.6rem', border: '1px solid var(--primary)',
              background: 'var(--info-bg, #f0f9ff)', color: 'var(--primary)', fontWeight: 700,
              fontSize: '0.78rem', cursor: 'pointer',
            }}>Today</button>
          )}
          {dailyIsToday && (
            <span style={{
              padding: '0.3rem 0.7rem', borderRadius: '2rem', background: '#dcfce7',
              color: '#16a34a', fontWeight: 700, fontSize: '0.72rem',
            }}>● Today</span>
          )}
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {dailyAppts.filter(a => a.status === 'Scheduled').length > 0 && (
            <button 
              className="btn btn-sm" 
              onClick={() => { 
                dailyAppts.filter(a => a.status === 'Scheduled').forEach((a, i) => {
                  const pat = patients.find(p => p.id === a.patientId);
                  setTimeout(() => sendWhatsAppReminder(a, pat, activeClinic), i * 800);
                }); 
              }}
              style={{ background: '#dcfce7', color: '#16a34a', border: 'none', borderRadius: '0.6rem', fontWeight: 700, fontSize: '0.78rem', padding: '0.4rem 0.8rem', display: 'flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer' }}
            >
              <MessageCircle size={14} /> Remind All
            </button>
          )}
          <button className="btn btn-primary btn-sm" onClick={() => onOpenAdd(dailyDateStr)} style={{ padding: '0.4rem 0.8rem' }}>
            <Plus size={14} /> Book
          </button>
        </div>
      </div>

      {/* Day Stats Bar */}
      <div style={{
        display: 'flex', gap: '0.75rem', marginBottom: '1.25rem', flexWrap: 'wrap',
      }}>
        {[
          { label: 'Total', value: dailyAppts.length, color: '#334155', bg: '#f1f5f9' },
          { label: 'Upcoming', value: scheduled, color: '#0ea5e9', bg: '#f0f9ff' },
          { label: 'Completed', value: completed, color: '#10b981', bg: '#ecfdf5' },
          { label: 'Cancelled', value: cancelled, color: '#ef4444', bg: '#fef2f2' },
          { label: 'Revenue', value: `₹${totalRevenue.toLocaleString()}`, color: '#7c3aed', bg: '#f5f3ff' },
        ].map((s, i) => (
          <div key={i} style={{
            padding: '0.6rem 1rem', borderRadius: '0.75rem', background: s.bg,
            display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: '100px',
          }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--on-surface-variant)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>{s.label}</span>
            <span style={{ fontWeight: 800, fontSize: '1.05rem', color: s.color }}>{s.value}</span>
          </div>
        ))}
      </div>

      {/* Timeline */}
      <div className="card" style={{
        padding: 0, overflow: 'hidden', borderRadius: '1.5rem',
        border: '1px solid var(--outline-variant)', background: 'white',
      }}>
        {dailyAppts.length === 0 ? (
          <div style={{ padding: '4rem 2rem', textAlign: 'center' }}>
            <CalendarDays size={48} strokeWidth={1} style={{ color: 'var(--on-surface-variant)', opacity: 0.3, marginBottom: '1rem' }} />
            <p style={{ fontWeight: 600, color: 'var(--on-surface-variant)', marginBottom: '0.75rem' }}>No appointments on this day</p>
            <button className="btn btn-primary btn-sm" onClick={() => onOpenAdd(dailyDateStr)}>
              <Plus size={14} /> Schedule one
            </button>
          </div>
        ) : (
          <div style={{ position: 'relative' }}>
            {/* Current time indicator */}
            {currentTimePercent >= 0 && currentTimePercent <= 100 && (
              <div style={{
                position: 'absolute', left: '80px', right: 0, zIndex: 10,
                top: `${currentTimePercent}%`, display: 'flex', alignItems: 'center',
              }}>
                <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#ef4444', flexShrink: 0, marginLeft: '-4px' }} />
                <div style={{ flex: 1, height: '2px', background: '#ef4444' }} />
              </div>
            )}

            {timeSlots.map((slot, si) => {
              const slotH = parseInt(slot.split(':')[0]);
              const slotAppts = dailyAppts.filter(a => {
                const aH = parseInt(a.time.split(':')[0]);
                return aH === slotH;
              });
              const h12 = slotH > 12 ? slotH - 12 : slotH === 0 ? 12 : slotH;
              const ampm = slotH >= 12 ? 'PM' : 'AM';

              return (
                <div key={si} style={{
                  display: 'flex', minHeight: slotAppts.length > 0 ? 'auto' : '48px',
                  borderBottom: si < timeSlots.length - 1 ? '1px solid rgba(0,0,0,0.04)' : 'none',
                }}>
                  {/* Time label */}
                  <div style={{
                    width: '80px', flexShrink: 0, padding: '0.6rem 0.75rem',
                    fontSize: '0.78rem', fontWeight: 600, color: '#94a3b8',
                    borderRight: '1px solid rgba(0,0,0,0.04)', textAlign: 'right',
                  }}>
                    {h12} {ampm}
                  </div>

                  {/* Appointments in this slot */}
                  <div style={{ flex: 1, padding: slotAppts.length > 0 ? '0.4rem 0.75rem' : '0', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    {slotAppts.map(a => {
                      const patient = patients.find(p => p.id === a.patientId);
                      const cost = (a.treatments || []).reduce((s, t) => s + (t.cost || 0), 0);
                      const statusColor = a.status === 'Completed' ? '#10b981' : a.status === 'Cancelled' ? '#ef4444' : '#0ea5e9';
                      const statusBg = a.status === 'Completed' ? '#ecfdf5' : a.status === 'Cancelled' ? '#fef2f2' : '#f0f9ff';
                      const accentColor = getTreatmentColor(a.treatmentType || '');
                      const balanceDue = patient ? getPatientBalance(patient.id, invoices) : 0;
                      const pendingLab = getPendingLabOrderForAppointment(a, labOrders);

                      return (
                        <div key={a.id} style={{
                          display: 'flex', alignItems: 'center', gap: '0.75rem',
                          padding: '0.75rem 1rem', borderRadius: '0.875rem',
                          background: `linear-gradient(135deg, ${accentColor}08, ${accentColor}04)`,
                          border: `1px solid ${accentColor}20`,
                          borderLeft: `4px solid ${accentColor}`,
                          transition: 'all 0.15s',
                          cursor: 'pointer',
                        }} onClick={() => onOpenEdit(a)}>
                          {/* Time */}
                          <div style={{ fontWeight: 800, fontSize: '0.9rem', color: accentColor, minWidth: '48px' }}>
                            {a.time}
                          </div>
                          {/* Patient & Treatment */}
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.15rem', flexWrap: 'wrap' }}>
                              <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#1e293b' }}>{patient?.name || 'Unknown'}</span>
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
                              {pendingLab && (
                                <span style={{
                                  fontSize: '0.65rem',
                                  fontWeight: 800,
                                  padding: '0.1rem 0.45rem',
                                  borderRadius: '0.4rem',
                                  background: '#fff1f2',
                                  color: '#e11d48',
                                  border: '1px solid #fecdd3',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.2rem'
                                }} title={`Lab Order ${pendingLab.labOrderNumber} from ${pendingLab.labName} not marked received (Expected: ${pendingLab.expectedDate})`}>
                                  ⚠️ Lab Pending (#{pendingLab.toothNumber})
                                </span>
                              )}
                              <span style={{
                                fontSize: '0.65rem', fontWeight: 700, padding: '0.1rem 0.45rem',
                                borderRadius: '0.4rem', background: statusBg, color: statusColor,
                              }}>{a.status}</span>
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
                            <div style={{ fontSize: '0.78rem', color: '#64748b', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                              {a.treatmentType && <span>🦷 {a.treatmentType}</span>}
                              {patient?.phone && <span>📞 {patient.phone}</span>}
                              {a.treatments && a.treatments.length > 0 && <span>Tooth #{a.treatments.map(t => t.toothNumber).join(', ')}</span>}
                            </div>
                          </div>
                          {/* Cost & Actions */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>
                            {cost > 0 && <span style={{ fontWeight: 800, fontSize: '1rem', color: '#1e293b' }}>₹{cost.toLocaleString()}</span>}
                            <select
                              value={a.status}
                              onClick={e => e.stopPropagation()}
                              onChange={e => { e.stopPropagation(); onStatusChange(a, e.target.value as Appointment['status']); }}
                              style={{
                                fontSize: '0.7rem', fontWeight: 700, padding: '0.2rem 0.5rem',
                                borderRadius: '0.5rem', background: statusBg, color: statusColor,
                                border: 'none', cursor: 'pointer',
                              }}
                            >
                              <option value="Scheduled">Scheduled</option>
                              <option value="Completed">Completed</option>
                              <option value="Cancelled">Cancelled</option>
                            </select>
                            <button onClick={e => { e.stopPropagation(); sendWhatsAppReminder(a, patient, activeClinic); }} style={{
                              background: 'none', border: 'none', color: '#25D366', cursor: 'pointer', padding: '0.3rem',
                            }} title="WhatsApp"><MessageCircle size={16} /></button>
                            <button onClick={e => { e.stopPropagation(); onQuickView(a); }} style={{
                              background: 'none', border: 'none', color: '#0ea5e9', cursor: 'pointer', padding: '0.3rem',
                            }} title="Quick View"><Eye size={16} /></button>
                            <button onClick={e => { e.stopPropagation(); if (confirm('Delete?')) onDelete(a.id); }} style={{
                              background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', padding: '0.3rem',
                            }} title="Delete"><Trash2 size={16} /></button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
