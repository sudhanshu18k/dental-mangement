'use client';

import React from 'react';
import { IndianRupee, Wallet, Receipt, FileDown } from 'lucide-react';

interface BillingStatsProps {
  totalRevenue: number;
  todayRevenue: number;
  todayCash: number;
  todayUPI: number;
  totalPending: number;
  unpaidCount: number;
  totalInvoicesCount: number;
  paidCount: number;
  partiallyPaidCount: number;
}

export default function BillingStats({
  totalRevenue,
  todayRevenue,
  todayCash,
  todayUPI,
  totalPending,
  unpaidCount,
  totalInvoicesCount,
  paidCount,
  partiallyPaidCount,
}: BillingStatsProps) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
        gap: '1.25rem',
        marginBottom: '2rem',
      }}
    >
      {/* Card 1: Total Revenue */}
      <div
        className="kpi-card"
        style={{
          padding: '1.35rem 1.5rem',
          borderRadius: '1.25rem',
          border: '1px solid rgba(16, 185, 129, 0.25)',
          background: 'linear-gradient(135deg, #ffffff 0%, #f0fdf4 100%)',
          position: 'relative',
          overflow: 'hidden',
          boxShadow: '0 4px 20px -2px rgba(16, 185, 129, 0.08), 0 1px 3px rgba(0,0,0,0.03)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          minHeight: '135px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span
            style={{
              fontSize: '0.74rem',
              fontWeight: 800,
              color: '#64748b',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
            }}
          >
            Total Revenue
          </span>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 10px rgba(16, 185, 129, 0.25)',
            }}
          >
            <IndianRupee size={18} strokeWidth={2.5} />
          </div>
        </div>

        <div style={{ margin: '0.5rem 0 0.4rem' }}>
          <h3
            style={{
              fontSize: '1.9rem',
              fontWeight: 900,
              margin: 0,
              color: '#0f172a',
              letterSpacing: '-0.03em',
              lineHeight: 1.1,
            }}
          >
            ₹{totalRevenue.toLocaleString('en-IN')}
          </h3>
        </div>

        <div>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.72rem',
              fontWeight: 700,
              color: '#059669',
              background: 'rgba(16, 185, 129, 0.12)',
              padding: '0.2rem 0.55rem',
              borderRadius: '0.5rem',
            }}
          >
            <span
              style={{
                width: '5px',
                height: '5px',
                borderRadius: '50%',
                background: '#10b981',
              }}
            />
            All-time collected
          </span>
        </div>
      </div>

      {/* Card 2: Today's Inflow */}
      <div
        className="kpi-card"
        style={{
          padding: '1.35rem 1.5rem',
          borderRadius: '1.25rem',
          border: '1px solid rgba(14, 165, 233, 0.25)',
          background: 'linear-gradient(135deg, #ffffff 0%, #f0f9ff 100%)',
          position: 'relative',
          overflow: 'hidden',
          boxShadow: '0 4px 20px -2px rgba(14, 165, 233, 0.08), 0 1px 3px rgba(0,0,0,0.03)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          minHeight: '135px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span
            style={{
              fontSize: '0.74rem',
              fontWeight: 800,
              color: '#64748b',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
            }}
          >
            Today&apos;s Inflow
          </span>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 10px rgba(14, 165, 233, 0.25)',
            }}
          >
            <Wallet size={18} strokeWidth={2.5} />
          </div>
        </div>

        <div style={{ margin: '0.5rem 0 0.4rem' }}>
          <h3
            style={{
              fontSize: '1.9rem',
              fontWeight: 900,
              margin: 0,
              color: '#0f172a',
              letterSpacing: '-0.03em',
              lineHeight: 1.1,
            }}
          >
            ₹{todayRevenue.toLocaleString('en-IN')}
          </h3>
        </div>

        <div>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.72rem',
              fontWeight: 700,
              color: '#0369a1',
              background: 'rgba(14, 165, 233, 0.12)',
              padding: '0.2rem 0.55rem',
              borderRadius: '0.5rem',
            }}
          >
            Cash: ₹{todayCash.toLocaleString('en-IN')} • UPI: ₹{todayUPI.toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      {/* Card 3: Pending Due */}
      <div
        className="kpi-card"
        style={{
          padding: '1.35rem 1.5rem',
          borderRadius: '1.25rem',
          border: '1px solid rgba(245, 158, 11, 0.25)',
          background: 'linear-gradient(135deg, #ffffff 0%, #fffbeb 100%)',
          position: 'relative',
          overflow: 'hidden',
          boxShadow: '0 4px 20px -2px rgba(245, 158, 11, 0.08), 0 1px 3px rgba(0,0,0,0.03)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          minHeight: '135px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span
            style={{
              fontSize: '0.74rem',
              fontWeight: 800,
              color: '#64748b',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
            }}
          >
            Pending Due
          </span>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 10px rgba(245, 158, 11, 0.25)',
            }}
          >
            <Receipt size={18} strokeWidth={2.5} />
          </div>
        </div>

        <div style={{ margin: '0.5rem 0 0.4rem' }}>
          <h3
            style={{
              fontSize: '1.9rem',
              fontWeight: 900,
              margin: 0,
              color: '#b45309',
              letterSpacing: '-0.03em',
              lineHeight: 1.1,
            }}
          >
            ₹{totalPending.toLocaleString('en-IN')}
          </h3>
        </div>

        <div>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.72rem',
              fontWeight: 700,
              color: '#b45309',
              background: 'rgba(245, 158, 11, 0.12)',
              padding: '0.2rem 0.55rem',
              borderRadius: '0.5rem',
            }}
          >
            <span
              style={{
                width: '5px',
                height: '5px',
                borderRadius: '50%',
                background: '#f59e0b',
              }}
            />
            {unpaidCount} invoice{unpaidCount !== 1 ? 's' : ''} awaiting settlement
          </span>
        </div>
      </div>

      {/* Card 4: Total Invoices */}
      <div
        className="kpi-card"
        style={{
          padding: '1.35rem 1.5rem',
          borderRadius: '1.25rem',
          border: '1px solid rgba(139, 92, 246, 0.25)',
          background: 'linear-gradient(135deg, #ffffff 0%, #faf5ff 100%)',
          position: 'relative',
          overflow: 'hidden',
          boxShadow: '0 4px 20px -2px rgba(139, 92, 246, 0.08), 0 1px 3px rgba(0,0,0,0.03)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          minHeight: '135px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span
            style={{
              fontSize: '0.74rem',
              fontWeight: 800,
              color: '#64748b',
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
            }}
          >
            Total Invoices
          </span>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 10px rgba(139, 92, 246, 0.25)',
            }}
          >
            <FileDown size={18} strokeWidth={2.5} />
          </div>
        </div>

        <div style={{ margin: '0.5rem 0 0.4rem' }}>
          <h3
            style={{
              fontSize: '1.9rem',
              fontWeight: 900,
              margin: 0,
              color: '#0f172a',
              letterSpacing: '-0.03em',
              lineHeight: 1.1,
            }}
          >
            {totalInvoicesCount}
          </h3>
        </div>

        <div>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.72rem',
              fontWeight: 700,
              color: '#6d28d9',
              background: 'rgba(139, 92, 246, 0.12)',
              padding: '0.2rem 0.55rem',
              borderRadius: '0.5rem',
            }}
          >
            {paidCount} paid • {partiallyPaidCount} partial
          </span>
        </div>
      </div>
    </div>
  );
}
