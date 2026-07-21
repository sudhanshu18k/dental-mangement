import React from 'react';
import { Crown, Edit3, Plus, CheckCircle, Trash2 } from 'lucide-react';
import { SubscriptionPlan } from '@/types';

interface AdminPlansTabProps {
  plans: SubscriptionPlan[];
  editingPlan: SubscriptionPlan | null;
  planName: string;
  setPlanName: (name: string) => void;
  planPrice: string;
  setPlanPrice: (price: string) => void;
  planDuration: string;
  setPlanDuration: (duration: string) => void;
  handleCreateOrUpdatePlan: () => void;
  cancelEdit: () => void;
  startEditPlan: (plan: SubscriptionPlan) => void;
  handleDeletePlan: (planId: string) => void;
  handleTogglePlanActive: (plan: SubscriptionPlan) => void;
}

export function AdminPlansTab({
  plans,
  editingPlan,
  planName,
  setPlanName,
  planPrice,
  setPlanPrice,
  planDuration,
  setPlanDuration,
  handleCreateOrUpdatePlan,
  cancelEdit,
  startEditPlan,
  handleDeletePlan,
  handleTogglePlanActive
}: AdminPlansTabProps) {
  return (
    <div className="animate-slide-up" style={{ animation: 'fadeIn 0.5s ease' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
        <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: 'linear-gradient(135deg, rgba(236,72,153,0.1), rgba(225,29,72,0.1))', color: '#e11d48', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Crown size={28} />
        </div>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, color: 'var(--on-surface)' }}>Subscription Plans</h2>
          <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem', margin: '0.2rem 0 0 0' }}>Manage platform tiers and pricing options.</p>
        </div>
      </div>

      {/* Inline Create/Edit Form */}
      <div style={{ background: '#ffffff', padding: '1.5rem 2rem', marginBottom: '2rem', borderRadius: '1.5rem', boxShadow: '0 10px 40px rgba(0,0,0,0.03)' }}>
        <h3 style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--primary)', marginBottom: '1.25rem', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {editingPlan ? <><Edit3 size={16} /> Edit Plan Details</> : <><Plus size={16} /> Create New Plan</>}
        </h3>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 250px', position: 'relative' }}>
            <input
              value={planName}
              onChange={e => setPlanName(e.target.value)}
              placeholder="Plan Name (e.g. Premium)"
              style={{ width: '100%', padding: '1rem 1.5rem', borderRadius: '1rem', border: 'none', background: 'var(--surface-container-lowest)', fontSize: '0.95rem', fontWeight: 600, color: 'var(--on-surface)', outline: 'none', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)' }}
            />
          </div>
          <div style={{ flex: '0 1 180px', position: 'relative' }}>
            <div style={{ position: 'absolute', left: '1.25rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b', fontWeight: 700 }}>₹</div>
            <input
              value={planPrice}
              onChange={e => setPlanPrice(e.target.value)}
              placeholder="0"
              type="number"
              style={{ width: '100%', padding: '1rem 1.5rem 1rem 2.5rem', borderRadius: '1rem', border: 'none', background: 'var(--surface-container-lowest)', fontSize: '0.95rem', fontWeight: 600, color: 'var(--on-surface)', outline: 'none', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)' }}
            />
          </div>
          <div style={{ flex: '0 1 150px', position: 'relative' }}>
            <input
              value={planDuration}
              onChange={e => setPlanDuration(e.target.value)}
              placeholder="Days"
              type="number"
              style={{ width: '100%', padding: '1rem 1.5rem', borderRadius: '1rem', border: 'none', background: 'var(--surface-container-lowest)', fontSize: '0.95rem', fontWeight: 600, color: 'var(--on-surface)', outline: 'none', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)' }}
            />
          </div>
          <button
            onClick={handleCreateOrUpdatePlan}
            disabled={!planName.trim() || !planPrice}
            style={{
              padding: '1rem 2rem', borderRadius: '1rem', border: 'none',
              background: editingPlan ? 'var(--primary)' : '#e11d48',
              color: '#fff', fontSize: '0.95rem', fontWeight: 700, cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: (!planName.trim() || !planPrice) ? 0.5 : 1,
              transition: 'all 0.2s', boxShadow: editingPlan ? '0 8px 20px rgba(0,97,163,0.2)' : '0 8px 20px rgba(225,29,72,0.2)'
            }}
          >
            {editingPlan ? <><CheckCircle size={18} /> Update Plan</> : <><Plus size={18} strokeWidth={3} /> Create</>}
          </button>
          {editingPlan && (
            <button
              onClick={cancelEdit}
              style={{ padding: '1rem 1.5rem', borderRadius: '1rem', border: 'none', background: '#f1f5f9', color: '#475569', fontSize: '0.95rem', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s' }}
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* Plans List */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.5rem' }}>
        {plans.length === 0 ? (
          <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '4rem', background: '#fff', borderRadius: '1.5rem', color: '#94a3b8' }}>
            <Crown size={48} style={{ marginBottom: '1rem', opacity: 0.2 }} />
            <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--on-surface)' }}>No Plans Yet</h3>
            <p>Create your first subscription plan above.</p>
          </div>
        ) : (
          plans.map(plan => {
            const dur = plan.duration || 30;
            return (
              <div key={plan.id} style={{ background: '#ffffff', borderRadius: '1.5rem', padding: '2rem', boxShadow: '0 10px 30px rgba(0,0,0,0.02)', position: 'relative', overflow: 'hidden', border: plan.isActive ? '1px solid rgba(16,185,129,0.2)' : '1px solid rgba(0,0,0,0.05)' }}>
                {!plan.isActive && <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(255,255,255,0.6)', zIndex: 1, pointerEvents: 'none' }} />}
                
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
                  <div>
                    <span style={{ 
                      display: 'inline-block', padding: '0.25rem 0.75rem', borderRadius: '2rem', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem',
                      background: plan.isActive ? '#d1fae5' : '#fee2e2', color: plan.isActive ? '#059669' : '#dc2626'
                    }}>
                      {plan.isActive ? 'Active Plan' : 'Inactive'}
                    </span>
                    <h3 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, color: 'var(--on-surface)' }}>{plan.name}</h3>
                  </div>
                  <div style={{ display: 'flex', gap: '0.25rem' }}>
                    <button onClick={() => startEditPlan(plan)} style={{ background: '#f1f5f9', border: 'none', width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', cursor: 'pointer', transition: 'all 0.2s', zIndex: 2 }} title="Edit"><Edit3 size={16} /></button>
                    <button onClick={() => handleDeletePlan(plan.id)} style={{ background: '#fee2e2', border: 'none', width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ef4444', cursor: 'pointer', transition: 'all 0.2s', zIndex: 2 }} title="Delete"><Trash2 size={16} /></button>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.25rem', marginBottom: '1.5rem' }}>
                  <span style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--primary)', lineHeight: 1 }}>₹{plan.monthlyPrice.toLocaleString()}</span>
                  <span style={{ fontSize: '0.9rem', color: '#64748b', fontWeight: 600 }}>/ {dur} days</span>
                </div>

                <div style={{ paddingTop: '1.5rem', borderTop: '1px solid rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'center', zIndex: 2, position: 'relative' }}>
                  <button
                    onClick={() => handleTogglePlanActive(plan)}
                    style={{ width: '100%', padding: '0.85rem', borderRadius: '1rem', border: 'none', background: plan.isActive ? '#f1f5f9' : '#10b981', color: plan.isActive ? '#64748b' : '#fff', fontSize: '0.9rem', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s' }}
                  >
                    {plan.isActive ? 'Deactivate Plan' : 'Activate Plan'}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
