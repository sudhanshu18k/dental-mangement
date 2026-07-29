'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { 
  Clock, 
  Check, 
  ShieldCheck, 
  MessageSquare, 
  Mail, 
  Sparkles, 
  Copy, 
  CheckCircle2, 
  Hourglass, 
  Rocket, 
  PhoneCall,
  Zap,
  ArrowRight,
  CreditCard,
  Tag,
  CheckCircle,
  HelpCircle
} from 'lucide-react';

interface PaymentVerificationViewProps {
  clinic?: any;
  assignedPlan?: any;
  onOpenSupport?: () => void;
}

function AnimatedAmount({ amount }: { amount: number }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const end = amount || 299;
    const duration = 800;
    let animationFrameId: number;
    const startTime = performance.now();

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(easeProgress * end));

      if (progress < 1) {
        animationFrameId = requestAnimationFrame(animate);
      } else {
        setCount(end);
      }
    };

    animationFrameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrameId);
  }, [amount]);

  return <>₹{count.toLocaleString('en-IN')}</>;
}

export default function PaymentVerificationView({ clinic, assignedPlan, onOpenSupport }: PaymentVerificationViewProps) {
  const [copied, setCopied] = useState(false);

  const rawPlanName = clinic?.subscriptionPlan?.replace(/\s*\(Pending Payment\)$/i, '') || assignedPlan?.name || 'PRO Monthly';
  const planDisplay = rawPlanName.includes('PRO') || rawPlanName.includes('Pro') ? rawPlanName : `${rawPlanName} (PRO)`;
  const amount = clinic?.submittedPaymentAmount || assignedPlan?.monthlyPrice || 299;
  const paymentMethod = (clinic?.submittedPaymentMethod || 'UPI').toUpperCase();
  const refNumber = clinic?.submittedUpiRef || '4234234';

  const handleCopyRef = () => {
    navigator.clipboard.writeText(refNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const whatsappMessage = encodeURIComponent(
    `Hello SmileSync Team,\nI have submitted my payment verification details for clinic "${clinic?.name || 'My Clinic'}".\nTxn Ref: ${refNumber}.\nPlease help me verify.`
  );

  return (
    <div className="verification-experience-root">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@1,400;1,600;1,700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

        /* Root Layout & Spacing Rules */
        .verification-experience-root {
          position: relative;
          min-height: 100vh;
          width: 100%;
          max-width: 1400px;
          margin: 0 auto;
          background-color: #FAFAFD;
          color: #2F3275;
          font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
          overflow: hidden;
          padding: 3.5rem 80px 6rem 80px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: flex-start;
          box-sizing: border-box;
        }

        /* Ambient Radial Glows & Floating Circles */
        .glow-top-left {
          position: absolute;
          top: -120px;
          left: -120px;
          width: 650px;
          height: 650px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(236, 235, 255, 0.9) 0%, rgba(93, 90, 207, 0.15) 50%, transparent 75%);
          filter: blur(120px);
          pointer-events: none;
          z-index: 1;
          animation: floatGlow 12s ease-in-out infinite alternate;
        }

        .glow-bottom-right {
          position: absolute;
          bottom: -160px;
          right: -120px;
          width: 700px;
          height: 700px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(125, 123, 234, 0.18) 0%, rgba(93, 90, 207, 0.08) 55%, transparent 75%);
          filter: blur(130px);
          pointer-events: none;
          z-index: 1;
          animation: floatGlow 15s ease-in-out infinite alternate-reverse;
        }

        .float-circle-1 {
          position: absolute;
          top: 10%;
          right: 8%;
          width: 340px;
          height: 340px;
          border-radius: 50%;
          background: #ECEBFF;
          opacity: 0.8;
          filter: blur(110px);
          pointer-events: none;
          z-index: 1;
          animation: floatSlow 10s ease-in-out infinite;
        }

        .float-circle-2 {
          position: absolute;
          bottom: 15%;
          left: 6%;
          width: 300px;
          height: 300px;
          border-radius: 50%;
          background: #5D5ACF;
          opacity: 0.06;
          filter: blur(90px);
          pointer-events: none;
          z-index: 1;
          animation: floatSlow 12s ease-in-out infinite reverse;
        }

        @keyframes floatSlow {
          0%, 100% { transform: translateY(-22px) scale(1); }
          50% { transform: translateY(22px) scale(1.05); }
        }

        @keyframes floatGlow {
          0% { opacity: 0.6; transform: scale(0.95); }
          100% { opacity: 1; transform: scale(1.08); }
        }

        /* Decorative Oversized Italic Typography */
        .bg-decorative-text {
          position: absolute;
          top: 110px;
          left: 50%;
          transform: translateX(-50%);
          font-family: 'Cormorant Garamond', Georgia, serif;
          font-style: italic;
          font-size: clamp(80px, 16vw, 220px);
          font-weight: 700;
          color: #5D5ACF;
          opacity: 0.035;
          letter-spacing: 8px;
          white-space: nowrap;
          user-select: none;
          pointer-events: none;
          z-index: 1;
          line-height: 1;
        }

        /* Main Container Content */
        .verification-content-wrapper {
          position: relative;
          z-index: 10;
          width: 100%;
          max-width: 860px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 2.75rem;
        }

        /* Hero Section */
        .hero-section {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          gap: 1.35rem;
        }

        /* Modern 3D Hero Animated Clock Badge */
        .hero-badge-container {
          position: relative;
          width: 96px;
          height: 96px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .hero-badge-outer-glow {
          position: absolute;
          inset: -6px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(244, 216, 90, 0.4) 0%, rgba(93, 90, 207, 0.25) 50%, transparent 75%);
          filter: blur(14px);
          animation: outerHaloPulse 3s ease-in-out infinite;
        }

        .hero-badge-glass-ring {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.9);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border: 1px solid rgba(232, 232, 242, 0.9);
          box-shadow: 0 12px 30px rgba(93, 90, 207, 0.15);
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .hero-badge-inner-core {
          width: 58px;
          height: 58px;
          border-radius: 50%;
          background: linear-gradient(135deg, #F4D85A 0%, #EAB308 100%);
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 8px 22px rgba(234, 179, 8, 0.4);
          color: #78350F;
        }

        .hero-clock-icon {
          animation: rotateClockHand 12s linear infinite;
        }

        @keyframes outerHaloPulse {
          0%, 100% { transform: scale(1); opacity: 0.7; }
          50% { transform: scale(1.15); opacity: 1; }
        }

        @keyframes rotateClockHand {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        .hero-heading {
          font-family: 'Plus Jakarta Sans', sans-serif;
          font-weight: 700;
          font-size: clamp(38px, 5.5vw, 60px);
          line-height: 1.15;
          color: #2F3275;
          margin: 0;
          letter-spacing: -0.02em;
        }

        .hero-subtitle {
          font-size: 18px;
          font-weight: 400;
          line-height: 1.65;
          color: #8E8FB2;
          max-width: 620px;
          margin: 0;
        }

        /* Animated Status Timeline Bar */
        .status-timeline-container {
          width: 100%;
          max-width: 720px;
          background: rgba(255, 255, 255, 0.9);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border: 1px solid #E8E8F2;
          border-radius: 9999px;
          padding: 1.1rem 2.25rem;
          box-shadow: 0 14px 40px rgba(34, 45, 120, 0.04);
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .timeline-step {
          display: flex;
          align-items: center;
          gap: 0.65rem;
          font-size: 15px;
          font-weight: 600;
        }

        .step-icon-completed {
          width: 26px;
          height: 26px;
          border-radius: 50%;
          background: #5D5ACF;
          color: #FFFFFF;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 12px rgba(93, 90, 207, 0.3);
        }

        .step-icon-active {
          position: relative;
          width: 26px;
          height: 26px;
          border-radius: 50%;
          background: linear-gradient(135deg, #5D5ACF 0%, #7D7BEA 100%);
          display: flex;
          align-items: center;
          justify-content: center;
          animation: pulseActiveStep 2.2s infinite;
        }

        .step-icon-active-inner {
          width: 10px;
          height: 10px;
          border-radius: 50%;
          background: #FFFFFF;
        }

        .step-icon-upcoming {
          width: 24px;
          height: 24px;
          border-radius: 50%;
          border: 2px solid #DADAF2;
          background: transparent;
        }

        .step-text-completed { color: #5D5ACF; }
        .step-text-active { color: #2F3275; font-weight: 700; }
        .step-text-upcoming { color: #8E8FB2; }

        .timeline-connector {
          flex: 1;
          height: 3px;
          background: #E8E8F2;
          margin: 0 1rem;
          border-radius: 2px;
          position: relative;
          overflow: hidden;
        }

        .timeline-connector-shimmer {
          position: absolute;
          inset: 0;
          background: linear-gradient(90deg, #E8E8F2 0%, #5D5ACF 50%, #7D7BEA 75%, #E8E8F2 100%);
          background-size: 200% 100%;
          animation: shimmerLine 2.5s infinite linear;
        }

        @keyframes pulseActiveStep {
          0%, 100% { box-shadow: 0 0 0 0 rgba(93, 90, 207, 0.4); }
          50% { box-shadow: 0 0 0 10px rgba(93, 90, 207, 0); }
        }

        @keyframes shimmerLine {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }

        /* ════════════════════════════════════════════════
           MAIN PAYMENT DETAILS CARD (SOFT INDIGO AURA & LIGHT SWEEP)
           ════════════════════════════════════════════════ */
        .main-floating-card {
          position: relative;
          width: 100%;
          background: radial-gradient(circle at top left, rgba(93, 90, 207, 0.07) 0%, rgba(255, 255, 255, 0.98) 60%);
          backdrop-filter: blur(25px);
          -webkit-backdrop-filter: blur(25px);
          border-radius: 28px;
          border: 1px solid rgba(232, 232, 242, 0.9);
          box-shadow: 0 30px 90px rgba(93, 90, 207, 0.12), 0 10px 30px rgba(34, 45, 120, 0.04);
          padding: 2.75rem 2.5rem;
          transition: all 400ms cubic-bezier(0.16, 1, 0.3, 1);
          overflow: hidden;
          cursor: pointer;
        }

        /* Top Border Accent Glow */
        .main-floating-card::after {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 3px;
          background: linear-gradient(90deg, #5D5ACF 0%, #7D7BEA 50%, #F4D85A 100%);
        }

        /* Light Sweep Hover Animation */
        .main-floating-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: -150%;
          width: 100%;
          height: 100%;
          background: linear-gradient(105deg, transparent 30%, rgba(255, 255, 255, 0.85) 50%, transparent 70%);
          transform: skewX(-20deg);
          transition: left 850ms ease;
          pointer-events: none;
          z-index: 5;
        }

        .main-floating-card:hover::before {
          left: 150%;
        }

        .main-floating-card:hover {
          box-shadow: 0 42px 110px rgba(93, 90, 207, 0.18), 0 16px 40px rgba(34, 45, 120, 0.08);
          border-color: #5D5ACF;
        }

        /* Card Header & Status Badge */
        .card-header-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 2rem;
          padding-bottom: 1.35rem;
          border-bottom: 1px solid #E8E8F2;
        }

        .card-header-title-group {
          display: flex;
          align-items: center;
          gap: 0.9rem;
        }

        .card-header-icon-box {
          width: 52px;
          height: 52px;
          border-radius: 18px;
          background: linear-gradient(135deg, rgba(93, 90, 207, 0.12) 0%, rgba(125, 123, 234, 0.06) 100%);
          color: #5D5ACF;
          border: 1px solid rgba(93, 90, 207, 0.2);
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 6px 18px rgba(93, 90, 207, 0.12);
        }

        .card-header-title {
          font-size: 24px;
          font-weight: 700;
          color: #2F3275;
          margin: 0;
        }

        .card-header-subtitle {
          font-size: 15px;
          color: #8E8FB2;
          margin-top: 0.15rem;
        }

        /* Status Badge Pill */
        .status-badge-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.55rem;
          background: linear-gradient(135deg, rgba(254, 243, 199, 0.95) 0%, rgba(254, 215, 170, 0.7) 100%);
          color: #9B6A00;
          padding: 0.55rem 1.25rem;
          border-radius: 9999px;
          font-size: 14px;
          font-weight: 700;
          letter-spacing: 0.01em;
          border: 1px solid rgba(244, 216, 90, 0.7);
          box-shadow: 0 6px 18px rgba(217, 119, 6, 0.15);
        }

        .status-dot-animated {
          position: relative;
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #D97706;
          animation: pulseDot 2s ease-in-out infinite;
        }

        @keyframes pulseDot {
          0%, 100% { opacity: 0.4; transform: scale(1); box-shadow: 0 0 0 0 rgba(217, 119, 6, 0.4); }
          50% { opacity: 1; transform: scale(1.3); box-shadow: 0 0 0 6px rgba(217, 119, 6, 0); }
        }

        /* 2-Column Details Grid into Glass Mini-Cards */
        .payment-details-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1.25rem 1.5rem;
        }

        .detail-item-card {
          background: rgba(250, 250, 253, 0.85);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border: 1px solid #E8E8F2;
          border-radius: 20px;
          padding: 1.35rem 1.5rem;
          display: flex;
          flex-direction: column;
          gap: 0.45rem;
          transition: all 300ms ease;
        }

        .detail-item-card:hover {
          transform: translateY(-3px);
          background: #FFFFFF;
          border-color: #5D5ACF;
          box-shadow: 0 10px 24px rgba(93, 90, 207, 0.08);
        }

        .detail-label {
          font-size: 14px;
          color: #8E8FB2;
          font-weight: 500;
          display: flex;
          align-items: center;
          gap: 0.4rem;
        }

        .detail-value {
          font-size: 22px;
          font-weight: 700;
          color: #2F3275;
          display: flex;
          align-items: center;
          gap: 0.6rem;
        }

        .gradient-amount-text {
          background: linear-gradient(135deg, #5D5ACF 0%, #7D7BEA 100%);
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
          font-size: 26px;
          font-weight: 800;
        }

        .ref-code-box {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          background: #FFFFFF;
          padding: 0.25rem 0.65rem;
          border-radius: 8px;
          font-size: 1.1rem;
          border: 1px solid #E2E2F0;
          color: #2F3275;
          font-weight: 600;
        }

        .copy-ref-btn {
          background: rgba(93, 90, 207, 0.08);
          border: 1px solid rgba(93, 90, 207, 0.2);
          color: #5D5ACF;
          cursor: pointer;
          padding: 0.4rem 0.75rem;
          border-radius: 10px;
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          font-size: 13px;
          font-weight: 600;
          transition: all 0.2s ease;
        }

        .copy-ref-btn:hover {
          background: #5D5ACF;
          color: #FFFFFF;
          border-color: #5D5ACF;
          box-shadow: 0 4px 12px rgba(93, 90, 207, 0.3);
        }

        /* ════════════════════════════════════════════════
           FEATURE CARDS GRID
           ════════════════════════════════════════════════ */
        .progress-cards-grid {
          width: 100%;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 1.5rem;
        }

        .modern-feature-card {
          position: relative;
          background: #FFFFFF;
          border-radius: 28px;
          border: 1px solid #E8E8F2;
          padding: 2rem 1.6rem;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 1.5rem;
          box-shadow: 0 16px 40px rgba(34, 45, 120, 0.03);
          transition: all 400ms cubic-bezier(0.16, 1, 0.3, 1);
          overflow: hidden;
          cursor: pointer;
        }

        .modern-feature-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: -150%;
          width: 100%;
          height: 100%;
          background: linear-gradient(105deg, transparent 30%, rgba(255, 255, 255, 0.7) 50%, transparent 70%);
          transform: skewX(-20deg);
          transition: left 800ms ease;
          pointer-events: none;
          z-index: 5;
        }

        .modern-feature-card:hover::before {
          left: 150%;
        }

        .modern-feature-card:hover {
          transform: translateY(-8px) scale(1.015);
          box-shadow: 0 28px 60px rgba(93, 90, 207, 0.12);
          border-color: #5D5ACF;
        }

        .modern-feature-card.active-step-card {
          background: linear-gradient(145deg, #FFFFFF 0%, rgba(236, 235, 255, 0.4) 100%);
          border: 1.5px solid #5D5ACF;
          box-shadow: 0 20px 50px rgba(93, 90, 207, 0.14);
        }

        .card-top-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
        }

        .card-icon-badge {
          width: 52px;
          height: 52px;
          border-radius: 18px;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: transform 300ms ease;
        }

        .modern-feature-card:hover .card-icon-badge {
          transform: scale(1.1) rotate(-3deg);
        }

        .icon-badge-completed {
          background: linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(5, 150, 105, 0.08) 100%);
          color: #059669;
          border: 1px solid rgba(16, 185, 129, 0.25);
          box-shadow: 0 6px 16px rgba(16, 185, 129, 0.15);
        }

        .icon-badge-active {
          background: linear-gradient(135deg, #5D5ACF 0%, #7D7BEA 100%);
          color: #FFFFFF;
          box-shadow: 0 8px 22px rgba(93, 90, 207, 0.35);
          animation: pulseIconBadge 2.5s ease-in-out infinite;
        }

        @keyframes pulseIconBadge {
          0%, 100% { box-shadow: 0 8px 22px rgba(93, 90, 207, 0.35); }
          50% { box-shadow: 0 12px 28px rgba(93, 90, 207, 0.55); }
        }

        .icon-badge-upcoming {
          background: linear-gradient(135deg, rgba(244, 216, 90, 0.3) 0%, rgba(217, 119, 6, 0.15) 100%);
          color: #D97706;
          border: 1px solid rgba(244, 216, 90, 0.4);
          box-shadow: 0 6px 16px rgba(244, 216, 90, 0.2);
        }

        .step-number-tag {
          font-size: 13px;
          font-weight: 700;
          letter-spacing: 0.05em;
          padding: 0.35rem 0.85rem;
          border-radius: 9999px;
          text-transform: uppercase;
        }

        .tag-completed {
          background: rgba(16, 185, 129, 0.12);
          color: #059669;
        }

        .tag-active {
          background: rgba(93, 90, 207, 0.14);
          color: #5D5ACF;
          display: flex;
          align-items: center;
          gap: 0.4rem;
        }

        .tag-active-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #5D5ACF;
          animation: pulseDot 1.5s ease-in-out infinite;
        }

        .tag-upcoming {
          background: rgba(244, 216, 90, 0.25);
          color: #B45309;
        }

        .card-main-content {
          display: flex;
          flex-direction: column;
          gap: 0.45rem;
        }

        .card-title-text {
          font-size: 19px;
          font-weight: 700;
          color: #2F3275;
          margin: 0;
          letter-spacing: -0.01em;
        }

        .card-desc-text {
          font-size: 15px;
          color: #8E8FB2;
          margin: 0;
          line-height: 1.55;
          font-weight: 400;
        }

        .card-footer-indicator {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 13px;
          font-weight: 600;
          padding-top: 0.75rem;
          border-top: 1px solid #F0F0F8;
        }

        .indicator-completed { color: #059669; }
        .indicator-active { color: #5D5ACF; }
        .indicator-upcoming { color: #D97706; }

        /* ETA Card Section */
        .eta-card-wrapper {
          width: 100%;
          background: #FFFFFF;
          border: 1px solid #E8E8F2;
          border-radius: 28px;
          padding: 1.75rem 2.25rem;
          display: flex;
          align-items: center;
          justify-content: space-between;
          box-shadow: 0 16px 40px rgba(34, 45, 120, 0.04);
        }

        .eta-text-group {
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
        }

        .eta-label {
          font-size: 13px;
          font-weight: 500;
          color: #8E8FB2;
          text-transform: uppercase;
          letter-spacing: 0.06em;
        }

        .eta-value {
          font-size: 28px;
          font-weight: 600;
          color: #2F3275;
        }

        .eta-sub {
          font-size: 15px;
          color: #5D5ACF;
          font-weight: 500;
        }

        .eta-ring-container {
          position: relative;
          width: 64px;
          height: 64px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .eta-svg-ring {
          transform: rotate(-90deg);
        }

        .eta-bg-circle {
          stroke: #ECEBFF;
        }

        .eta-progress-circle {
          stroke: #5D5ACF;
          stroke-dasharray: 163;
          stroke-dashoffset: 40;
          animation: etaRingDash 3s ease-in-out infinite alternate;
        }

        @keyframes etaRingDash {
          0% { stroke-dashoffset: 120; }
          100% { stroke-dashoffset: 35; }
        }

        /* Inline Support Section (Minimal Bar) */
        .support-inline-bar {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.6rem;
          padding: 0.85rem 1.6rem;
          border-radius: 9999px;
          background: rgba(255, 255, 255, 0.9);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border: 1px solid #E8E8F2;
          box-shadow: 0 8px 24px rgba(34, 45, 120, 0.04);
          font-size: 16px;
          color: #2F3275;
          flex-wrap: wrap;
          margin-top: 1rem;
        }

        .support-info-icon {
          color: #5D5ACF;
          flex-shrink: 0;
        }

        .support-bar-text {
          font-weight: 500;
          color: #2F3275;
        }

        .support-bar-bullet {
          color: #8E8FB2;
          font-size: 14px;
        }

        .support-inline-link {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          color: #5D5ACF;
          font-weight: 700;
          text-decoration: none;
          transition: all 0.2s ease;
          padding: 0.2rem 0.5rem;
          border-radius: 8px;
        }

        .support-inline-link:hover {
          color: #5D5ACF;
          background: rgba(93, 90, 207, 0.08);
          text-decoration: underline;
        }

        /* Bottom Footer Message */
        .bottom-message-box {
          text-align: center;
          margin-top: 2rem;
          max-width: 540px;
        }

        .serif-thank-you {
          font-family: 'Cormorant Garamond', Georgia, serif;
          font-style: italic;
          font-size: 32px;
          font-weight: 600;
          color: #5D5ACF;
          display: block;
          margin-bottom: 0.3rem;
        }

        .bottom-sub-text {
          font-size: 18px;
          color: #8E8FB2;
          line-height: 1.6;
        }

        /* Responsive Breakpoints */
        @media (max-width: 1024px) {
          .verification-experience-root {
            padding: 3rem 48px;
          }
        }

        @media (max-width: 768px) {
          .verification-experience-root {
            padding: 2.5rem 24px;
          }
          .payment-details-grid {
            grid-template-columns: 1fr;
            gap: 1rem;
          }
          .progress-cards-grid {
            grid-template-columns: 1fr;
          }
          .status-timeline-container {
            flex-direction: column;
            gap: 1rem;
            border-radius: 28px;
            padding: 1.5rem;
          }
          .timeline-connector {
            width: 100%;
            height: 2px;
            margin: 0.5rem 0;
          }
          .eta-card-wrapper {
            flex-direction: column;
            gap: 1.25rem;
            text-align: center;
          }
        }
      `}</style>

      {/* Ambient Glows */}
      <div className="glow-top-left" />
      <div className="glow-bottom-right" />

      {/* Floating Blurred Circles */}
      <div className="float-circle-1" />
      <div className="float-circle-2" />

      {/* Decorative Oversized Italic Typography */}
      <div className="bg-decorative-text">VERIFICATION</div>

      {/* Main Content Wrapper */}
      <div className="verification-content-wrapper">
        
        {/* Hero Section */}
        <motion.div 
          className="hero-section"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        >
          {/* 3D Hero Animated Clock Badge */}
          <div className="hero-badge-container">
            <div className="hero-badge-outer-glow" />
            <div className="hero-badge-glass-ring">
              <div className="hero-badge-inner-core">
                <Clock className="hero-clock-icon" size={28} strokeWidth={2.5} />
              </div>
            </div>
          </div>

          <h1 className="hero-heading">
            Payment Verification <br />
            In Progress
          </h1>

          <p className="hero-subtitle">
            We&apos;ve securely received your payment. Our team is reviewing your transaction.
            Activation usually takes less than 24 hours.
          </p>
        </motion.div>

        {/* Animated Status Timeline Bar */}
        <motion.div 
          className="status-timeline-container"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="timeline-step">
            <div className="step-icon-completed">
              <Check size={15} strokeWidth={3} />
            </div>
            <span className="step-text-completed">● Payment Received</span>
          </div>

          <div className="timeline-connector">
            <div className="timeline-connector-shimmer" />
          </div>

          <div className="timeline-step">
            <div className="step-icon-active">
              <div className="step-icon-active-inner" />
            </div>
            <span className="step-text-active">◌ Verification</span>
          </div>

          <div className="timeline-connector" />

          <div className="timeline-step">
            <div className="step-icon-upcoming" />
            <span className="step-text-upcoming">○ Activated</span>
          </div>
        </motion.div>

        {/* ════════════════════════════════════════════════
           MAIN FLOATING CARD (INDIGO AURA, LIGHT SWEEP & 3D LIFT)
           ════════════════════════════════════════════════ */}
        <motion.div 
          className="main-floating-card"
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
          whileHover={{ y: -8, scale: 1.015 }}
        >
          <div className="card-header-row">
            <div className="card-header-title-group">
              <div className="card-header-icon-box">
                <ShieldCheck size={28} />
              </div>
              <div>
                <h3 className="card-header-title">Payment Details</h3>
                <div className="card-header-subtitle">Transaction Summary & Verification Ref</div>
              </div>
            </div>

            <div className="status-badge-pill">
              <span className="status-dot-animated" />
              Pending Verification
            </div>
          </div>

          {/* 2-Column Details Grid enclosed in Glass Mini-Cards */}
          <div className="payment-details-grid">
            
            {/* Item 1: Assigned Plan */}
            <div className="detail-item-card">
              <span className="detail-label">
                <Tag size={15} color="#5D5ACF" />
                Assigned Plan
              </span>
              <span className="detail-value">{planDisplay}</span>
            </div>

            {/* Item 2: Amount Submitted */}
            <div className="detail-item-card">
              <span className="detail-label">
                <Sparkles size={15} color="#5D5ACF" />
                Amount Submitted
              </span>
              <span className="detail-value gradient-amount-text">
                <AnimatedAmount amount={amount} />
              </span>
            </div>

            {/* Item 3: Payment Method */}
            <div className="detail-item-card">
              <span className="detail-label">
                <CreditCard size={15} color="#5D5ACF" />
                Payment Method
              </span>
              <span className="detail-value">
                {paymentMethod}
                <CheckCircle size={16} color="#059669" style={{ marginLeft: 'auto' }} />
              </span>
            </div>

            {/* Item 4: Transaction / UPI Ref */}
            <div className="detail-item-card">
              <span className="detail-label">
                <ShieldCheck size={15} color="#5D5ACF" />
                Transaction / UPI Ref
              </span>
              <span className="detail-value" style={{ justifyContent: 'space-between' }}>
                <span className="ref-code-box">{refNumber}</span>
                <button 
                  type="button" 
                  className="copy-ref-btn" 
                  onClick={handleCopyRef} 
                  title="Copy Reference"
                >
                  {copied ? (
                    <>
                      <Check size={14} color="#FFFFFF" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy size={14} /> Copy
                    </>
                  )}
                </button>
              </span>
            </div>

          </div>
        </motion.div>

        {/* Feature Cards Grid */}
        <div className="progress-cards-grid">
          
          {/* Card 1: Payment Received */}
          <motion.div 
            className="modern-feature-card"
            initial={{ opacity: 0, y: 35 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -8, scale: 1.02 }}
          >
            <div className="card-top-header">
              <div className="card-icon-badge icon-badge-completed">
                <CheckCircle2 size={26} strokeWidth={2.2} />
              </div>
              <span className="step-number-tag tag-completed">STEP 01</span>
            </div>

            <div className="card-main-content">
              <h4 className="card-title-text">Payment Received</h4>
              <p className="card-desc-text">We received your payment details securely in our system.</p>
            </div>

            <div className="card-footer-indicator indicator-completed">
              <Check size={16} strokeWidth={2.5} />
              Verified & Saved
            </div>
          </motion.div>

          {/* Card 2: Verification (ACTIVE - GLOWING MULTI-LAYER CARD) */}
          <motion.div 
            className="modern-feature-card active-step-card"
            initial={{ opacity: 0, y: 35 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.45, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -8, scale: 1.02 }}
          >
            <div className="card-top-header">
              <div className="card-icon-badge icon-badge-active">
                <Hourglass size={26} strokeWidth={2.2} />
              </div>
              <span className="step-number-tag tag-active">
                <span className="tag-active-dot" />
                STEP 02 • IN PROGRESS
              </span>
            </div>

            <div className="card-main-content">
              <h4 className="card-title-text">Team Verification</h4>
              <p className="card-desc-text">Our finance team is currently reviewing your transaction reference.</p>
            </div>

            <div className="card-footer-indicator indicator-active">
              <Zap size={16} strokeWidth={2.5} />
              Est. 1–2 hours
            </div>
          </motion.div>

          {/* Card 3: Activation */}
          <motion.div 
            className="modern-feature-card"
            initial={{ opacity: 0, y: 35 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.55, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -8, scale: 1.02 }}
          >
            <div className="card-top-header">
              <div className="card-icon-badge icon-badge-upcoming">
                <Rocket size={26} strokeWidth={2.2} />
              </div>
              <span className="step-number-tag tag-upcoming">STEP 03</span>
            </div>

            <div className="card-main-content">
              <h4 className="card-title-text">Plan Activation</h4>
              <p className="card-desc-text">Your subscription features will unlock automatically upon approval.</p>
            </div>

            <div className="card-footer-indicator indicator-upcoming">
              <ArrowRight size={16} strokeWidth={2.5} />
              Auto-Unlock Enabled
            </div>
          </motion.div>

        </div>

        {/* ETA Card Section */}
        <motion.div 
          className="eta-card-wrapper"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="eta-text-group">
            <span className="eta-label">Average Activation Time</span>
            <span className="eta-value">23 Hours or sooner</span>
            <span className="eta-sub">Verification queue is operating smoothly</span>
          </div>

          <div className="eta-ring-container">
            <svg className="eta-svg-ring" width="64" height="64" viewBox="0 0 64 64">
              <circle className="eta-bg-circle" cx="32" cy="32" r="26" strokeWidth="5" fill="none" />
              <circle 
                className="eta-progress-circle" 
                cx="32" 
                cy="32" 
                r="26" 
                strokeWidth="5" 
                fill="none" 
                strokeLinecap="round" 
              />
            </svg>
            <Sparkles size={20} color="#5D5ACF" style={{ position: 'absolute' }} />
          </div>
        </motion.div>

        {/* Inline Minimal Support Section */}
        <motion.div 
          className="support-inline-bar"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.65, ease: [0.16, 1, 0.3, 1] }}
        >
          <HelpCircle className="support-info-icon" size={20} />
          <span className="support-bar-text">Need assistance?</span>
          <a 
            href="mailto:support@smilesync.com?subject=Payment%20Verification%20Assistance" 
            className="support-inline-link"
            style={{ color: '#E11D48', fontWeight: 700 }}
          >
            Contact Support
          </a>
        </motion.div>

        {/* Bottom Thank You Message */}
        <div className="bottom-message-box">
          <span className="serif-thank-you">Thank you for choosing SmileSync</span>
          <p className="bottom-sub-text">We&apos;re preparing everything for your clinic.</p>
        </div>

      </div>
    </div>
  );
}
