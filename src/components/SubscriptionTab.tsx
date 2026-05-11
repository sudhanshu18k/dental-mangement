'use client';

import React, { useEffect, useState } from 'react';
import { useStore } from '@/store';
import { collection, onSnapshot, doc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { SubscriptionPlan, SupportTicket, PromoCode } from '@/types';
import { Check, Crown, AlertCircle, Clock, Zap, Send, Tag, X } from 'lucide-react';

export default function SubscriptionTab() {
  const { activeClinic, activeClinicId, userData, subscriptionDaysLeft } = useStore();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [requestingPlanId, setRequestingPlanId] = useState<string | null>(null);

  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
  const [inputPromoCode, setInputPromoCode] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromoCode | null>(null);
  const [promoError, setPromoError] = useState('');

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
      alert('Upgrade request sent successfully! Our team will contact you shortly to process the change.');
    } catch (err) {
      console.error('Error requesting upgrade:', err);
      alert('Failed to send upgrade request. Please try again later.');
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

  const rawPlanName = activeClinic?.subscriptionPlan || 'No Active Plan';
  const currentPlanName = rawPlanName === 'Manual Activation'
    ? 'Pro Plan'
    : rawPlanName.replace(/\s*\((Monthly|Yearly)\)$/i, '');
  const currentPlanMatch = plans.find(p => currentPlanName.includes(p.name) || p.id === activeClinic?.subscriptionPlanId || (rawPlanName === 'Manual Activation' && p.name === 'Pro Plan'));
  const isTrial = activeClinic?.subscriptionStatus === 'trial';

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
                background: activeClinic?.subscriptionStatus === 'active' ? '#4ade80' : 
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
        {isTrial && (
          <div style={{ textAlign: 'right' }}>
            <span style={{ 
              display: 'inline-block', 
              background: '#fef9c3', 
              color: '#854d0e', 
              padding: '0.5rem 1rem', 
              borderRadius: '0.75rem',
              fontWeight: 700,
              fontSize: '0.85rem'
            }}>
              Trial Mode Active
            </span>
            <p style={{ margin: '0.5rem 0 0', fontSize: '0.85rem', opacity: 0.9 }}>Upgrade now to avoid interruption.</p>
          </div>
        )}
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

      {/* Pricing Cards */}
      <div className="grid grid-3 gap-6" style={{ alignItems: 'stretch', paddingTop: '1.5rem' }}>
        {plans.map((plan) => {
          const isCurrent = currentPlanMatch?.id === plan.id;
          const price = billingCycle === 'monthly' ? plan.monthlyPrice : plan.yearlyPrice;
          
          return (
            <div key={plan.id} className="card" style={{ 
              padding: '2.5rem 2rem', 
              borderRadius: '1.5rem',
              border: isCurrent ? '2px solid var(--primary)' : '1px solid var(--outline-variant)',
              background: 'var(--surface-container-lowest)',
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: isCurrent ? '0 12px 40px -10px var(--primary-shadow, rgba(14, 165, 233, 0.2))' : '0 4px 20px var(--shadow-color, rgba(0,0,0,0.04))',
              transform: isCurrent ? 'translateY(-8px)' : 'none',
              transition: 'all 0.3s'
            }}>
              {isCurrent && (
                <div style={{ 
                  position: 'absolute', 
                  top: '-12px', 
                  left: '50%', 
                  transform: 'translateX(-50%)',
                  background: 'var(--primary)',
                  color: 'white',
                  padding: '0.25rem 1rem',
                  borderRadius: '1rem',
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  letterSpacing: '0.05em',
                  textTransform: 'uppercase',
                  boxShadow: '0 4px 10px var(--primary-shadow)'
                }}>
                  Current Plan
                </div>
              )}
              
              <h3 style={{ fontSize: '1.5rem', fontWeight: 800, marginBottom: '0.5rem', color: 'var(--on-surface)', textTransform: 'capitalize' }}>{plan.name}</h3>
              
              <div style={{ margin: '1.5rem 0 2rem' }}>
                {appliedPromo ? (
                  <>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
                      <span style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--on-surface-variant)', textDecoration: 'line-through' }}>₹{price.toLocaleString()}</span>
                      <span style={{ fontSize: '2.5rem', fontWeight: 900, color: 'var(--primary)' }}>
                        ₹{Math.round(price * (1 - appliedPromo.discountPercentage / 100)).toLocaleString()}
                      </span>
                    </div>
                    <span style={{ color: 'var(--on-surface-variant)', fontWeight: 600 }}>/{billingCycle === 'monthly' ? 'mo' : 'yr'} (with {appliedPromo.discountPercentage}% discount)</span>
                  </>
                ) : (
                  <>
                    <span style={{ fontSize: '2.5rem', fontWeight: 900, color: 'var(--on-surface)' }}>₹{price.toLocaleString()}</span>
                    <span style={{ color: 'var(--on-surface-variant)', fontWeight: 600 }}>/{billingCycle === 'monthly' ? 'mo' : 'yr'}</span>
                  </>
                )}
              </div>

              <button 
                onClick={() => handleRequestUpgrade(plan)}
                disabled={isCurrent || requestingPlanId === plan.id}
                style={{ 
                  width: '100%',
                  padding: '0.875rem',
                  borderRadius: '1rem',
                  border: isCurrent ? 'none' : '1px solid var(--primary)',
                  background: isCurrent ? 'var(--surface-container-high)' : 'var(--primary)',
                  color: isCurrent ? 'var(--on-surface-variant)' : 'white',
                  fontWeight: 800,
                  fontSize: '1rem',
                  cursor: isCurrent ? 'default' : 'pointer',
                  opacity: requestingPlanId === plan.id ? 0.7 : 1,
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: '0.5rem',
                  transition: 'all 0.2s',
                  marginBottom: '2rem'
                }}
              >
                {requestingPlanId === plan.id ? (
                  <div style={{ animation: 'spin 1s linear infinite' }}><Zap size={18} /></div>
                ) : isCurrent ? (
                  <>Active Plan</>
                ) : (
                  <>Request Upgrade <Send size={16} /></>
                )}
              </button>

              <div style={{ flex: 1 }}>
                <p style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--on-surface)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '1rem' }}>Includes:</p>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {plan.maxPatients && (
                    <li style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                      <Check size={18} color="var(--success)" style={{ marginTop: '0.1rem', flexShrink: 0 }} />
                      <span style={{ fontSize: '0.9rem', color: 'var(--on-surface-variant)', fontWeight: 500 }}>
                        Up to <b>{plan.maxPatients}</b> Patients
                      </span>
                    </li>
                  )}
                  {plan.maxAppointments && (
                    <li style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                      <Check size={18} color="var(--success)" style={{ marginTop: '0.1rem', flexShrink: 0 }} />
                      <span style={{ fontSize: '0.9rem', color: 'var(--on-surface-variant)', fontWeight: 500 }}>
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
                    <li key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                      <Check size={18} color="#10b981" style={{ marginTop: '0.1rem', flexShrink: 0 }} />
                      <span style={{ fontSize: '0.9rem', color: 'var(--on-surface-variant)', fontWeight: 600 }}>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>
      
      <div style={{ marginTop: '3rem', textAlign: 'center', color: 'var(--on-surface-variant)', fontSize: '0.85rem' }}>
        <p style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
          <AlertCircle size={16} /> Need a custom enterprise plan? <a href="mailto:support@smilesync.com" style={{ color: 'var(--primary)', fontWeight: 700, textDecoration: 'none' }}>Contact Support</a>
        </p>
      </div>
    </div>
  );
}
