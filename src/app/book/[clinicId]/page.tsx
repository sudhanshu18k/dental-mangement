'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import { 
  Calendar as CalendarIcon, 
  Clock, 
  User, 
  Phone, 
  CheckCircle2, 
  AlertCircle, 
  ChevronRight, 
  ChevronLeft, 
  ShieldAlert, 
  Sparkles, 
  Stethoscope, 
  Award, 
  ShieldCheck, 
  ArrowRight,
  Check,
  Zap,
  MapPin,
  Building2
} from 'lucide-react';
import Lenis from 'lenis';
import gsap from 'gsap';

type BookingStep = 'date_time' | 'details' | 'success';

function generateDateOptions() {
  const dates: { date: string; label: string; dayName: string; monthStr: string }[] = [];
  const today = new Date();
  for (let i = 0; i < 14; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);

    // Skip today if past 6 PM (18:00)
    if (i === 0 && today.getHours() >= 18) {
      continue;
    }

    // Skip Sundays (0)
    if (d.getDay() !== 0) {
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { day: 'numeric' });
      const monthStr = d.toLocaleDateString('en-US', { month: 'short' });
      const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
      dates.push({ date: dateStr, label, dayName, monthStr });
    }
  }
  return dates;
}

export default function PublicBookingPage() {
  const params = useParams();
  const clinicId = params.clinicId as string;

  const [step, setStep] = useState<BookingStep>('date_time');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubscriptionExpired, setIsSubscriptionExpired] = useState(false);

  const [clinicName, setClinicName] = useState('SmileSync Dental');
  const [clinicTagline, setClinicTagline] = useState('');
  const [clinicDescription, setClinicDescription] = useState('');
  const [clinicAddress, setClinicAddress] = useState('');
  const [clinicPhone, setClinicPhone] = useState('');
  const [pageTheme, setPageTheme] = useState<'purple_glass' | 'red_engine' | 'neo_brutalist' | 'grass_lime'>('purple_glass');
  const [customMarqueeItems, setCustomMarqueeItems] = useState<string[]>([]);

  // Date & Time Selection
  const [dateOptions, setDateOptions] = useState<{ date: string; label: string; dayName: string; monthStr: string }[]>(generateDateOptions);
  const [selectedDate, setSelectedDate] = useState<string>(() => generateDateOptions()[0]?.date || '');
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [slotsLoading, setSlotsLoading] = useState(true);

  // Patient Details
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const email = '';
  const [treatment, setTreatment] = useState('');
  const [notes, setNotes] = useState('');

  // Success Data
  const [successData, setSuccessData] = useState<{
    clinicName: string;
    date: string;
    time: string;
    treatment: string;
  } | null>(null);

  // Refs for animations
  const heroRef = useRef<HTMLDivElement>(null);
  const bookingCardRef = useRef<HTMLDivElement>(null);
  const stepContainerRef = useRef<HTMLDivElement>(null);

  // Lenis Smooth Scroll Setup
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      touchMultiplier: 2,
    });

    function raf(time: number) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }
    const animationFrameId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(animationFrameId);
      lenis.destroy();
    };
  }, []);

  // Initial GSAP entrance animation
  useEffect(() => {
    if (!heroRef.current || !bookingCardRef.current) return;

    const ctx = gsap.context(() => {
      // Animate Hero elements
      gsap.fromTo(
        '.gsap-hero-item',
        { y: 30, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.8,
          stagger: 0.12,
          ease: 'power3.out',
        }
      );

      // Animate Booking Card
      gsap.fromTo(
        bookingCardRef.current,
        { y: 50, opacity: 0, scale: 0.97 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 1,
          delay: 0.15,
          ease: 'power4.out',
        }
      );

      // Animate Features cards
      gsap.fromTo(
        '.gsap-feature-card',
        { y: 30, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.8,
          stagger: 0.12,
          delay: 0.4,
          ease: 'power2.out',
        }
      );

      // Animate About Clinic card
      gsap.fromTo(
        '.gsap-about-card',
        { y: 40, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.9,
          delay: 0.5,
          ease: 'power3.out',
        }
      );
    });

    return () => ctx.revert();
  }, []);

  // Animate step transitions
  useEffect(() => {
    if (!stepContainerRef.current) return;
    gsap.fromTo(
      stepContainerRef.current,
      { opacity: 0, y: 15 },
      { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' }
    );
  }, [step]);

  // Ensure date options are fresh on mount
  useEffect(() => {
    const dates = generateDateOptions();
    setDateOptions(dates);
    if (dates.length > 0 && !selectedDate) {
      setSelectedDate(dates[0].date);
    }
  }, []);

  // Fetch slots when date changes
  useEffect(() => {
    if (!clinicId || clinicId === 'null' || clinicId === 'undefined' || !selectedDate) {
      if (clinicId === 'null' || clinicId === 'undefined') {
        setError('Invalid clinic link. Please request a new booking link from your clinic.');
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

        if (!res.ok) throw new Error(data.error || 'Failed to fetch available slots');

        setAvailableSlots(data.availableSlots || []);
        if (data.clinicName) setClinicName(data.clinicName);
        if (data.tagline) setClinicTagline(data.tagline);
        if (data.description) setClinicDescription(data.description);
        if (data.address) setClinicAddress(data.address);
        if (data.phone) setClinicPhone(data.phone);
        if (data.theme) setPageTheme(data.theme);
        if (data.marqueeItems && Array.isArray(data.marqueeItems) && data.marqueeItems.length > 0) {
          setCustomMarqueeItems(data.marqueeItems);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setSlotsLoading(false);
      }
    };

    fetchSlots();
  }, [clinicId, selectedDate]);

  // Animate time slots on change
  useEffect(() => {
    if (availableSlots.length > 0 && step === 'date_time') {
      gsap.fromTo(
        '.gsap-slot-btn',
        { opacity: 0, y: 10, scale: 0.95 },
        { opacity: 1, y: 0, scale: 1, duration: 0.3, stagger: 0.03, ease: 'power2.out' }
      );
    }
  }, [availableSlots, step]);

  const handleNextStep = () => {
    if (step === 'date_time' && selectedDate && selectedTime) {
      setStep('details');
      setError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name || !phone || !treatment) {
      setError('Please complete all required fields.');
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

      if (!res.ok) throw new Error(data.error || 'Booking submission failed');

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
    'General Checkup',
    'Teeth Cleaning & Polishing',
    'Root Canal Treatment',
    'Tooth Extraction',
    'Laser Teeth Whitening',
    'Dental Fillings & Crown',
    'Cosmetic Consultation',
    'Orthodontic Braces/Aligners',
  ];

  const defaultMarqueeText = [
    'ONLINE APPOINTMENT',
    'INSTANT CONFIRMATION',
    'CERTIFIED DENTAL SPECIALISTS',
    '24/7 AVAILABILITY',
    'ZERO WAITING TIME',
    'PRECISE CLINICAL CARE',
  ];

  const marqueeText = customMarqueeItems.length > 0 ? customMarqueeItems : defaultMarqueeText;

  const themeClass =
    pageTheme === 'grass_lime'
      ? 'theme-grass-lime'
      : pageTheme === 'neo_brutalist'
        ? 'theme-neo-brutalist'
        : pageTheme === 'red_engine'
          ? 'theme-red-engine'
          : 'theme-purple-glass';

  const getIconColor = (colorType: 'primary' | 'secondary' | 'accent' | 'sparkle') => {
    if (pageTheme === 'grass_lime') {
      return '#0A481B';
    }
    if (pageTheme === 'neo_brutalist') {
      return '#000000';
    }
    if (pageTheme === 'red_engine') {
      return '#FF4D5A';
    }
    // purple_glass
    if (colorType === 'primary') return '#7C4DFF';
    if (colorType === 'secondary') return '#16C7B7';
    if (colorType === 'accent') return '#FF9F1C';
    return '#7C4DFF';
  };

  return (
    <div className={`booking-page-root ${themeClass}`}>
      {/* Background Radial Glow Effects */}
      <div className="glow-bg glow-bg-top-center" />
      <div className="glow-bg glow-bg-center-right" />
      <div className="glow-bg glow-bg-bottom" />

      {/* Modern Page Header (Logo Removed) */}
      <header className="page-header">
        <div className="header-container">
          <div className="brand-logo">
            <span className="brand-title">{clinicName}</span>
          </div>

          <div className="header-clinic-badge">
            <span className="live-dot" />
            <span className="clinic-badge-text">Online Booking</span>
          </div>
        </div>
      </header>

      {/* Infinite Scrolling Marquee Banner */}
      <div className="marquee-banner">
        <div className="marquee-track">
          {[...marqueeText, ...marqueeText, ...marqueeText].map((item, index) => (
            <div key={index} className="marquee-item">
              <Zap size={14} className="marquee-star" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Main Content - Centered Focused Booking Layout */}
      <main className="main-content">
        <div className="content-container">
          
          {/* Centered Hero Heading */}
          <div ref={heroRef} className="centered-hero-head">
            <div className="section-label center-label gsap-hero-item">
              <span className="label-line" />
              <span>ONLINE APPOINTMENT</span>
              <span className="label-line" />
            </div>

            <h1 className="hero-h1 gsap-hero-item">
              BOOK YOUR <span className="highlight-text-glow">APPOINTMENT</span>
            </h1>

            <p className="hero-body gsap-hero-item">
              {clinicTagline || 'Select your preferred date, time, and care requirements. Instant slot reservation in under 30 seconds.'}
            </p>
          </div>

          {/* Centered Booking Card Container */}
          <div className="centered-card-wrapper">
            <div ref={bookingCardRef} className="booking-card">
              
              {/* Step Progress Header */}
              <div className="card-header">
                <div className="card-header-info">
                  <h2 className="card-title">
                    {step === 'date_time' && 'Select Date & Time'}
                    {step === 'details' && 'Patient Details'}
                    {step === 'success' && 'Booking Confirmed'}
                  </h2>
                  <p className="card-subtitle">
                    {step === 'date_time' && 'Choose an open slot for your visit'}
                    {step === 'details' && 'Provide your contact information'}
                    {step === 'success' && 'We look forward to welcoming you'}
                  </p>
                </div>

                {step !== 'success' && (
                  <div className="step-pills">
                    <div className={`step-pill ${step === 'date_time' ? 'active' : 'completed'}`}>
                      <span>1</span>
                    </div>
                    <div className="step-connector" />
                    <div className={`step-pill ${step === 'details' ? 'active' : ''}`}>
                      <span>2</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Card Main Body */}
              <div className="card-body">
                {isSubscriptionExpired ? (
                  <div className="expired-notice">
                    <div className="expired-icon-wrap">
                      <ShieldAlert size={36} color="#FF4D5A" />
                    </div>
                    <h3 className="expired-title">Booking Temporarily Paused</h3>
                    <p className="expired-desc">
                      Online appointment reservations are currently paused for this clinic. Please contact the clinic receptionist directly to schedule your visit.
                    </p>
                    <button
                      onClick={() => window.location.reload()}
                      className="btn-pill btn-secondary"
                    >
                      Refresh Page
                    </button>
                  </div>
                ) : (
                  <>
                    {error && (
                      <div className="error-alert">
                        <AlertCircle size={18} />
                        <span>{error}</span>
                      </div>
                    )}

                    <div ref={stepContainerRef}>
                      {/* STEP 1 */}
                      {step === 'date_time' && (
                        <div className="step-content">
                          <div className="picker-section">
                            <label className="input-section-label">
                              <CalendarIcon size={16} color={getIconColor('primary')} />
                              <span>SELECT DATE</span>
                            </label>

                            <div className="date-scroll-row">
                              {dateOptions.map((d) => {
                                const isSelected = selectedDate === d.date;
                                return (
                                  <button
                                    key={d.date}
                                    type="button"
                                    onClick={() => setSelectedDate(d.date)}
                                    className={`date-card-btn ${isSelected ? 'selected' : ''}`}
                                  >
                                    <span className="date-day-name">{d.dayName}</span>
                                    <span className="date-num">{d.label}</span>
                                    <span className="date-month">{d.monthStr}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="picker-section">
                            <label className="input-section-label">
                              <Clock size={16} color={getIconColor('primary')} />
                              <span>AVAILABLE TIME SLOTS</span>
                            </label>

                            {slotsLoading ? (
                              <div className="slots-loading-state">
                                <div className="spinner-glow" />
                                <span>Checking live availability...</span>
                              </div>
                            ) : availableSlots.length === 0 ? (
                              <div className="no-slots-box">
                                <AlertCircle size={20} color="#707070" />
                                <p>No open slots available on this date. Please select another day above.</p>
                              </div>
                            ) : (
                              <div className="slots-grid">
                                {availableSlots.map((time) => {
                                  const isSelected = selectedTime === time;
                                  return (
                                    <button
                                      key={time}
                                      type="button"
                                      onClick={() => setSelectedTime(time)}
                                      className={`gsap-slot-btn slot-card-btn ${isSelected ? 'selected' : ''}`}
                                    >
                                      <span className="slot-time-text">{formatTime(time)}</span>
                                      {isSelected && <Check size={14} className="slot-check-icon" />}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={handleNextStep}
                            disabled={!selectedDate || !selectedTime}
                            className={`btn-pill btn-primary ${(!selectedDate || !selectedTime) ? 'disabled' : ''}`}
                          >
                            <span>Continue to Patient Details</span>
                            <ChevronRight size={18} />
                          </button>
                        </div>
                      )}

                      {/* STEP 2 */}
                      {step === 'details' && (
                        <form onSubmit={handleSubmit} className="step-content">
                          <button
                            type="button"
                            onClick={() => setStep('date_time')}
                            className="back-btn"
                          >
                            <ChevronLeft size={16} />
                            <span>Back to Slot Selection</span>
                          </button>

                          <div className="slot-recap-banner">
                            <div className="recap-info">
                              <span className="recap-label">SELECTED APPOINTMENT</span>
                              <span className="recap-value">
                                {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', {
                                  weekday: 'short',
                                  month: 'short',
                                  day: 'numeric',
                                })}{' '}
                                at {formatTime(selectedTime)}
                              </span>
                            </div>
                            <div className="recap-tag">Reserved</div>
                          </div>

                          <div className="form-fields">
                            <div className="field-group">
                              <label className="field-label">Full Name *</label>
                              <div className="input-wrap">
                                <User size={18} className="input-icon" />
                                <input
                                  required
                                  type="text"
                                  value={name}
                                  onChange={(e) => setName(e.target.value)}
                                  placeholder="Enter your full name"
                                  className="custom-input"
                                />
                              </div>
                            </div>

                            <div className="field-group">
                              <label className="field-label">Phone Number *</label>
                              <div className="input-wrap">
                                <Phone size={18} className="input-icon" />
                                <input
                                  required
                                  type="tel"
                                  value={phone}
                                  onChange={(e) => setPhone(e.target.value)}
                                  placeholder="+91 98765 43210"
                                  className="custom-input"
                                />
                              </div>
                            </div>

                            <div className="field-group">
                              <label className="field-label">Treatment Required *</label>
                              <div className="input-wrap">
                                <select
                                  required
                                  value={treatment}
                                  onChange={(e) => setTreatment(e.target.value)}
                                  className="custom-input custom-select"
                                >
                                  <option value="" disabled className="select-option">
                                    Select treatment type
                                  </option>
                                  {commonTreatments.map((t) => (
                                    <option key={t} value={t} className="select-option">
                                      {t}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <div className="field-group">
                              <label className="field-label">Additional Notes (Optional)</label>
                              <textarea
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="Describe any symptoms or specific requests..."
                                rows={3}
                                className="custom-input custom-textarea"
                              />
                            </div>
                          </div>

                          <button
                            type="submit"
                            disabled={loading}
                            className={`btn-pill btn-primary ${loading ? 'disabled' : ''}`}
                          >
                            {loading ? (
                              <div className="btn-loading-flex">
                                <div className="spinner-glow-sm" />
                                <span>Confirming Appointment...</span>
                              </div>
                            ) : (
                              <>
                                <span>Confirm & Reserve Booking</span>
                                <ArrowRight size={18} />
                              </>
                            )}
                          </button>
                        </form>
                      )}

                      {/* STEP 3 */}
                      {step === 'success' && (
                        <div className="step-content success-step">
                          <div className="success-icon-bloom">
                            <CheckCircle2 size={44} color="#FF4D5A" />
                          </div>

                          <h3 className="success-headline">Appointment Reserved!</h3>
                          <p className="success-subtext">
                            Your appointment details have been successfully confirmed. A notification has been sent to the clinic team.
                          </p>

                          {successData && (
                            <div className="receipt-card">
                              <div className="receipt-row">
                                <span className="receipt-key">Clinic</span>
                                <span className="receipt-val">{successData.clinicName || clinicName}</span>
                              </div>
                              <div className="receipt-row">
                                <span className="receipt-key">Treatment</span>
                                <span className="receipt-val highlight-val">{successData.treatment}</span>
                              </div>
                              <div className="receipt-row">
                                <span className="receipt-key">Date</span>
                                <span className="receipt-val">{successData.date}</span>
                              </div>
                              <div className="receipt-row">
                                <span className="receipt-key">Time Slot</span>
                                <span className="receipt-val highlight-val">{successData.time}</span>
                              </div>
                            </div>
                          )}

                          <div className="success-actions">
                            <button
                              type="button"
                              onClick={() => window.location.reload()}
                              className="btn-pill btn-secondary"
                            >
                              Book Another Appointment
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              <div className="card-footer">
                <Sparkles size={14} color={getIconColor('primary')} />
                <span>Powered by <strong>SmileSync</strong></span>
              </div>
            </div>
          </div>

          {/* Trust Badges Row below Card */}
          <div className="trust-badges-row">
            <div className="trust-badge-item">
              <div className="badge-icon-box">
                <ShieldCheck size={20} color={getIconColor('secondary')} />
              </div>
              <div>
                <h4 className="badge-title">Instant Slot Reserve</h4>
                <p className="badge-desc">Zero waiting time guarantee</p>
              </div>
            </div>

            <div className="trust-badge-item">
              <div className="badge-icon-box">
                <Stethoscope size={20} color={getIconColor('primary')} />
              </div>
              <div>
                <h4 className="badge-title">Certified Specialists</h4>
                <p className="badge-desc">Top-tier clinical expertise</p>
              </div>
            </div>

            <div className="trust-badge-item">
              <div className="badge-icon-box">
                <Award size={20} color={getIconColor('accent')} />
              </div>
              <div>
                <h4 className="badge-title">Confidential & Secure</h4>
                <p className="badge-desc">100% protected patient data</p>
              </div>
            </div>
          </div>

        </div>
      </main>

      {/* Features Section */}
      <section className="features-section">
        <div className="content-container">
          <div className="section-label center-label">
            <span className="label-line" />
            <span>WHY PATIENTS CHOOSE US</span>
            <span className="label-line" />
          </div>

          <h2 className="section-h2">
            WORLD-CLASS CARE <br />
            <span className="highlight-text-glow">MADE SEAMLESS</span>
          </h2>

          <div className="features-grid">
            <div className="gsap-feature-card feature-card">
              <div className="feature-icon-wrapper">
                <Clock size={24} color={getIconColor('secondary')} />
              </div>
              <h3 className="feature-h3">24/7 Smart Booking</h3>
              <p className="feature-p">
                Reserve your dental appointment anytime from any device with real-time slot synchronization.
              </p>
            </div>

            <div className="gsap-feature-card feature-card">
              <div className="feature-icon-wrapper">
                <ShieldCheck size={24} color={getIconColor('primary')} />
              </div>
              <h3 className="feature-h3">Sterile & Safe Standard</h3>
              <p className="feature-p">
                International clinical sterilization standards ensuring complete safety and comfort.
              </p>
            </div>

            <div className="gsap-feature-card feature-card">
              <div className="feature-icon-wrapper">
                <Award size={24} color={getIconColor('accent')} />
              </div>
              <h3 className="feature-h3">Experienced Doctors</h3>
              <p className="feature-p">
                Consult with certified dental specialists trained in modern micro-dentistry techniques.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* About Our Clinic Section (Shown if clinic description, address or phone is provided) */}
      {(clinicDescription || clinicAddress || clinicPhone) && (
        <section className="about-clinic-section">
          <div className="content-container">
            <div className="gsap-about-card about-clinic-card">
              
              {/* Card Header & Badge */}
              <div className="about-header-row">
                <div className="about-badge-icon">
                  <Building2 size={20} color={getIconColor('secondary')} />
                </div>
                <div className="about-title-group">
                  <div className="section-label" style={{ marginBottom: '4px' }}>
                    <span className="label-line" />
                    <span>CLINIC OVERVIEW</span>
                  </div>
                  <h3 className="about-h3">About {clinicName}</h3>
                </div>
              </div>

              {/* Bio / Description */}
              {clinicDescription && (
                <p className="about-description">
                  {clinicDescription}
                </p>
              )}

              {/* Interactive Contact & Location Info Pills */}
              {(clinicAddress || clinicPhone) && (
                <div className="about-info-pills">
                  {clinicAddress && (
                    <div className="about-info-pill">
                      <div className="pill-icon-wrapper teal">
                        <MapPin size={18} color={getIconColor('secondary')} />
                      </div>
                      <div className="pill-text-group">
                        <span className="pill-label">Clinic Location</span>
                        <span className="pill-value">{clinicAddress}</span>
                      </div>
                    </div>
                  )}

                  {clinicPhone && (
                    <div className="about-info-pill">
                      <div className="pill-icon-wrapper purple">
                        <Phone size={18} color={getIconColor('primary')} />
                      </div>
                      <div className="pill-text-group">
                        <span className="pill-label">Direct Contact</span>
                        <span className="pill-value">{clinicPhone}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

            </div>
          </div>
        </section>
      )}

      {/* Stripe-style Minimal & Premium Patient Booking Footer */}
      <footer className="stripe-booking-footer">
        {/* Oversized Decorative Semi-Transparent Background Text */}
        <div className="footer-bg-text" aria-hidden="true">
          {clinicName ? clinicName.toUpperCase() : 'SMILESYNC'}
        </div>

        <div className="stripe-footer-container">
          {/* TOP AREA (Centered) */}
          <div className="footer-top-content">
            <div className="footer-clinic-brand">
              <div className="footer-clinic-icon">
                <Sparkles size={22} color={pageTheme === 'grass_lime' ? '#0A481B' : pageTheme === 'neo_brutalist' ? '#000000' : '#FFFFFF'} />
              </div>
              <h2 className="footer-clinic-name">{clinicName}</h2>
            </div>
            <p className="footer-description">Book your appointment online in minutes.</p>
          </div>

          {/* DIVIDER */}
          <div className="footer-divider" />

          {/* BOTTOM ROW */}
          <div className="footer-bottom-row">
            <div className="footer-copyright">
              © {new Date().getFullYear()} {clinicName} • Powered by SmileSync
            </div>
            <div className="footer-legal-links">
              <a href="#" className="footer-link">Privacy Policy</a>
              <span className="dot-sep">•</span>
              <a href="#" className="footer-link">Terms of Service</a>
            </div>
          </div>
        </div>
      </footer>

      {/* Styles */}
      <style dangerouslySetInnerHTML={{__html: `
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Oswald:wght@500;600;700;800;900&family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&family=Poppins:wght@400;500;600;700;800&display=swap');

        :root {
          --color-primary: #5B21F5;
          --color-secondary: #7C4DFF;
          --color-dark-purple: #32108B;
          --color-bg-gradient-start: #7B52FF;
          --color-bg-gradient-end: #2E0A88;
          --color-surface: #FFFFFF;
          --color-text-primary: #FFFFFF;
          --color-text-secondary: #D8D1F5;
          --color-muted: #B9AEE8;
          --color-border: #E8E3F8;
          --color-accent-orange: #FF9F1C;
          --color-accent-teal: #16C7B7;
          --color-bg: #0A031B;
          --font-family: 'Plus Jakarta Sans', -apple-system, sans-serif;
        }

        .theme-neo-brutalist {
          --color-primary: #000000;
          --color-secondary: #111111;
          --color-accent-lime: #D9FE0B;
          --color-bg: #FFFFFF;
          --color-surface: #FFFFFF;
          --color-surface-elevated: #EEEEEE;
          --color-surface-gray: #D9D9D9;
          --color-light-gray: #EEEEEE;
          --color-text-primary: #080808;
          --color-text-secondary: #4A4A4A;
          --color-muted: #8A8A8A;
          --color-border: #000000;
          --color-border-gray: #BDBDBD;
          --font-family: 'Inter', -apple-system, sans-serif;
        }

        .theme-grass-lime {
          --color-primary: #0A481B;
          --color-secondary: #063512;
          --color-accent-pear: #A7E85B;
          --color-accent-lime: #C5FF32;
          --color-pale-green: #D9F0C4;
          --color-bg: #F1F3EA;
          --color-surface: #F8FAF4;
          --color-surface-elevated: #E8EDE0;
          --color-text-primary: #0A481B;
          --color-text-secondary: #4A6B50;
          --color-muted: #78907C;
          --color-border: #0A481B;
          --color-border-subtle: #D9F0C4;
          --font-family: 'Plus Jakarta Sans', -apple-system, sans-serif;
        }

        .theme-red-engine {
          --color-primary: #FF4D5A;
          --color-secondary: #FF7A8A;
          --color-dark-purple: #8B1020;
          --color-accent-teal: #FF5B6E;
          --color-accent-orange: #FF7A8A;
          --color-bg: #050505;
          --color-surface: #111111;
          --color-surface-elevated: #181818;
          --color-text-primary: #FFFFFF;
          --color-text-secondary: #B5B5B5;
          --color-muted: #707070;
          --color-border: rgba(255, 255, 255, 0.08);
          --font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, sans-serif;
        }

        .theme-purple-glass {
          --color-primary: #5B21F5;
          --color-secondary: #7C4DFF;
          --color-dark-purple: #32108B;
          --color-bg-gradient-start: #7B52FF;
          --color-bg-gradient-end: #2E0A88;
          --color-surface: #FFFFFF;
          --color-text-primary: #FFFFFF;
          --color-text-secondary: #D8D1F5;
          --color-muted: #B9AEE8;
          --color-border: #E8E3F8;
          --color-accent-orange: #FF9F1C;
          --color-accent-teal: #16C7B7;
          --color-bg: #0A031B;
          --font-family: 'Plus Jakarta Sans', -apple-system, sans-serif;
        }

        body {
          background-color: var(--color-bg) !important;
          color: var(--color-text-primary);
          font-family: var(--font-family);
          margin: 0;
          padding: 0;
          overflow-x: hidden;
        }

        .booking-page-root {
          height: auto;
          min-height: auto;
          background: var(--color-bg);
          position: relative;
          display: flex;
          flex-direction: column;
          font-family: 'Plus Jakarta Sans', var(--font-family);
          overflow: hidden;
        }

        /* Glow backgrounds for Purple Glass Theme */
        .theme-purple-glass .glow-bg-top-center {
          width: 800px;
          height: 800px;
          top: -250px;
          left: 50%;
          transform: translateX(-50%);
          background: radial-gradient(circle, rgba(123, 82, 255, 0.38) 0%, rgba(46, 10, 136, 0.15) 55%, transparent 75%);
        }
        .theme-purple-glass .glow-bg-center-right {
          width: 700px;
          height: 700px;
          top: 35%;
          right: -220px;
          background: radial-gradient(circle, rgba(124, 77, 90, 0.28) 0%, rgba(91, 33, 245, 0.1) 60%, transparent 80%);
        }
        .theme-purple-glass .glow-bg-bottom {
          display: none;
        }

        /* Floating Micro-interactions */
        @keyframes floatIconCard {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-7px); }
        }
        .theme-purple-glass .trust-badge-item,
        .theme-purple-glass .feature-icon-wrapper {
          animation: floatIconCard 7s ease-in-out infinite;
        }
        .theme-purple-glass .trust-badge-item:nth-child(2) {
          animation-delay: 2s;
        }
        .theme-purple-glass .trust-badge-item:nth-child(3) {
          animation-delay: 4s;
        }

        /* Card Hover Elevations & Glassmorphism */
        .theme-purple-glass .marquee-banner {
          display: none;
        }
        .theme-purple-glass .content-container {
          max-width: 1280px;
        }
        .theme-purple-glass .page-header {
          background: rgba(10, 3, 27, 0.85);
          border-bottom: 1px solid rgba(255, 255, 255, 0.12);
          backdrop-filter: blur(24px);
          -webkit-backdrop-filter: blur(24px);
        }
        .theme-purple-glass .brand-title {
          font-family: 'Poppins', sans-serif;
          font-weight: 700;
          font-size: 22px;
          background: linear-gradient(135deg, #FFFFFF 0%, #D8D1F5 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        .theme-purple-glass .header-clinic-badge {
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.12);
        }
        .theme-purple-glass .header-clinic-badge:hover {
          border-color: rgba(124, 77, 255, 0.4);
          background: rgba(124, 77, 255, 0.12);
          box-shadow: 0 4px 20px rgba(91, 33, 245, 0.25);
        }
        .theme-purple-glass .live-dot {
          background-color: #16C7B7;
          box-shadow: 0 0 12px #16C7B7, 0 0 4px #16C7B7;
        }
        .theme-purple-glass .centered-hero-head {
          max-width: 780px;
          margin: 40px auto 56px auto;
        }
        .theme-purple-glass .hero-h1 {
          font-family: 'Poppins', sans-serif;
          font-size: clamp(42px, 6vw, 64px);
          font-weight: 600;
          line-height: 1.1;
          letter-spacing: -0.03em;
          color: #FFFFFF;
        }
        .theme-purple-glass .highlight-text-glow {
          background: linear-gradient(135deg, #FFFFFF 0%, #D8D1F5 45%, #7C4DFF 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          text-shadow: none;
          filter: drop-shadow(0 0 35px rgba(124, 77, 255, 0.5));
        }
        .theme-purple-glass .hero-body {
          font-family: 'Poppins', sans-serif;
          font-size: 18px;
          line-height: 1.6;
          color: #D8D1F5;
          max-width: 640px;
          margin: 18px auto 0 auto;
        }
        .theme-purple-glass .centered-card-wrapper {
          max-width: 660px;
        }
        .theme-purple-glass .booking-card {
          background: rgba(255, 255, 255, 0.04);
          backdrop-filter: blur(32px);
          -webkit-backdrop-filter: blur(32px);
          border: 1px solid rgba(255, 255, 255, 0.14);
          border-radius: 24px;
          box-shadow: 0 35px 80px rgba(10, 3, 27, 0.95), 0 0 65px rgba(124, 77, 255, 0.2);
        }
        .theme-purple-glass .card-header {
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        }
        .theme-purple-glass .card-title {
          font-family: 'Poppins', sans-serif;
          font-size: 24px;
          font-weight: 600;
          color: #FFFFFF;
        }
        .theme-purple-glass .card-subtitle {
          font-family: 'Poppins', sans-serif;
          font-size: 14px;
          color: #D8D1F5;
        }
        .theme-purple-glass .step-pill {
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.14);
          color: #B9AEE8;
        }
        .theme-purple-glass .step-pill.active {
          background: linear-gradient(135deg, #5B21F5 0%, #7C4DFF 100%);
          color: #FFFFFF;
          border-color: rgba(255, 255, 255, 0.4);
          box-shadow: 0 0 20px rgba(124, 77, 255, 0.6);
        }
        .theme-purple-glass .date-card-btn {
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 16px;
          color: #D8D1F5;
          backdrop-filter: blur(16px);
          transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .theme-purple-glass .date-card-btn:hover {
          background: rgba(255, 255, 255, 0.09);
          border-color: rgba(124, 77, 255, 0.4);
          transform: translateY(-3px) scale(1.02);
          box-shadow: 0 10px 25px rgba(91, 33, 245, 0.25);
        }
        .theme-purple-glass .date-card-btn.selected {
          background: linear-gradient(135deg, #5B21F5 0%, #7C4DFF 100%);
          border-color: rgba(255, 255, 255, 0.4);
          color: #FFFFFF;
          box-shadow: 0 12px 30px rgba(91, 33, 245, 0.55);
          transform: translateY(-3px) scale(1.03);
        }
        .theme-purple-glass .time-slot-btn {
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 9999px;
          color: #D8D1F5;
          font-family: 'Poppins', sans-serif;
          font-size: 15px;
          font-weight: 500;
          backdrop-filter: blur(16px);
          transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .theme-purple-glass .time-slot-btn:hover {
          background: rgba(124, 77, 255, 0.18);
          border-color: rgba(124, 77, 255, 0.45);
          color: #FFFFFF;
          transform: translateY(-2px) scale(1.02);
          box-shadow: 0 8px 20px rgba(91, 33, 245, 0.3);
        }
        .theme-purple-glass .time-slot-btn.selected {
          background: linear-gradient(135deg, #5B21F5 0%, #7C4DFF 100%);
          border-color: rgba(255, 255, 255, 0.4);
          color: #FFFFFF;
          box-shadow: 0 10px 28px rgba(91, 33, 245, 0.6);
          transform: translateY(-2px) scale(1.03);
        }
        .theme-purple-glass .btn-pill.btn-primary {
          background: linear-gradient(135deg, #5B21F5 0%, #7C4DFF 100%);
          border: 1px solid rgba(255, 255, 255, 0.25);
          border-radius: 9999px;
          font-family: 'Poppins', sans-serif;
          font-size: 16px;
          font-weight: 600;
          color: #FFFFFF;
          box-shadow: 0 12px 30px rgba(91, 33, 245, 0.45);
          transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .theme-purple-glass .btn-pill.btn-primary:hover {
          transform: translateY(-3px) scale(1.02);
          box-shadow: 0 16px 45px rgba(124, 77, 255, 0.55);
          border-color: rgba(255, 255, 255, 0.5);
        }
        .theme-purple-glass .trust-badge-item {
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 20px;
          backdrop-filter: blur(20px);
          transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .theme-purple-glass .trust-badge-item:hover {
          transform: translateY(-4px) scale(1.02);
          border-color: rgba(124, 77, 255, 0.35);
          box-shadow: 0 15px 35px rgba(91, 33, 245, 0.2);
        }
        .theme-purple-glass .badge-title {
          font-family: 'Poppins', sans-serif;
          font-size: 16px;
          font-weight: 600;
          color: #FFFFFF;
        }
        .theme-purple-glass .badge-desc {
          font-family: 'Poppins', sans-serif;
          font-size: 14px;
          color: #D8D1F5;
        }
        .theme-purple-glass .features-section {
          padding: 140px 0;
        }
        .theme-purple-glass .feature-card {
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 24px;
          padding: 36px 30px;
          backdrop-filter: blur(20px);
          transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.3s ease, border-color 0.3s ease;
        }
        .theme-purple-glass .feature-card:hover {
          transform: translateY(-4px) scale(1.02);
          border-color: rgba(124, 77, 255, 0.4);
          box-shadow: 0 24px 48px rgba(91, 33, 245, 0.25);
        }
        .theme-purple-glass .feature-h3 {
          font-family: 'Poppins', sans-serif;
          font-size: 20px;
          font-weight: 600;
          color: #FFFFFF;
        }
        .theme-purple-glass .feature-p {
          font-family: 'Poppins', sans-serif;
          font-size: 15px;
          line-height: 1.6;
          color: #D8D1F5;
        }
        .theme-purple-glass .section-h2 {
          font-family: 'Poppins', sans-serif;
          font-size: 42px;
          font-weight: 600;
          letter-spacing: -0.02em;
        }

        /* About Practice Section Styling */
        .about-clinic-section {
          padding: 80px 0 140px 0;
        }
        .about-clinic-card {
          max-width: 860px;
          margin: 0 auto;
          background: rgba(17, 17, 17, 0.85);
          backdrop-filter: blur(24px);
          -webkit-backdrop-filter: blur(24px);
          border: 1px solid var(--color-border);
          border-radius: 24px;
          padding: 44px 40px;
          box-shadow: 0 30px 70px rgba(0, 0, 0, 0.6), 0 0 45px rgba(255, 77, 90, 0.1);
          transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.35s ease, border-color 0.35s ease;
        }
        .about-clinic-card:hover {
          transform: translateY(-4px);
          border-color: rgba(255, 77, 90, 0.35);
          box-shadow: 0 35px 80px rgba(0, 0, 0, 0.8), 0 0 55px rgba(255, 77, 90, 0.2);
        }

        .about-header-row {
          display: flex;
          align-items: center;
          gap: 16px;
          margin-bottom: 22px;
        }
        .about-badge-icon {
          width: 44px;
          height: 44px;
          border-radius: 14px;
          background: var(--color-surface-elevated);
          border: 1px solid var(--color-border);
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          box-shadow: 0 4px 14px rgba(0,0,0,0.3);
        }
        .about-title-group {
          display: flex;
          flex-direction: column;
        }
        .about-h3 {
          font-family: var(--font-family);
          font-size: 26px;
          font-weight: 700;
          color: var(--color-text-primary);
          margin: 0;
          letter-spacing: -0.02em;
        }

        .about-description {
          font-family: var(--font-family);
          font-size: 16px;
          line-height: 1.7;
          color: var(--color-text-secondary);
          margin: 0 0 32px 0;
          white-space: pre-line;
        }

        .about-info-pills {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
          gap: 16px;
          padding-top: 28px;
          border-top: 1px solid var(--color-border);
        }
        .about-info-pill {
          display: flex;
          align-items: center;
          gap: 14px;
          background: var(--color-surface-elevated);
          border: 1px solid var(--color-border);
          border-radius: 18px;
          padding: 16px 20px;
          transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .about-info-pill:hover {
          background: rgba(255, 255, 255, 0.06);
          border-color: rgba(255, 77, 90, 0.4);
          transform: translateY(-2px);
          box-shadow: 0 10px 24px rgba(0, 0, 0, 0.3);
        }
        .pill-icon-wrapper {
          width: 42px;
          height: 42px;
          border-radius: 14px;
          background: rgba(255, 77, 90, 0.1);
          border: 1px solid rgba(255, 77, 90, 0.2);
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .pill-text-group {
          display: flex;
          flex-direction: column;
          gap: 2px;
          overflow: hidden;
        }
        .pill-label {
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: var(--color-muted);
        }
        .pill-value {
          font-size: 14px;
          font-weight: 600;
          color: var(--color-text-primary);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        /* Purple Glass Theme Overrides for About Section */
        .theme-purple-glass .about-clinic-card {
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.12);
          backdrop-filter: blur(32px);
          -webkit-backdrop-filter: blur(32px);
          box-shadow: 0 35px 80px rgba(10, 3, 27, 0.9), 0 0 60px rgba(124, 77, 255, 0.15);
        }
        .theme-purple-glass .about-clinic-card:hover {
          border-color: rgba(124, 77, 255, 0.45);
          box-shadow: 0 40px 90px rgba(10, 3, 27, 0.95), 0 0 70px rgba(124, 77, 255, 0.3);
        }
        .theme-purple-glass .about-badge-icon {
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.14);
        }
        .theme-purple-glass .about-h3 {
          font-family: 'Poppins', sans-serif;
          font-size: 26px;
          font-weight: 600;
          color: #FFFFFF;
        }
        .theme-purple-glass .about-description {
          font-family: 'Poppins', sans-serif;
          font-size: 16px;
          color: #D8D1F5;
        }
        .theme-purple-glass .about-info-pills {
          border-top: 1px solid rgba(255, 255, 255, 0.1);
        }
        .theme-purple-glass .about-info-pill {
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.12);
          backdrop-filter: blur(16px);
        }
        .theme-purple-glass .about-info-pill:hover {
          background: rgba(124, 77, 255, 0.15);
          border-color: rgba(124, 77, 255, 0.45);
          box-shadow: 0 12px 30px rgba(91, 33, 245, 0.3);
        }
        .theme-purple-glass .pill-icon-wrapper.teal {
          background: rgba(22, 199, 183, 0.12);
          border-color: rgba(22, 199, 183, 0.3);
        }
        .theme-purple-glass .pill-icon-wrapper.purple {
          background: rgba(124, 77, 255, 0.15);
          border-color: rgba(124, 77, 255, 0.3);
        }
        .theme-purple-glass .pill-label {
          color: #B9AEE8;
        }
        .theme-purple-glass .pill-value {
          color: #FFFFFF;
        }

        /* Glow backgrounds */
        .glow-bg {
          position: absolute;
          border-radius: 50%;
          pointer-events: none;
          filter: blur(140px);
          z-index: 0;
        }
        .glow-bg-top-center {
          width: 700px;
          height: 700px;
          top: -200px;
          left: 50%;
          transform: translateX(-50%);
          background: radial-gradient(circle, rgba(255, 77, 90, 0.2) 0%, transparent 70%);
        }
        .glow-bg-center-right {
          width: 650px;
          height: 650px;
          top: 40%;
          right: -200px;
          background: radial-gradient(circle, rgba(255, 122, 138, 0.12) 0%, transparent 70%);
        }
        .glow-bg-bottom {
          width: 800px;
          height: 800px;
          bottom: -300px;
          left: 20%;
          background: radial-gradient(circle, rgba(255, 77, 90, 0.12) 0%, transparent 70%);
        }

        .content-container {
          max-width: 1440px;
          width: 100%;
          margin: 0 auto;
          padding: 0 80px;
          box-sizing: border-box;
          position: relative;
          z-index: 1;
        }

        @media (max-width: 1024px) {
          .content-container { padding: 0 48px; }
        }
        @media (max-width: 640px) {
          .content-container { padding: 0 20px; }
        }

        /* Modern Page Header */
        .page-header {
          position: sticky;
          top: 0;
          z-index: 100;
          padding: 18px 0;
          border-bottom: 1px solid var(--color-border);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          background: rgba(5, 5, 5, 0.82);
          transition: background 0.3s ease, border-color 0.3s ease, box-shadow 0.3s ease;
        }
        .page-header:hover {
          background: rgba(5, 5, 5, 0.92);
          border-bottom-color: rgba(255, 77, 90, 0.2);
          box-shadow: 0 10px 30px -10px rgba(255, 77, 90, 0.08);
        }
        .header-container {
          max-width: 1440px;
          margin: 0 auto;
          padding: 0 40px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 24px;
          box-sizing: border-box;
          width: 100%;
        }
        @media (max-width: 1024px) { .header-container { padding: 0 28px; gap: 16px; } }
        @media (max-width: 640px) { .header-container { padding: 0 16px; gap: 12px; } }

        .brand-logo {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
          flex: 1 1 auto;
          overflow: hidden;
        }
        .brand-title {
          font-family: var(--font-family);
          font-weight: 700;
          font-size: 22px;
          letter-spacing: -0.03em;
          color: var(--color-text-primary);
          background: linear-gradient(180deg, #FFFFFF 0%, #E2E2E2 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          transition: transform 0.2s ease, opacity 0.2s ease;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 100%;
        }
        .brand-title:hover {
          opacity: 0.9;
        }

        .header-clinic-badge {
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
          gap: 9px;
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.08);
          padding: 8px 18px;
          border-radius: 9999px;
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
          white-space: nowrap;
        }
        .header-clinic-badge:hover {
          border-color: rgba(255, 77, 90, 0.35);
          background: rgba(255, 77, 90, 0.06);
          transform: translateY(-2px);
          box-shadow: 0 4px 20px rgba(255, 77, 90, 0.15);
        }
        .live-dot {
          width: 8px;
          height: 8px;
          background-color: var(--color-primary);
          border-radius: 50%;
          box-shadow: 0 0 12px var(--color-primary), 0 0 4px var(--color-primary);
          animation: pulseGlow 2s infinite ease-in-out;
        }
        @keyframes pulseGlow {
          0% { transform: scale(0.9); opacity: 0.75; box-shadow: 0 0 6px var(--color-primary); }
          50% { transform: scale(1.25); opacity: 1; box-shadow: 0 0 16px var(--color-primary), 0 0 24px rgba(255, 77, 90, 0.4); }
          100% { transform: scale(0.9); opacity: 0.75; box-shadow: 0 0 6px var(--color-primary); }
        }
        .clinic-badge-text {
          font-size: 13px;
          font-weight: 600;
          letter-spacing: 0.04em;
          color: var(--color-text-secondary);
          text-transform: uppercase;
        }

        /* Marquee Ticker Banner */
        .marquee-banner {
          background: rgba(255, 77, 90, 0.06);
          border-bottom: 1px solid var(--color-border);
          overflow: hidden;
          padding: 10px 0;
          position: relative;
          z-index: 5;
        }
        .marquee-track {
          display: flex;
          width: max-content;
          animation: marqueeScroll 28s linear infinite;
        }
        .marquee-track:hover {
          animation-play-state: paused;
        }
        @keyframes marqueeScroll {
          0% { transform: translateX(0); }
          100% { transform: translateX(-33.333%); }
        }
        .marquee-item {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 0 28px;
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 0.15em;
          color: var(--color-accent-glow);
          text-transform: uppercase;
          white-space: nowrap;
        }
        .marquee-star {
          color: var(--color-primary);
        }

        /* Main Content */
        .main-content {
          padding-top: 50px;
          padding-bottom: 100px;
          position: relative;
          z-index: 1;
        }

        /* Centered Hero */
        .centered-hero-head {
          text-align: center;
          max-width: 680px;
          margin: 0 auto 36px auto;
        }
        .section-label {
          display: flex;
          align-items: center;
          gap: 12px;
          font-size: 13px;
          font-weight: 700;
          letter-spacing: 0.15em;
          color: var(--color-accent-glow);
          margin-bottom: 16px;
          text-transform: uppercase;
        }
        .label-line {
          width: 28px;
          height: 2px;
          background: var(--color-primary);
        }
        .center-label { justify-content: center; }

        .hero-h1 {
          font-size: clamp(36px, 5vw, 68px);
          font-weight: 800;
          line-height: 1.02;
          letter-spacing: -0.04em;
          margin: 0 0 16px 0;
          color: var(--color-text-primary);
        }
        .highlight-text-glow {
          color: var(--color-primary);
          text-shadow: 0 0 35px rgba(255, 77, 90, 0.45);
        }

        .hero-body {
          font-size: 16px;
          line-height: 1.5;
          color: var(--color-text-secondary);
          margin: 0;
        }

        /* Centered Card Wrapper */
        .centered-card-wrapper {
          max-width: 620px;
          margin: 0 auto 48px auto;
          width: 100%;
        }

        .booking-card {
          background: rgba(17, 17, 17, 0.88);
          backdrop-filter: blur(20px);
          border: 1px solid var(--color-border);
          border-radius: 24px;
          box-shadow: 0 25px 60px rgba(0, 0, 0, 0.7), 0 0 50px rgba(255, 77, 90, 0.12);
          overflow: hidden;
        }

        .card-header {
          padding: 28px 32px 20px 32px;
          border-bottom: 1px solid var(--color-border);
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
        }
        .card-title {
          margin: 0;
          font-size: 22px;
          font-weight: 700;
          color: var(--color-text-primary);
        }
        .card-subtitle {
          margin: 4px 0 0 0;
          font-size: 14px;
          color: var(--color-text-secondary);
        }

        .step-pills {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .step-pill {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          background: var(--color-surface-elevated);
          border: 1px solid var(--color-border);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 13px;
          font-weight: 700;
          color: var(--color-muted);
          transition: all 0.3s ease;
        }
        .step-pill.active {
          background: var(--color-primary);
          color: #ffffff;
          border-color: var(--color-accent-glow);
          box-shadow: 0 0 14px rgba(255, 77, 90, 0.5);
        }
        .step-pill.completed {
          background: rgba(255, 77, 90, 0.2);
          color: var(--color-primary);
          border-color: var(--color-primary);
        }
        .step-connector {
          width: 16px;
          height: 2px;
          background: var(--color-border);
        }

        .card-body { padding: 32px; }
        @media (max-width: 640px) {
          .card-header { padding: 24px 20px 16px 20px; }
          .card-body { padding: 20px; }
        }

        .picker-section { margin-bottom: 28px; }
        .input-section-label {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 13px;
          font-weight: 700;
          letter-spacing: 0.1em;
          color: var(--color-accent-glow);
          margin-bottom: 14px;
        }

        .date-scroll-row {
          display: flex;
          gap: 10px;
          overflow-x: auto;
          padding-bottom: 8px;
          scrollbar-width: none;
        }
        .date-scroll-row::-webkit-scrollbar { display: none; }

        .date-card-btn {
          flex: 0 0 auto;
          width: 72px;
          padding: 14px 0;
          background: var(--color-surface-elevated);
          border: 1px solid var(--color-border);
          border-radius: 16px;
          color: var(--color-text-secondary);
          display: flex;
          flex-direction: column;
          align-items: center;
          cursor: pointer;
          transition: all 0.25s ease;
        }
        .date-card-btn:hover {
          border-color: rgba(255, 77, 90, 0.4);
          transform: translateY(-2px);
        }
        .date-card-btn.selected {
          background: var(--color-primary);
          border-color: var(--color-accent-glow);
          color: #ffffff;
          box-shadow: 0 0 20px rgba(255, 77, 90, 0.4);
        }
        .date-day-name {
          font-size: 12px;
          font-weight: 600;
          text-transform: uppercase;
          opacity: 0.8;
        }
        .date-num {
          font-size: 20px;
          font-weight: 800;
          margin: 2px 0;
        }
        .date-month { font-size: 11px; opacity: 0.8; }

        .slots-loading-state {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          padding: 30px;
          color: var(--color-text-secondary);
          font-size: 14px;
        }
        .spinner-glow {
          width: 20px;
          height: 20px;
          border: 2px solid rgba(255, 77, 90, 0.2);
          border-top-color: var(--color-primary);
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }
        .spinner-glow-sm {
          width: 16px;
          height: 16px;
          border: 2px solid rgba(255, 255, 255, 0.3);
          border-top-color: #ffffff;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        .no-slots-box {
          background: var(--color-surface-elevated);
          border: 1px solid var(--color-border);
          padding: 24px;
          border-radius: 16px;
          text-align: center;
          color: var(--color-text-secondary);
          font-size: 14px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
        }
        .no-slots-box p { margin: 0; }

        .slots-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
        }
        @media (max-width: 480px) {
          .slots-grid { grid-template-columns: repeat(2, 1fr); }
        }
        .slot-card-btn {
          padding: 12px 14px;
          background: var(--color-surface-elevated);
          border: 1px solid var(--color-border);
          border-radius: 14px;
          color: var(--color-text-primary);
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          transition: all 0.2s ease;
        }
        .slot-card-btn:hover {
          border-color: rgba(255, 77, 90, 0.4);
          transform: translateY(-2px);
        }
        .slot-card-btn.selected {
          background: rgba(255, 77, 90, 0.15);
          border-color: var(--color-primary);
          color: var(--color-primary);
          box-shadow: 0 0 16px rgba(255, 77, 90, 0.25);
        }
        .slot-check-icon { color: var(--color-primary); }

        .btn-pill {
          width: 100%;
          padding: 16px;
          border-radius: 9999px;
          border: none;
          font-size: 16px;
          font-weight: 700;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          transition: all 0.25s ease;
          box-sizing: border-box;
        }
        .btn-primary {
          background: linear-gradient(135deg, var(--color-primary), var(--color-accent-glow));
          color: #ffffff;
          box-shadow: 0 8px 25px rgba(255, 77, 90, 0.35);
        }
        .btn-primary:hover:not(.disabled) {
          transform: translateY(-2px);
          box-shadow: 0 12px 30px rgba(255, 77, 90, 0.5);
        }
        .btn-primary.disabled {
          background: var(--color-surface-elevated);
          color: var(--color-muted);
          cursor: not-allowed;
          box-shadow: none;
          border: 1px solid var(--color-border);
        }
        .btn-secondary {
          background: var(--color-surface-elevated);
          color: var(--color-text-primary);
          border: 1px solid var(--color-border);
        }
        .btn-secondary:hover {
          border-color: var(--color-primary);
          transform: translateY(-2px);
        }
        .btn-loading-flex {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .back-btn {
          background: none;
          border: none;
          color: var(--color-text-secondary);
          display: flex;
          align-items: center;
          gap: 4px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          padding: 0;
          margin-bottom: 20px;
          transition: color 0.2s;
        }
        .back-btn:hover { color: var(--color-primary); }

        .slot-recap-banner {
          background: rgba(255, 77, 90, 0.08);
          border: 1px solid rgba(255, 77, 90, 0.2);
          padding: 14px 18px;
          border-radius: 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 24px;
        }
        .recap-info { display: flex; flex-direction: column; }
        .recap-label {
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.1em;
          color: var(--color-accent-glow);
        }
        .recap-value {
          font-size: 15px;
          font-weight: 700;
          color: var(--color-text-primary);
          margin-top: 2px;
        }
        .recap-tag {
          font-size: 12px;
          font-weight: 700;
          background: var(--color-primary);
          color: #ffffff;
          padding: 4px 10px;
          border-radius: 9999px;
        }

        .form-fields {
          display: flex;
          flex-direction: column;
          gap: 20px;
          margin-bottom: 28px;
        }
        .field-group { display: flex; flex-direction: column; gap: 8px; }
        .field-label {
          font-size: 14px;
          font-weight: 600;
          color: var(--color-text-secondary);
        }

        .input-wrap {
          position: relative;
          display: flex;
          align-items: center;
        }
        .input-icon {
          position: absolute;
          left: 16px;
          color: var(--color-muted);
          pointer-events: none;
        }
        .custom-input {
          width: 100%;
          background: var(--color-surface-elevated);
          border: 1px solid var(--color-border);
          border-radius: 14px;
          padding: 14px 16px 14px 48px;
          color: var(--color-text-primary);
          font-family: var(--font-family);
          font-size: 15px;
          outline: none;
          box-sizing: border-box;
          transition: all 0.25s ease;
        }
        .custom-input:focus {
          border-color: var(--color-primary);
          box-shadow: 0 0 20px rgba(255, 77, 90, 0.25);
        }
        .custom-select { appearance: none; cursor: pointer; }
        .select-option {
          background: var(--color-surface-elevated);
          color: var(--color-text-primary);
        }
        .custom-textarea {
          padding: 14px 16px;
          resize: vertical;
          min-height: 80px;
        }

        .success-step { text-align: center; padding: 10px 0; }
        .success-icon-bloom {
          width: 80px;
          height: 80px;
          background: rgba(255, 77, 90, 0.12);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto 20px auto;
          box-shadow: 0 0 35px rgba(255, 77, 90, 0.35);
        }
        .success-headline {
          font-size: 26px;
          font-weight: 800;
          margin: 0 0 10px 0;
          color: var(--color-text-primary);
        }
        .success-subtext {
          font-size: 15px;
          color: var(--color-text-secondary);
          margin: 0 0 28px 0;
          line-height: 1.5;
        }
        .receipt-card {
          background: var(--color-surface-elevated);
          border: 1px solid var(--color-border);
          border-radius: 16px;
          padding: 20px;
          margin-bottom: 28px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .receipt-row {
          display: flex;
          justify-content: space-between;
          font-size: 14px;
        }
        .receipt-key { color: var(--color-text-secondary); }
        .receipt-val {
          font-weight: 600;
          color: var(--color-text-primary);
        }
        .receipt-val.highlight-val { color: var(--color-accent-glow); }

        .card-footer {
          padding: 16px;
          background: rgba(0, 0, 0, 0.3);
          border-top: 1px solid var(--color-border);
          text-align: center;
          font-size: 13px;
          color: var(--color-muted);
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
        }

        .expired-notice { text-align: center; padding: 20px 0; }
        .expired-icon-wrap {
          width: 70px;
          height: 70px;
          background: rgba(255, 77, 90, 0.1);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto 20px auto;
        }
        .expired-title {
          font-size: 20px;
          font-weight: 700;
          margin: 0 0 10px 0;
        }
        .expired-desc {
          font-size: 14px;
          color: var(--color-text-secondary);
          line-height: 1.6;
          margin: 0 0 24px 0;
        }

        .error-alert {
          background: rgba(255, 77, 90, 0.12);
          border: 1px solid rgba(255, 77, 90, 0.3);
          color: var(--color-primary);
          padding: 12px 16px;
          border-radius: 14px;
          font-size: 14px;
          font-weight: 600;
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 24px;
        }

        /* Trust Badges Row */
        .trust-badges-row {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 20px;
          max-width: 900px;
          margin: 0 auto;
        }
        @media (max-width: 768px) {
          .trust-badges-row {
            grid-template-columns: 1fr;
            gap: 14px;
          }
        }
        .trust-badge-item {
          display: flex;
          align-items: center;
          gap: 14px;
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          padding: 16px 20px;
          border-radius: 16px;
          transition: transform 0.2s ease, border-color 0.2s ease;
        }
        .trust-badge-item:hover {
          transform: translateY(-2px);
          border-color: rgba(255, 77, 90, 0.3);
        }
        .badge-icon-box {
          width: 42px;
          height: 42px;
          background: rgba(255, 77, 90, 0.1);
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .badge-title {
          margin: 0;
          font-size: 14px;
          font-weight: 700;
          color: var(--color-text-primary);
        }
        .badge-desc {
          margin: 2px 0 0 0;
          font-size: 12px;
          color: var(--color-text-secondary);
        }

        /* Features Section */
        .features-section {
          padding: 120px 0;
          border-top: 1px solid var(--color-border);
          position: relative;
          z-index: 1;
        }
        .section-h2 {
          font-size: clamp(32px, 4vw, 56px);
          font-weight: 800;
          text-align: center;
          line-height: 1.05;
          letter-spacing: -0.03em;
          margin: 0 0 50px 0;
        }

        .features-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 28px;
        }
        @media (max-width: 1024px) {
          .features-grid { grid-template-columns: repeat(2, 1fr); }
        }
        @media (max-width: 640px) {
          .features-grid { grid-template-columns: 1fr; }
        }

        .feature-card {
          background: var(--color-surface);
          border: 1px solid var(--color-border);
          padding: 32px 28px;
          border-radius: 20px;
          transition: all 0.3s ease;
        }
        .feature-card:hover {
          transform: translateY(-4px);
          border-color: rgba(255, 77, 90, 0.3);
          box-shadow: 0 15px 40px rgba(0, 0, 0, 0.5), 0 0 30px rgba(255, 77, 90, 0.1);
        }
        .feature-icon-wrapper {
          width: 48px;
          height: 48px;
          background: rgba(255, 77, 90, 0.1);
          border-radius: 14px;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 20px;
        }
        .feature-h3 {
          font-size: 19px;
          font-weight: 700;
          margin: 0 0 10px 0;
          color: var(--color-text-primary);
        }
        .feature-p {
          font-size: 14px;
          color: var(--color-text-secondary);
          line-height: 1.6;
          margin: 0;
        }

        /* Stripe-Style Minimal Premium Patient Booking Footer */
        .stripe-booking-footer {
          position: relative;
          overflow: hidden;
          border-top: 1px solid rgba(232, 227, 248, 0.18);
          background: linear-gradient(135deg, #7B52FF 0%, #2E0A88 100%);
          z-index: 1;
          height: auto;
          min-height: auto;
          margin: 0;
          padding: 0;
        }

        .theme-red-engine .stripe-booking-footer {
          background: linear-gradient(135deg, rgba(255, 77, 90, 0.08) 0%, rgba(139, 16, 32, 0.3) 100%), #050505;
          border-top: 1px solid rgba(255, 255, 255, 0.08);
        }

        .stripe-footer-container {
          max-width: 1400px;
          width: 100%;
          margin: 0 auto;
          box-sizing: border-box;
          padding-top: 64px;
          padding-bottom: 32px;
          padding-left: 80px;
          padding-right: 80px;
          height: auto;
          min-height: auto;
          position: relative;
          z-index: 1;
        }

        @media (max-width: 1024px) {
          .stripe-footer-container {
            padding-left: 48px;
            padding-right: 48px;
          }
        }

        @media (max-width: 640px) {
          .stripe-footer-container {
            padding-left: 24px;
            padding-right: 24px;
          }
        }

        /* Top Area (Centered) */
        .footer-top-content {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          gap: 16px;
        }

        .footer-clinic-brand {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
        }

        .footer-clinic-icon {
          width: 44px;
          height: 44px;
          border-radius: 12px;
          background: rgba(255, 255, 255, 0.15);
          border: 1px solid rgba(232, 227, 248, 0.3);
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          box-shadow: 0 4px 14px rgba(0, 0, 0, 0.15);
        }

        .footer-clinic-name {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 30px;
          font-weight: 700;
          color: #FFFFFF;
          margin: 0;
          line-height: 1.2;
          letter-spacing: -0.02em;
        }

        .footer-description {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 18px;
          font-weight: 400;
          color: #D8D1F5;
          margin: 0;
          line-height: 1.5;
        }

        /* Divider */
        .footer-divider {
          width: 100%;
          height: 1px;
          background: rgba(232, 227, 248, 0.18);
          margin-top: 48px;
          margin-bottom: 24px;
        }

        /* Bottom Row */
        .footer-bottom-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 16px;
          color: #D8D1F5;
          margin: 0;
          padding: 0;
        }

        @media (max-width: 768px) {
          .footer-bottom-row {
            flex-direction: column;
            align-items: center;
            text-align: center;
            gap: 16px;
          }
        }

        .footer-copyright {
          font-size: 16px;
          color: #D8D1F5;
        }

        .footer-legal-links {
          display: flex;
          align-items: center;
          gap: 12px;
          font-size: 16px;
          color: #D8D1F5;
          white-space: nowrap;
        }

        .footer-link {
          color: #D8D1F5;
          text-decoration: none;
          transition: color 0.2s ease;
        }

        .footer-link:hover {
          color: #FFFFFF;
          text-decoration: underline;
        }

        .dot-sep {
          color: #B9AEE8;
          opacity: 0.6;
        }

        /* Decorative Oversized Semi-Transparent Text */
        .footer-bg-text {
          position: absolute;
          bottom: -0.1em;
          left: -0.01em;
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: clamp(80px, 15vw, 200px);
          font-weight: 900;
          line-height: 0.75;
          letter-spacing: -0.04em;
          text-transform: uppercase;
          color: #FFFFFF;
          opacity: 0.05;
          pointer-events: none;
          user-select: none;
          -webkit-user-select: none;
          white-space: nowrap;
          z-index: 0;
        }

        /* ══════════════════════════════════════════════════════════════
           EDITORIAL NEO-BRUTALIST PRESET (POSTER & NEON LIME)
           • Palette:
             Primary Black: #000000 | Secondary Dark: #111111 | Background White: #FFFFFF
             Surface Gray: #D9D9D9  | Light Gray: #EEEEEE     | Text Dark: #080808
             Muted Gray: #8A8A8A    | Border Gray: #BDBDBD    | Accent Neon Lime: #D9FE0B
           • Typography:
             Hero/Display: Oswald 900 uppercase tight line-height
             Body: Inter 400-600
           • Layout: Editorial poster composition, 0-4px square corners, 1-2px crisp borders
        ══════════════════════════════════════════════════════════════ */
        .theme-neo-brutalist {
          background-color: #FFFFFF !important;
          color: #080808;
          font-family: 'Inter', sans-serif;
          background-image: radial-gradient(#000000 0.75px, transparent 0.75px);
          background-size: 28px 28px;
        }

        .theme-neo-brutalist .glow-bg {
          display: none !important;
        }

        .theme-neo-brutalist .content-container {
          max-width: 1400px;
          padding: 0 32px;
        }

        @media (max-width: 768px) {
          .theme-neo-brutalist .content-container {
            padding: 0 16px;
          }
        }

        /* Editorial Header */
        .theme-neo-brutalist .page-header {
          background: #FFFFFF;
          border-bottom: 2px solid #000000;
          backdrop-filter: none;
          -webkit-backdrop-filter: none;
          box-shadow: 0 2px 0 #000000;
          padding: 14px 0;
          position: sticky;
          top: 0;
          z-index: 100;
        }

        .theme-neo-brutalist .header-container {
          max-width: 1400px;
          margin: 0 auto;
          padding: 0 32px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 24px;
          box-sizing: border-box;
          width: 100%;
        }

        @media (max-width: 768px) {
          .theme-neo-brutalist .header-container {
            padding: 0 16px;
            gap: 12px;
          }
        }

        .theme-neo-brutalist .brand-logo {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
          flex: 1 1 auto;
          overflow: hidden;
        }

        .theme-neo-brutalist .brand-title {
          font-family: 'Oswald', sans-serif;
          font-size: clamp(18px, 2.8vw, 28px);
          font-weight: 900;
          letter-spacing: -0.02em;
          text-transform: uppercase;
          color: #000000;
          background: none;
          -webkit-background-clip: unset;
          -webkit-text-fill-color: #000000;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 100%;
          line-height: 1.2;
        }

        .theme-neo-brutalist .header-clinic-badge {
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          background: #D9FE0B;
          border: 2px solid #000000;
          border-radius: 2px;
          box-shadow: 3px 3px 0px #000000;
          padding: 6px 14px;
          transition: all 0.15s ease;
          white-space: nowrap;
        }

        .theme-neo-brutalist .header-clinic-badge:hover {
          transform: translate(-2px, -2px);
          box-shadow: 5px 5px 0px #000000;
          background: #D9FE0B;
        }

        .theme-neo-brutalist .live-dot {
          background-color: #000000;
          box-shadow: none;
          width: 8px;
          height: 8px;
          flex-shrink: 0;
        }

        .theme-neo-brutalist .clinic-badge-text {
          font-family: 'Oswald', sans-serif;
          font-weight: 800;
          font-size: 13px;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #000000;
          white-space: nowrap;
        }

        /* Marquee Ribbon */
        .theme-neo-brutalist .marquee-banner {
          display: block;
          background: #D9FE0B;
          border-top: 2px solid #000000;
          border-bottom: 2px solid #000000;
          padding: 12px 0;
        }

        .theme-neo-brutalist .marquee-item {
          font-family: 'Oswald', sans-serif;
          font-weight: 900;
          font-size: 17px;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #000000;
          gap: 16px;
        }

        .theme-neo-brutalist .marquee-star {
          color: #000000;
          fill: #000000;
        }

        /* Hero Section */
        .theme-neo-brutalist .centered-hero-head {
          max-width: 1040px;
          margin: 70px auto 48px auto;
          text-align: center;
        }

        .theme-neo-brutalist .section-label {
          font-family: 'Inter', sans-serif;
          font-size: 13px;
          font-weight: 800;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: #080808;
        }

        .theme-neo-brutalist .label-line {
          width: 36px;
          height: 2px;
          background: #000000;
        }

        .theme-neo-brutalist .hero-h1 {
          font-family: 'Oswald', sans-serif;
          font-size: clamp(72px, 10.5vw, 150px);
          font-weight: 900;
          line-height: 0.88;
          letter-spacing: -0.04em;
          text-transform: uppercase;
          color: #000000;
          margin-bottom: 24px;
        }

        .theme-neo-brutalist .highlight-text-glow {
          background: #D9FE0B;
          color: #000000;
          display: inline-block;
          padding: 2px 16px;
          margin-top: 6px;
          border: 2px solid #000000;
          box-shadow: 6px 6px 0px #000000;
          -webkit-background-clip: unset;
          -webkit-text-fill-color: #000000;
          text-shadow: none;
          filter: none;
        }

        .theme-neo-brutalist .hero-body {
          font-family: 'Inter', sans-serif;
          font-size: 19px;
          font-weight: 500;
          line-height: 1.6;
          color: #080808;
          max-width: 700px;
          margin: 24px auto 0 auto;
        }

        /* Centered Booking Card */
        .theme-neo-brutalist .centered-card-wrapper {
          max-width: 680px;
          margin: 0 auto 70px auto;
        }

        .theme-neo-brutalist .booking-card {
          background: #FFFFFF;
          backdrop-filter: none;
          -webkit-backdrop-filter: none;
          border: 2px solid #000000;
          border-radius: 2px;
          box-shadow: 8px 8px 0px #000000;
          overflow: hidden;
        }

        .theme-neo-brutalist .card-header {
          background: #EEEEEE;
          border-bottom: 2px solid #000000;
          padding: 26px 32px 22px 32px;
        }

        .theme-neo-brutalist .card-title {
          font-family: 'Oswald', sans-serif;
          font-size: 28px;
          font-weight: 900;
          text-transform: uppercase;
          letter-spacing: -0.02em;
          color: #000000;
        }

        .theme-neo-brutalist .card-subtitle {
          font-family: 'Inter', sans-serif;
          font-size: 14px;
          font-weight: 500;
          color: #4A4A4A;
        }

        .theme-neo-brutalist .step-pill {
          width: 32px;
          height: 32px;
          border-radius: 2px;
          background: #FFFFFF;
          border: 2px solid #000000;
          color: #000000;
          font-family: 'Oswald', sans-serif;
          font-weight: 900;
          font-size: 15px;
          box-shadow: 2px 2px 0px #000000;
        }

        .theme-neo-brutalist .step-pill.active {
          background: #D9FE0B;
          color: #000000;
          border-color: #000000;
          box-shadow: 3px 3px 0px #000000;
        }

        .theme-neo-brutalist .step-pill.completed {
          background: #000000;
          color: #D9FE0B;
          border-color: #000000;
        }

        .theme-neo-brutalist .step-connector {
          width: 20px;
          height: 2px;
          background: #000000;
        }

        .theme-neo-brutalist .card-body {
          padding: 32px;
          background: #FFFFFF;
        }

        /* Section Picker Labels */
        .theme-neo-brutalist .input-section-label {
          font-family: 'Oswald', sans-serif;
          font-size: 15px;
          font-weight: 900;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #000000;
        }

        /* Date picker chips */
        .theme-neo-brutalist .date-card-btn {
          width: 76px;
          padding: 14px 0;
          background: #EEEEEE;
          border: 1.5px solid #000000;
          border-radius: 2px;
          color: #080808;
          box-shadow: 2px 2px 0px #000000;
          transition: all 0.15s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .theme-neo-brutalist .date-card-btn:hover {
          background: #D9D9D9;
          transform: translate(-2px, -2px);
          box-shadow: 4px 4px 0px #000000;
        }

        .theme-neo-brutalist .date-card-btn.selected {
          background: #D9FE0B;
          color: #000000;
          border: 2px solid #000000;
          box-shadow: 4px 4px 0px #000000;
          transform: translate(-2px, -2px);
        }

        .theme-neo-brutalist .date-day-name {
          font-family: 'Inter', sans-serif;
          font-size: 11px;
          font-weight: 800;
          text-transform: uppercase;
          color: #080808;
        }

        .theme-neo-brutalist .date-num {
          font-family: 'Oswald', sans-serif;
          font-size: 24px;
          font-weight: 900;
          color: #000000;
          line-height: 1;
          margin: 4px 0;
        }

        .theme-neo-brutalist .date-month {
          font-family: 'Inter', sans-serif;
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          color: #4A4A4A;
        }

        /* Time slot buttons */
        .theme-neo-brutalist .slot-card-btn {
          padding: 12px 14px;
          background: #FFFFFF;
          border: 1.5px solid #000000;
          border-radius: 2px;
          color: #080808;
          font-family: 'Oswald', sans-serif;
          font-size: 16px;
          font-weight: 700;
          box-shadow: 2px 2px 0px #000000;
          transition: all 0.15s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .theme-neo-brutalist .slot-card-btn:hover {
          background: #EEEEEE;
          transform: translate(-2px, -2px);
          box-shadow: 4px 4px 0px #000000;
        }

        .theme-neo-brutalist .slot-card-btn.selected {
          background: #000000;
          color: #D9FE0B;
          border: 2px solid #000000;
          box-shadow: 4px 4px 0px #D9FE0B;
          transform: translate(-2px, -2px);
        }

        .theme-neo-brutalist .slot-check-icon {
          color: #D9FE0B;
        }

        /* Form Inputs */
        .theme-neo-brutalist .field-label {
          font-family: 'Inter', sans-serif;
          font-size: 13px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #080808;
        }

        .theme-neo-brutalist .custom-input {
          background: #FFFFFF;
          border: 1.5px solid #000000;
          border-radius: 2px;
          color: #080808;
          font-family: 'Inter', sans-serif;
          font-size: 15px;
          font-weight: 500;
          box-shadow: 2px 2px 0px #000000;
        }

        .theme-neo-brutalist .custom-input:focus {
          border-color: #000000;
          box-shadow: 4px 4px 0px #D9FE0B;
          outline: none;
        }

        .theme-neo-brutalist .select-option {
          background: #FFFFFF;
          color: #080808;
        }

        .theme-neo-brutalist .slot-recap-banner {
          background: #D9FE0B;
          border: 2px solid #000000;
          border-radius: 2px;
          padding: 14px 18px;
          box-shadow: 4px 4px 0px #000000;
        }

        .theme-neo-brutalist .recap-label {
          font-family: 'Oswald', sans-serif;
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 0.1em;
          text-transform: uppercase;
          color: #000000;
        }

        .theme-neo-brutalist .recap-value {
          font-family: 'Oswald', sans-serif;
          font-size: 18px;
          font-weight: 900;
          color: #000000;
        }

        .theme-neo-brutalist .recap-tag {
          font-family: 'Oswald', sans-serif;
          font-weight: 900;
          font-size: 12px;
          background: #000000;
          color: #D9FE0B;
          border-radius: 2px;
          padding: 4px 10px;
          border: 1px solid #000000;
          text-transform: uppercase;
        }

        .theme-neo-brutalist .back-btn {
          font-family: 'Inter', sans-serif;
          font-weight: 700;
          color: #080808;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .theme-neo-brutalist .back-btn:hover {
          color: #000000;
          text-decoration: underline;
        }

        /* Buttons */
        .theme-neo-brutalist .btn-pill.btn-primary {
          background: #000000;
          color: #D9FE0B;
          border: 2px solid #000000;
          border-radius: 2px;
          font-family: 'Oswald', sans-serif;
          font-size: 18px;
          font-weight: 900;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          padding: 18px;
          box-shadow: 4px 4px 0px #D9FE0B;
          transition: all 0.15s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .theme-neo-brutalist .btn-pill.btn-primary:hover:not(.disabled) {
          background: #D9FE0B;
          color: #000000;
          box-shadow: 6px 6px 0px #000000;
          transform: translate(-3px, -3px);
        }

        .theme-neo-brutalist .btn-pill.btn-primary.disabled {
          background: #EEEEEE;
          color: #8A8A8A;
          border: 1.5px solid #BDBDBD;
          box-shadow: none;
        }

        .theme-neo-brutalist .card-footer {
          background: #EEEEEE;
          border-top: 2px solid #000000;
          color: #000000;
          font-family: 'Inter', sans-serif;
          font-weight: 600;
        }

        /* Success & Expiration States */
        .theme-neo-brutalist .success-icon-bloom {
          background: #D9FE0B;
          border: 2px solid #000000;
          border-radius: 2px;
          box-shadow: 5px 5px 0px #000000;
        }

        .theme-neo-brutalist .success-headline {
          font-family: 'Oswald', sans-serif;
          font-size: 36px;
          font-weight: 900;
          text-transform: uppercase;
          color: #000000;
        }

        .theme-neo-brutalist .receipt-card {
          background: #EEEEEE;
          border: 2px solid #000000;
          border-radius: 2px;
          box-shadow: 5px 5px 0px #000000;
        }

        .theme-neo-brutalist .receipt-key {
          font-family: 'Inter', sans-serif;
          font-weight: 700;
          color: #4A4A4A;
          text-transform: uppercase;
          font-size: 12px;
        }

        .theme-neo-brutalist .receipt-val {
          font-family: 'Oswald', sans-serif;
          font-weight: 800;
          font-size: 16px;
          color: #000000;
        }

        .theme-neo-brutalist .receipt-val.highlight-val {
          color: #000000;
          background: #D9FE0B;
          padding: 2px 8px;
          border: 1px solid #000000;
        }

        .theme-neo-brutalist .btn-pill.btn-secondary {
          background: #FFFFFF;
          color: #000000;
          border: 2px solid #000000;
          border-radius: 2px;
          font-family: 'Oswald', sans-serif;
          font-weight: 900;
          font-size: 16px;
          text-transform: uppercase;
          box-shadow: 4px 4px 0px #000000;
        }

        .theme-neo-brutalist .btn-pill.btn-secondary:hover {
          background: #EEEEEE;
          transform: translate(-2px, -2px);
          box-shadow: 6px 6px 0px #000000;
        }

        /* Trust Badges Row */
        .theme-neo-brutalist .trust-badge-item {
          background: #FFFFFF;
          border: 2px solid #000000;
          border-radius: 2px;
          box-shadow: 4px 4px 0px #000000;
          padding: 18px 22px;
          transition: all 0.15s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .theme-neo-brutalist .trust-badge-item:hover {
          transform: translate(-2px, -2px);
          box-shadow: 6px 6px 0px #000000;
        }

        .theme-neo-brutalist .badge-icon-box {
          background: #D9FE0B;
          border: 1.5px solid #000000;
          border-radius: 2px;
          color: #000000;
        }

        .theme-neo-brutalist .badge-title {
          font-family: 'Oswald', sans-serif;
          font-size: 18px;
          font-weight: 900;
          text-transform: uppercase;
          color: #000000;
        }

        .theme-neo-brutalist .badge-desc {
          font-family: 'Inter', sans-serif;
          font-size: 13px;
          font-weight: 500;
          color: #4A4A4A;
        }

        /* Features Section */
        .theme-neo-brutalist .features-section {
          background: #EEEEEE;
          border-top: 2px solid #000000;
          border-bottom: 2px solid #000000;
          padding: 120px 0;
        }

        .theme-neo-brutalist .section-h2 {
          font-family: 'Oswald', sans-serif;
          font-size: clamp(48px, 7vw, 92px);
          font-weight: 900;
          line-height: 0.92;
          letter-spacing: -0.03em;
          text-transform: uppercase;
          color: #000000;
        }

        .theme-neo-brutalist .feature-card {
          background: #FFFFFF;
          border: 2px solid #000000;
          border-radius: 2px;
          box-shadow: 6px 6px 0px #000000;
          padding: 36px 30px;
          transition: all 0.15s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .theme-neo-brutalist .feature-card:hover {
          transform: translate(-3px, -3px);
          box-shadow: 9px 9px 0px #000000;
          border-color: #000000;
        }

        .theme-neo-brutalist .feature-icon-wrapper {
          width: 52px;
          height: 52px;
          background: #D9FE0B;
          border: 2px solid #000000;
          border-radius: 2px;
          margin-bottom: 20px;
          color: #000000;
        }

        .theme-neo-brutalist .feature-h3 {
          font-family: 'Oswald', sans-serif;
          font-size: 24px;
          font-weight: 900;
          text-transform: uppercase;
          color: #000000;
          margin: 0 0 12px 0;
        }

        .theme-neo-brutalist .feature-p {
          font-family: 'Inter', sans-serif;
          font-size: 15px;
          font-weight: 400;
          color: #4A4A4A;
          line-height: 1.6;
        }

        /* About Clinic Section */
        .theme-neo-brutalist .about-clinic-section {
          padding: 100px 0;
        }

        .theme-neo-brutalist .about-clinic-card {
          background: #FFFFFF;
          border: 2px solid #000000;
          border-radius: 2px;
          box-shadow: 8px 8px 0px #000000;
          padding: 48px;
        }

        .theme-neo-brutalist .about-badge-icon {
          background: #D9FE0B;
          border: 2px solid #000000;
          border-radius: 2px;
          color: #000000;
        }

        .theme-neo-brutalist .about-h3 {
          font-family: 'Oswald', sans-serif;
          font-size: clamp(28px, 4vw, 44px);
          font-weight: 900;
          text-transform: uppercase;
          color: #000000;
        }

        .theme-neo-brutalist .about-description {
          font-family: 'Inter', sans-serif;
          font-size: 17px;
          font-weight: 400;
          color: #080808;
          line-height: 1.7;
        }

        .theme-neo-brutalist .about-info-pill {
          background: #EEEEEE;
          border: 1.5px solid #000000;
          border-radius: 2px;
          box-shadow: 3px 3px 0px #000000;
        }

        .theme-neo-brutalist .about-info-pill .pill-icon-wrapper {
          background: #D9FE0B;
          border: 1.5px solid #000000;
          border-radius: 2px;
          color: #000000;
        }

        .theme-neo-brutalist .pill-label {
          font-family: 'Inter', sans-serif;
          font-size: 11px;
          font-weight: 800;
          text-transform: uppercase;
          color: #4A4A4A;
          letter-spacing: 0.08em;
        }

        .theme-neo-brutalist .pill-value {
          font-family: 'Oswald', sans-serif;
          font-size: 16px;
          font-weight: 700;
          color: #000000;
        }

        /* Footer */
        .theme-neo-brutalist .stripe-booking-footer {
          background: #000000;
          border-top: 2px solid #000000;
          color: #FFFFFF;
        }

        .theme-neo-brutalist .footer-clinic-icon {
          background: #D9FE0B;
          border: 2px solid #000000;
          border-radius: 2px;
          color: #000000;
        }

        .theme-neo-brutalist .footer-clinic-name {
          font-family: 'Oswald', sans-serif;
          font-size: 38px;
          font-weight: 900;
          text-transform: uppercase;
          letter-spacing: -0.02em;
          color: #FFFFFF;
        }

        .theme-neo-brutalist .footer-description {
          font-family: 'Inter', sans-serif;
          font-size: 16px;
          font-weight: 400;
          color: #D9D9D9;
        }

        .theme-neo-brutalist .footer-divider {
          background: #333333;
        }

        .theme-neo-brutalist .footer-copyright {
          font-family: 'Inter', sans-serif;
          font-size: 14px;
          color: #8A8A8A;
        }

        .theme-neo-brutalist .footer-legal-links {
          font-family: 'Inter', sans-serif;
          font-size: 14px;
          color: #8A8A8A;
        }

        .theme-neo-brutalist .footer-link {
          color: #D9FE0B;
          text-transform: uppercase;
          font-weight: 700;
          letter-spacing: 0.05em;
        }

        .theme-neo-brutalist .footer-link:hover {
          color: #FFFFFF;
        }

        .theme-neo-brutalist .footer-bg-text {
          font-family: 'Oswald', sans-serif;
          font-weight: 900;
          font-size: clamp(90px, 16vw, 240px);
          line-height: 0.75;
          letter-spacing: -0.04em;
          color: #FFFFFF;
          opacity: 0.07;
        }

        /* ══════════════════════════════════════════════════════════════
           GRASS & PEAR EDITORIAL PRESET (FINTECH / BOTANICAL LIME)
           • Palette:
             Primary / Grass: #0A481B | Deep Green: #063512 | Secondary / Pear: #A7E85B
             Lime: #C5FF32           | Pale Green: #D9F0C4 | Background / Cloud: #F1F3EA
             Surface: #F8FAF4        | Text: #0A481B       | Muted Text: #78907C
             Border: #0A481B
           • Typography: Plus Jakarta Sans (500–700 weights, geometric & clean)
           • Radii: 999px pills, 20-32px floating device cards, 1.5-2px borders
        ══════════════════════════════════════════════════════════════ */
        .theme-grass-lime {
          background-color: #F1F3EA !important;
          color: #0A481B;
          font-family: 'Plus Jakarta Sans', -apple-system, sans-serif;
          background-image: radial-gradient(rgba(10, 72, 27, 0.08) 1px, transparent 1px);
          background-size: 32px 32px;
        }

        .theme-grass-lime .glow-bg {
          display: none !important;
        }

        .theme-grass-lime .content-container {
          max-width: 1400px;
          padding: 0 40px;
        }

        @media (max-width: 768px) {
          .theme-grass-lime .content-container {
            padding: 0 20px;
          }
        }

        /* Editorial Header */
        .theme-grass-lime .page-header {
          background: rgba(241, 243, 234, 0.94);
          border-bottom: 1.5px solid #0A481B;
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          padding: 14px 0;
          position: sticky;
          top: 0;
          z-index: 100;
        }

        .theme-grass-lime .header-container {
          max-width: 1400px;
          margin: 0 auto;
          padding: 0 40px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 24px;
          box-sizing: border-box;
          width: 100%;
        }

        @media (max-width: 768px) {
          .theme-grass-lime .header-container {
            padding: 0 20px;
            gap: 12px;
          }
        }

        .theme-grass-lime .brand-logo {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
          flex: 1 1 auto;
          overflow: hidden;
        }

        .theme-grass-lime .brand-title {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: clamp(20px, 2.5vw, 26px);
          font-weight: 700;
          letter-spacing: -0.03em;
          color: #0A481B;
          background: none;
          -webkit-background-clip: unset;
          -webkit-text-fill-color: #0A481B;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 100%;
          line-height: 1.2;
        }

        .theme-grass-lime .header-clinic-badge {
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          background: #C5FF32;
          border: 1.5px solid #0A481B;
          border-radius: 999px;
          padding: 8px 18px;
          transition: all 0.2s ease;
          white-space: nowrap;
          box-shadow: 0 2px 8px rgba(10, 72, 27, 0.08);
        }

        .theme-grass-lime .header-clinic-badge:hover {
          background: #A7E85B;
          transform: scale(1.02);
        }

        .theme-grass-lime .live-dot {
          background-color: #0A481B;
          box-shadow: 0 0 8px #0A481B;
          width: 8px;
          height: 8px;
          flex-shrink: 0;
        }

        .theme-grass-lime .clinic-badge-text {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-weight: 700;
          font-size: 13px;
          letter-spacing: 0.04em;
          color: #0A481B;
          text-transform: uppercase;
          white-space: nowrap;
        }

        /* Marquee Ribbon */
        .theme-grass-lime .marquee-banner {
          display: block;
          background: #C5FF32;
          border-top: 1.5px solid #0A481B;
          border-bottom: 1.5px solid #0A481B;
          padding: 12px 0;
        }

        .theme-grass-lime .marquee-item {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-weight: 700;
          font-size: 15px;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #0A481B;
          gap: 16px;
        }

        .theme-grass-lime .marquee-star {
          color: #0A481B;
          fill: #0A481B;
        }

        /* Hero Head */
        .theme-grass-lime .centered-hero-head {
          max-width: 960px;
          margin: 70px auto 48px auto;
          text-align: center;
        }

        .theme-grass-lime .section-label {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 13px;
          font-weight: 700;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: #0A481B;
        }

        .theme-grass-lime .label-line {
          width: 32px;
          height: 2px;
          background: #0A481B;
        }

        .theme-grass-lime .hero-h1 {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: clamp(48px, 6.5vw, 84px);
          font-weight: 600;
          line-height: 1.02;
          letter-spacing: -0.04em;
          color: #0A481B;
          margin-bottom: 24px;
        }

        .theme-grass-lime .highlight-text-glow {
          background: #C5FF32;
          color: #0A481B;
          display: inline-block;
          padding: 4px 22px;
          margin-top: 4px;
          border: 1.5px solid #0A481B;
          border-radius: 999px;
          -webkit-background-clip: unset;
          -webkit-text-fill-color: #0A481B;
          text-shadow: none;
          filter: none;
          box-shadow: 0 4px 16px rgba(10, 72, 27, 0.08);
        }

        .theme-grass-lime .hero-body {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 19px;
          font-weight: 400;
          line-height: 1.6;
          color: #4A6B50;
          max-width: 680px;
          margin: 24px auto 0 auto;
        }

        /* Booking Device Card */
        .theme-grass-lime .centered-card-wrapper {
          max-width: 680px;
          margin: 0 auto 70px auto;
        }

        .theme-grass-lime .booking-card {
          background: #F8FAF4;
          border: 2px solid #0A481B;
          border-radius: 32px;
          box-shadow: 0 25px 60px rgba(10, 72, 27, 0.09), 0 2px 10px rgba(10, 72, 27, 0.04);
          overflow: hidden;
        }

        .theme-grass-lime .card-header {
          background: #F1F3EA;
          border-bottom: 1.5px solid #0A481B;
          padding: 26px 32px 22px 32px;
        }

        .theme-grass-lime .card-title {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 24px;
          font-weight: 700;
          letter-spacing: -0.02em;
          color: #0A481B;
        }

        .theme-grass-lime .card-subtitle {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 14px;
          color: #78907C;
          margin-top: 4px;
        }

        .theme-grass-lime .step-pill {
          width: 32px;
          height: 32px;
          border-radius: 999px;
          background: #F8FAF4;
          border: 1.5px solid #0A481B;
          color: #0A481B;
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-weight: 700;
          font-size: 14px;
        }

        .theme-grass-lime .step-pill.active {
          background: #C5FF32;
          color: #0A481B;
          border-color: #0A481B;
          box-shadow: 0 2px 10px rgba(10, 72, 27, 0.12);
        }

        .theme-grass-lime .step-pill.completed {
          background: #0A481B;
          color: #C5FF32;
          border-color: #0A481B;
        }

        .theme-grass-lime .step-connector {
          width: 20px;
          height: 2px;
          background: #0A481B;
        }

        .theme-grass-lime .card-body {
          padding: 32px;
          background: #F8FAF4;
        }

        /* Section Picker Labels */
        .theme-grass-lime .input-section-label {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 13px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #0A481B;
        }

        /* Date picker chips */
        .theme-grass-lime .date-card-btn {
          width: 76px;
          padding: 16px 0;
          background: #F1F3EA;
          border: 1.5px solid #0A481B;
          border-radius: 22px;
          color: #0A481B;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .theme-grass-lime .date-card-btn:hover {
          background: #D9F0C4;
          transform: translateY(-2px);
        }

        .theme-grass-lime .date-card-btn.selected {
          background: #C5FF32;
          color: #0A481B;
          font-weight: 700;
          border: 2px solid #0A481B;
          box-shadow: 0 4px 14px rgba(10, 72, 27, 0.15);
          transform: translateY(-2px) scale(1.03);
        }

        .theme-grass-lime .date-day-name {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 12px;
          font-weight: 700;
          text-transform: uppercase;
          color: #78907C;
        }

        .theme-grass-lime .date-card-btn.selected .date-day-name {
          color: #0A481B;
        }

        .theme-grass-lime .date-num {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 22px;
          font-weight: 700;
          color: #0A481B;
          margin: 3px 0;
        }

        .theme-grass-lime .date-month {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 11px;
          font-weight: 600;
          text-transform: uppercase;
          color: #78907C;
        }

        .theme-grass-lime .date-card-btn.selected .date-month {
          color: #0A481B;
        }

        /* Time slot buttons */
        .theme-grass-lime .slot-card-btn {
          padding: 14px 18px;
          background: #F1F3EA;
          border: 1.5px solid #0A481B;
          border-radius: 999px;
          color: #0A481B;
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 14px;
          font-weight: 600;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .theme-grass-lime .slot-card-btn:hover {
          background: #D9F0C4;
          transform: translateY(-2px);
        }

        .theme-grass-lime .slot-card-btn.selected {
          background: #0A481B;
          color: #C5FF32;
          border: 1.5px solid #0A481B;
          box-shadow: 0 4px 14px rgba(10, 72, 27, 0.18);
          transform: translateY(-2px);
        }

        .theme-grass-lime .slot-check-icon {
          color: #C5FF32;
        }

        /* Form Inputs */
        .theme-grass-lime .field-label {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 13px;
          font-weight: 700;
          color: #0A481B;
        }

        .theme-grass-lime .custom-input {
          background: #F1F3EA;
          border: 1.5px solid #0A481B;
          border-radius: 18px;
          color: #0A481B;
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 15px;
          font-weight: 500;
        }

        .theme-grass-lime .custom-input:focus {
          border-color: #0A481B;
          box-shadow: 0 0 0 3px rgba(197, 255, 50, 0.45);
          outline: none;
        }

        .theme-grass-lime .select-option {
          background: #F8FAF4;
          color: #0A481B;
        }

        .theme-grass-lime .slot-recap-banner {
          background: #D9F0C4;
          border: 1.5px solid #0A481B;
          border-radius: 20px;
          padding: 14px 18px;
        }

        .theme-grass-lime .recap-label {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #0A481B;
        }

        .theme-grass-lime .recap-value {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 16px;
          font-weight: 700;
          color: #0A481B;
        }

        .theme-grass-lime .recap-tag {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-weight: 700;
          font-size: 12px;
          background: #0A481B;
          color: #C5FF32;
          border-radius: 999px;
          padding: 4px 12px;
          text-transform: uppercase;
        }

        .theme-grass-lime .back-btn {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-weight: 700;
          color: #0A481B;
        }

        .theme-grass-lime .back-btn:hover {
          color: #063512;
          text-decoration: underline;
        }

        /* Buttons */
        .theme-grass-lime .btn-pill.btn-primary {
          background: #0A481B;
          color: #C5FF32;
          border: 1.5px solid #0A481B;
          border-radius: 999px;
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 16px;
          font-weight: 700;
          letter-spacing: 0.02em;
          padding: 18px;
          box-shadow: 0 4px 16px rgba(10, 72, 27, 0.2);
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .theme-grass-lime .btn-pill.btn-primary:hover:not(.disabled) {
          background: #063512;
          color: #C5FF32;
          transform: scale(1.02);
          box-shadow: 0 6px 20px rgba(10, 72, 27, 0.28);
        }

        .theme-grass-lime .btn-pill.btn-primary.disabled {
          background: #E8EDE0;
          color: #78907C;
          border: 1.5px solid #D9F0C4;
          box-shadow: none;
        }

        .theme-grass-lime .card-footer {
          background: #F1F3EA;
          border-top: 1.5px solid #0A481B;
          color: #0A481B;
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-weight: 600;
        }

        /* Success & Expiration States */
        .theme-grass-lime .success-icon-bloom {
          background: #C5FF32;
          border: 1.5px solid #0A481B;
          border-radius: 50%;
          box-shadow: 0 10px 25px rgba(10, 72, 27, 0.12);
        }

        .theme-grass-lime .success-headline {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 28px;
          font-weight: 700;
          color: #0A481B;
        }

        .theme-grass-lime .receipt-card {
          background: #F1F3EA;
          border: 1.5px solid #0A481B;
          border-radius: 24px;
        }

        .theme-grass-lime .receipt-key {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-weight: 600;
          color: #78907C;
          font-size: 13px;
        }

        .theme-grass-lime .receipt-val {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-weight: 700;
          font-size: 15px;
          color: #0A481B;
        }

        .theme-grass-lime .receipt-val.highlight-val {
          color: #0A481B;
          background: #C5FF32;
          padding: 2px 10px;
          border-radius: 999px;
          border: 1px solid #0A481B;
        }

        .theme-grass-lime .btn-pill.btn-secondary {
          background: #F8FAF4;
          color: #0A481B;
          border: 1.5px solid #0A481B;
          border-radius: 999px;
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-weight: 700;
          font-size: 15px;
        }

        .theme-grass-lime .btn-pill.btn-secondary:hover {
          background: #D9F0C4;
          transform: scale(1.02);
        }

        /* Trust Badges Row */
        .theme-grass-lime .trust-badge-item {
          background: #F8FAF4;
          border: 1.5px solid #0A481B;
          border-radius: 22px;
          box-shadow: 0 8px 24px rgba(10, 72, 27, 0.05);
          padding: 18px 22px;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .theme-grass-lime .trust-badge-item:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 30px rgba(10, 72, 27, 0.09);
        }

        .theme-grass-lime .badge-icon-box {
          background: #C5FF32;
          border: 1.5px solid #0A481B;
          border-radius: 50%;
          color: #0A481B;
        }

        .theme-grass-lime .badge-title {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 15px;
          font-weight: 700;
          color: #0A481B;
        }

        .theme-grass-lime .badge-desc {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 13px;
          color: #78907C;
        }

        /* Features Section */
        .theme-grass-lime .features-section {
          background: #F1F3EA;
          border-top: 1.5px solid #0A481B;
          border-bottom: 1.5px solid #0A481B;
          padding: 120px 0;
        }

        .theme-grass-lime .section-h2 {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: clamp(40px, 5.5vw, 68px);
          font-weight: 600;
          line-height: 1.04;
          letter-spacing: -0.03em;
          color: #0A481B;
        }

        .theme-grass-lime .feature-card {
          background: #F8FAF4;
          border: 1.5px solid #0A481B;
          border-radius: 24px;
          box-shadow: 0 8px 24px rgba(10, 72, 27, 0.05);
          padding: 36px 30px;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .theme-grass-lime .feature-card:hover {
          transform: translateY(-4px) scale(1.02);
          box-shadow: 0 16px 40px rgba(10, 72, 27, 0.1);
        }

        .theme-grass-lime .feature-icon-wrapper {
          width: 52px;
          height: 52px;
          background: #C5FF32;
          border: 1.5px solid #0A481B;
          border-radius: 50%;
          margin-bottom: 20px;
          color: #0A481B;
        }

        .theme-grass-lime .feature-h3 {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 20px;
          font-weight: 700;
          color: #0A481B;
          margin: 0 0 10px 0;
        }

        .theme-grass-lime .feature-p {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 15px;
          font-weight: 400;
          color: #78907C;
          line-height: 1.6;
        }

        /* About Clinic Section */
        .theme-grass-lime .about-clinic-section {
          padding: 100px 0;
        }

        .theme-grass-lime .about-clinic-card {
          background: #F8FAF4;
          border: 2px solid #0A481B;
          border-radius: 32px;
          box-shadow: 0 15px 45px rgba(10, 72, 27, 0.07);
          padding: 48px;
        }

        .theme-grass-lime .about-badge-icon {
          background: #C5FF32;
          border: 1.5px solid #0A481B;
          border-radius: 50%;
          color: #0A481B;
        }

        .theme-grass-lime .about-h3 {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: clamp(24px, 3.5vw, 36px);
          font-weight: 700;
          color: #0A481B;
        }

        .theme-grass-lime .about-description {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 17px;
          font-weight: 400;
          color: #0A481B;
          line-height: 1.7;
        }

        .theme-grass-lime .about-info-pill {
          background: #F1F3EA;
          border: 1.5px solid #0A481B;
          border-radius: 999px;
          padding: 10px 20px;
        }

        .theme-grass-lime .about-info-pill .pill-icon-wrapper {
          background: #C5FF32;
          border: 1.5px solid #0A481B;
          border-radius: 50%;
          color: #0A481B;
        }

        .theme-grass-lime .pill-label {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          color: #78907C;
        }

        .theme-grass-lime .pill-value {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 15px;
          font-weight: 600;
          color: #0A481B;
        }

        /* Footer */
        .theme-grass-lime .stripe-booking-footer {
          background: #0A481B;
          border-top: 2px solid #0A481B;
          color: #FFFFFF;
        }

        .theme-grass-lime .footer-clinic-icon {
          background: #C5FF32;
          border: 1.5px solid #0A481B;
          border-radius: 50%;
          color: #0A481B;
        }

        .theme-grass-lime .footer-clinic-name {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 32px;
          font-weight: 700;
          letter-spacing: -0.02em;
          color: #FFFFFF;
        }

        .theme-grass-lime .footer-description {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 16px;
          font-weight: 400;
          color: #D9F0C4;
        }

        .theme-grass-lime .footer-divider {
          background: rgba(217, 240, 196, 0.2);
        }

        .theme-grass-lime .footer-copyright {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 14px;
          color: #D9F0C4;
        }

        .theme-grass-lime .footer-legal-links {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-size: 14px;
          color: #D9F0C4;
        }

        .theme-grass-lime .footer-link {
          color: #C5FF32;
          font-weight: 600;
        }

        .theme-grass-lime .footer-link:hover {
          color: #FFFFFF;
        }

        .theme-grass-lime .footer-bg-text {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-weight: 900;
          font-size: clamp(80px, 15vw, 200px);
          line-height: 0.75;
          letter-spacing: -0.04em;
          color: #FFFFFF;
          opacity: 0.05;
        }
      `}} />
    </div>
  );
}
