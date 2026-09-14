import React from 'react';

interface AdminStatCardProps {
  icon: React.ReactNode;
  color: string;
  bg: string;
  label: string;
  value: number;
}

export const AdminStatCard: React.FC<AdminStatCardProps> = ({ icon, color, bg, label, value }) => {
  return (
    <div
      style={{
        flex: '1 1 220px',
        background: '#ffffff',
        borderRadius: '1.25rem',
        padding: '1.35rem 1.5rem',
        display: 'flex',
        alignItems: 'center',
        gap: '1.15rem',
        boxShadow: '0 10px 30px -10px rgba(0,0,0,0.04), 0 2px 8px -2px rgba(0,0,0,0.02)',
        border: '1px solid rgba(0,0,0,0.05)',
        position: 'relative',
        overflow: 'hidden',
        transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-2px)';
        e.currentTarget.style.boxShadow = '0 15px 35px -10px rgba(0,0,0,0.08), 0 4px 12px -2px rgba(0,0,0,0.04)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.boxShadow = '0 10px 30px -10px rgba(0,0,0,0.04), 0 2px 8px -2px rgba(0,0,0,0.02)';
      }}
    >
      {/* Subtle top color glow line */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: '3px',
          background: `linear-gradient(90deg, ${color}, ${bg})`,
        }}
      />

      <div
        style={{
          width: '52px',
          height: '52px',
          borderRadius: '14px',
          background: bg,
          color: color,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          boxShadow: `0 4px 14px -2px ${color}25`,
        }}
      >
        {icon}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span
          style={{
            fontSize: '0.78rem',
            fontWeight: 700,
            color: '#64748b',
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            marginBottom: '0.3rem',
          }}
        >
          {label}
        </span>
        <span
          style={{
            fontSize: '1.85rem',
            fontWeight: 800,
            color: '#0f172a',
            lineHeight: 1,
            letterSpacing: '-0.02em',
          }}
        >
          {value}
        </span>
      </div>
    </div>
  );
};
