'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Tag, Plus, Trash2, Eye, X, Users, IndianRupee, TrendingUp, Building2, Calendar, Loader2, BarChart3 } from 'lucide-react';
import { PromoCode } from '@/types';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';

/* ── Redemption record from Firestore clinic docs ── */
interface PromoRedemption {
  clinicId: string;
  clinicName: string;
  email: string;
  planName: string;
  planPrice: number;
  planCycle: 'monthly' | 'yearly';
  redeemedAt: string; // subscriptionStartDate or createdAt
  discountPercentage: number;
  discountAmount: number;
}

interface AdminPromosTabProps {
  promoCodes: PromoCode[];
  promoCodeName: string;
  setPromoCodeName: (v: string) => void;
  promoDiscount: string;
  setPromoDiscount: (v: string) => void;
  promoMaxUses: string;
  setPromoMaxUses: (v: string) => void;
  promoValidUntil: string;
  setPromoValidUntil: (v: string) => void;
  promoApplicableCycles: ('monthly' | 'yearly')[];
  setPromoApplicableCycles: (v: ('monthly' | 'yearly')[]) => void;
  handleCreatePromoCode: () => void;
  handleTogglePromoCode: (id: string, current: boolean) => void;
  handleDeletePromoCode: (id: string) => void;
}

