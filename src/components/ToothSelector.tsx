'use client';

import React from 'react';

// Universal Numbering System
export const TOOTH_DATA = {
  upperRight: ['1','2','3','4','5','6','7','8'],
  upperLeft:  ['9','10','11','12','13','14','15','16'],
  lowerLeft:  ['24','23','22','21','20','19','18','17'], // Screen right
  lowerRight: ['32','31','30','29','28','27','26','25'], // Screen left
};

const molars = ['1','2','3','14','15','16','17','18','19','30','31','32'];
const premolars = ['4','5','12','13','20','21','28','29'];

function getDots(num: string) {
  if (molars.includes(num)) return 3;
  if (premolars.includes(num)) return 1;
  return 0;
}

function isUpper(num: string) {
  return parseInt(num) >= 1 && parseInt(num) <= 16;
}

function ToothSVG({ num, selected }: { num: string; selected: boolean }) {
  const upper = isUpper(num);
  const dots = getDots(num);
  
  const w = 32;
  const h = 48;

  // The simplified robust egg shape
  const eggPath = "M 16 3 C 30 3, 32 20, 26 36 C 22 46, 10 46, 6 36 C 0 20, 2 3, 16 3 Z";

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className={`tooth-svg-new ${selected ? 'is-selected' : ''}`}>
      {/* If it's a lower tooth, flip vertically exactly inside the bounding box */}
      <g transform={upper ? '' : `translate(0, ${h}) scale(1, -1)`}>
        <path className="tooth-egg" d={eggPath} />
        {dots === 3 && (
          <>
            <path className="tooth-line" d="M 16 22 L 11.5 19 M 16 22 L 20.5 19 M 16 22 L 16 28" />
            <circle cx="10" cy="18" r="2.2" className="tooth-dot" />
            <circle cx="22" cy="18" r="2.2" className="tooth-dot" />
            <circle cx="16" cy="30" r="2.2" className="tooth-dot" />
          </>
        )}
        {dots === 1 && (
          <circle cx="16" cy="24" r="2.2" className="tooth-dot" />
        )}
      </g>
    </svg>
  );
}

const getToothType = (num: string) => {
  const n = parseInt(num);
  if ([7,8,9,10,23,24,25,26].includes(n)) return 'incisor';
  if ([6,11,22,27].includes(n)) return 'canine';
  if ([4,5,12,13,20,21,28,29].includes(n)) return 'premolar';
  return 'molar';
}

const getPos = (num: string) => {
  const n = parseInt(num);
  const isUpper = n <= 16;
  const isLeftScreen = (n >= 1 && n <= 8) || (n >= 25 && n <= 32); 
  
  let index = 0;
  if (n >= 1 && n <= 8) index = 8 - n;
  else if (n >= 9 && n <= 16) index = n - 9;
  else if (n >= 17 && n <= 24) index = 24 - n;
  else if (n >= 25 && n <= 32) index = n - 25;
  
  const upperY = [120, 125, 140, 160, 190, 225, 265, 310];
  const upperX = [18,  50,  80, 105, 125, 142, 152, 160];
  const upperR = [5,   15,  28,  42,  55,  68,  78,  85];
  
  const lowerY = [500, 495, 480, 460, 430, 395, 355, 310];
  const lowerX = [18,  45,  75, 100, 120, 138, 150, 158];
  const lowerR = [175, 165, 152, 138, 125, 112, 102, 95];

  let x = isUpper ? upperX[index] : lowerX[index];
  let y = isUpper ? upperY[index] : lowerY[index];
  let r = isUpper ? upperR[index] : lowerR[index];

  if (isLeftScreen) {
    x = -x;
    r = -r;
  }

  return { x, y, r };
}

const getFdiNumber = (num: string) => {
  const n = parseInt(num);
  if (n >= 1 && n <= 8) return (18 - (n - 1)).toString();
  if (n >= 9 && n <= 16) return (21 + (n - 9)).toString();
  if (n >= 17 && n <= 24) return (38 - (n - 17)).toString();
  if (n >= 25 && n <= 32) return (41 + (n - 25)).toString();
  return num;
}

