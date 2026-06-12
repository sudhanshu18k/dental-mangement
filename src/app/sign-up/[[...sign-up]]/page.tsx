/* eslint-disable react-hooks/set-state-in-effect */
'use client';

import { SignUp } from '@clerk/nextjs';
import { useEffect, useState } from 'react';

export default function SignUpPage() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div className="signin-page">
      {/* Animated background orbs */}
      <div className="signin-bg-orbs">
        <div className="signin-orb signin-orb-1" />
        <div className="signin-orb signin-orb-2" />
        <div className="signin-orb signin-orb-3" />
        <div className="signin-orb signin-orb-4" />
      </div>

      {/* Grid pattern overlay */}
      <div className="signin-grid-pattern" />

      {/* Main content */}
      <div className={`signin-content ${mounted ? 'signin-content-visible' : ''}`}>
        {/* Left side - Branding */}
        <div className="signin-branding">
          <div className="signin-branding-inner">
            {/* Floating dental icons */}
            <div className="signin-floating-icons">
              <span className="signin-float-icon" style={{ top: '10%', left: '10%', animationDelay: '0s' }}>🦷</span>
              <span className="signin-float-icon" style={{ top: '25%', right: '15%', animationDelay: '1.5s' }}>✨</span>
              <span className="signin-float-icon" style={{ bottom: '30%', left: '8%', animationDelay: '3s' }}>💎</span>
              <span className="signin-float-icon" style={{ bottom: '15%', right: '10%', animationDelay: '0.8s' }}>🏥</span>
              <span className="signin-float-icon" style={{ top: '50%', left: '50%', animationDelay: '2s' }}>😊</span>
            </div>

            {/* Logo */}
            <div className="signin-logo-wrapper">
              <div className="signin-logo-glow" />
              <div className="signin-logo">
                <span>S</span>
              </div>
            </div>

            {/* Brand Text */}
            <h1 className="signin-brand-title">SmileSync</h1>
            <p className="signin-brand-edition">Owner Edition</p>

            {/* Tagline */}
            <div className="signin-tagline">
              <div className="signin-tagline-line" />
              <p>Premium Dental Practice Management</p>
              <div className="signin-tagline-line" />
            </div>

            {/* Feature pills */}
            <div className="signin-features">
              <div className="signin-feature-pill">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                <span>Smart Scheduling</span>
              </div>
              <div className="signin-feature-pill">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                <span>Patient Records</span>
              </div>
              <div className="signin-feature-pill">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                <span>Treatment Plans</span>
              </div>
              <div className="signin-feature-pill">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                <span>Billing & Analytics</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right side - Sign Up Form */}
        <div className="signin-form-side">
          <div className="signin-form-container">
            <div className="signin-form-header">
              {/* Mobile logo (hidden on desktop) */}
              <div className="signin-mobile-logo">
                <div className="signin-logo signin-logo-sm">
                  <span>S</span>
                </div>
                <h2 className="signin-mobile-title">SmileSync</h2>
              </div>
              <h2 className="signin-welcome-title">Create Account</h2>
              <p className="signin-welcome-sub">Get started with your dental practice</p>
            </div>

            <div className="signin-clerk-wrapper">
              <SignUp
                forceRedirectUrl="/dashboard"
                signInUrl="/sign-in"
                appearance={{
                  baseTheme: undefined,
                  elements: {
                    rootBox: {
                      width: '100%',
                    },
                    cardBox: {
                      width: '100%',
                      boxShadow: 'none',
                    },
                    card: {
                      background: 'transparent',
                      boxShadow: 'none',
                      border: 'none',
                      padding: '0',
                      width: '100%',
                    },
                    header: {
                      display: 'none',
                    },
                    headerTitle: {
                      display: 'none',
                    },
                    headerSubtitle: {
                      display: 'none',
                    },
                    socialButtonsBlockButton: {
                      fontFamily: "'Inter', sans-serif",
                      borderRadius: '14px',
                      border: '1.5px solid rgba(0, 97, 163, 0.12)',
                      background: 'rgba(255, 255, 255, 0.8)',
                      backdropFilter: 'blur(10px)',
                      padding: '0.85rem 1.25rem',
                      fontSize: '0.95rem',
                      fontWeight: '600',
                      color: '#1e293b',
                      transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
                    },
                    socialButtonsBlockButtonText: {
                      fontFamily: "'Inter', sans-serif",
                      fontWeight: '600',
                    },
                    dividerLine: {
                      background: 'rgba(0, 97, 163, 0.1)',
                    },
                    dividerText: {
                      color: '#94a3b8',
                      fontFamily: "'Inter', sans-serif",
                      fontSize: '0.85rem',
                    },
                    formFieldLabel: {
                      fontFamily: "'Inter', sans-serif",
                      fontWeight: '700',
                      color: '#334155',
                      fontSize: '0.88rem',
                      marginBottom: '0.35rem',
                    },
                    formFieldInput: {
                      fontFamily: "'Inter', sans-serif",
                      borderRadius: '14px',
                      border: '1.5px solid rgba(0, 97, 163, 0.12)',
                      background: 'rgba(255, 255, 255, 0.8)',
                      backdropFilter: 'blur(8px)',
                      padding: '0.9rem 1.15rem',
                      fontSize: '0.95rem',
                      color: '#1e293b',
                      transition: 'all 0.3s ease',
                    },
                    formButtonPrimary: {
                      background: 'linear-gradient(135deg, var(--primary, #0061a3), var(--primary-container, #4da8ff))',
                      borderRadius: '14px',
                      fontFamily: "'Inter', sans-serif",
                      fontWeight: '700',
                      fontSize: '1rem',
                      padding: '0.9rem',
                      boxShadow: '0 8px 24px rgba(0, 97, 163, 0.3)',
                      transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
                      textTransform: 'none' as const,
                      letterSpacing: '0.01em',
                    },
                    footerAction: {
                      fontFamily: "'Inter', sans-serif",
                    },
                    footerActionLink: {
                      color: 'var(--primary, #0061a3)',
                      fontFamily: "'Inter', sans-serif",
                      fontWeight: '600',
                    },
                    formFieldInputShowPasswordButton: {
                      color: '#64748b',
                    },
                    identityPreview: {
                      borderRadius: '14px',
                      border: '1.5px solid rgba(0, 97, 163, 0.1)',
                      background: 'rgba(0, 97, 163, 0.04)',
                    },
                    identityPreviewEditButton: {
                      color: 'var(--primary, #0061a3)',
                    },
                    formResendCodeLink: {
                      color: 'var(--primary, #0061a3)',
                    },
                    otpCodeFieldInput: {
                      borderRadius: '12px',
                      border: '1.5px solid rgba(0, 97, 163, 0.15)',
                      fontFamily: "'Manrope', sans-serif",
                      fontWeight: '700',
                    },
                    alert: {
                      borderRadius: '12px',
                    },
                    footer: {
                      background: 'transparent',
                      borderTop: 'none',
                      '& + div': {
                        background: 'transparent',
                      },
                    },
                  },
                  layout: {
                    socialButtonsPlacement: 'top',
                    socialButtonsVariant: 'blockButton',
                    showOptionalFields: false,
                    logoPlacement: 'none',
                  },
                }}
              />
            </div>

            {/* Bottom trust badge */}
            <div className="signin-trust-badge">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
              <span>Secured with enterprise-grade encryption</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