export const AdminPromosTab: React.FC<AdminPromosTabProps> = ({
  promoCodes,
  promoCodeName,
  setPromoCodeName,
  promoDiscount,
  setPromoDiscount,
  promoMaxUses,
  setPromoMaxUses,
  promoValidUntil,
  setPromoValidUntil,
  promoApplicableCycles,
  setPromoApplicableCycles,
  handleCreatePromoCode,
  handleTogglePromoCode,
  handleDeletePromoCode,
}) => {
  /* ── Insights Modal State ── */
  const [insightsCode, setInsightsCode] = useState<PromoCode | null>(null);
  const [redemptions, setRedemptions] = useState<PromoRedemption[]>([]);
  const [loadingInsights, setLoadingInsights] = useState(false);

  /* ── Fetch redemption data when modal opens ── */
  const openInsights = useCallback(async (pc: PromoCode) => {
    setInsightsCode(pc);
    setLoadingInsights(true);
    setRedemptions([]);

    try {
      // Query all clinics that submitted this promo code
      const clinicsSnap = await getDocs(
        query(collection(db, 'clinics'), where('submittedPromoCode', '==', pc.code))
      );

      const results: PromoRedemption[] = [];
      for (const docSnap of clinicsSnap.docs) {
        const cData = docSnap.data();
        const planPrice = cData.subscriptionPlanPrice || 0;
        const discountAmount = Math.round((planPrice * pc.discountPercentage) / 100);

        results.push({
          clinicId: docSnap.id,
          clinicName: cData.name || 'Unknown Clinic',
          email: cData.ownerEmail || cData.email || '—',
          planName: cData.subscriptionPlanName || cData.subscriptionPlan || 'Manual',
          planPrice,
          planCycle: cData.subscriptionPlanCycle || 'monthly',
          redeemedAt: cData.subscriptionStartDate || cData.createdAt || '',
          discountPercentage: pc.discountPercentage,
          discountAmount,
        });
      }

      // Also check users collection for email lookup if clinic doesn't have ownerEmail
      if (results.some(r => r.email === '—')) {
        const usersSnap = await getDocs(collection(db, 'users'));
        const userMap = new Map<string, string>();
        usersSnap.docs.forEach(uDoc => {
          const uData = uDoc.data();
          if (uData.clinics && Array.isArray(uData.clinics)) {
            for (const c of uData.clinics) {
              if (c.clinicId) userMap.set(c.clinicId, uData.email || '');
            }
          }
        });
        for (const r of results) {
          if (r.email === '—' && userMap.has(r.clinicId)) {
            r.email = userMap.get(r.clinicId) || '—';
          }
        }
      }

      results.sort((a, b) => (b.redeemedAt || '').localeCompare(a.redeemedAt || ''));
      setRedemptions(results);
    } catch (err) {
      console.error('Error fetching promo code insights:', err);
    } finally {
      setLoadingInsights(false);
    }
  }, []);

  const closeInsights = () => {
    setInsightsCode(null);
    setRedemptions([]);
  };

  /* ── Summary Stats ── */
  const totalDiscountGranted = useMemo(() => redemptions.reduce((s, r) => s + r.discountAmount, 0), [redemptions]);
  const totalRevenueAfterDiscount = useMemo(() => redemptions.reduce((s, r) => s + (r.planPrice - r.discountAmount), 0), [redemptions]);
  const uniqueClinics = useMemo(() => new Set(redemptions.map(r => r.clinicId)).size, [redemptions]);

  return (
    <div className="animate-slide-up" style={{ display: 'flex', flexDirection: 'column', gap: '2rem', animation: 'fadeIn 0.5s ease' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '2rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.5rem' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: 'rgba(236,72,153,0.1)', color: '#ec4899', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Tag size={24} />
            </div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0 }}>Discount & Promo Codes</h2>
          </div>
          <p style={{ color: 'var(--on-surface-variant)' }}>Create marketing promo codes that clinics can apply during checkout.</p>
        </div>

        {/* Create Promo Code Form */}
        <div className="card" style={{ padding: '1.5rem', flex: '1 1 400px', maxWidth: '600px', display: 'flex', flexDirection: 'column', gap: '1rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Plus size={18} /> Create New Promo Code</h3>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--on-surface-variant)', marginBottom: '0.25rem', display: 'block' }}>Code Name (e.g. SUMMER50)</label>
              <input type="text" style={{ width: '100%', padding: '0.75rem', borderRadius: '0.75rem', border: '1px solid var(--outline-variant)' }} value={promoCodeName} onChange={e => setPromoCodeName(e.target.value.toUpperCase().replace(/\s/g, ''))} placeholder="Enter code..." />
            </div>
            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--on-surface-variant)', marginBottom: '0.25rem', display: 'block' }}>Discount Percentage (%)</label>
              <input type="number" style={{ width: '100%', padding: '0.75rem', borderRadius: '0.75rem', border: '1px solid var(--outline-variant)' }} value={promoDiscount} onChange={e => setPromoDiscount(e.target.value)} min="1" max="100" />
            </div>
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--on-surface-variant)', marginBottom: '0.25rem', display: 'block' }}>Max Uses (Optional)</label>
              <input type="number" style={{ width: '100%', padding: '0.75rem', borderRadius: '0.75rem', border: '1px solid var(--outline-variant)' }} value={promoMaxUses} onChange={e => setPromoMaxUses(e.target.value)} placeholder="Leave blank for unlimited" min="1" />
            </div>
            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--on-surface-variant)', marginBottom: '0.25rem', display: 'block' }}>Valid Until (Optional)</label>
              <input type="date" style={{ width: '100%', padding: '0.75rem', borderRadius: '0.75rem', border: '1px solid var(--outline-variant)' }} value={promoValidUntil} onChange={e => setPromoValidUntil(e.target.value)} />
            </div>
          </div>

          <div>
            <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--on-surface-variant)', marginBottom: '0.5rem', display: 'block' }}>Applicable Billing Cycles</label>
            <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 600, color: 'var(--on-surface)' }}>
                <input
                  type="checkbox"
                  checked={promoApplicableCycles.includes('monthly')}
                  onChange={e => {
                    if (e.target.checked) {
                      setPromoApplicableCycles([...promoApplicableCycles, 'monthly']);
                    } else {
                      setPromoApplicableCycles(promoApplicableCycles.filter(c => c !== 'monthly'));
                    }
                  }}
                  style={{ width: '18px', height: '18px', accentColor: 'var(--primary)', cursor: 'pointer' }}
                />
                Monthly
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 600, color: 'var(--on-surface)' }}>
                <input
                  type="checkbox"
                  checked={promoApplicableCycles.includes('yearly')}
                  onChange={e => {
                    if (e.target.checked) {
                      setPromoApplicableCycles([...promoApplicableCycles, 'yearly']);
                    } else {
                      setPromoApplicableCycles(promoApplicableCycles.filter(c => c !== 'yearly'));
                    }
                  }}
                  style={{ width: '18px', height: '18px', accentColor: 'var(--primary)', cursor: 'pointer' }}
                />
                Yearly
              </label>
            </div>
          </div>

          <button className="btn btn-primary" onClick={handleCreatePromoCode} disabled={!promoCodeName || !promoDiscount || promoApplicableCycles.length === 0} style={{ marginTop: '0.5rem', width: '100%' }}>
            Create Promo Code
          </button>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
        <div className="table-responsive">
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead style={{ background: 'var(--surface-container-low)', borderBottom: '1px solid var(--outline-variant)' }}>
              <tr>
                <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', textTransform: 'uppercase', color: 'var(--on-surface-variant)', fontWeight: 800 }}>Code</th>
                <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', textTransform: 'uppercase', color: 'var(--on-surface-variant)', fontWeight: 800 }}>Discount</th>
                <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', textTransform: 'uppercase', color: 'var(--on-surface-variant)', fontWeight: 800 }}>Usage</th>
                <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', textTransform: 'uppercase', color: 'var(--on-surface-variant)', fontWeight: 800 }}>Valid Until</th>
                <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', textTransform: 'uppercase', color: 'var(--on-surface-variant)', fontWeight: 800 }}>Status</th>
                <th style={{ padding: '1rem 1.5rem', fontSize: '0.8rem', textTransform: 'uppercase', color: 'var(--on-surface-variant)', fontWeight: 800, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {promoCodes.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', padding: '4rem 2rem', color: '#64748b', fontWeight: 600 }}>No promo codes generated yet.</td></tr>
              ) : promoCodes.map((pc, i) => (
                <tr key={pc.id} style={{ borderBottom: i === promoCodes.length - 1 ? 'none' : '1px solid var(--outline-variant)', transition: 'background 0.2s' }} className="hover:bg-slate-50">
                  <td style={{ padding: '1.25rem 1.5rem', fontWeight: 900, color: 'var(--primary)', letterSpacing: '0.05em', fontSize: '1.1rem' }}>{pc.code}</td>
                  <td style={{ padding: '1.25rem 1.5rem', fontWeight: 800, fontSize: '1.1rem', color: 'var(--on-surface)' }}>{pc.discountPercentage}% OFF</td>
                  <td style={{ padding: '1.25rem 1.5rem' }}>
                    <span style={{ fontSize: '0.85rem', color: 'var(--on-surface-variant)', fontWeight: 700 }}>
                      {pc.currentUses} {pc.maxUses ? `/ ${pc.maxUses}` : ''}
                    </span>
                  </td>
                  <td style={{ padding: '1.25rem 1.5rem', fontSize: '0.9rem', color: 'var(--on-surface-variant)', fontWeight: 600 }}>
                    {pc.validUntil ? new Date(pc.validUntil).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Never expires'}
                  </td>
                  <td style={{ padding: '1.25rem 1.5rem' }}>
                    <button onClick={() => handleTogglePromoCode(pc.id, pc.isActive)} style={{
                      background: pc.isActive ? '#dcfce7' : '#fee2e2', color: pc.isActive ? '#16a34a' : '#ef4444',
                      border: 'none', padding: '0.4rem 1rem', borderRadius: '2rem', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer', letterSpacing: '0.05em'
                    }}>
                      {pc.isActive ? 'ACTIVE' : 'INACTIVE'}
                    </button>
                  </td>
                  <td style={{ padding: '1.25rem 1.5rem', textAlign: 'right', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.5rem' }}>
                    <button
                      className="btn btn-icon"
                      onClick={() => openInsights(pc)}
                      title="View Redemption Insights"
                      style={{
                        color: '#0ea5e9',
                        background: 'rgba(14,165,233,0.08)',
                        border: 'none',
                        borderRadius: '0.6rem',
                        padding: '0.45rem',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                      }}
                      onMouseEnter={e => { e.currentTarget.style.background = 'rgba(14,165,233,0.18)'; }}
                      onMouseLeave={e => { e.currentTarget.style.background = 'rgba(14,165,233,0.08)'; }}
                    >
                      <BarChart3 size={18} />
                    </button>
                    <button className="btn btn-icon" onClick={() => handleDeletePromoCode(pc.id)} style={{ color: '#ef4444' }} title="Delete Code">
                      <Trash2 size={18} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          REDEMPTION INSIGHTS MODAL
         ═══════════════════════════════════════════════════════════════════════ */}
      {insightsCode && (
        <div
          className="modal-overlay"
          onClick={closeInsights}
          style={{ zIndex: 200, backdropFilter: 'blur(10px)', background: 'rgba(15, 23, 42, 0.45)' }}
        >
          <div
            className="modal-content animate-fade-in"
            onClick={e => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '720px',
              maxHeight: '85vh',
              padding: 0,
              borderRadius: '1.5rem',
              background: 'var(--surface, #ffffff)',
              boxShadow: '0 25px 60px -12px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.05)',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {/* ── Modal Header ── */}
            <div style={{
              background: 'linear-gradient(135deg, #ec4899, #8b5cf6)',
              padding: '1.75rem 2rem 1.5rem',
              color: 'white',
              position: 'relative',
            }}>
              <button
                onClick={closeInsights}
                style={{
                  position: 'absolute', top: '1rem', right: '1rem',
                  background: 'rgba(255,255,255,0.2)', border: 'none', padding: '0.45rem',
                  borderRadius: '50%', cursor: 'pointer', color: 'white',
                  backdropFilter: 'blur(4px)', transition: 'background 0.2s',
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.35)'}
                onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.2)'}
              >
                <X size={16} strokeWidth={3} />
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                <div style={{
                  width: '48px', height: '48px', borderRadius: '1rem',
                  background: 'rgba(255,255,255,0.95)', display: 'flex',
                  alignItems: 'center', justifyContent: 'center',
                  color: '#ec4899', boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                }}>
                  <BarChart3 size={24} strokeWidth={2.5} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.4rem', fontWeight: 800, margin: 0, letterSpacing: '-0.02em' }}>
                    Redemption Insights
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.3rem', fontSize: '0.9rem', opacity: 0.9, fontWeight: 600 }}>
                    <Tag size={14} />
                    <span style={{ letterSpacing: '0.08em', fontWeight: 900 }}>{insightsCode.code}</span>
                    <span style={{ opacity: 0.6 }}>•</span>
                    <span>{insightsCode.discountPercentage}% OFF</span>
                  </div>
                </div>
              </div>
            </div>

            {/* ── Content Body ── */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem 2rem 2rem' }}>
              {loadingInsights ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '4rem 0', gap: '1rem' }}>
                  <Loader2 size={32} className="spin" style={{ color: 'var(--primary)', animation: 'spin 1s linear infinite' }} />
                  <p style={{ color: 'var(--on-surface-variant)', fontWeight: 600 }}>Loading redemption data...</p>
                </div>
              ) : redemptions.length === 0 ? (
                <div style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                  padding: '4rem 2rem', gap: '0.75rem', textAlign: 'center',
                }}>
                  <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>
                    <Eye size={28} />
                  </div>
                  <h4 style={{ margin: 0, fontWeight: 800, fontSize: '1.1rem', color: 'var(--on-surface)' }}>No Redemptions Yet</h4>
                  <p style={{ margin: 0, color: 'var(--on-surface-variant)', fontSize: '0.9rem', maxWidth: '320px' }}>
                    No clinics have used the <b>{insightsCode.code}</b> promo code during checkout yet.
                  </p>
                </div>
              ) : (
                <>
                  {/* ── KPI Summary Cards ── */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', marginBottom: '1.75rem' }}>
                    {/* Total Clinics */}
                    <div style={{
                      background: 'linear-gradient(135deg, rgba(14,165,233,0.06), rgba(14,165,233,0.12))',
                      borderRadius: '1rem', padding: '1.25rem', border: '1px solid rgba(14,165,233,0.1)',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                        <Building2 size={16} style={{ color: '#0ea5e9' }} />
                        <span style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#0ea5e9' }}>Clinics</span>
                      </div>
                      <div style={{ fontSize: '1.6rem', fontWeight: 900, color: 'var(--on-surface)' }}>{uniqueClinics}</div>
                    </div>

                    {/* Total Discount Granted */}
                    <div style={{
                      background: 'linear-gradient(135deg, rgba(236,72,153,0.06), rgba(236,72,153,0.12))',
                      borderRadius: '1rem', padding: '1.25rem', border: '1px solid rgba(236,72,153,0.1)',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                        <Tag size={16} style={{ color: '#ec4899' }} />
                        <span style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#ec4899' }}>Discount Given</span>
                      </div>
                      <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#ec4899' }}>₹{totalDiscountGranted.toLocaleString()}</div>
                    </div>

                    {/* Net Revenue After Discount */}
                    <div style={{
                      background: 'linear-gradient(135deg, rgba(16,185,129,0.06), rgba(16,185,129,0.12))',
                      borderRadius: '1rem', padding: '1.25rem', border: '1px solid rgba(16,185,129,0.1)',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                        <TrendingUp size={16} style={{ color: '#10b981' }} />
                        <span style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#10b981' }}>Net Revenue</span>
                      </div>
                      <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#10b981' }}>₹{totalRevenueAfterDiscount.toLocaleString()}</div>
                    </div>
                  </div>

                  {/* ── Redemption List ── */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                      <Users size={16} style={{ color: 'var(--on-surface-variant)' }} />
                      <span style={{ fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--on-surface-variant)' }}>
                        Redemption Details ({redemptions.length})
                      </span>
                    </div>

                    {redemptions.map((r, idx) => (
                      <div
                        key={`${r.clinicId}-${idx}`}
                        style={{
                          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                          padding: '1rem 1.25rem', borderRadius: '1rem',
                          background: 'var(--surface-container-lowest, #f8fafc)',
                          border: '1px solid var(--outline-variant, #f1f5f9)',
                          transition: 'all 0.2s',
                        }}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', minWidth: 0, flex: 1 }}>
                          <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--on-surface)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <Building2 size={14} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.clinicName}</span>
                          </div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--on-surface-variant)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                            <span>{r.email}</span>
                            {r.redeemedAt && (
                              <>
                                <span style={{ opacity: 0.4 }}>•</span>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                                  <Calendar size={12} />
                                  {new Date(r.redeemedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexShrink: 0, marginLeft: '1rem' }}>
                          {/* Plan Badge */}
                          <div style={{ textAlign: 'right' }}>
                            <div style={{
                              background: 'rgba(139,92,246,0.1)', color: '#8b5cf6',
                              padding: '0.25rem 0.7rem', borderRadius: '2rem',
                              fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.04em',
                              whiteSpace: 'nowrap',
                            }}>
                              {r.planName} ({r.planCycle})
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--on-surface-variant)', fontWeight: 600, marginTop: '0.2rem' }}>
                              ₹{r.planPrice}/{r.planCycle === 'yearly' ? 'yr' : 'mo'}
                            </div>
                          </div>

                          {/* Discount Amount */}
                          <div style={{
                            background: 'rgba(236,72,153,0.08)', borderRadius: '0.75rem',
                            padding: '0.5rem 0.85rem', textAlign: 'center', minWidth: '80px',
                          }}>
                            <div style={{ fontSize: '0.6rem', fontWeight: 800, textTransform: 'uppercase', color: '#ec4899', letterSpacing: '0.05em' }}>Saved</div>
                            <div style={{ fontSize: '1.1rem', fontWeight: 900, color: '#ec4899' }}>₹{r.discountAmount}</div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Spinner keyframe for loading state */}
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};
