'use client';

import React from 'react';
import { Appointment, Patient, Invoice } from '@/types';
import { ChevronLeft, ChevronRight, MessageCircle, Plus, CalendarDays, Globe, Link as LinkIcon } from 'lucide-react';
import { MONTH_NAMES, WEEKDAYS, toDateStr, isToday, getPatientBalance } from '../utils/appointmentHelpers';

interface AppointmentCalendarViewProps {
  viewYear: number;
  viewMonth: number;
  selectedDate: string;
  calendarDays: Array<{ day: number; month: number; year: number; isCurrentMonth: boolean }>;
  apptsByDate: Record<string, Appointment[]>;
  dayAppointments: Appointment[];
  patients: Patient[];
  invoices: Invoice[];
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onGoToday: () => void;
  onSelectDate: (d: string) => void;
  onOpenAdd: (d?: string) => void;
  onOpenEdit: (appt: Appointment) => void;
  onOpenPrescription: (appt: Appointment) => void;
  onQuickView: (appt: Appointment) => void;
  onStatusChange: (appt: Appointment, status: Appointment['status']) => void;
  onDelete: (id: string) => void;
  onSendAllReminders: () => void;
}

export const AppointmentCalendarView: React.FC<AppointmentCalendarViewProps> = ({
  viewYear,
  viewMonth,
  selectedDate,
  calendarDays,
  apptsByDate,
  dayAppointments,
  patients,
  invoices,
  onPrevMonth,
  onNextMonth,
  onGoToday,
  onSelectDate,
  onOpenAdd,
  onOpenEdit,
  onOpenPrescription,
  onQuickView,
  onStatusChange,
  onDelete,
  onSendAllReminders,
}) => {
  const selParts = selectedDate.split('-');
  const selDateObj = new Date(+selParts[0], +selParts[1] - 1, +selParts[2]);
  const selLabel = selDateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  return (
    <div className="cal-layout">
      {/* ═══ Calendar Card ═══ */}
      <div className="cal-card">
        {/* Month nav */}
        <div className="cal-nav">
          <button className="cal-nav-btn" onClick={onPrevMonth}><ChevronLeft size={20} /></button>
          <h2 className="cal-nav-title">{MONTH_NAMES[viewMonth]} {viewYear}</h2>
          <button className="cal-nav-btn" onClick={onNextMonth}><ChevronRight size={20} /></button>
          <button className="cal-today-btn" onClick={onGoToday}>Today</button>
        </div>

        {/* Weekday headers */}
        <div className="cal-grid cal-weekdays">
          {WEEKDAYS.map(w => (
            <div key={w} className="cal-weekday">{w}</div>
          ))}
        </div>

        {/* Day cells */}
        <div className="cal-grid cal-days">
          {calendarDays.map((cell, i) => {
            const dateStr = toDateStr(cell.year, cell.month, cell.day);
            const appts = apptsByDate[dateStr] || [];
            const isSel = dateStr === selectedDate;
            const isTod = isToday(cell.year, cell.month, cell.day);

            return (
              <button
                key={i}
                className={`cal-day ${!cell.isCurrentMonth ? 'cal-day-outside' : ''} ${isSel ? 'cal-day-selected' : ''} ${isTod ? 'cal-day-today' : ''}`}
                onClick={() => onSelectDate(dateStr)}
                onDoubleClick={() => { onSelectDate(dateStr); onOpenAdd(dateStr); }}
              >
                <span className="cal-day-num">{cell.day}</span>
                {appts.length > 0 && (
                  <div className="cal-day-dots">
                    {appts.slice(0, 3).map((a, j) => (
                      <span key={j} className={`cal-dot cal-dot-${a.status === 'Completed' ? 'green' : a.status === 'Cancelled' ? 'red' : 'blue'}`} />
                    ))}
                    {appts.length > 3 && <span className="cal-dot-more">+{appts.length - 3}</span>}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ═══ Right Side Panel — Selected Day ═══ */}
      <div className="cal-side">
        <div className="cal-side-header">
          <h3 className="cal-side-title">{selLabel}</h3>
          <div className="cal-side-actions" style={{ display: 'flex', gap: '0.4rem', flexShrink: 0 }}>
            {dayAppointments.filter(a => a.status === 'Scheduled').length > 0 && (
              <button
                className="btn btn-sm btn-whatsapp"
                onClick={onSendAllReminders}
                title="Send WhatsApp reminders to all scheduled patients"
                style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 0.8rem' }}
              >
                <MessageCircle size={14} strokeWidth={2.5} /> Remind
              </button>
            )}
            <button className="btn btn-primary btn-sm" onClick={() => onOpenAdd()} style={{ padding: '0.4rem 0.8rem' }}>
              <Plus size={14} /> Book
            </button>
          </div>
        </div>

        {dayAppointments.length === 0 ? (
          <div className="cal-side-empty">
            <CalendarDays size={40} strokeWidth={1} />
            <p>No appointments for this day</p>
            <button className="btn btn-primary btn-sm" onClick={() => onOpenAdd()}>
              <Plus size={14} /> Schedule one
            </button>
          </div>
        ) : (
          <div className="cal-side-list">
            {dayAppointments.map(a => {
              const patient = patients.find(p => p.id === a.patientId);
              const apptCost = (a.treatments || []).reduce((s, t) => s + (t.cost || 0), 0);
              const statusColor = a.status === 'Completed' ? '#10b981' : a.status === 'Cancelled' ? '#ef4444' : '#0ea5e9';
              const statusBg = a.status === 'Completed' ? '#ecfdf5' : a.status === 'Cancelled' ? '#fef2f2' : '#f0f9ff';
              const hasRx = (a.prescription && a.prescription.length > 0) || a.notes || a.diagnosis;
              const balanceDue = patient ? getPatientBalance(patient.id, invoices) : 0;

              return (
                <div key={a.id} className="cal-appt-card" style={{ 
                  padding: '0.85rem 1rem',
                  margin: '0.6rem 0',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.4rem',
                  borderLeft: `4px solid ${statusColor}`,
                  background: 'white',
                  borderRadius: '1rem',
                  boxShadow: '0 2px 12px rgba(0,0,0,0.05)',
                  overflow: 'hidden',
                }}>
                  {/* Row 1: Name + Cost */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', overflow: 'hidden', flex: 1, flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 700, fontSize: '0.97rem', color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {patient?.name || 'Unknown'}
                      </span>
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
                          Balance: ₹{balanceDue.toLocaleString()}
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
                          flexShrink: 0,
                        }}>
                          <Globe size={10} /> Online
                        </span>
                      )}
                    </div>
                    {apptCost > 0 && (
                      <span style={{ fontWeight: 800, fontSize: '1rem', color: '#1e293b', whiteSpace: 'nowrap', flexShrink: 0 }}>
                        ₹{apptCost.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>

                  {/* Row 2: Status + Actions */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <select
                      value={a.status}
                      onChange={e => onStatusChange(a, e.target.value as Appointment['status'])}
                      style={{
                        fontSize: '0.72rem', fontWeight: 700,
                        padding: '0.18rem 0.55rem',
                        borderRadius: '1rem',
                        background: statusBg, color: statusColor,
                        border: 'none', cursor: 'pointer',
                        textTransform: 'lowercase', flexShrink: 0
                      }}
                    >
                      <option value="Scheduled">scheduled</option>
                      <option value="Completed">completed</option>
                      <option value="Cancelled">cancelled</option>
                    </select>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.1rem' }}>
                      {a.status === 'Completed' && (
                        <button 
                          className="btn btn-sm" 
                          onClick={() => onOpenPrescription(a)}
                          style={{ 
                            background: '#e0f2fe', color: '#0ea5e9',
                            padding: '0.2rem 0.6rem', borderRadius: '1.5rem',
                            fontWeight: 600, fontSize: '0.72rem',
                            display: 'flex', alignItems: 'center', gap: '0.2rem',
                            border: 'none', cursor: 'pointer', whiteSpace: 'nowrap'
                          }}
                        >
                          <LinkIcon size={11} /> {hasRx ? 'View Rx' : 'Rx'}
                        </button>
                      )}
                      <button 
                        onClick={() => onQuickView(a)}
                        style={{ background: 'none', border: 'none', color: '#0ea5e9', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', padding: '0.2rem 0.4rem' }}
                      >
                        View
                      </button>
                      <button 
                        onClick={() => onOpenEdit(a)}
                        style={{ background: 'none', border: 'none', color: '#64748b', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', padding: '0.2rem 0.4rem' }}
                      >
                        Edit
                      </button>
                      <button 
                        onClick={() => { if (confirm('Delete?')) onDelete(a.id); }}
                        style={{ background: 'none', border: 'none', color: '#f87171', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', padding: '0.2rem 0.4rem' }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  {/* Row 3: Treatment + Date + Teeth */}
                  <div style={{ fontSize: '0.78rem', color: '#64748b', lineHeight: 1.5 }}>
                    <div>
                      {a.treatmentType && <span>{a.treatmentType} • </span>}
                      {(() => {
                        try { return new Date(a.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); }
                        catch { return a.date; }
                      })()} at {(() => {
                        const [h, m] = a.time.split(':');
                        const hour = parseInt(h);
                        return `${hour > 12 ? hour - 12 : hour === 0 ? 12 : hour}:${m} ${hour >= 12 ? 'PM' : 'AM'}`;
                      })()}
                    </div>
                    {a.treatments && a.treatments.length > 0 && (
                      <div style={{ color: '#94a3b8', marginTop: '0.1rem' }}>
                        Tooth #{a.treatments.map(t => t.toothNumber).join(', ')}
                      </div>
                    )}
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
