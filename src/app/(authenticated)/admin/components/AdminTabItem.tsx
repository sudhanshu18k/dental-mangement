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
        display: 'flex', alignItems: 'center', gap: '0.65rem', 
        background: active ? '#ffffff' : 'transparent', 
        border: 'none', cursor: 'pointer',
        color: active ? 'var(--primary)' : '#64748b',
        fontWeight: active ? 700 : 600,
        fontSize: '0.88rem',
        padding: '0.75rem 1.5rem', 
        borderRadius: '1rem',
        boxShadow: active ? '0 4px 12px rgba(0,0,0,0.06)' : 'none',
        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        whiteSpace: 'nowrap'
      }}
    >
      <span style={{ opacity: active ? 1 : 0.7 }}>{icon}</span>
      {label}
    </button>
  );
};
