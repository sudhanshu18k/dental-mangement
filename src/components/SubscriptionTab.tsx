'use client';

import React, { useEffect, useState } from 'react';
import { useStore } from '@/store';
import { collection, onSnapshot, doc, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { SubscriptionPlan, SupportTicket, PromoCode } from '@/types';
import { Check, Crown, AlertCircle, Clock, Zap, Send, Tag, X, Copy, Smartphone } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

export default function SubscriptionTab() {
  const { activeClinic, activeClinicId, userData, subscriptionDaysLeft } = useStore();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [requestingPlanId, setRequestingPlanId] = useState<string | null>(null);
  const [upgradeSuccess, setUpgradeSuccess] = useState<string | null>(null);

  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
  const [inputPromoCode, setInputPromoCode] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromoCode | null>(null);
  const [promoError, setPromoError] = useState('');

  // Checkout Form states
  const [checkoutUpiRef, setCheckoutUpiRef] = useState('');
  const [checkoutMethod, setCheckoutMethod] = useState<'upi' | 'cash'>('upi');
  const [checkoutDate, setCheckoutDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [checkoutPromoCode, setCheckoutPromoCode] = useState('');
  const [checkoutAppliedPromo, setCheckoutAppliedPromo] = useState<PromoCode | null>(null);
  const [checkoutPromoError, setCheckoutPromoError] = useState('');
  const [isSubmittingCheckout, setIsSubmittingCheckout] = useState(false);
  const [checkoutCycle, setCheckoutCycle] = useState<'monthly' | 'yearly' | null>(null);
  const [copySuccess, setCopySuccess] = useState(false);
  const [adminUpi, setAdminUpi] = useState('smilesync@upi');

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'platformSettings', 'global'), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data.adminUpi) {
          setAdminUpi(data.adminUpi);
        }
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'subscriptionPlans'), (snap) => {
      const fetchedPlans: SubscriptionPlan[] = snap.docs.map(d => ({ ...(d.data() as SubscriptionPlan), id: d.id }));
      setPlans(fetchedPlans.filter(p => p.isActive).sort((a, b) => a.monthlyPrice - b.monthlyPrice));
      setLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'promoCodes'), (snap) => {
      const pc: PromoCode[] = snap.docs.map(d => ({ ...(d.data() as PromoCode), id: d.id }));
      setPromoCodes(pc.filter(p => p.isActive));
    });
    return () => unsub();
  }, []);

  const handleApplyPromo = () => {
    setPromoError('');
    const code = inputPromoCode.trim().toUpperCase();
    if (!code) return;

    const promo = promoCodes.find(p => p.code === code);
    if (!promo) {
      setPromoError('Invalid promo code');
      return;
    }

    if (promo.validUntil && new Date(promo.validUntil) < new Date()) {
      setPromoError('Promo code has expired');
      return;
    }

    if (promo.maxUses && promo.currentUses >= promo.maxUses) {
      setPromoError('Promo code usage limit reached');
      return;
    }

    setAppliedPromo(promo);
    setInputPromoCode('');
  };

  const handleRequestUpgrade = async (plan: SubscriptionPlan) => {
    if (!activeClinicId || !userData) return;
    setRequestingPlanId(plan.id);

    try {
      const ticketRef = doc(collection(db, 'support_tickets'));
      const ticket: SupportTicket = {
        id: ticketRef.id,
        clinicId: activeClinicId,
        clinicName: activeClinic?.name || 'Unknown Clinic',
        userEmail: userData.email,
        subject: `Plan Upgrade Request: ${plan.name} (${billingCycle})`,
        description: `The clinic has requested to upgrade their subscription to the ${plan.name} plan on a ${billingCycle} billing cycle.${appliedPromo ? `\n\nThey have applied PROMO CODE: ${appliedPromo.code} (${appliedPromo.discountPercentage}% OFF).` : ''}\n\nPlease review and process the upgrade.`,
        status: 'open',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      await setDoc(ticketRef, ticket);
      setUpgradeSuccess(plan.name);
      setTimeout(() => setUpgradeSuccess(null), 8000);
    } catch (err) {
      console.error('Error requesting upgrade:', err);
    } finally {
      setRequestingPlanId(null);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
        <div style={{ animation: 'spin 1s linear infinite' }}>
          <Zap size={32} color="var(--primary)" />
        </div>
      </div>
    );
  }

  const rawPlanName = activeClinic?.subscriptionStatus === 'manual' ? 'Manual Activation' : (activeClinic?.subscriptionPlan || 'No Active Plan');
  const currentPlanName = rawPlanName === 'Manual Activation'
    ? 'Pro Plan'
    : rawPlanName.replace(/\s*\((Monthly|Yearly)\)$/i, '');
  const currentPlanMatch = plans.find(p => currentPlanName.includes(p.name) || p.id === activeClinic?.subscriptionPlanId || (rawPlanName === 'Manual Activation' && p.name === 'Pro Plan'));
  const isTrial = activeClinic?.subscriptionStatus === 'trial';

  if (activeClinic?.subscriptionStatus === 'pending') {
    const assignedPlan = plans.find(p => p.id === activeClinic?.subscriptionPlanId);
    const cycleToUse = checkoutCycle || activeClinic?.subscriptionPlanCycle || 'monthly';
    const basePrice = assignedPlan 
      ? (cycleToUse === 'yearly' ? assignedPlan.yearlyPrice : assignedPlan.monthlyPrice)
      : (activeClinic?.subscriptionPlanPrice || 0);

    const finalPrice = checkoutAppliedPromo
      ? Math.round(basePrice * (1 - checkoutAppliedPromo.discountPercentage / 100))
      : basePrice;

    return (
      <div style={{ animation: 'fadeIn 0.3s ease', padding: '1rem 0' }}>
        {activeClinic?.paymentDetailsSubmitted ? (
          <div className="card animate-slide-up" style={{ 
            background: '#ffffff',
            border: '1px solid var(--outline-variant)',
            borderRadius: '1.5rem',
            padding: '3rem 2rem',
            textAlign: 'center',
            boxShadow: '0 10px 30px rgba(0,0,0,0.04)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '1.5rem',
            maxWidth: '600px',
            margin: '2rem auto'
          }}>
            <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#fef3c7', color: '#d97706', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Clock size={32} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>Payment Verification in Progress</h2>
              <p style={{ color: '#64748b', fontSize: '0.95rem', marginTop: '0.5rem', lineHeight: '1.5' }}>
                Thank you! Your payment details have been submitted and are currently being verified by our team.
              </p>
            </div>

            <div style={{ width: '100%', borderTop: '1px solid #e2e8f0', borderBottom: '1px solid #e2e8f0', padding: '1.25rem 0', margin: '0.5rem 0', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', textAlign: 'left', fontSize: '0.88rem' }}>
              <div>
                <span style={{ color: '#64748b', fontWeight: 500 }}>Assigned Plan:</span>
                <div style={{ fontWeight: 700, color: '#0f172a', marginTop: '0.1rem' }}>{activeClinic?.subscriptionPlan?.replace(' (Pending Payment)', '')}</div>
              </div>
              <div>
                <span style={{ color: '#64748b', fontWeight: 500 }}>Amount Submitted:</span>
                <div style={{ fontWeight: 700, color: '#0f172a', marginTop: '0.1rem' }}>₹{activeClinic?.submittedPaymentAmount?.toLocaleString()}</div>
              </div>
              <div>
                <span style={{ color: '#64748b', fontWeight: 500 }}>Payment Method:</span>
                <div style={{ fontWeight: 700, color: '#0f172a', marginTop: '0.1rem', textTransform: 'uppercase' }}>{activeClinic?.submittedPaymentMethod}</div>
              </div>
              <div>
                <span style={{ color: '#64748b', fontWeight: 500 }}>Transaction/UPI Ref:</span>
                <div style={{ fontWeight: 700, color: '#0f172a', marginTop: '0.1rem', fontFamily: 'monospace' }}>{activeClinic?.submittedUpiRef}</div>
              </div>
            </div>

            <div style={{ fontSize: '0.82rem', color: '#64748b', fontStyle: 'italic' }}>
              Please allow up to 24 hours for activation. If you need urgent assistance, contact support.
            </div>
          </div>
        ) : (
          <div className="card animate-slide-up" style={{ 
            background: '#ffffff',
            border: '1px solid var(--outline-variant)',
            borderRadius: '1.5rem',
            padding: '2.5rem',
            boxShadow: '0 10px 30px rgba(0,0,0,0.04)',
            maxWidth: '700px',
            margin: '2rem auto'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '1.25rem' }}>
              <Crown size={28} color="var(--primary)" />
              <div>
                <h2 style={{ fontSize: '1.35rem', fontWeight: 800, margin: 0, color: '#0f172a' }}>Complete Your Checkout</h2>
                <p style={{ color: '#64748b', fontSize: '0.85rem', margin: '0.2rem 0 0 0' }}>Submit your payment details to activate your assigned plan.</p>
              </div>
            </div>

            {/* ── Order Summary Card ── */}
            {(() => {
              const monthlyEquiv = assignedPlan ? assignedPlan.monthlyPrice : (activeClinic?.subscriptionPlanPrice || 0);
              const yearlyEquiv = assignedPlan ? assignedPlan.yearlyPrice : 0;
              const yearlySavings = cycleToUse === 'yearly' ? (monthlyEquiv * 12) - yearlyEquiv : 0;
              const discountAmount = checkoutAppliedPromo ? Math.round(basePrice * (checkoutAppliedPromo.discountPercentage / 100)) : 0;

              return (
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '1rem', padding: '1.5rem', marginBottom: '2rem' }}>
                  {/* Header row */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <div style={{ width: '6px', height: '22px', borderRadius: '3px', background: 'var(--primary)' }} />
                      <span style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.92rem', letterSpacing: '-0.01em' }}>Order Summary</span>
                    </div>
                    <div style={{ display: 'flex', background: '#e2e8f0', borderRadius: '2rem', padding: '0.2rem' }}>
                      <button 
                        type="button"
                        onClick={() => setCheckoutCycle('monthly')}
                        style={{ background: cycleToUse === 'monthly' ? 'var(--primary)' : 'transparent', color: cycleToUse === 'monthly' ? 'white' : '#64748b', border: 'none', padding: '0.3rem 0.85rem', borderRadius: '2rem', fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer', transition: 'all 0.2s' }}
                      >
                        Monthly
                      </button>
                      <button 
                        type="button"
                        onClick={() => setCheckoutCycle('yearly')}
                        style={{ background: cycleToUse === 'yearly' ? 'var(--primary)' : 'transparent', color: cycleToUse === 'yearly' ? 'white' : '#64748b', border: 'none', padding: '0.3rem 0.85rem', borderRadius: '2rem', fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer', transition: 'all 0.2s' }}
                      >
                        Yearly
                      </button>
                    </div>
                  </div>

                  {/* Line Items */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    {/* Plan line item */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#0f172a' }}>
                          {activeClinic?.subscriptionPlanName || 'SmileSync Plan'}
                        </span>
                        <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 500, marginTop: '0.1rem' }}>
                          {cycleToUse === 'yearly' ? 'Annual subscription' : 'Monthly subscription'} × 1
                        </span>
                      </div>
                      <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#334155', fontVariantNumeric: 'tabular-nums' }}>
                        ₹{basePrice.toLocaleString()}
                      </span>
                    </div>

                    {/* Yearly savings callout */}
                    {cycleToUse === 'yearly' && yearlySavings > 0 && (
                      <div style={{ 
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        background: 'rgba(22, 163, 74, 0.06)', border: '1px dashed rgba(22, 163, 74, 0.25)', 
                        borderRadius: '0.6rem', padding: '0.5rem 0.75rem',
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <span style={{ fontSize: '0.85rem' }}>🎉</span>
                          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#15803d' }}>
                            Yearly savings vs. monthly
                          </span>
                        </div>
                        <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#16a34a', fontVariantNumeric: 'tabular-nums' }}>
                          −₹{yearlySavings.toLocaleString()}
                        </span>
                      </div>
                    )}

                    {/* Promo discount line */}
                    {checkoutAppliedPromo && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <Tag size={13} color="#16a34a" />
                          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#15803d' }}>
                            Promo: {checkoutAppliedPromo.code} ({checkoutAppliedPromo.discountPercentage}% off)
                          </span>
                        </div>
                        <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#16a34a', fontVariantNumeric: 'tabular-nums' }}>
                          −₹{discountAmount.toLocaleString()}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Divider */}
                  <div style={{ borderTop: '1.5px solid #cbd5e1', margin: '1rem 0' }} />

                  {/* Subtotal row (only show if there's a discount) */}
                  {checkoutAppliedPromo && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                      <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>Subtotal</span>
                      <span style={{ fontSize: '0.82rem', color: '#94a3b8', fontWeight: 600, textDecoration: 'line-through', fontVariantNumeric: 'tabular-nums' }}>
                        ₹{basePrice.toLocaleString()}
                      </span>
                    </div>
                  )}

                  {/* Total row */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f172a' }}>Total Amount</span>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                      <span style={{ 
                        fontSize: '1.35rem', fontWeight: 900, color: 'var(--primary)', 
                        letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums',
                        lineHeight: 1.1
                      }}>
                        ₹{finalPrice.toLocaleString()}
                      </span>
                      <span style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 500, marginTop: '0.15rem' }}>
                        {cycleToUse === 'yearly' ? 'billed annually' : 'billed monthly'} · incl. all taxes
                      </span>
                    </div>
                  </div>

                  {/* You save badge */}
                  {(discountAmount > 0 || (cycleToUse === 'yearly' && yearlySavings > 0)) && (
                    <div style={{
                      marginTop: '0.85rem', 
                      background: 'linear-gradient(135deg, rgba(22,163,74,0.08) 0%, rgba(16,185,129,0.06) 100%)',
                      border: '1px solid rgba(22,163,74,0.15)',
                      borderRadius: '0.65rem',
                      padding: '0.55rem 0.85rem',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem',
                    }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#15803d' }}>
                        💰 You save ₹{(discountAmount + (cycleToUse === 'yearly' ? yearlySavings : 0)).toLocaleString()} on this order!
                      </span>
                    </div>
                  )}
                </div>
              );
            })()}

            {!checkoutAppliedPromo && (
              <div style={{ marginBottom: '2rem' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>Have a Promo Code?</label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <input 
                    type="text" 
                    placeholder="PROMO CODE" 
                    value={checkoutPromoCode}
                    onChange={e => { setCheckoutPromoCode(e.target.value.toUpperCase()); setCheckoutPromoError(''); }}
                    style={{ flex: 1, padding: '0.75rem 1rem', borderRadius: '0.75rem', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: 600, textTransform: 'uppercase', outline: 'none' }}
                  />
                  <button
                    onClick={() => {
                      setCheckoutPromoError('');
                      const code = checkoutPromoCode.trim().toUpperCase();
                      if (!code) return;
                      const promo = promoCodes.find(p => p.code === code);
                      if (!promo) {
                        setCheckoutPromoError('Invalid promo code');
                        return;
                      }
                      if (promo.validUntil && new Date(promo.validUntil) < new Date()) {
                        setCheckoutPromoError('Promo code has expired');
                        return;
                      }
                      if (promo.maxUses && promo.currentUses >= promo.maxUses) {
                        setCheckoutPromoError('Promo code usage limit reached');
                        return;
                      }
                      setCheckoutAppliedPromo(promo);
                      setCheckoutPromoCode('');
                    }}
                    disabled={!checkoutPromoCode}
                    style={{ background: 'var(--primary)', color: 'white', border: 'none', padding: '0 1.5rem', borderRadius: '0.75rem', fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer', transition: 'all 0.2s', opacity: checkoutPromoCode ? 1 : 0.6 }}
                  >
                    Apply
                  </button>
                </div>
                {checkoutPromoError && (
                  <div style={{ color: '#ef4444', fontSize: '0.78rem', fontWeight: 700, marginTop: '0.35rem' }}>{checkoutPromoError}</div>
                )}
              </div>
            )}

            {/* ── Centered, Prominent Payment Instructions ── */}
            <div style={{ 
              background: '#ffffff', 
              border: '1px solid #e2e8f0', 
              borderRadius: '1.5rem', 
              padding: '2.5rem 1.5rem', 
              marginBottom: '2.5rem',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              boxShadow: '0 10px 40px rgba(0,0,0,0.03)'
            }}>
              <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                <h4 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.5rem 0' }}>Scan to Pay</h4>
                <p style={{ fontSize: '0.85rem', color: '#64748b', margin: 0, maxWidth: '300px' }}>
                  Open any UPI app (GPay, PhonePe, Paytm) and scan the QR code below.
                </p>
              </div>

              {checkoutMethod === 'upi' && (
                <div style={{
                  background: 'var(--surface-container-lowest, #ffffff)',
                  padding: '1.5rem',
                  borderRadius: '1.5rem',
                  boxShadow: '0 20px 50px -12px rgba(14, 165, 233, 0.25)',
                  border: '2px solid rgba(14, 165, 233, 0.15)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '1rem',
                  marginBottom: '2.5rem'
                }}>
                  <div style={{ position: 'relative', background: 'white', padding: '0.5rem', borderRadius: '1rem' }}>
                    <QRCodeSVG
                      value={`upi://pay?pa=${encodeURIComponent(adminUpi)}&pn=${encodeURIComponent('SmileSync')}&am=${finalPrice}&cu=INR&tn=${encodeURIComponent(`${activeClinic?.subscriptionPlanName || 'Plan'} - ${cycleToUse === 'yearly' ? 'Yearly' : 'Monthly'}`)}`}
                      size={200}
                      level="M"
                      bgColor="#ffffff"
                      fgColor="#0f172a"
                      style={{ display: 'block' }}
                    />
                    {/* Centered UPI logo inside QR */}
                    <div style={{
                      position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
                      background: '#ffffff', borderRadius: '0.5rem', padding: '0.3rem 0.6rem',
                      fontSize: '0.8rem', fontWeight: 900, color: 'var(--primary)',
                      letterSpacing: '0.05em', border: '1px solid #e2e8f0', boxShadow: '0 4px 10px rgba(0,0,0,0.1)'
                    }}>
                      UPI
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#f8fafc', padding: '0.6rem 1.25rem', borderRadius: '2rem' }}>
                    <span style={{ fontSize: '0.85rem', color: '#475569', fontWeight: 600 }}>Amount to pay:</span>
                    <span style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--primary)' }}>₹{finalPrice.toLocaleString()}</span>
                  </div>
                </div>
              )}

              {/* UPI ID Copy Details - Centered Below QR */}
              <div style={{ width: '100%', maxWidth: '420px', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#f8fafc', border: '1px solid #e2e8f0', padding: '0.85rem 1.25rem', borderRadius: '1rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: '#94a3b8', fontWeight: 700 }}>UPI ID</span>
                    <span style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a', fontFamily: 'monospace', marginTop: '0.1rem' }}>{adminUpi}</span>
                  </div>
                  <button 
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(adminUpi);
                      setCopySuccess(true);
                      setTimeout(() => setCopySuccess(false), 2000);
                    }}
                    style={{ background: '#ffffff', color: 'var(--primary)', border: '1px solid #e2e8f0', padding: '0.5rem 1rem', borderRadius: '0.75rem', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: '0.35rem', boxShadow: '0 2px 5px rgba(0,0,0,0.02)' }}
                  >
                    <Copy size={14} />
                    {copySuccess ? 'Copied!' : 'Copy'}
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', padding: '1rem', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '1rem' }}>
                  <AlertCircle size={18} color="#d97706" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                  <span style={{ fontSize: '0.8rem', color: '#b45309', fontWeight: 600, lineHeight: '1.4' }}>
                    Transfer the <b>exact amount</b>. Note your 12-digit transaction reference ID below to complete checkout.
                  </span>
                </div>
              </div>
            </div>

            <form onSubmit={async (e) => {
              e.preventDefault();
              if (!checkoutUpiRef.trim() || !activeClinicId) return;
              setIsSubmittingCheckout(true);
              try {
                await updateDoc(doc(db, 'clinics', activeClinicId), {
                  paymentDetailsSubmitted: true,
                  submittedUpiRef: checkoutUpiRef.trim(),
                  submittedPaymentMethod: checkoutMethod,
                  submittedPaymentAmount: finalPrice,
                  submittedPaymentDate: checkoutDate,
                  submittedPromoCode: checkoutAppliedPromo ? checkoutAppliedPromo.code : '',
                  subscriptionPlanCycle: cycleToUse,
                  subscriptionPlanPrice: basePrice,
                });
              } catch (err) {
                console.error('Checkout submit error:', err);
                alert('Failed to submit checkout payment. Please try again.');
              } finally {
                setIsSubmittingCheckout(false);
              }
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
                <div style={{ width: '4px', height: '18px', borderRadius: '2px', background: 'var(--primary)' }} />
                <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f172a', margin: 0, letterSpacing: '-0.01em' }}>Payment Details</h4>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem', marginBottom: '2rem' }}>
                {/* Payment Method Toggle */}
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#64748b', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Payment Method</label>
                  <div style={{ display: 'flex', background: '#f8fafc', padding: '0.35rem', borderRadius: '1rem', border: '1px solid #e2e8f0' }}>
                    <button
                      type="button"
                      onClick={() => setCheckoutMethod('upi')}
                      style={{
                        flex: 1, padding: '0.65rem', border: 'none', borderRadius: '0.75rem',
                        background: checkoutMethod === 'upi' ? '#ffffff' : 'transparent', 
                        color: checkoutMethod === 'upi' ? 'var(--primary)' : '#64748b',
                        fontWeight: 800, fontSize: '0.85rem', cursor: 'pointer', transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                        boxShadow: checkoutMethod === 'upi' ? '0 4px 12px rgba(0,0,0,0.05)' : 'none',
                        border: checkoutMethod === 'upi' ? '1px solid #e2e8f0' : '1px solid transparent'
                      }}
                    >
                      UPI Transfer
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheckoutMethod('cash')}
                      style={{
                        flex: 1, padding: '0.65rem', border: 'none', borderRadius: '0.75rem',
                        background: checkoutMethod === 'cash' ? '#ffffff' : 'transparent', 
                        color: checkoutMethod === 'cash' ? 'var(--primary)' : '#64748b',
                        fontWeight: 800, fontSize: '0.85rem', cursor: 'pointer', transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                        boxShadow: checkoutMethod === 'cash' ? '0 4px 12px rgba(0,0,0,0.05)' : 'none',
                        border: checkoutMethod === 'cash' ? '1px solid #e2e8f0' : '1px solid transparent'
                      }}
                    >
                      Cash
                    </button>
                  </div>
                </div>

                {/* Amount Paid - Locked */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#64748b', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Amount Paid</label>
                  <div style={{ position: 'relative' }}>
                    <span style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', fontWeight: 700 }}>₹</span>
                    <input 
                      type="number" 
                      readOnly
                      value={finalPrice}
                      style={{ width: '100%', padding: '0.85rem 1rem 0.85rem 2rem', borderRadius: '0.85rem', border: '1px solid #e2e8f0', fontSize: '0.95rem', fontWeight: 800, background: '#f8fafc', color: '#0f172a', outline: 'none', cursor: 'not-allowed' }}
                    />
                  </div>
                </div>

                {/* Payment Date */}
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#64748b', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Payment Date</label>
                  <input 
                    type="date" 
                    required
                    value={checkoutDate}
                    onChange={e => setCheckoutDate(e.target.value)}
                    style={{ width: '100%', padding: '0.85rem 1rem', borderRadius: '0.85rem', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: 600, outline: 'none', color: '#0f172a', transition: 'border-color 0.2s', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)' }}
                    onFocus={(e) => e.target.style.borderColor = 'var(--primary)'}
                    onBlur={(e) => e.target.style.borderColor = '#cbd5e1'}
                  />
                </div>

                {/* Reference ID */}
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#64748b', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    {checkoutMethod === 'upi' ? 'UPI Reference ID (12 Digits)' : 'Receipt Note'}
                  </label>
                  <input 
                    type="text" 
                    required
                    placeholder={checkoutMethod === 'upi' ? "e.g. 312345678901" : "Enter payment location or note"}
                    value={checkoutUpiRef}
                    onChange={e => setCheckoutUpiRef(e.target.value)}
                    style={{ width: '100%', padding: '0.85rem 1rem', borderRadius: '0.85rem', border: '1px solid #cbd5e1', fontSize: '0.95rem', fontWeight: 600, outline: 'none', color: '#0f172a', transition: 'all 0.2s', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)' }}
                    onFocus={(e) => {
                      e.target.style.borderColor = 'var(--primary)';
                      e.target.style.boxShadow = '0 0 0 3px rgba(14, 165, 233, 0.15)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#cbd5e1';
                      e.target.style.boxShadow = 'inset 0 2px 4px rgba(0,0,0,0.02)';
                    }}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmittingCheckout || !checkoutUpiRef.trim()}
                style={{
                  width: '100%', padding: '1rem', borderRadius: '1rem', border: 'none',
                  background: (isSubmittingCheckout || !checkoutUpiRef.trim()) ? '#94a3b8' : 'linear-gradient(135deg, var(--primary) 0%, #0284c7 100%)', 
                  color: 'white', fontWeight: 800, fontSize: '1rem',
                  cursor: (isSubmittingCheckout || !checkoutUpiRef.trim()) ? 'not-allowed' : 'pointer',
                  boxShadow: (isSubmittingCheckout || !checkoutUpiRef.trim()) ? 'none' : '0 10px 25px -5px rgba(14, 165, 233, 0.4)',
                  opacity: (isSubmittingCheckout || !checkoutUpiRef.trim()) ? 0.7 : 1,
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem',
                }}
                onMouseOver={(e) => { if(!isSubmittingCheckout && checkoutUpiRef.trim()) e.currentTarget.style.transform = 'translateY(-2px)'; }}
                onMouseOut={(e) => { if(!isSubmittingCheckout && checkoutUpiRef.trim()) e.currentTarget.style.transform = 'translateY(0)'; }}
              >
                {isSubmittingCheckout ? 'Submitting...' : 'Submit Payment Details'}
                {!isSubmittingCheckout && <Check size={18} />}
              </button>
            </form>
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{ animation: 'fadeIn 0.3s ease' }}>
      {/* Current Plan Banner */}
      <div className="card" style={{ 
        background: 'linear-gradient(135deg, var(--primary) 0%, #0284c7 100%)',
        color: 'white',
        borderRadius: '1.5rem',
        padding: '2rem',
        marginBottom: '3rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        boxShadow: '0 10px 30px var(--primary-shadow, rgba(14, 165, 233, 0.25))'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <Crown size={24} color="#fde047" />
            <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800 }}>Current Plan: {currentPlanName}</h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '1rem' }}>
            <span style={{ 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: '0.4rem', 
              background: 'rgba(255,255,255,0.2)', 
              padding: '0.4rem 1rem', 
              borderRadius: '2rem',
              fontSize: '0.85rem',
              fontWeight: 600
            }}>
              <div style={{ 
                width: '8px', 
                height: '8px', 
                borderRadius: '50%', 
                background: (activeClinic?.subscriptionStatus === 'active' || activeClinic?.subscriptionStatus === 'manual') ? '#4ade80' : 
                           activeClinic?.subscriptionStatus === 'trial' ? '#fde047' : '#f87171' 
              }} />
              Status: <span style={{ textTransform: 'capitalize' }}>{activeClinic?.subscriptionStatus || 'Unknown'}</span>
            </span>
            
            {subscriptionDaysLeft !== null && (
              <span style={{ 
                display: 'inline-flex', 
                alignItems: 'center', 
                gap: '0.4rem', 
                background: 'rgba(255,255,255,0.2)', 
                padding: '0.4rem 1rem', 
                borderRadius: '2rem',
                fontSize: '0.85rem',
                fontWeight: 600
              }}>
                <Clock size={14} />
                {subscriptionDaysLeft > 0 
                  ? `${subscriptionDaysLeft} days remaining` 
                  : 'Subscription Expired'}
              </span>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.75rem', flexShrink: 0 }}>
          {isTrial && (
            <span style={{ background: '#fef9c3', color: '#854d0e', padding: '0.4rem 0.9rem', borderRadius: '0.75rem', fontWeight: 700, fontSize: '0.82rem' }}>
              ⚠️ Trial Mode
            </span>
          )}
          <button
            onClick={async () => {
              if (!activeClinicId || !userData) return;
              try {
                const { doc: fDoc, collection: fCol, setDoc: fSet } = await import('firebase/firestore');
                const ref = fDoc(fCol(db, 'support_tickets'));
                await fSet(ref, {
                  id: ref.id,
                  clinicId: activeClinicId,
                  clinicName: activeClinic?.name || 'Unknown',
                  userEmail: userData.email,
                  subject: `Plan Upgrade Request from ${activeClinic?.name || 'Clinic'}`,
                  description: `The clinic has requested to upgrade their subscription.\n\nCurrent plan: ${currentPlanName}\nBilling preference: ${billingCycle}`,
                  status: 'open',
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                });
                setUpgradeSuccess(currentPlanName + ' → upgrade');
                setTimeout(() => setUpgradeSuccess(null), 8000);
              } catch (e) { console.error(e); }
            }}
            style={{
              background: 'white',
              color: 'var(--primary)',
              border: 'none',
              padding: '0.65rem 1.4rem',
              borderRadius: '1rem',
              fontWeight: 800,
              fontSize: '0.9rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
              transition: 'all 0.2s',
              whiteSpace: 'nowrap',
            }}
          >
            <Zap size={16} /> Request Upgrade
          </button>
        </div>
      </div>

      {/* Pricing Header & Controls */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '3.5rem', gap: '1.5rem' }}>
        <h3 style={{ fontSize: '2.25rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0, textAlign: 'center' }}>
          Choose the right plan for your clinic
        </h3>
        
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '1.5rem', background: 'var(--surface-container-lowest)', padding: '0.75rem 1.5rem', borderRadius: '2rem', boxShadow: '0 4px 20px rgba(0,0,0,0.03)', border: '1px solid var(--outline-variant)' }}>
          {/* Billing Toggle */}
          <div style={{ 
            display: 'inline-flex', 
            background: 'var(--surface-container-high)', 
            padding: '0.25rem', 
            borderRadius: '1.5rem',
          }}>
            <button 
              onClick={() => setBillingCycle('monthly')}
              style={{ 
                padding: '0.6rem 1.5rem', 
                borderRadius: '1.25rem', 
                border: 'none', 
                background: billingCycle === 'monthly' ? 'white' : 'transparent',
                color: billingCycle === 'monthly' ? 'var(--on-surface)' : 'var(--on-surface-variant)',
                fontWeight: billingCycle === 'monthly' ? 800 : 600,
                boxShadow: billingCycle === 'monthly' ? '0 2px 8px rgba(0,0,0,0.05)' : 'none',
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              Monthly
            </button>
            <button 
              onClick={() => setBillingCycle('yearly')}
              style={{ 
                padding: '0.6rem 1.5rem', 
                borderRadius: '1.25rem', 
                border: 'none', 
                background: billingCycle === 'yearly' ? 'white' : 'transparent',
                color: billingCycle === 'yearly' ? 'var(--on-surface)' : 'var(--on-surface-variant)',
                fontWeight: billingCycle === 'yearly' ? 800 : 600,
                boxShadow: billingCycle === 'yearly' ? '0 2px 8px rgba(0,0,0,0.05)' : 'none',
                cursor: 'pointer',
                transition: 'all 0.2s',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}
            >
              Yearly
            </button>
          </div>

          {/* Divider */}
          <div style={{ width: '1px', height: '30px', background: 'var(--outline-variant)' }} className="hidden md:block" />

          {/* Promo Code Inline */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            {appliedPromo ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', background: 'rgba(22, 163, 74, 0.1)', padding: '0.4rem 0.5rem 0.4rem 1rem', borderRadius: '1.5rem', border: '1px solid rgba(22, 163, 74, 0.2)' }}>
                <Check size={14} color="#16a34a" />
                <span style={{ color: '#15803d', fontWeight: 800, fontSize: '0.85rem' }}>{appliedPromo.code} (-{appliedPromo.discountPercentage}%)</span>
                <button onClick={() => setAppliedPromo(null)} style={{ background: '#fee2e2', color: '#ef4444', border: 'none', borderRadius: '50%', width: '22px', height: '22px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'all 0.2s' }} title="Remove Promo">
                  <X size={12} strokeWidth={3} />
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                <Tag size={16} color="var(--on-surface-variant)" style={{ marginRight: '0.2rem' }} />
                <input 
                  type="text" 
                  value={inputPromoCode} 
                  onChange={e => { setInputPromoCode(e.target.value.toUpperCase()); setPromoError(''); }} 
                  placeholder="Promo Code" 
                  style={{ width: '130px', padding: '0.5rem 0.75rem', borderRadius: '1rem', border: '1px solid var(--outline-variant)', fontSize: '0.85rem', outline: 'none', textTransform: 'uppercase', fontWeight: 600 }} 
                />
                <button 
                  onClick={handleApplyPromo}
                  disabled={!inputPromoCode}
                  style={{ background: 'var(--primary)', color: 'white', border: 'none', padding: '0 1rem', height: '34px', borderRadius: '1rem', fontWeight: 700, fontSize: '0.85rem', cursor: inputPromoCode ? 'pointer' : 'default', opacity: inputPromoCode ? 1 : 0.5, transition: 'all 0.2s' }}
                >
                  Apply
                </button>
              </div>
            )}
          </div>
        </div>
        {promoError && <div style={{ color: '#ef4444', fontSize: '0.85rem', fontWeight: 700, background: '#fee2e2', padding: '0.4rem 1rem', borderRadius: '1rem' }}>{promoError}</div>}
      </div>

      {/* Upgrade success banner */}
      {upgradeSuccess && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '1rem', padding: '1rem 1.5rem', marginBottom: '2rem' }}>
          <Check size={20} color="#16a34a" />
          <div>
            <div style={{ fontWeight: 800, color: '#15803d' }}>Upgrade request sent!</div>
            <div style={{ fontSize: '0.85rem', color: '#166534' }}>Your request for the <b style={{ textTransform: 'capitalize' }}>{upgradeSuccess}</b> plan has been received. Our team will activate it within 24 hours.</div>
          </div>
        </div>
      )}

      {/* Pricing Cards — centered, max 420px per card */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: `repeat(auto-fill, minmax(min(340px, 100%), 420px))`,
        gap: '1.5rem',
        alignItems: 'stretch',
        justifyContent: 'center',
      }}>
        {/* Only show the plan assigned by admin */}
        {plans.filter(p => p.id === currentPlanMatch?.id).length === 0 ? (
          <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '3rem', color: 'var(--on-surface-variant)' }}>
            <Crown size={40} style={{ opacity: 0.3, marginBottom: '1rem' }} />
            <p style={{ fontWeight: 700, fontSize: '1.1rem' }}>No plan assigned yet.</p>
            <p style={{ fontSize: '0.875rem', marginTop: '0.5rem' }}>Contact support to get a plan activated for your clinic.</p>
          </div>
        ) : plans.filter(p => p.id === currentPlanMatch?.id).map((plan) => {
          const isCurrent = true;
          const price = billingCycle === 'monthly' ? plan.monthlyPrice : plan.yearlyPrice;
          
          return (
            <div key={plan.id} style={{ 
              borderRadius: '1.5rem',
              border: isCurrent ? '2px solid var(--primary)' : '1px solid var(--outline-variant)',
              background: 'var(--surface-container-lowest)',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: isCurrent
                ? '0 16px 50px -10px var(--primary-shadow, rgba(14,165,233,0.25))'
                : '0 4px 20px rgba(0,0,0,0.04)',
              overflow: 'hidden',
              transition: 'all 0.3s',
            }}>
              {/* Card top stripe — colored for current plan */}
              <div style={{
                padding: '1rem 1.75rem',
                background: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                minHeight: '3.25rem',
              }}>
                <span style={{
                  fontSize: '0.95rem',
                  fontWeight: 800,
                  textTransform: 'capitalize',
                  color: isCurrent ? 'white' : 'var(--on-surface-variant)',
                  letterSpacing: '-0.01em',
                }}>
                  {plan.name}
                </span>
                {isCurrent && (
                  <span style={{
                    background: 'rgba(255,255,255,0.25)',
                    color: 'white',
                    padding: '0.2rem 0.75rem',
                    borderRadius: '2rem',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    whiteSpace: 'nowrap',
                  }}>
                    ✓ Current
                  </span>
                )}
              </div>

              {/* Card body */}
              <div style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', flex: 1 }}>
                {/* Price */}
                <div style={{ marginBottom: '1.5rem' }}>
                  {appliedPromo ? (
                    <>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
                        <span style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--on-surface-variant)', textDecoration: 'line-through' }}>
                          ₹{price.toLocaleString()}
                        </span>
                        <span style={{ fontSize: '2.25rem', fontWeight: 900, color: 'var(--primary)', letterSpacing: '-0.03em' }}>
                          ₹{Math.round(price * (1 - appliedPromo.discountPercentage / 100)).toLocaleString()}
                        </span>
                      </div>
                      <span style={{ color: 'var(--on-surface-variant)', fontWeight: 600, fontSize: '0.85rem' }}>
                        /{billingCycle === 'monthly' ? 'mo' : 'yr'} · {appliedPromo.discountPercentage}% off applied
                      </span>
                    </>
                  ) : (
                    <>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.15rem' }}>
                        <span style={{ fontSize: '2.25rem', fontWeight: 900, color: 'var(--on-surface)', letterSpacing: '-0.03em' }}>
                          ₹{price.toLocaleString()}
                        </span>
                        <span style={{ color: 'var(--on-surface-variant)', fontWeight: 600, fontSize: '0.9rem', marginLeft: '0.15rem' }}>
                          /{billingCycle === 'monthly' ? 'mo' : 'yr'}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                {/* CTA Button */}
                {isCurrent ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '0.7rem', borderRadius: '0.875rem', background: 'var(--surface-container-high)', color: 'var(--on-surface-variant)', fontWeight: 700, fontSize: '0.88rem', marginBottom: '1.5rem' }}>
                    <Check size={15} color="#10b981" /> Your Active Plan
                  </div>
                ) : (
                  <button
                    onClick={() => handleRequestUpgrade(plan)}
                    disabled={requestingPlanId === plan.id}
                    style={{
                      width: '100%', padding: '0.8rem', borderRadius: '0.875rem', border: 'none',
                      background: 'linear-gradient(135deg, var(--primary) 0%, var(--secondary, #0284c7) 100%)',
                      color: 'white', fontWeight: 800, fontSize: '0.92rem',
                      cursor: requestingPlanId === plan.id ? 'default' : 'pointer',
                      opacity: requestingPlanId === plan.id ? 0.7 : 1,
                      display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem',
                      transition: 'all 0.2s', marginBottom: '1.5rem',
                      boxShadow: '0 4px 15px var(--primary-shadow, rgba(14,165,233,0.3))',
                    }}
                  >
                    {requestingPlanId === plan.id ? (
                      <div style={{ animation: 'spin 1s linear infinite' }}><Zap size={18} /></div>
                    ) : (
                      <>Request Upgrade <Send size={15} /></>
                    )}
                  </button>
                )}

                {/* Features */}
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--on-surface-variant)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '0.85rem' }}>
                    Includes:
                  </p>
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                    {plan.maxPatients && (
                      <li style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <Check size={15} color="#10b981" style={{ flexShrink: 0 }} />
                        <span style={{ fontSize: '0.875rem', color: 'var(--on-surface-variant)', fontWeight: 500 }}>
                          Up to <b>{plan.maxPatients}</b> Patients
                        </span>
                      </li>
                    )}
                    {plan.maxAppointments && (
                      <li style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <Check size={15} color="#10b981" style={{ flexShrink: 0 }} />
                        <span style={{ fontSize: '0.875rem', color: 'var(--on-surface-variant)', fontWeight: 500 }}>
                          Up to <b>{plan.maxAppointments}</b> Appointments
                        </span>
                      </li>
                    )}
                    {(plan.features && plan.features.length > 0 ? plan.features : [
                      'Unlimited Patient Records',
                      'Smart Appointment Scheduling',
                      'Automated WhatsApp Reminders',
                      'Digital Clinical Charting',
                      'Financial & Inventory Management',
                      'Advanced Analytics Dashboard',
                      'Priority Technical Support'
                    ]).map((feature, i) => (
                      <li key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <Check size={15} color="#10b981" style={{ flexShrink: 0 }} />
                        <span style={{ fontSize: '0.875rem', color: 'var(--on-surface-variant)', fontWeight: 500 }}>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      
      {/* What happens next */}
      <div style={{ marginTop: '3rem', background: 'var(--surface-container-lowest)', border: '1px solid var(--outline-variant)', borderRadius: '1.5rem', padding: '2rem' }}>
        <h4 style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--on-surface)', marginBottom: '1.5rem', textAlign: 'center' }}>How upgrading works</h4>
        <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          {[
            { step: '1', title: 'Request Upgrade', desc: 'Click "Request Upgrade" on any plan above.' },
            { step: '2', title: 'Team Reviews', desc: 'Our team processes your request within 24 hours.' },
            { step: '3', title: 'Plan Activated', desc: 'Your new plan goes live — no downtime, ever.' },
          ].map(s => (
            <div key={s.step} style={{ flex: '1 1 180px', textAlign: 'center', maxWidth: '200px' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--primary)', color: 'white', fontWeight: 800, fontSize: '1.1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 0.75rem' }}>{s.step}</div>
              <div style={{ fontWeight: 700, color: 'var(--on-surface)', marginBottom: '0.3rem' }}>{s.title}</div>
              <div style={{ fontSize: '0.82rem', color: 'var(--on-surface-variant)' }}>{s.desc}</div>
            </div>
          ))}
        </div>
      </div>
      <div style={{ marginTop: '1.5rem', textAlign: 'center', color: 'var(--on-surface-variant)', fontSize: '0.85rem' }}>
        <p style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
          <AlertCircle size={16} /> Need a custom plan? <a href="mailto:support@smilesync.com" style={{ color: 'var(--primary)', fontWeight: 700, textDecoration: 'none' }}>Contact Support</a>
        </p>
      </div>
    </div>
  );
}
