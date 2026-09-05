import React from 'react';
import { Settings, Zap, MessageCircle, Phone, AlertTriangle, CreditCard, CheckCircle, Loader2 } from 'lucide-react';
import { AdminRecoverySection } from './AdminRecoverySection';

interface AdminSettingsTabProps {
  trialEnabled: boolean;
  setTrialEnabled: (v: boolean) => void;
  trialDays: number;
  setTrialDays: (v: number) => void;
  waPhone: string;
  setWaPhone: (v: string) => void;
  adminUpi: string;
  setAdminUpi: (v: string) => void;
  waMessage: string;
  setWaMessage: (v: string) => void;
  maintenanceMode: boolean;
  setMaintenanceMode: (v: boolean) => void;
  maintenanceMessage: string;
  setMaintenanceMessage: (v: string) => void;
  settingsMsg: { type: 'success' | 'error'; text: string } | null;
  settingsSaving: boolean;
  handleSavePlatformSettings: () => void;
}

export function AdminSettingsTab({
  trialEnabled, setTrialEnabled, trialDays, setTrialDays,
  waPhone, setWaPhone, adminUpi, setAdminUpi,
  waMessage, setWaMessage, maintenanceMode, setMaintenanceMode,
  maintenanceMessage, setMaintenanceMessage, settingsMsg,
  settingsSaving, handleSavePlatformSettings
}: AdminSettingsTabProps) {
  return (
    <div className="animate-slide-up" style={{ maxWidth: '1000px', display: 'flex', flexDirection: 'column', gap: '2rem', animation: 'fadeIn 0.5s ease' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
        <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: 'linear-gradient(135deg, rgba(14,165,233,0.1), rgba(56,189,248,0.1))', color: '#0ea5e9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Settings size={28} />
        </div>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0 }}>Platform Configuration</h2>
          <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem', margin: '0.2rem 0 0 0' }}>Manage global rules and contact information for all clinics.</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '1.5rem' }}>
        {/* Free Trial Toggle Card */}
        <div style={{ background: '#ffffff', borderRadius: '1.5rem', padding: '2.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: '0 10px 40px rgba(0,0,0,0.03)' }}>
          <div>
            <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: 'rgba(14, 165, 233, 0.1)', color: '#0ea5e9', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.5rem' }}>
              <Zap size={24} />
            </div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--on-surface)', marginBottom: '0.5rem', margin: 0 }}>Growth Engine</h3>
            <p style={{ fontSize: '0.9rem', color: '#64748b', lineHeight: 1.6, marginBottom: '1.5rem' }}>
              Enable automatic free trials for all new users. This helps increase signup conversion rates and allows clinics to test features.
            </p>

            {trialEnabled && (
              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>Trial Duration</label>
                <select
                  value={String(trialDays)}
                  onChange={e => setTrialDays(Number(e.target.value))}
                  style={{
                    width: '100%', padding: '0.85rem 1rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0',
                    background: '#f8fafc', fontSize: '0.9rem', fontWeight: 600, color: 'var(--on-surface)',
                    outline: 'none', cursor: 'pointer'
                  }}
                >
                  <option value="7">7 Days Free Trial</option>
                  <option value="30">1 Month (30 Days) Trial</option>
                </select>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '1.5rem', borderTop: '1px solid rgba(0,0,0,0.05)' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: trialEnabled ? '#059669' : '#94a3b8' }}>
              {trialEnabled ? `Active (${trialDays} Days)` : 'Disabled'}
            </span>
            <button
              onClick={() => setTrialEnabled(!trialEnabled)}
              style={{
                width: '64px', height: '34px', borderRadius: '17px', border: 'none', cursor: 'pointer',
                background: trialEnabled ? 'linear-gradient(135deg, #0ea5e9, #38bdf8)' : 'rgba(148, 163, 184, 0.2)',
                position: 'relative', transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)', flexShrink: 0,
                boxShadow: trialEnabled ? '0 4px 15px rgba(14, 165, 233, 0.3)' : 'none'
              }}
            >
              <div style={{
                position: 'absolute', top: '4px', left: trialEnabled ? '34px' : '4px',
                width: '26px', height: '26px', borderRadius: '50%', background: 'white',
                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)', boxShadow: '0 2px 5px rgba(0,0,0,0.2)'
              }} />
            </button>
          </div>
        </div>

        {/* Admin Info Card */}
        <div style={{ background: 'linear-gradient(135deg, #f8fafc, #f1f5f9)', borderRadius: '1.5rem', padding: '2.5rem', border: '1px solid rgba(0,0,0,0.03)', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.5rem' }}>
            <MessageCircle size={24} />
          </div>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--on-surface)', margin: '0 0 0.5rem 0' }}>Admin WhatsApp</h3>
          <p style={{ fontSize: '0.9rem', color: '#64748b', lineHeight: 1.6, marginBottom: '1.5rem' }}>
            This is the primary contact method displayed to clinics when they need support or their subscription is expiring.
          </p>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.75rem', background: '#fff', padding: '1rem 1.5rem', borderRadius: '1rem', color: '#10b981', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
            <Phone size={18} />
            <span style={{ fontSize: '1rem', fontWeight: 800, letterSpacing: '0.02em' }}>{waPhone || 'Not Configured'}</span>
          </div>
        </div>
      </div>

      {/* Maintenance Mode Card */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '1.5rem' }}>
        <div style={{
          background: maintenanceMode ? 'linear-gradient(135deg, #fef2f2, #fff1f2)' : '#ffffff',
          borderRadius: '1.5rem',
          padding: '2.5rem',
          display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
          boxShadow: maintenanceMode ? '0 10px 40px rgba(225, 29, 72, 0.08)' : '0 10px 40px rgba(0,0,0,0.03)',
          border: maintenanceMode ? '1px solid rgba(225, 29, 72, 0.15)' : '1px solid rgba(0,0,0,0.03)',
          transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)'
        }}>
          <div>
            <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: maintenanceMode ? 'rgba(225, 29, 72, 0.12)' : 'rgba(245, 158, 11, 0.1)', color: maintenanceMode ? '#e11d48' : '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.5rem', transition: 'all 0.3s' }}>
              <AlertTriangle size={24} />
            </div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--on-surface)', marginBottom: '0.5rem', margin: 0 }}>Maintenance Mode</h3>
            <p style={{ fontSize: '0.9rem', color: '#64748b', lineHeight: 1.6, marginBottom: '1.5rem' }}>
              Temporarily lock out all regular users and display a maintenance screen. Only Super Admins can access the system while enabled.
            </p>
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>Maintenance Message</label>
              <textarea
                value={maintenanceMessage}
                onChange={e => setMaintenanceMessage(e.target.value)}
                rows={2}
                placeholder="We are currently upgrading the system..."
                style={{
                  width: '100%', padding: '0.85rem 1rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0',
                  background: '#f8fafc', fontSize: '0.9rem', fontWeight: 500, color: 'var(--on-surface)',
                  outline: 'none', resize: 'vertical', lineHeight: 1.5, transition: 'all 0.2s'
                }}
              />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '1.5rem', borderTop: '1px solid rgba(0,0,0,0.05)' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: maintenanceMode ? '#e11d48' : '#94a3b8' }}>
              {maintenanceMode ? '🔴 System Locked' : '🟢 System Online'}
            </span>
            <button
              onClick={() => setMaintenanceMode(!maintenanceMode)}
              style={{
                width: '64px', height: '34px', borderRadius: '17px', border: 'none', cursor: 'pointer',
                background: maintenanceMode ? 'linear-gradient(135deg, #e11d48, #f43f5e)' : 'rgba(148, 163, 184, 0.2)',
                position: 'relative', transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)', flexShrink: 0,
                boxShadow: maintenanceMode ? '0 4px 15px rgba(225, 29, 72, 0.3)' : 'none'
              }}
            >
              <div style={{
                position: 'absolute', top: '4px', left: maintenanceMode ? '34px' : '4px',
                width: '26px', height: '26px', borderRadius: '50%', background: 'white',
                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)', boxShadow: '0 2px 5px rgba(0,0,0,0.2)'
              }} />
            </button>
          </div>
        </div>
      </div>

      {/* Form Configuration Area */}
      <div style={{ background: '#ffffff', borderRadius: '1.5rem', padding: '2.5rem', boxShadow: '0 10px 40px rgba(0,0,0,0.03)' }}>
        <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--on-surface)', marginBottom: '1.5rem' }}>Communication & Billing Settings</h3>
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>Support Contact Number</label>
            <div style={{ position: 'relative' }}>
              <Phone size={18} style={{ position: 'absolute', left: '1.25rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                value={waPhone}
                onChange={e => setWaPhone(e.target.value)}
                placeholder="+91 9876543210"
                style={{
                  width: '100%', padding: '1rem 1.25rem 1rem 3rem', borderRadius: '1rem', border: 'none',
                  background: 'var(--surface-container-lowest)', fontSize: '1rem', fontWeight: 600,
                  color: 'var(--on-surface)', outline: 'none', transition: 'all 0.2s', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)'
                }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>Admin UPI ID (for Subscription Payments)</label>
            <div style={{ position: 'relative' }}>
              <CreditCard size={18} style={{ position: 'absolute', left: '1.25rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                value={adminUpi}
                onChange={e => setAdminUpi(e.target.value)}
                placeholder="smilesync@upi"
                style={{
                  width: '100%', padding: '1rem 1.25rem 1rem 3rem', borderRadius: '1rem', border: 'none',
                  background: 'var(--surface-container-lowest)', fontSize: '1rem', fontWeight: 600,
                  color: 'var(--on-surface)', outline: 'none', transition: 'all 0.2s', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)'
                }}
              />
            </div>
          </div>
          
          <div style={{ gridColumn: '1 / -1' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>Renewal Template Message</label>
            <textarea
              value={waMessage}
              onChange={e => setWaMessage(e.target.value)}
              rows={2}
              placeholder="Hi, I would like to renew my SmileSync subscription."
              style={{
                width: '100%', padding: '1rem 1.25rem', borderRadius: '1rem', border: 'none',
                background: 'var(--surface-container-lowest)', fontSize: '0.95rem', fontWeight: 500,
                color: 'var(--on-surface)', outline: 'none', transition: 'all 0.2s',
                minHeight: '48px', resize: 'vertical', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)', lineHeight: 1.5
              }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '2.5rem', paddingTop: '2rem', borderTop: '1px solid rgba(0,0,0,0.05)' }}>
          <div>
            {settingsMsg && (
              <div style={{
                color: settingsMsg.type === 'success' ? '#059669' : '#dc2626', background: settingsMsg.type === 'success' ? '#d1fae5' : '#fee2e2',
                padding: '0.5rem 1rem', borderRadius: '2rem', fontSize: '0.85rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.5rem', animation: 'fadeIn 0.3s ease'
              }}>
                {settingsMsg.type === 'success' ? <CheckCircle size={16} /> : <AlertTriangle size={16} />}
                {settingsMsg.text}
              </div>
            )}
          </div>
          <button
            onClick={handleSavePlatformSettings}
            disabled={settingsSaving}
            style={{ 
              padding: '1rem 2.5rem', borderRadius: '2rem', border: 'none', background: '#10b981', color: 'white',
              fontSize: '0.95rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem',
              boxShadow: '0 8px 20px rgba(16, 185, 129, 0.3)', transition: 'all 0.2s'
            }}
          >
            {settingsSaving ? <><Loader2 size={18} className="animate-spin" /> Syncing...</> : <><CheckCircle size={18} /> Update Settings</>}
          </button>
        </div>
      </div>

      {/* Orphaned Clinics & Data Recovery Section */}
      <AdminRecoverySection />
    </div>
  );
}
