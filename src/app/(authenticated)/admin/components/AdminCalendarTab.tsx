'use client';

import React from 'react';
import { CalendarDays } from 'lucide-react';
import { AdminStats } from '../types';

interface AdminCalendarTabProps {
  calendarMonth: Date;
  setCalendarMonth: React.Dispatch<React.SetStateAction<Date>>;
  stats: AdminStats[];
}

export const AdminCalendarTab: React.FC<AdminCalendarTabProps> = ({
  calendarMonth,
  setCalendarMonth,
  stats,
}) => {
  return (
    <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: 'linear-gradient(135deg, rgba(236,72,153,0.1), rgba(219,39,119,0.1))', color: '#db2777', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CalendarDays size={28} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0 }}>Subscription Calendar</h2>
            <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem', margin: '0.2rem 0 0 0' }}>Track upcoming renewals and expirations visually.</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <button 
            onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}
            style={{ padding: '0.5rem 1rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer', fontWeight: 700 }}
          >
            Previous
          </button>
          <div style={{ fontSize: '1.1rem', fontWeight: 800, minWidth: '150px', textAlign: 'center' }}>
            {calendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </div>
          <button 
            onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}
            style={{ padding: '0.5rem 1rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', background: '#fff', cursor: 'pointer', fontWeight: 700 }}
          >
            Next
          </button>
        </div>
      </div>

      <div className="card" style={{ padding: '2rem', borderRadius: '1.5rem', background: '#fff', border: '1px solid #f1f5f9' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '1rem', marginBottom: '1rem' }}>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
            <div key={day} style={{ textAlign: 'center', fontWeight: 800, color: '#94a3b8', fontSize: '0.8rem', textTransform: 'uppercase' }}>{day}</div>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '1rem' }}>
          {(() => {
            const year = calendarMonth.getFullYear();
            const month = calendarMonth.getMonth();
            const firstDay = new Date(year, month, 1).getDay();
            const daysInMonth = new Date(year, month + 1, 0).getDate();
            const cells = [];
            
            const today = new Date();
            const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

            // Empty cells before 1st
            for (let i = 0; i < firstDay; i++) {
              cells.push(<div key={`empty-${i}`} style={{ minHeight: '100px', background: '#f8fafc', borderRadius: '1rem', opacity: 0.5 }} />);
            }
            
            // Days
            for (let i = 1; i <= daysInMonth; i++) {
              const currentDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
              
              // Find clinics expiring on this day
              const expiringClinics = stats.filter(s => {
                if (!s.subEndDate || s.subEndDate === '-') return false;
                try {
                  const expiryDate = new Date(s.subEndDate);
                  const expiryDateStr = `${expiryDate.getFullYear()}-${String(expiryDate.getMonth() + 1).padStart(2, '0')}-${String(expiryDate.getDate()).padStart(2, '0')}`;
                  return expiryDateStr === currentDateStr;
                } catch { return false; }
              });

              const isToday = todayStr === currentDateStr;

              cells.push(
                <div key={i} style={{ 
                  minHeight: '120px', padding: '0.75rem', borderRadius: '1rem', 
                  background: isToday ? '#fff0f6' : '#ffffff', 
                  border: isToday ? '2px solid #fbcfe8' : '1px solid #f1f5f9',
                  display: 'flex', flexDirection: 'column'
                }}>
                  <div style={{ fontSize: '0.9rem', fontWeight: 800, color: isToday ? '#db2777' : '#64748b', marginBottom: '0.5rem' }}>{i}</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', flex: 1, overflowY: 'auto' }}>
                    {expiringClinics.map(s => (
                      <div key={s.clinicId} style={{ 
                        padding: '0.3rem 0.5rem', borderRadius: '0.5rem', fontSize: '0.7rem', fontWeight: 700,
                        background: s.subStatus === 'expired' ? '#fee2e2' : '#fef3c7',
                        color: s.subStatus === 'expired' ? '#dc2626' : '#d97706',
                        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
                      }} title={s.name || s.clinicName}>
                        {s.name || s.clinicName}
                      </div>
                    ))}
                  </div>
                </div>
              );
            }
            return cells;
          })()}
        </div>
      </div>
    </div>
  );
};
