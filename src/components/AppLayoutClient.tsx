'use client';

import { useState, useEffect } from 'react';
import Sidebar from './Sidebar';
import NotificationBell from './NotificationBell';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useStore } from '@/store';
import { AlertTriangle, Lock, Clock, MessageCircle, Wrench, Menu, CreditCard } from 'lucide-react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { isSuperAdminEmail } from '@/lib/admin';
import { SignOutButton, useUser } from '@clerk/nextjs';

// Strip everything except digits from a phone string
function normalizePhone(raw: string): string {
  return raw.replace(/[^0-9]/g, '');
}

export default function AppLayoutClient({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, isLoaded: clerkLoaded } = useUser();
  const { activeClinic, isReadOnly, subscriptionDaysLeft, userData } = useStore();
  const isOnboarding = pathname === '/onboarding';
  const isSuperAdmin = userData?.isSuperAdmin || isSuperAdminEmail(userData?.email) || isSuperAdminEmail(user?.primaryEmailAddress?.emailAddress);

  const [waPhone, setWaPhone] = useState<string | null>(null);
  const [waMessage, setWaMessage] = useState('Hi, I would like to renew my SmileSync subscription.');
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'platformSettings', 'global'), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data.waPhone) {
          const normalized = normalizePhone(data.waPhone);
          if (normalized.length >= 10) {
            setWaPhone(normalized);
          }
        }
        if (data.waMessage) {
          setWaMessage(data.waMessage);
        }
        setMaintenanceMode(!!data.maintenanceMode);
        if (data.maintenanceMessage) setMaintenanceMessage(data.maintenanceMessage);
      }
    });
    return () => unsub();
  }, []);

  // Force update user document in Firestore to isSuperAdmin: true if email matches
  useEffect(() => {
    if (userData && userData.id && !userData.isSuperAdmin && isSuperAdminEmail(userData.email)) {
      import('firebase/firestore').then(({ updateDoc, doc }) => {
        updateDoc(doc(db, 'users', userData.id), { isSuperAdmin: true })
          .catch(err => console.error('Failed to update super admin status:', err));
      });
    }
  }, [userData]);

  if (isOnboarding) {
    return <div className="w-full min-h-screen bg-slate-50">{children}</div>;
  }

  // Maintenance mode — block all non-super-admin users
  // We wait for Clerk to load so we don't accidentally block an admin during the initial handshake
  if (maintenanceMode && clerkLoaded && !isSuperAdmin) {
    return (
      <div className="maintenance-wrapper">
        {/* Ambient Background Elements */}
        <div className="maintenance-blob maintenance-blob-1" />
        <div className="maintenance-blob maintenance-blob-2" />
        <div className="maintenance-blob maintenance-blob-3" />
        
        <div className="maintenance-card glass-panel animate-slide-up">
          <div className="maintenance-icon-ring">
            <div className="maintenance-icon-inner">
              <Wrench size={38} className="maintenance-wrench" />
            </div>
          </div>

          <h1 className="maintenance-title">System Maintenance</h1>
          <p className="maintenance-message">
            {maintenanceMessage || "We're currently polishing the experience. We'll be back online in a moment."}
          </p>

          <div className="maintenance-progress-container">
            <div className="maintenance-progress-track">
              <div className="maintenance-progress-fill" />
            </div>
            <div className="maintenance-progress-label">Optimization in progress...</div>
          </div>

          <div className="maintenance-actions">
            {waPhone && (
              <a
                href={`https://wa.me/${waPhone}?text=${encodeURIComponent('Hi, I need assistance during maintenance.')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="maintenance-btn maintenance-btn-primary"
              >
                <MessageCircle size={18} />
                <span>Contact Support</span>
              </a>
            )}
            <SignOutButton>
              <button className="maintenance-btn maintenance-btn-secondary">
                <span>Sign Out</span>
              </button>
            </SignOutButton>
          </div>
        </div>

        <div className="maintenance-footer">
          SmileSync Premium Infrastructure
        </div>

        <style jsx>{`
          .maintenance-wrapper {
            width: 100%;
            min-height: 100vh;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            padding: 2rem;
            background: #020617;
            position: relative;
            overflow: hidden;
            font-family: 'Inter', sans-serif;
          }

          .maintenance-blob {
            position: absolute;
            border-radius: 50%;
            filter: blur(80px);
            opacity: 0.15;
            z-index: 0;
            pointer-events: none;
          }

          .maintenance-blob-1 {
            width: 500px;
            height: 500px;
            background: radial-gradient(circle, #38bdf8 0%, transparent 70%);
            top: -100px;
            right: -50px;
            animation: move 20s infinite alternate ease-in-out;
          }

          .maintenance-blob-2 {
            width: 400px;
            height: 400px;
            background: radial-gradient(circle, #818cf8 0%, transparent 70%);
            bottom: -50px;
            left: -50px;
            animation: move 25s infinite alternate-reverse ease-in-out;
          }

          .maintenance-blob-3 {
            width: 300px;
            height: 300px;
            background: radial-gradient(circle, #f472b6 0%, transparent 70%);
            top: 20%;
            left: 10%;
            animation: move 30s infinite alternate ease-in-out;
          }

          .maintenance-card {
            max-width: 480px;
            width: 100%;
            background: rgba(15, 23, 42, 0.6);
            backdrop-filter: blur(40px);
            -webkit-backdrop-filter: blur(40px);
            border-radius: 2.5rem;
            padding: 4rem 3rem;
            text-align: center;
            border: 1px solid rgba(255, 255, 255, 0.08);
            box-shadow: 0 40px 100px rgba(0, 0, 0, 0.6);
            z-index: 1;
            position: relative;
          }

          .maintenance-icon-ring {
            width: 96px;
            height: 96px;
            margin: 0 auto 2.5rem;
            border-radius: 50%;
            background: linear-gradient(135deg, rgba(56, 189, 248, 0.1), rgba(129, 140, 248, 0.1));
            border: 1px solid rgba(56, 189, 248, 0.2);
            display: flex;
            align-items: center;
            justify-content: center;
            position: relative;
          }

          .maintenance-icon-ring::after {
            content: '';
            position: absolute;
            inset: -8px;
            border-radius: 50%;
            border: 1px dashed rgba(56, 189, 248, 0.2);
            animation: spin 20s linear infinite;
          }

          .maintenance-icon-inner {
            width: 64px;
            height: 64px;
            border-radius: 50%;
            background: linear-gradient(135deg, #38bdf8, #818cf8);
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 0 30px rgba(56, 189, 248, 0.3);
          }

          .maintenance-wrench {
            color: white;
            animation: rock 3s ease-in-out infinite;
          }

          .maintenance-title {
            font-family: 'Manrope', sans-serif;
            font-size: 2rem;
            font-weight: 800;
            color: #f8fafc;
            margin-bottom: 1rem;
            letter-spacing: -0.03em;
            background: linear-gradient(to bottom, #ffffff, #94a3b8);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
          }

          .maintenance-message {
            font-size: 1.05rem;
            color: #94a3b8;
            line-height: 1.6;
            margin-bottom: 3rem;
            font-weight: 500;
          }

          .maintenance-progress-container {
            margin-bottom: 3rem;
          }

          .maintenance-progress-track {
            width: 100%;
            height: 6px;
            background: rgba(255, 255, 255, 0.05);
            border-radius: 10px;
            overflow: hidden;
            margin-bottom: 0.75rem;
          }

          .maintenance-progress-fill {
            width: 60%;
            height: 100%;
            background: linear-gradient(90deg, #38bdf8, #818cf8, #f472b6);
            background-size: 200% 100%;
            border-radius: 10px;
            animation: progress-slide 3s infinite ease-in-out, gradient-shift 3s infinite linear;
          }

          .maintenance-progress-label {
            font-size: 0.75rem;
            text-transform: uppercase;
            letter-spacing: 0.1em;
            color: #64748b;
            font-weight: 700;
          }

          .maintenance-actions {
            display: flex;
            flex-direction: column;
            gap: 1rem;
          }

          .maintenance-btn {
            padding: 1rem 1.5rem;
            border-radius: 1.25rem;
            font-weight: 700;
            font-size: 0.95rem;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 0.75rem;
            transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            text-decoration: none;
            cursor: pointer;
          }

          .maintenance-btn-primary {
            background: #ffffff;
            color: #020617;
            border: none;
            box-shadow: 0 10px 25px rgba(255, 255, 255, 0.1);
          }

          .maintenance-btn-primary:hover {
            transform: translateY(-2px);
            background: #f1f5f9;
            box-shadow: 0 15px 30px rgba(255, 255, 255, 0.15);
          }

          .maintenance-btn-secondary {
            background: rgba(255, 255, 255, 0.03);
            color: #94a3b8;
            border: 1px solid rgba(255, 255, 255, 0.08);
          }

          .maintenance-btn-secondary:hover {
            background: rgba(255, 255, 255, 0.08);
            color: #f1f5f9;
            border-color: rgba(255, 255, 255, 0.15);
          }

          .maintenance-footer {
            margin-top: 3rem;
            font-size: 0.75rem;
            color: #475569;
            font-weight: 600;
            letter-spacing: 0.05em;
            text-transform: uppercase;
            z-index: 1;
          }

          @keyframes move {
            0% { transform: translate(0, 0) scale(1); }
            50% { transform: translate(30px, 30px) scale(1.1); }
            100% { transform: translate(-20px, 10px) scale(0.9); }
          }

          @keyframes rock {
            0%, 100% { transform: rotate(0deg); }
            25% { transform: rotate(15deg); }
            75% { transform: rotate(-15deg); }
          }

          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }

          @keyframes progress-slide {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(200%); }
          }

          @keyframes gradient-shift {
            0% { background-position: 0% 50%; }
            100% { background-position: 200% 50%; }
          }

          .animate-slide-up {
            animation: slideUp 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          }

          @keyframes slideUp {
            from { opacity: 0; transform: translateY(30px); }
            to { opacity: 1; transform: translateY(0); }
          }
        `}</style>
      </div>
    );
  }


  // Handle completely locked out users
  if (userData?.isLocked) {
    return (
      <div className="w-full min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-lg p-8 text-center border border-red-100">
          <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6">
            <Lock size={36} className="text-red-500" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800 mb-3">Account Disabled</h1>
          <p className="text-slate-600 mb-8 leading-relaxed">
            Your account has been locked by the administrator. You currently do not have access to the application.
          </p>
          
          <div className="flex flex-col gap-3">
            {waPhone && (
              <a 
                href={`https://wa.me/${waPhone}?text=${encodeURIComponent('Hi, I need help with my locked SmileSync account.')}`} 
                target="_blank" 
                rel="noopener noreferrer"
                className="w-full py-3 px-4 bg-emerald-50 text-emerald-700 font-semibold rounded-xl flex items-center justify-center gap-2 hover:bg-emerald-100 transition-colors"
              >
                <MessageCircle size={18} /> Contact Support
              </a>
            )}
            <SignOutButton>
              <button className="w-full py-3 px-4 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors">
                Sign Out
              </button>
            </SignOutButton>
          </div>
        </div>
      </div>
    );
  }

  // Determine which banner to show
  const status = activeClinic?.subscriptionStatus;
  const showPendingBanner = status === 'pending' && !isSuperAdmin;
  const showTrialBanner = status === 'trial' && subscriptionDaysLeft !== null && subscriptionDaysLeft >= 0 && !isSuperAdmin;
  const showRenewalWarning = status === 'active' && subscriptionDaysLeft !== null && subscriptionDaysLeft >= 0 && subscriptionDaysLeft <= 3 && !isSuperAdmin;
  const showExpiredBanner = (status === 'expired' || status === 'locked' || (subscriptionDaysLeft !== null && subscriptionDaysLeft < 0)) && !isSuperAdmin && !showPendingBanner;

  // Build WhatsApp URL with the admin-configured message
  const whatsappUrl = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(waMessage)}`
    : null;

  return (
    <div className={`app-layout ${mobileMenuOpen ? 'sidebar-open' : ''}`}>
      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="mobile-sidebar-overlay" onClick={() => setMobileMenuOpen(false)}></div>
      )}
      
      <div className={`sidebar-wrapper ${mobileMenuOpen ? 'open' : ''}`}>
        <Sidebar onClose={() => setMobileMenuOpen(false)} />
      </div>

      <div className="main-area" style={{ padding: 0 }}>
        {/* Banners (Subscription, etc.) */}
        <div style={{ position: 'sticky', top: 0, zIndex: 100 }}>
          {showPendingBanner && (
            <div className="subscription-banner subscription-banner-pending">
              <div className="subscription-banner-content">
                <div className="subscription-banner-icon">
                  {activeClinic?.paymentDetailsSubmitted ? (
                    <Clock size={18} strokeWidth={2.5} />
                  ) : (
                    <CreditCard size={18} strokeWidth={2.5} />
                  )}
                </div>
                <div className="subscription-banner-text">
                  {activeClinic?.paymentDetailsSubmitted ? (
                    <><strong>Payment Verifying</strong> — Your transaction is being verified. Awaiting activation.</>
                  ) : (
                    <><strong>Payment Pending</strong> — Complete checkout under My Subscription to activate your plan.</>
                  )}
                </div>
              </div>
              <Link href="/billing?tab=subscription" className="subscription-whatsapp-btn" style={{ background: 'rgba(99, 102, 241, 0.15)', color: '#3730a3' }}>
                {activeClinic?.paymentDetailsSubmitted ? 'View Status' : 'Pay Now'}
              </Link>
            </div>
          )}

          {showTrialBanner && !showExpiredBanner && !showRenewalWarning && (
            <div className="subscription-banner subscription-banner-trial">
              <div className="subscription-banner-content">
                <div className="subscription-banner-icon">
                  <Clock size={18} strokeWidth={2.5} />
                </div>
                <div className="subscription-banner-text">
                  <strong>Free Trial</strong> — <span className="subscription-banner-days">{subscriptionDaysLeft} days</span> left.
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                <Link href="/billing?tab=subscription" className="subscription-my-sub-btn subscription-my-sub-btn-trial">
                  <CreditCard size={14} />
                  My Subscription
                </Link>
                {whatsappUrl && (
                  <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="subscription-whatsapp-btn">
                    <MessageCircle size={15} />
                    Upgrade
                  </a>
                )}
              </div>
            </div>
          )}

          {showRenewalWarning && (
            <div className="subscription-banner subscription-banner-renewal">
              <div className="subscription-banner-content">
                <div className="subscription-banner-icon">
                  <AlertTriangle size={18} strokeWidth={2.5} />
                </div>
                <div className="subscription-banner-text">
                  <strong>Expiring Soon</strong> — <span className="subscription-banner-days-urgent">{subscriptionDaysLeft} days</span> left.
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                <Link href="/billing?tab=subscription" className="subscription-my-sub-btn subscription-my-sub-btn-warning">
                  <CreditCard size={14} />
                  My Subscription
                </Link>
                {whatsappUrl && (
                  <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="subscription-whatsapp-btn subscription-whatsapp-btn-urgent">
                    <MessageCircle size={15} />
                    Renew
                  </a>
                )}
              </div>
            </div>
          )}

          {showExpiredBanner && (
            <div className="subscription-banner subscription-banner-expired">
              <div className="subscription-banner-content">
                <div className="subscription-banner-icon">
                  {status === 'locked' ? <Lock size={18} strokeWidth={2.5} /> : <AlertTriangle size={18} strokeWidth={2.5} />}
                </div>
                <div className="subscription-banner-text">
                  <strong>{status === 'locked' ? 'Account Locked' : 'Subscription Expired'}</strong> — Read-only mode.
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                <Link href="/billing?tab=subscription" className="subscription-my-sub-btn subscription-my-sub-btn-danger">
                  <CreditCard size={14} />
                  My Subscription
                </Link>
                {whatsappUrl && (
                  <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="subscription-whatsapp-btn subscription-whatsapp-btn-danger">
                    <MessageCircle size={15} />
                    Renew
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Notification Top Bar */}
          <div className="desktop-top-bar" style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '0.75rem 2.5rem',
            borderBottom: '1px solid rgba(0,0,0,0.05)',
            background: 'rgba(255,255,255,0.8)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
          }}>
            <button className="mobile-menu-btn" onClick={() => setMobileMenuOpen(true)}>
              <Menu size={24} />
            </button>
            <div style={{ marginLeft: 'auto' }}>
              <NotificationBell />
            </div>
          </div>
        </div>

        <div className={`main-content-panel ${isReadOnly ? 'read-only-mode' : ''}`} style={{ padding: '2.5rem' }}>
          {children}
        </div>
      </div>
    </div>
  );
}
