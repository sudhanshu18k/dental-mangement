'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { Calendar as CalendarIcon, Clock, User, Phone, CheckCircle, AlertCircle, ChevronRight, ChevronLeft, ShieldAlert } from 'lucide-react';

type BookingStep = 'date_time' | 'details' | 'success';

export default function PublicBookingPage() {
  const params = useParams();
  const clinicId = params.clinicId as string;

  const [step, setStep] = useState<BookingStep>('date_time');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubscriptionExpired, setIsSubscriptionExpired] = useState(false);

  const [clinicName, setClinicName] = useState('Dental Clinic');
  
  // Date & Time Selection
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [slotsLoading, setSlotsLoading] = useState(false);

  // Patient Details
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const email = '';
  const [treatment, setTreatment] = useState('');
  const [notes, setNotes] = useState('');

  // Success Data
  const [successData, setSuccessData] = useState<{
    date: string;
    time: string;
  } | null>(null);

  // Generate next 14 days for date picker
  const [dateOptions, setDateOptions] = useState<{ date: string; label: string; dayName: string }[]>([]);

  useEffect(() => {
    const dates = [];
    const today = new Date();
    for (let i = 0; i < 14; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      
      // If it's today and past 6 PM (18:00), skip to avoid showing "No slots" immediately
      if (i === 0 && today.getHours() >= 18) {
        continue;
      }

      // Skip Sundays (0)
      if (d.getDay() !== 0) {
        const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
        dates.push({ date: dateStr, label, dayName });
      }
    }
    setDateOptions(dates);
    if (dates.length > 0) {
      setSelectedDate(dates[0].date);
    }
  }, []);

  // Fetch slots when date changes
  useEffect(() => {
    if (!clinicId || clinicId === 'null' || clinicId === 'undefined' || !selectedDate) {
      if (clinicId === 'null' || clinicId === 'undefined') {
        setError('Invalid clinic link. Please request a new link from the clinic.');
        setSlotsLoading(false);
      }
      return;
    }

    const fetchSlots = async () => {
      setSlotsLoading(true);
      setError(null);
      setSelectedTime('');
      try {
        const res = await fetch(`/api/book/slots?clinicId=${clinicId}&date=${selectedDate}`);
        const data = await res.json();
        
        if (data.isExpired) {
          setIsSubscriptionExpired(true);
          setError(data.error || 'Online booking is temporarily unavailable.');
          return;
        }

        if (!res.ok) throw new Error(data.error || 'Failed to fetch slots');
        
        setAvailableSlots(data.availableSlots || []);
        if (data.clinicName) setClinicName(data.clinicName);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setSlotsLoading(false);
      }
    };

    fetchSlots();
  }, [clinicId, selectedDate]);

  const handleNextStep = () => {
    if (step === 'date_time' && selectedDate && selectedTime) {
      setStep('details');
      setError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!name || !phone || !treatment) {
      setError('Please fill in all required fields');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clinicId,
          patientName: name,
          patientPhone: phone,
          patientEmail: email,
          treatmentType: treatment,
          date: selectedDate,
          time: selectedTime,
          notes,
        }),
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Booking failed');

      setSuccessData(data.confirmation);
      setStep('success');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (time24: string) => {
    const [h, m] = time24.split(':');
    const hour = parseInt(h);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const hour12 = hour % 12 || 12;
    return `${hour12}:${m} ${ampm}`;
  };

  const commonTreatments = [
    'General Checkup', 'Teeth Cleaning', 'Root Canal', 
    'Tooth Extraction', 'Whitening', 'Fillings', 'Consultation'
  ];

  return (
    <div style={{
      fontFamily: 'Inter, sans-serif',
      minHeight: '100vh',
      background: 'var(--surface-container-low, #f8fafc)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1rem'
    }}>
      <div style={{
        width: '100%',
        maxWidth: '480px',
        background: '#ffffff',
        borderRadius: '24px',
        boxShadow: '0 20px 40px rgba(0,0,0,0.08)',
        overflow: 'hidden',
        border: '1px solid rgba(0,0,0,0.05)',
      }}>
        {/* Header */}
        <div style={{
          background: 'linear-gradient(135deg, #0061a3, #4da8ff)',
          padding: '2rem 1.5rem 1.5rem',
          color: 'white',
          textAlign: 'center'
        }}>
          <h1 style={{ margin: '0 0 0.5rem', fontSize: '1.5rem', fontWeight: 800 }}>{clinicName}</h1>
          <p style={{ margin: 0, opacity: 0.9, fontSize: '0.9rem' }}>Book your appointment online</p>
        </div>

        {/* Content Body */}
        <div style={{ padding: '1.5rem' }}>
          
          {isSubscriptionExpired ? (
            <div className="animate-fade-in" style={{ textAlign: 'center', padding: '1rem 0' }}>
              <div style={{
                width: '72px', height: '72px', background: '#fef2f2', color: '#dc2626',
                borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto 1.25rem'
              }}>
                <ShieldAlert size={36} />
              </div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1e293b', margin: '0 0 0.5rem' }}>
                Online Booking Unavailable
              </h2>
              <p style={{ color: '#64748b', fontSize: '0.9rem', lineHeight: 1.6, margin: '0 0 1.5rem' }}>
                Online appointment booking is currently paused for this clinic. Please contact the clinic directly to book or inquire about availability.
              </p>
              <button
                onClick={() => window.location.reload()}
                style={{
                  padding: '0.75rem 1.5rem', background: '#f1f5f9', border: 'none', color: '#475569',
                  borderRadius: '12px', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer'
                }}
              >
                Refresh Page
              </button>
            </div>
          ) : (
            <>
              {error && (
                <div style={{
                  background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626',
                  padding: '0.75rem 1rem', borderRadius: '12px', fontSize: '0.85rem',
                  display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem',
                  fontWeight: 600
                }}>
                  <AlertCircle size={16} /> {error}
                </div>
              )}

              {/* STEP 1: Date & Time */}
              {step === 'date_time' && (
            <div className="animate-fade-in">
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, margin: '0 0 1rem', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <CalendarIcon size={18} color="#0061a3" /> Select Date
              </h2>
              
              <div style={{ 
                display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '0.5rem',
                scrollbarWidth: 'none', msOverflowStyle: 'none', margin: '0 -0.5rem 1.5rem', padding: '0 0.5rem'
              }}>
                {dateOptions.map((d) => (
                  <button
                    key={d.date}
                    onClick={() => setSelectedDate(d.date)}
                    style={{
                      flex: '0 0 auto', width: '70px', padding: '0.75rem 0',
                      borderRadius: '16px', border: '1px solid',
                      borderColor: selectedDate === d.date ? '#0061a3' : '#e2e8f0',
                      background: selectedDate === d.date ? '#0061a3' : 'white',
                      color: selectedDate === d.date ? 'white' : '#64748b',
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem',
                      cursor: 'pointer', transition: 'all 0.2s',
                    }}
                  >
                    <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 600 }}>{d.dayName}</span>
                    <span style={{ fontSize: '1.1rem', fontWeight: 800 }}>{d.label.split(' ')[1]}</span>
                    <span style={{ fontSize: '0.7rem' }}>{d.label.split(' ')[0]}</span>
                  </button>
                ))}
              </div>

              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, margin: '0 0 1rem', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Clock size={18} color="#0061a3" /> Select Time
              </h2>

              {slotsLoading ? (
                <div style={{ textAlign: 'center', padding: '2rem', color: '#94a3b8' }}>Loading slots...</div>
              ) : availableSlots.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2rem', background: '#f1f5f9', borderRadius: '16px', color: '#64748b', fontSize: '0.9rem' }}>
                  No available slots on this date. Please select another day.
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem', marginBottom: '1.5rem' }}>
                  {availableSlots.map(time => (
                    <button
                      key={time}
                      onClick={() => setSelectedTime(time)}
                      style={{
                        padding: '0.6rem 0', borderRadius: '12px', border: '1px solid',
                        borderColor: selectedTime === time ? '#0061a3' : '#e2e8f0',
                        background: selectedTime === time ? '#f0f9ff' : 'white',
                        color: selectedTime === time ? '#0061a3' : '#334155',
                        fontWeight: selectedTime === time ? 700 : 500,
                        fontSize: '0.85rem', cursor: 'pointer', transition: 'all 0.2s'
                      }}
                    >
                      {formatTime(time)}
                    </button>
                  ))}
                </div>
              )}

              <button
                onClick={handleNextStep}
                disabled={!selectedDate || !selectedTime}
                style={{
                  width: '100%', padding: '1rem', borderRadius: '16px', border: 'none',
                  background: selectedDate && selectedTime ? '#0061a3' : '#cbd5e1',
                  color: 'white', fontWeight: 700, fontSize: '1rem', cursor: selectedDate && selectedTime ? 'pointer' : 'not-allowed',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                  transition: 'background 0.3s'
                }}
              >
                Continue <ChevronRight size={18} />
              </button>
            </div>
          )}

          {/* STEP 2: Details */}
          {step === 'details' && (
            <form onSubmit={handleSubmit} className="animate-fade-in">
              <button 
                type="button" 
                onClick={() => setStep('date_time')}
                style={{ 
                  background: 'none', border: 'none', color: '#64748b', display: 'flex', alignItems: 'center', 
                  gap: '0.25rem', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', padding: 0, marginBottom: '1.5rem' 
                }}
              >
                <ChevronLeft size={16} /> Back
              </button>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.5rem' }}>
                
                <div style={{ background: '#f8fafc', padding: '0.75rem 1rem', borderRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid #e2e8f0' }}>
                  <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Selected Slot</span>
                  <span style={{ fontSize: '0.9rem', color: '#0061a3', fontWeight: 800 }}>
                    {new Date(selectedDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} at {formatTime(selectedTime)}
                  </span>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>Full Name *</label>
                  <div style={{ position: 'relative' }}>
                    <User size={16} color="#94a3b8" style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)' }} />
                    <input required value={name} onChange={e => setName(e.target.value)} type="text" placeholder="John Doe" style={{ width: '100%', padding: '0.8rem 1rem 0.8rem 2.5rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', boxSizing: 'border-box' }} />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>Phone Number *</label>
                  <div style={{ position: 'relative' }}>
                    <Phone size={16} color="#94a3b8" style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)' }} />
                    <input required value={phone} onChange={e => setPhone(e.target.value)} type="tel" placeholder="+1 234 567 890" style={{ width: '100%', padding: '0.8rem 1rem 0.8rem 2.5rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', boxSizing: 'border-box' }} />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>Treatment Type *</label>
                  <select required value={treatment} onChange={e => setTreatment(e.target.value)} style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', boxSizing: 'border-box', appearance: 'none', background: 'white' }}>
                    <option value="" disabled>Select treatment</option>
                    {commonTreatments.map(t => <option key={t} value={t}>{t}</option>)}
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>Any Notes (Optional)</label>
                  <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Describe your issue..." style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', boxSizing: 'border-box', minHeight: '80px', resize: 'vertical' }} />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                style={{
                  width: '100%', padding: '1rem', borderRadius: '16px', border: 'none',
                  background: '#0061a3', color: 'white', fontWeight: 700, fontSize: '1rem', 
                  cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                  boxShadow: '0 10px 20px rgba(0, 97, 163, 0.2)'
                }}
              >
                {loading ? 'Confirming...' : 'Confirm Booking'}
              </button>
            </form>
          )}

          {/* STEP 3: Success */}
          {step === 'success' && successData && (
            <div className="animate-fade-in" style={{ textAlign: 'center', padding: '1rem 0' }}>
              <div style={{ width: '80px', height: '80px', background: '#dcfce7', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', color: '#16a34a' }}>
                <CheckCircle size={40} />
              </div>
              
              <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#1e293b', margin: '0 0 0.5rem' }}>Booking Confirmed!</h2>
              <p style={{ color: '#64748b', fontSize: '0.95rem', marginBottom: '2rem', lineHeight: 1.5 }}>
                Your appointment is set for <strong>{successData.date}</strong> at <strong>{successData.time}</strong>.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <button 
                  onClick={() => window.location.reload()}
                  style={{
                    padding: '1rem', background: 'transparent', border: '1px solid #e2e8f0', color: '#64748b',
                    borderRadius: '16px', fontWeight: 700, fontSize: '0.95rem', cursor: 'pointer'
                  }}
                >
                  Book Another Visit
                </button>
              </div>
            </div>
          )}
            </>
          )}

        </div>
        
        {/* Footer */}
        <div style={{ textAlign: 'center', padding: '1rem', background: '#f8fafc', borderTop: '1px solid #f1f5f9', fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>
          ⚡ Powered by SmileSync
        </div>
      </div>
      
      <style dangerouslySetInnerHTML={{__html: `
        .animate-fade-in { animation: fadeIn 0.4s ease; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
      `}} />
    </div>
  );
}