function AnatomicalTooth({ num, selected, onSelect }: any) {
  const type = getToothType(num);
  const { x, y, r } = getPos(num);
  const isUpper = parseInt(num) <= 16;
  const fdiNum = getFdiNumber(num);
  
  return (
    <button
      onClick={(e) => { e.preventDefault(); onSelect(num); }}
      style={{
        position: 'absolute',
        left: `calc(50% + ${x}px)`,
        top: `${y}px`,
        transform: `translate(-50%, -50%) rotate(${r}deg)`,
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        background: 'none', border: 'none', padding: 0,
        outline: 'none',
        zIndex: selected ? 10 : 1,
      }}
      className={`ana-tooth ${selected ? 'is-selected' : ''}`}
      title={`Tooth ${fdiNum} (${type})`}
    >
      <svg width="32" height="48" viewBox="0 0 32 48" style={{
        filter: selected ? 'drop-shadow(0 4px 8px rgba(14, 165, 233, 0.4))' : 'drop-shadow(0 2px 4px rgba(0,0,0,0.05))',
        transition: 'all 0.2s',
        transform: selected ? 'scale(1.15)' : 'scale(1)',
      }}>
        <defs>
          <linearGradient id={`grad-${num}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={selected ? "#0ea5e9" : "#ffffff"} />
            <stop offset="100%" stopColor={selected ? "#0284c7" : "#f8fafc"} />
          </linearGradient>
        </defs>
        <g>
          {type === 'incisor' && <path d="M 10 8 C 10 2, 22 2, 22 8 L 24 25 C 24 40, 20 44, 16 44 C 12 44, 8 40, 8 25 Z" fill={`url(#grad-${num})`} stroke={selected ? '#fff' : '#cbd5e1'} strokeWidth="1.5" />}
          {type === 'canine' && <path d="M 16 4 C 20 6, 24 15, 24 25 C 24 40, 20 44, 16 44 C 12 44, 8 40, 8 25 C 8 15, 12 6, 16 4 Z" fill={`url(#grad-${num})`} stroke={selected ? '#fff' : '#cbd5e1'} strokeWidth="1.5" />}
          {type === 'premolar' && (
            <>
              <path d="M 8 10 C 8 2, 24 2, 24 10 L 26 22 C 26 38, 20 44, 16 44 C 12 44, 6 38, 6 22 Z" fill={`url(#grad-${num})`} stroke={selected ? '#fff' : '#cbd5e1'} strokeWidth="1.5" />
              <line x1="16" y1="28" x2="16" y2="40" stroke={selected ? '#fff' : '#cbd5e1'} strokeWidth="1.5" strokeLinecap="round" />
            </>
          )}
          {type === 'molar' && (
            <>
              <path d="M 6 12 C 6 2, 26 2, 26 12 L 28 22 C 28 35, 26 44, 22 44 C 20 44, 18 35, 16 35 C 14 35, 12 44, 10 44 C 6 44, 4 35, 4 22 Z" fill={`url(#grad-${num})`} stroke={selected ? '#fff' : '#cbd5e1'} strokeWidth="1.5" strokeLinejoin="round" />
              <line x1="16" y1="12" x2="16" y2="28" stroke={selected ? '#fff' : '#cbd5e1'} strokeWidth="1.5" strokeLinecap="round" />
            </>
          )}
        </g>
      </svg>
      <span style={{ 
        position: 'absolute',
        top: isUpper ? '-24px' : '52px',
        fontSize: '0.8rem', 
        fontWeight: 800, 
        color: selected ? '#0ea5e9' : '#64748b',
        transform: `rotate(${-r}deg)`,
        transition: 'all 0.2s',
      }}>{fdiNum}</span>
    </button>
  )
}

function AnatomicalArch({ selectedTeeth, onSelect }: any) {
  const allTeeth = [
    ...TOOTH_DATA.upperRight, ...TOOTH_DATA.upperLeft,
    ...TOOTH_DATA.lowerRight, ...TOOTH_DATA.lowerLeft
  ];

  return (
    <div style={{ position: 'relative', width: '100%', maxWidth: '420px', height: '640px', margin: '0 auto', background: 'var(--surface-container-lowest, #f8fafc)', borderRadius: '1.5rem', boxShadow: 'inset 0 2px 10px rgba(0,0,0,0.02)', padding: '1rem', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', top: '15px', left: '50%', transform: 'translateX(-50%)', fontSize: '0.75rem', fontWeight: 800, color: 'var(--primary, #0ea5e9)', letterSpacing: '0.1em' }}>UPPER ARCH</div>
      <div style={{ position: 'absolute', bottom: '15px', left: '50%', transform: 'translateX(-50%)', fontSize: '0.75rem', fontWeight: 800, color: 'var(--primary, #0ea5e9)', letterSpacing: '0.1em' }}>LOWER ARCH</div>
      
      <div style={{ position: 'absolute', left: '50%', top: '40px', bottom: '40px', width: '1px', borderLeft: '1px dashed var(--outline-variant, #cbd5e1)', opacity: 0.5 }} />
      <div style={{ position: 'absolute', left: 'calc(50% - 30px)', top: '320px', fontSize: '0.85rem', fontWeight: 700, color: 'var(--on-surface-variant, #94a3b8)' }}>R</div>
      <div style={{ position: 'absolute', left: 'calc(50% + 22px)', top: '320px', fontSize: '0.85rem', fontWeight: 700, color: 'var(--on-surface-variant, #94a3b8)' }}>L</div>
      
      {allTeeth.map(num => (
        <AnatomicalTooth key={num} num={num} selected={selectedTeeth.includes(num)} onSelect={onSelect} />
      ))}
    </div>
  )
}

interface ToothSelectorProps {
  selectedTeeth?: string[];
  onSelect: (num: string) => void;
  onQuickAction?: (actionId: string, actionLabel: string, fdiTeeth: string[]) => void;
}

export default function ToothSelector({ selectedTeeth = [], onSelect, onQuickAction }: ToothSelectorProps) {
  const [viewMode, setViewMode] = React.useState<'standard' | 'anatomical'>('standard');

  const renderTooth = (num: string) => {
    const isSelected = selectedTeeth.includes(num);
    const upper = isUpper(num);
    
    return (
      <button
        key={num}
        type="button"
        className={`tooth-sel-btn-new ${upper ? 'upper' : 'lower'} ${isSelected ? 'selected' : ''}`}
        onClick={() => onSelect(num)}
        title={`Tooth ${num}`}
      >
        <span className="tooth-sel-num">{num}</span>
        <ToothSVG num={num} selected={isSelected} />
      </button>
    );
  };

  return (
    <div className="tooth-sel-wrap">
      <style>{`
        .tooth-sel-wrap {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
          width: 100%;
        }
        .tooth-svg-new {
          overflow: visible;
          transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
          filter: drop-shadow(0 2px 5px rgba(0,0,0,0.03));
        }
        .tooth-svg-new.is-selected {
          filter: drop-shadow(0 8px 16px rgba(14, 165, 233, 0.3));
          transform: translateY(-2px);
        }
        .tooth-svg-new .tooth-egg {
          fill: var(--surface-container-lowest, #ffffff);
          stroke: var(--outline-variant, #cbd5e1);
          stroke-width: 1.8;
          transition: all 0.2s;
        }
        :root[data-theme="dark"] .tooth-svg-new .tooth-egg,
        .dark .tooth-svg-new .tooth-egg {
          fill: rgba(30, 41, 59, 0.5);   /* Dark mode transparent fill */
          stroke: rgba(255, 255, 255, 0.2); 
        }
        .tooth-svg-new.is-selected .tooth-egg {
          fill: var(--primary);
          stroke: var(--primary);
        }
        .tooth-svg-new .tooth-dot {
          fill: transparent;
          stroke: var(--outline-variant, #cbd5e1);
          stroke-width: 1.5;
          transition: all 0.2s;
        }
        :root[data-theme="dark"] .tooth-svg-new .tooth-dot,
        .dark .tooth-svg-new .tooth-dot {
          stroke: rgba(255, 255, 255, 0.2);
        }
        .tooth-svg-new.is-selected .tooth-dot {
          fill: #ffffff;
          stroke: #ffffff;
        }

        .tooth-svg-new .tooth-line {
          fill: transparent;
          stroke: var(--outline-variant, #cbd5e1);
          stroke-width: 1.5;
          stroke-linecap: round;
          transition: all 0.2s;
        }
        :root[data-theme="dark"] .tooth-svg-new .tooth-line,
        .dark .tooth-svg-new .tooth-line {
          stroke: rgba(255, 255, 255, 0.2);
        }
        .tooth-svg-new.is-selected .tooth-line {
          opacity: 0;
        }

        .tooth-sel-btn-new {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          background: transparent;
          border: none;
          cursor: pointer;
          padding: 8px 4px;
          transition: opacity 0.2s;
        }
        .tooth-sel-btn-new:not(.selected):hover {
          opacity: 0.8;
        }
        .tooth-sel-btn-new.upper {
          flex-direction: column;
        }
        .tooth-sel-btn-new.lower {
          flex-direction: column-reverse;
        }
        .tooth-sel-btn-new .tooth-sel-num {
          font-size: 0.75rem;
          font-weight: 700;
          color: var(--on-surface-variant, #94a3b8);
          transition: color 0.2s;
        }
        .tooth-sel-btn-new.selected .tooth-sel-num {
          color: var(--primary);
        }
        
        .row-group {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 2rem;
          flex-wrap: wrap;
        }
        .flex-quad {
          display: flex;
          gap: 0.25rem;
          flex-wrap: wrap;
          justify-content: center;
        }
      `}</style>

      {/* View Toggle */}
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.5rem' }}>
        <div style={{ 
          display: 'flex', 
          background: 'var(--surface-container-lowest, #f8fafc)', 
          padding: '0.35rem', 
          borderRadius: '1rem', 
          border: '1px solid var(--outline-variant, #e2e8f0)',
          boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
        }}>
          <button
            type="button"
            onClick={(e) => { e.preventDefault(); setViewMode('standard'); }}
            style={{
              padding: '0.5rem 1.25rem', borderRadius: '0.75rem', border: 'none', cursor: 'pointer',
              fontWeight: 700, fontSize: '0.85rem', transition: 'all 0.2s',
              background: viewMode === 'standard' ? 'var(--primary, #0ea5e9)' : 'transparent',
              color: viewMode === 'standard' ? '#fff' : 'var(--on-surface-variant, #64748b)',
              boxShadow: viewMode === 'standard' ? '0 2px 6px rgba(14, 165, 233, 0.3)' : 'none'
            }}
          >
            Standard View
          </button>
          <button
            type="button"
            onClick={(e) => { e.preventDefault(); setViewMode('anatomical'); }}
            style={{
              padding: '0.5rem 1.25rem', borderRadius: '0.75rem', border: 'none', cursor: 'pointer',
              fontWeight: 700, fontSize: '0.85rem', transition: 'all 0.2s',
              background: viewMode === 'anatomical' ? 'var(--primary, #0ea5e9)' : 'transparent',
              color: viewMode === 'anatomical' ? '#fff' : 'var(--on-surface-variant, #64748b)',
              boxShadow: viewMode === 'anatomical' ? '0 2px 6px rgba(14, 165, 233, 0.3)' : 'none'
            }}
          >
            Anatomical View (Beta)
          </button>
        </div>
      </div>

      {viewMode === 'standard' ? (
        <>
          {/* Upper Jaw Header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', width: '100%' }}>
            <span style={{ fontWeight: 800, fontSize: '0.85rem', color: 'var(--on-surface-variant)', letterSpacing: '0.05em' }}>UPPER</span>
            <div style={{ flex: 1, height: '1px', background: 'var(--outline-variant, #e2e8f0)' }} />
          </div>

          <div className="row-group">
            <div className="flex-quad">
              {TOOTH_DATA.upperRight.map(renderTooth)}
            </div>
            <div className="flex-quad">
              {TOOTH_DATA.upperLeft.map(renderTooth)}
            </div>
          </div>

          {/* R  L labels */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', margin: '0.5rem 0' }}>
            <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--on-surface-variant)' }}>R</span>
            <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--primary)' }} />
            <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--on-surface-variant)' }}>L</span>
          </div>

          <div className="row-group">
            <div className="flex-quad">
              {TOOTH_DATA.lowerRight.map(renderTooth)}
            </div>
            <div className="flex-quad">
              {TOOTH_DATA.lowerLeft.map(renderTooth)}
            </div>
          </div>

          {/* Lower Jaw Header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', width: '100%' }}>
            <span style={{ fontWeight: 800, fontSize: '0.85rem', color: 'var(--on-surface-variant)', letterSpacing: '0.05em' }}>LOWER</span>
            <div style={{ flex: 1, height: '1px', background: 'var(--outline-variant, #e2e8f0)' }} />
          </div>
        </>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%' }}>
          <AnatomicalArch selectedTeeth={selectedTeeth} onSelect={onSelect} />
          
          {/* Quick Actions Panel */}
          <div style={{
            background: 'var(--surface-container-lowest, #f8fafc)',
            borderRadius: '1.25rem', padding: '1.25rem 1.5rem',
            boxShadow: '0 4px 15px rgba(0,0,0,0.03)',
            border: '1px solid var(--outline-variant, #e2e8f0)',
            display: 'flex', flexWrap: 'wrap', gap: '1.5rem',
            alignItems: 'center', justifyContent: 'space-between',
            marginTop: '0.5rem'
          }}>
            <div style={{ flexShrink: 0 }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--on-surface-variant)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                {selectedTeeth.length === 0 ? 'No Tooth Selected' : selectedTeeth.length === 1 ? 'Selected Tooth' : 'Selected Teeth'}
              </span>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--primary)', marginTop: '0.15rem' }}>
                {selectedTeeth.length > 0 ? selectedTeeth.map(getFdiNumber).join(', ') : '--'}
              </div>
            </div>
            
            <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', flex: 1, justifyContent: 'flex-start' }}>
              {[
                { id: 'filling', label: 'Filling', color: '#0ea5e9', bg: '#e0f2fe' },
                { id: 'crown', label: 'Crown', color: '#f59e0b', bg: '#fef3c7' },
                { id: 'root_canal', label: 'Root Canal', color: '#8b5cf6', bg: '#ede9fe' },
                { id: 'implant', label: 'Implant', color: '#10b981', bg: '#d1fae5' },
                { id: 'extraction', label: 'Extraction', color: '#ef4444', bg: '#fee2e2' },
              ].map(action => (
                <button
                  key={action.id}
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    if (selectedTeeth.length === 0) return;
                    if (onQuickAction) onQuickAction(action.id, action.label, selectedTeeth.map(getFdiNumber));
                  }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.4rem',
                    padding: '0.5rem 0.85rem', borderRadius: '0.75rem',
                    border: 'none', cursor: selectedTeeth.length > 0 ? 'pointer' : 'not-allowed',
                    background: action.bg, color: action.color,
                    fontWeight: 700, fontSize: '0.8rem',
                    opacity: selectedTeeth.length > 0 ? 1 : 0.5,
                    transition: 'all 0.2s',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
                  }}
                  onMouseEnter={(e) => selectedTeeth.length > 0 && (e.currentTarget.style.transform = 'translateY(-2px)')}
                  onMouseLeave={(e) => selectedTeeth.length > 0 && (e.currentTarget.style.transform = 'none')}
                >
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: action.color }} />
                  {action.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
