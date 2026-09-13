'use client';

import React from 'react';
import { Tag, Plus, Trash2 } from 'lucide-react';
import { PromoCode } from '@/types';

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
  handleCreatePromoCode,
  handleTogglePromoCode,
  handleDeletePromoCode,
}) => {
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

          <button className="btn btn-primary" onClick={handleCreatePromoCode} disabled={!promoCodeName || !promoDiscount} style={{ marginTop: '0.5rem', width: '100%' }}>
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
                  <td style={{ padding: '1.25rem 1.5rem', textAlign: 'right' }}>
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
    </div>
  );
};
