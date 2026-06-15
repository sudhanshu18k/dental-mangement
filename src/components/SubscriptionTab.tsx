'use client';

import React, { useEffect, useState } from 'react';
import { useStore } from '@/store';
import { collection, onSnapshot, doc, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { SubscriptionPlan, SupportTicket, PromoCode } from '@/types';
import { Check, Crown, AlertCircle, Clock, Zap, Send, Tag, X, Copy } from 'lucide-react';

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
    const finalPrice = checkoutAppliedPromo
      ? Math.round((activeClinic?.subscriptionPlanPrice || 0) * (1 - checkoutAppliedPromo.discountPercentage / 100))
      : (activeClinic?.subscriptionPlanPrice || 0);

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

            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '1rem', padding: '1.25rem', marginBottom: '2rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.95rem' }}>
                  Assigned Plan: {activeClinic?.subscriptionPlanName || 'SmileSync Plan'}
                </span>
                <span style={{ background: 'var(--primary-container)', color: 'var(--primary)', fontWeight: 800, fontSize: '0.75rem', padding: '0.25rem 0.75rem', borderRadius: '2rem', textTransform: 'capitalize' }}>
                  {activeClinic?.subscriptionPlanCycle}
                </span>
              </div>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderTop: '1px dashed #cbd5e1', paddingTop: '0.75rem', marginTop: '0.75rem' }}>
                <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>Plan Price:</span>
                <div>
                  {checkoutAppliedPromo ? (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{ textDecoration: 'line-through', color: '#94a3b8', fontSize: '0.85rem', fontWeight: 500 }}>
                          ₹{activeClinic?.subscriptionPlanPrice?.toLocaleString() || 0}
                        </span>
                        <span style={{ fontWeight: 800, color: 'var(--primary)', fontSize: '1.2rem' }}>
                          ₹{Math.round((activeClinic?.subscriptionPlanPrice || 0) * (1 - checkoutAppliedPromo.discountPercentage / 100)).toLocaleString()}
                        </span>
                      </div>
                      <span style={{ color: '#16a34a', fontSize: '0.75rem', fontWeight: 700, marginTop: '0.15rem' }}>
                        Promo Code applied: {checkoutAppliedPromo.code} (-{checkoutAppliedPromo.discountPercentage}%)
                      </span>
                    </div>
                  ) : (
                    <span style={{ fontWeight: 800, color: '#0f172a', fontSize: '1.2rem' }}>
                      ₹{activeClinic?.subscriptionPlanPrice?.toLocaleString() || 0}
                    </span>
                  )}
                </div>
              </div>
            </div>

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

            <div style={{ background: 'rgba(14, 165, 233, 0.04)', border: '1px solid rgba(14, 165, 233, 0.15)', borderRadius: '1rem', padding: '1.25rem', marginBottom: '2rem' }}>
              <h4 style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--primary)', margin: '0 0 0.75rem 0', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Payment Instructions</h4>
              <p style={{ fontSize: '0.85rem', color: '#334155', margin: '0 0 1rem 0', lineHeight: '1.4' }}>
                Please transfer the exact amount using any UPI app to the address below:
              </p>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#ffffff', border: '1px solid #e2e8f0', padding: '0.75rem 1rem', borderRadius: '0.75rem', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 600 }}>UPI ID</span>
                  <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0f172a', marginTop: '0.1rem', fontFamily: 'monospace' }}>{adminUpi}</div>
                </div>
                <button 
                  onClick={() => {
                    navigator.clipboard.writeText(adminUpi);
                    setCopySuccess(true);
                    setTimeout(() => setCopySuccess(false), 2000);
                  }}
                  style={{ background: '#f1f5f9', color: '#475569', border: 'none', padding: '0.4rem 0.85rem', borderRadius: '0.5rem', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                >
                  <Copy size={13} />
                  {copySuccess ? 'Copied! ✓' : 'Copy'}
                </button>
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
                });
              } catch (err) {
                console.error('Checkout submit error:', err);
                alert('Failed to submit checkout payment. Please try again.');
              } finally {
                setIsSubmittingCheckout(false);
              }
            }}>
              <h4 style={{ fontSize: '0.82rem', fontWeight: 800, color: '#475569', margin: '0 0 0.85rem 0', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Enter Payment Details</h4>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '0.3rem' }}>Payment Method</label>
                  <div style={{ display: 'flex', background: '#f1f5f9', padding: '0.25rem', borderRadius: '0.75rem' }}>
                    <button
                      type="button"
                      onClick={() => setCheckoutMethod('upi')}
                      style={{
                        flex: 1, padding: '0.5rem', border: 'none', borderRadius: '0.5rem',
                        background: checkoutMethod === 'upi' ? '#ffffff' : 'transparent', 
                        color: checkoutMethod === 'upi' ? '#0f172a' : '#64748b',
                        fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', transition: 'all 0.2s',
                        boxShadow: checkoutMethod === 'upi' ? '0 2px 8px rgba(0,0,0,0.08)' : 'none'
                      }}
                    >
                      UPI
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheckoutMethod('cash')}
                      style={{
                        flex: 1, padding: '0.5rem', border: 'none', borderRadius: '0.5rem',
                        background: checkoutMethod === 'cash' ? '#ffffff' : 'transparent', 
                        color: checkoutMethod === 'cash' ? '#0f172a' : '#64748b',
                        fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', transition: 'all 0.2s',
                        boxShadow: checkoutMethod === 'cash' ? '0 2px 8px rgba(0,0,0,0.08)' : 'none'
                      }}
                    >
                      Cash
                    </button>
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '0.3rem' }}>Amount Paid (₹)</label>
                  <input 
                    type="number" 
                    readOnly
                    value={finalPrice}
                    style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '0.75rem', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: 700, background: '#f8fafc', color: '#64748b', outline: 'none' }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '0.3rem' }}>Payment Date</label>
                  <input 
                    type="date" 
                    required
                    value={checkoutDate}
                    onChange={e => setCheckoutDate(e.target.value)}
                    style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '0.75rem', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: 600, outline: 'none', color: 'var(--on-surface)' }}
                  />
                </div>

                <div style={{ gridColumn: '1 / -1' }}>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '0.3rem' }}>
                    {checkoutMethod === 'upi' ? 'UPI Transaction Reference ID' : 'Receipt Note'}
                  </label>
                  <input 
                    type="text" 
                    required
                    placeholder={checkoutMethod === 'upi' ? "12-digit UPI Ref ID (e.g. 123456789012)" : "Enter payment location/note"}
                    value={checkoutUpiRef}
                    onChange={e => setCheckoutUpiRef(e.target.value)}
                    style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '0.75rem', border: '1px solid #cbd5e1', fontSize: '0.9rem', fontWeight: 500, outline: 'none' }}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmittingCheckout || !checkoutUpiRef.trim()}
                style={{
                  width: '100%', padding: '0.9rem', borderRadius: '0.85rem', border: 'none',
                  background: '#0f172a', color: 'white', fontWeight: 800, fontSize: '0.92rem',
                  cursor: (isSubmittingCheckout || !checkoutUpiRef.trim()) ? 'default' : 'pointer',
                  boxShadow: '0 8px 24px rgba(15,23,42,0.15)',
                  opacity: (isSubmittingCheckout || !checkoutUpiRef.trim()) ? 0.6 : 1,
                  transition: 'all 0.2s',
                  display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem'
                }}
              >
                {isSubmittingCheckout ? 'Submitting...' : 'Submit Payment & Request Activation'}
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
