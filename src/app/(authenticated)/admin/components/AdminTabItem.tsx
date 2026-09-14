import React from 'react';

interface AdminTabItemProps {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
}

export const AdminTabItem: React.FC<AdminTabItemProps> = ({ icon, label, active, onClick }) => {
  return (
    <button 
      onClick={onClick}
      style={{ 
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.6rem', 
        background: active ? '#ffffff' : 'transparent', 
        border: active ? '1px solid rgba(0, 97, 163, 0.12)' : '1px solid transparent',
        cursor: 'pointer',
        color: active ? 'var(--primary, #0061a3)' : '#64748b',
        fontWeight: active ? 700 : 600,
        fontSize: '0.86rem',
        padding: '0.65rem 1.15rem', 
        borderRadius: '0.85rem',
        boxShadow: active ? '0 4px 16px rgba(0, 97, 163, 0.08), 0 1px 3px rgba(0,0,0,0.04)' : 'none',
        transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        whiteSpace: 'nowrap',
        position: 'relative',
      }}
      onMouseEnter={(e) => {
        if (!active) {
          e.currentTarget.style.background = 'rgba(255, 255, 255, 0.6)';
          e.currentTarget.style.color = 'var(--on-surface, #0f172a)';
        }
      }}
      onMouseLeave={(e) => {
        if (!active) {
          e.currentTarget.style.background = 'transparent';
          e.currentTarget.style.color = '#64748b';
        }
      }}
    >
      <span style={{
        display: 'flex',
        alignItems: 'center',
        color: active ? 'var(--primary, #0061a3)' : '#94a3b8',
        transition: 'color 0.2s',
      }}>
        {icon}
      </span>
      <span>{label}</span>
      {active && (
        <span
          style={{
            position: 'absolute',
            bottom: '-2px',
            left: '25%',
            right: '25%',
            height: '2px',
            background: 'var(--primary, #0061a3)',
            borderRadius: '2px',
          }}
        />
      )}
    </button>
  );
};
