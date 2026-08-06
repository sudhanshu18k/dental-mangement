'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Calendar, Users, Activity, Sparkles, ShieldCheck } from 'lucide-react';

export default function SplashScreen({ onFinish }: { onFinish?: () => void }) {
  const pathname = usePathname();
  const [isVisible, setIsVisible] = useState(false);
  const [isFading, setIsFading] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // Bypass splash screen completely on public online booking routes (/book/*)
    if (pathname?.startsWith('/book') || (typeof window !== 'undefined' && window.location.pathname.startsWith('/book'))) {
      return;
    }

    // Show splash screen only once per browser session for admin app
    const hasShown = sessionStorage.getItem('smilesync_splash_shown');
    if (hasShown) {
      return;
    }

    sessionStorage.setItem('smilesync_splash_shown', 'true');
    setIsVisible(true);

    const startTime = Date.now();
    const duration = 2200;

    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, Math.floor((elapsed / duration) * 100));
      setProgress(pct);

      if (pct >= 100) {
        clearInterval(interval);
        setTimeout(() => {
          setIsFading(true);
          setTimeout(() => {
            setIsVisible(false);
            if (onFinish) onFinish();
          }, 650);
        }, 250);
      }
    }, 16);

    return () => clearInterval(interval);
  }, [onFinish]);

  if (!isVisible) return null;

  return (
    <div
      className={`smilesync-hero-splash ${isFading ? 'splash-exit' : ''}`}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 999999,
        background: 'linear-gradient(180deg, #777BE8 0%, #B9BAF5 45%, #E5E5FB 80%, #FFFFFF 100%)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {/* Google Fonts */}
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@1,400;1,600&family=DM+Serif+Display:ital@0;1&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
      />

      {/* Atmospheric Soft Gradient Overlay */}
      <div className="bg-gradient-overlay" />

      {/* OVERSIZED EDITORIAL TEXT BEHIND PRODUCT */}
      <div className="bg-editorial-text" aria-hidden="true">
        smilesync
      </div>

      {/* Main Full-Viewport Stage */}
      <div className="splash-stage">
        {/* Top Floating Pill Badge */}
        <div className="splash-top-badge">
          <Sparkles size={16} className="badge-icon" />
          <span>SmileSync OS • Dental Management</span>
        </div>

        {/* Central Fanned UI Scene */}
        <div className="splash-product-composition">
          {/* Left Fanned Card */}
          <div className="fan-card card-left">
            <div className="card-icon-box indigo">
              <Users size={22} />
            </div>
            <div className="card-info">
              <span className="card-title">Patient Queue</span>
              <span className="card-sub">24 Today • 98% On Time</span>
            </div>
            <span className="card-status-dot green" />
          </div>

          {/* Center Phone Device Container with Glow */}
          <div className="center-phone-wrapper">
            <div className="phone-glow" />
            <div className="phone-frame">
              <div className="phone-notch" />
              <div className="phone-screen-content">
                <div className="phone-app-header">
                  <Image
                    src="/icons/ss-logo.png"
                    alt="SmileSync Logo"
                    width={52}
                    height={52}
                    className="phone-logo"
                    style={{ borderRadius: '12px' }}
                  />
                  <div>
                    <div className="phone-app-name">SmileSync</div>
                    <div className="phone-app-subtitle">Clinical Edition</div>
                  </div>
                </div>

                <div className="phone-widget">
                  <div className="widget-header">
                    <Activity size={16} style={{ color: '#777BE8' }} />
                    <span>Live Clinic Pulse</span>
                  </div>
                  <div className="widget-metric">$12,850</div>
                  <div className="widget-sub">Daily Revenue • +18.4%</div>
                </div>

                <div className="phone-mini-list">
                  <div className="mini-item">
                    <span className="dot" /> Dr. Sarah — Root Canal
                  </div>
                  <div className="mini-item">
                    <span className="dot yellow" /> Consultation — Room 3
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Fanned Card */}
          <div className="fan-card card-right">
            <div className="card-icon-box periwinkle">
              <Calendar size={22} />
            </div>
            <div className="card-info">
              <span className="card-title">Appointments</span>
              <span className="card-sub">12 Confirmed Slots</span>
            </div>
            <div className="badge-yellow">Active</div>
          </div>
        </div>

        {/* Loading Progress Bar */}
        <div className="splash-progress-block">
          <div className="progress-track">
            <div className="progress-bar-fill" style={{ width: `${progress}%` }} />
          </div>
          <div className="progress-labels">
            <span>Initializing workspace environment</span>
            <span className="pct">{progress}%</span>
          </div>
        </div>
      </div>

      {/* Bottom Metadata */}
      <div className="splash-bottom-meta">
        <div className="meta-left">
          <ShieldCheck size={16} />
          <span>Encrypted HIPAA Compliant Workspace</span>
        </div>
        <div className="meta-right">POWERED BY AEONS LAB</div>
      </div>
    </div>
  );
}
