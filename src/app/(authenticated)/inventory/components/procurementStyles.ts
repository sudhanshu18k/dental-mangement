import React from 'react';

export const fieldInputStyle: React.CSSProperties = {
  display: 'block',
  width: '100%',
  height: '40px',
  padding: '0 0.85rem',
  lineHeight: 'normal',
  fontSize: '0.86rem',
  fontFamily: 'inherit',
  color: '#0f172a',
  backgroundColor: '#ffffff',
  border: '1px solid #cbd5e1',
  borderRadius: '10px',
  outline: 'none',
  boxSizing: 'border-box',
  transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
};

export const fieldSelectStyle: React.CSSProperties = {
  ...fieldInputStyle,
  paddingRight: '2rem',
  cursor: 'pointer',
};

export const fieldTextareaStyle: React.CSSProperties = {
  display: 'block',
  width: '100%',
  padding: '0.65rem 0.85rem',
  lineHeight: 1.45,
  fontSize: '0.85rem',
  fontFamily: 'inherit',
  color: '#0f172a',
  backgroundColor: '#ffffff',
  border: '1px solid #cbd5e1',
  borderRadius: '10px',
  outline: 'none',
  boxSizing: 'border-box',
};

export const fieldLabelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.76rem',
  fontWeight: 800,
  color: '#334155',
  marginBottom: '0.35rem',
};
