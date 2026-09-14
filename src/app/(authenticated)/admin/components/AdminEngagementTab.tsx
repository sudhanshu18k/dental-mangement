import React, { useState, useMemo } from 'react';
import {
  Search,
  Users,
  CalendarDays,
  Activity,
  AlertTriangle,
  Zap,
  MessageCircle,
  ArrowUpDown,
  Crown,
  HeartPulse,
  Skull,
  Sparkles,
  ExternalLink,
  Clock,
  ChevronRight,
  X,
  Stethoscope,
  TrendingUp,
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';
import { AdminStats } from '../types';
import { getUserActivityStatus } from './AdminUsersTab';

// ─── Risk Classification ───

type RiskLevel = 'at-risk' | 'dormant' | 'healthy' | 'power-user';

interface RiskMeta {
  level: RiskLevel;
  label: string;
  color: string;
  bg: string;
  border: string;
  icon: React.ReactNode;
}

function getActivityScore(s: AdminStats): number {
  return s.patientCount * 2 + s.appointmentCount * 3 + s.invoiceCount * 1;
}

function getDaysSinceSignup(s: AdminStats): number {
  const dateStr = s.clinicCreatedAt || s.subStartDate || s.subEndDate;
  if (!dateStr || dateStr === '-') return -1;
  const diff = Date.now() - new Date(dateStr).getTime();
  if (isNaN(diff)) return -1;
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

function getDaysSinceLastSeen(s: AdminStats): number {
  if (!s.lastSeenAt) return -1;
  const diff = Date.now() - new Date(s.lastSeenAt).getTime();
  if (isNaN(diff)) return -1;
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

function classifyRisk(s: AdminStats): RiskMeta {
  const score = getActivityScore(s);
  const daysSinceSignup = getDaysSinceSignup(s);
  const daysSinceLastSeen = getDaysSinceLastSeen(s);
  const hasNoUsage = s.patientCount === 0 || s.appointmentCount === 0;

  // Power User
  if (score >= 50) {
    return {
      level: 'power-user',
      label: 'Power User',
      color: '#8b5cf6',
      bg: 'rgba(139, 92, 246, 0.08)',
      border: 'rgba(139, 92, 246, 0.25)',
      icon: <Zap size={14} />
    };
  }

  // At-Risk: 5-14 days old with no usage
  if (daysSinceSignup >= 5 && daysSinceSignup < 14 && hasNoUsage) {
    return {
      level: 'at-risk',
      label: 'At-Risk',
      color: '#f43f5e',
      bg: 'rgba(244, 63, 94, 0.08)',
      border: 'rgba(244, 63, 94, 0.25)',
      icon: <AlertTriangle size={14} />
    };
  }

  // Dormant: 14+ days old with no usage OR last seen 14+ days ago
  if ((daysSinceSignup >= 14 && hasNoUsage) || (daysSinceLastSeen >= 14)) {
    return {
      level: 'dormant',
      label: 'Dormant',
      color: '#64748b',
      bg: 'rgba(100, 116, 139, 0.08)',
      border: 'rgba(100, 116, 139, 0.25)',
      icon: <Skull size={14} />
    };
  }

  // Healthy
  return {
    level: 'healthy',
    label: 'Healthy',
    color: '#10b981',
    bg: 'rgba(16, 185, 129, 0.08)',
    border: 'rgba(16, 185, 129, 0.25)',
    icon: <HeartPulse size={14} />
  };
}

function getWhatsAppMessage(s: AdminStats, risk: RiskMeta): string {
  const name = s.name || s.clinicName || 'Doctor';
  switch (risk.level) {
    case 'at-risk':
      return `Hi ${name}! 👋 We noticed you signed up for SmileSync but haven't added any patients yet. Need help getting started? We'd love to give you a quick 2-minute walkthrough to set up your clinic!`;
    case 'dormant':
      return `Hi ${name}, it's been a while since you logged into SmileSync. We've added several new features (Automated Follow-ups, Fast Billing & Analytics) — would you like a quick demo? We're here to help! 🚀`;
    case 'power-user':
      return `Hi ${name}! 🌟 Your clinic is thriving on SmileSync with ${s.patientCount} patients! Have you considered our Annual Plan for big savings? Let's chat about supporting your ongoing clinic growth!`;
    default:
      return `Hi ${name}! 👋 How's everything going with SmileSync? Let us know if there's anything our team can help you with!`;
  }
}

function buildWhatsAppUrl(phone: string, message: string): string {
  const cleanPhone = phone.replace(/[^0-9+]/g, '');
  const finalPhone = cleanPhone.startsWith('+') ? cleanPhone.slice(1) : (cleanPhone.startsWith('91') ? cleanPhone : '91' + cleanPhone);
  return `https://wa.me/${finalPhone}?text=${encodeURIComponent(message)}`;
}

// ─── Sort Types ───

type SortField = 'clinicName' | 'daysSinceSignup' | 'patientCount' | 'appointmentCount' | 'activityScore' | 'lastSeen' | 'riskLevel';
type SortDir = 'asc' | 'desc';

const riskOrder: Record<RiskLevel, number> = { 'at-risk': 0, 'dormant': 1, 'healthy': 2, 'power-user': 3 };

// ─── Component ───

interface AdminEngagementTabProps {
  stats: AdminStats[];
  waPhone: string;
}

export function AdminEngagementTab({ stats, waPhone }: AdminEngagementTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPill, setFilterPill] = useState<'All' | RiskLevel>('All');
  const [sortField, setSortField] = useState<SortField>('activityScore');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  // Classify all clinics
  const classified = useMemo(() =>
    stats.map(s => ({
      stat: s,
      risk: classifyRisk(s),
      score: getActivityScore(s),
      daysSinceSignup: getDaysSinceSignup(s),
      daysSinceLastSeen: getDaysSinceLastSeen(s),
    })),
    [stats]
  );

  // Counts for each category
  const counts = useMemo(() => ({
    'at-risk': classified.filter(c => c.risk.level === 'at-risk').length,
    'dormant': classified.filter(c => c.risk.level === 'dormant').length,
    'healthy': classified.filter(c => c.risk.level === 'healthy').length,
    'power-user': classified.filter(c => c.risk.level === 'power-user').length,
  }), [classified]);

  // Filter + Search
  const filtered = useMemo(() => {
    return classified.filter(c => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q ||
        (c.stat.clinicName || '').toLowerCase().includes(q) ||
        (c.stat.email || '').toLowerCase().includes(q) ||
        (c.stat.name || '').toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (filterPill === 'All') return true;
      return c.risk.level === filterPill;
    });
  }, [classified, searchQuery, filterPill]);

  // Sort
  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      let aVal: number | string = 0, bVal: number | string = 0;
      switch (sortField) {
        case 'clinicName':
          aVal = (a.stat.clinicName || '').toLowerCase();
          bVal = (b.stat.clinicName || '').toLowerCase();
          break;
        case 'daysSinceSignup':
          aVal = a.daysSinceSignup;
          bVal = b.daysSinceSignup;
          break;
        case 'patientCount':
          aVal = a.stat.patientCount;
          bVal = b.stat.patientCount;
          break;
        case 'appointmentCount':
          aVal = a.stat.appointmentCount;
          bVal = b.stat.appointmentCount;
          break;
        case 'activityScore':
          aVal = a.score;
          bVal = b.score;
          break;
        case 'lastSeen':
          aVal = a.daysSinceLastSeen;
          bVal = b.daysSinceLastSeen;
          break;
        case 'riskLevel':
          aVal = riskOrder[a.risk.level];
          bVal = riskOrder[b.risk.level];
          break;
      }
      if (typeof aVal === 'string') {
        return sortDir === 'asc' ? aVal.localeCompare(bVal as string) : (bVal as string).localeCompare(aVal);
      }
      return sortDir === 'asc' ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number);
    });
  }, [filtered, sortField, sortDir]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'clinicName' ? 'asc' : 'desc');
    }
  };

  // Power user spotlight (top 4)
  const powerUsers = useMemo(() =>
    classified
      .filter(c => c.risk.level === 'power-user')
      .sort((a, b) => b.score - a.score)
      .slice(0, 4),
    [classified]
  );

  // Max metrics for progress bars
  const maxPatients = Math.max(...stats.map(s => s.patientCount), 1);
  const maxAppointments = Math.max(...stats.map(s => s.appointmentCount), 1);

  const SortableHeader = ({
    field,
    label,
    icon,
    align = 'left'
  }: {
    field: SortField;
    label: string;
    icon?: React.ReactNode;
    align?: 'left' | 'center' | 'right';
  }) => {
    const isCurrent = sortField === field;
    return (
      <th
        onClick={() => handleSort(field)}
        style={{
          padding: '1rem 1.25rem',
          background: '#f8fafc',
          color: isCurrent ? 'var(--primary, #0061a3)' : '#64748b',
          fontSize: '0.72rem',
          fontWeight: 800,
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          textAlign: align,
          borderBottom: '2px solid rgba(0,0,0,0.05)',
          cursor: 'pointer',
          userSelect: 'none',
          transition: 'all 0.15s',
          whiteSpace: 'nowrap'
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', justifyContent: align === 'right' ? 'flex-end' : align === 'center' ? 'center' : 'flex-start' }}>
          {icon}
          <span>{label}</span>
          <ArrowUpDown size={12} style={{ opacity: isCurrent ? 1 : 0.35 }} />
          {isCurrent && (
            <span style={{ fontSize: '0.65rem', fontWeight: 800 }}>
              {sortDir === 'asc' ? '▲' : '▼'}
            </span>
          )}
        </div>
      </th>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>

      {/* ─── Modern Hero Header ─── */}
      <div
        style={{
          background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
          borderRadius: '1.5rem',
          padding: '1.5rem 1.75rem',
          border: '1px solid rgba(0,0,0,0.06)',
          boxShadow: '0 10px 30px -10px rgba(0,0,0,0.03)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1.25rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.15rem' }}>
          <div
            style={{
              width: '54px',
              height: '54px',
              borderRadius: '16px',
              background: 'linear-gradient(135deg, #f43f5e 0%, #e11d48 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 8px 20px -4px rgba(244, 63, 94, 0.4)',
              flexShrink: 0
            }}
          >
            <HeartPulse size={28} strokeWidth={2.2} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
              <span
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: '#e11d48',
                  background: '#ffe4e6',
                  padding: '0.15rem 0.55rem',
                  borderRadius: '1rem'
                }}
              >
                Churn Intelligence
              </span>
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>•</span>
              <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>
                {stats.length} Registered Clinics
              </span>
            </div>
            <h2 style={{ fontSize: '1.45rem', fontWeight: 800, margin: 0, color: '#0f172a', letterSpacing: '-0.02em' }}>
              Engagement & Churn-Risk Radar
            </h2>
            <p style={{ color: '#64748b', fontSize: '0.85rem', margin: '0.2rem 0 0 0', fontWeight: 500 }}>
              Detect inactive clinics before they churn and engage power users for annual plan upsells.
            </p>
          </div>
        </div>

        {/* Live Radar Status Indicator */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.6rem',
            background: '#ffffff',
            padding: '0.5rem 1rem',
            borderRadius: '2rem',
            border: '1px solid rgba(0,0,0,0.06)',
            boxShadow: '0 2px 8px rgba(0,0,0,0.02)'
          }}
        >
          <div
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background: '#10b981',
              boxShadow: '0 0 0 3px rgba(16, 185, 129, 0.2)'
            }}
          />
          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0f172a' }}>Radar Active</span>
        </div>
      </div>

      {/* ─── 4 Interactive Risk Stat Cards ─── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '1rem' }}>
        {[
          {
            key: 'at-risk' as RiskLevel,
            label: 'At-Risk',
            sublabel: 'Signed up 5–14d, zero usage',
            color: '#f43f5e',
            bg: 'rgba(244, 63, 94, 0.08)',
            border: '#f43f5e',
            icon: <AlertTriangle size={22} strokeWidth={2.2} />,
            hint: 'Needs immediate onboarding demo'
          },
          {
            key: 'dormant' as RiskLevel,
            label: 'Dormant',
            sublabel: '14+ days idle or zero activity',
            color: '#64748b',
            bg: 'rgba(100, 116, 139, 0.08)',
            border: '#64748b',
            icon: <Skull size={22} strokeWidth={2.2} />,
            hint: 'Re-activation broadcast needed'
          },
          {
            key: 'healthy' as RiskLevel,
            label: 'Healthy',
            sublabel: 'Active and using platform well',
            color: '#10b981',
            bg: 'rgba(16, 185, 129, 0.08)',
            border: '#10b981',
            icon: <HeartPulse size={22} strokeWidth={2.2} />,
            hint: 'Satisfied active doctors'
          },
          {
            key: 'power-user' as RiskLevel,
            label: 'Power Users',
            sublabel: 'High volume, score ≥ 50',
            color: '#8b5cf6',
            bg: 'rgba(139, 92, 246, 0.08)',
            border: '#8b5cf6',
            icon: <Zap size={22} strokeWidth={2.2} />,
            hint: 'Prime for Annual Plan upsell'
          },
        ].map(card => {
          const isSelected = filterPill === card.key;
          const count = counts[card.key];
          const pct = stats.length > 0 ? Math.round((count / stats.length) * 100) : 0;

          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setFilterPill(isSelected ? 'All' : card.key)}
              style={{
                background: isSelected ? card.bg : '#ffffff',
                borderRadius: '1.25rem',
                padding: '1.35rem 1.4rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.85rem',
                boxShadow: isSelected
                  ? `0 8px 25px -4px ${card.color}35`
                  : '0 4px 20px -4px rgba(0,0,0,0.03)',
                border: isSelected ? `2px solid ${card.color}` : '1.5px solid rgba(0,0,0,0.05)',
                cursor: 'pointer',
                transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                textAlign: 'left',
                position: 'relative',
                overflow: 'hidden'
              }}
              onMouseEnter={(e) => {
                if (!isSelected) {
                  e.currentTarget.style.transform = 'translateY(-3px)';
                  e.currentTarget.style.borderColor = `${card.color}40`;
                  e.currentTarget.style.boxShadow = `0 10px 25px -5px ${card.color}15`;
                }
              }}
              onMouseLeave={(e) => {
                if (!isSelected) {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.borderColor = 'rgba(0,0,0,0.05)';
                  e.currentTarget.style.boxShadow = '0 4px 20px -4px rgba(0,0,0,0.03)';
                }
              }}
            >
              {/* Top Accent line */}
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: '3px',
                  background: card.color
                }}
              />

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '12px',
                    background: card.bg,
                    color: card.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  {card.icon}
                </div>

                {/* Percentage pill */}
                <div
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    color: card.color,
                    background: isSelected ? '#ffffff' : card.bg,
                    padding: '0.2rem 0.6rem',
                    borderRadius: '1rem',
                    border: `1px solid ${card.color}25`
                  }}
                >
                  {pct}% of clinics
                </div>
              </div>

              <div>
                <div
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    color: '#64748b',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    marginBottom: '0.25rem'
                  }}
                >
                  {card.label}
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem' }}>
                  <div
                    style={{
                      fontSize: '2rem',
                      fontWeight: 800,
                      color: card.color,
                      lineHeight: 1,
                      letterSpacing: '-0.02em'
                    }}
                  >
                    {count}
                  </div>
                  <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600 }}>
                    {count === 1 ? 'clinic' : 'clinics'}
                  </span>
                </div>
                <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 500, marginTop: '0.4rem' }}>
                  {card.sublabel}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* ─── Risk Distribution Progress Card ─── */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '1.25rem',
          padding: '1.35rem 1.6rem',
          border: '1px solid rgba(0,0,0,0.06)',
          boxShadow: '0 8px 24px -6px rgba(0,0,0,0.02)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Portfolio Risk Breakdown
          </div>
          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#94a3b8' }}>
            {stats.length} clinics evaluated
          </span>
        </div>

        {/* Segmented Bar with rounded pill container */}
        <div
          style={{
            display: 'flex',
            height: '14px',
            borderRadius: '9999px',
            overflow: 'hidden',
            background: '#f1f5f9',
            padding: '2px',
            gap: '2px'
          }}
        >
          {stats.length > 0 ? (
            <>
              {counts['at-risk'] > 0 && (
                <div
                  style={{
                    width: `${(counts['at-risk'] / stats.length) * 100}%`,
                    background: 'linear-gradient(90deg, #f43f5e, #fb7185)',
                    borderRadius: '9999px',
                    transition: 'width 0.4s ease'
                  }}
                  title={`At-Risk: ${counts['at-risk']}`}
                />
              )}
              {counts['dormant'] > 0 && (
                <div
                  style={{
                    width: `${(counts['dormant'] / stats.length) * 100}%`,
                    background: 'linear-gradient(90deg, #64748b, #94a3b8)',
                    borderRadius: '9999px',
                    transition: 'width 0.4s ease'
                  }}
                  title={`Dormant: ${counts['dormant']}`}
                />
              )}
              {counts['healthy'] > 0 && (
                <div
                  style={{
                    width: `${(counts['healthy'] / stats.length) * 100}%`,
                    background: 'linear-gradient(90deg, #10b981, #34d399)',
                    borderRadius: '9999px',
                    transition: 'width 0.4s ease'
                  }}
                  title={`Healthy: ${counts['healthy']}`}
                />
              )}
              {counts['power-user'] > 0 && (
                <div
                  style={{
                    width: `${(counts['power-user'] / stats.length) * 100}%`,
                    background: 'linear-gradient(90deg, #8b5cf6, #a855f7)',
                    borderRadius: '9999px',
                    transition: 'width 0.4s ease'
                  }}
                  title={`Power Users: ${counts['power-user']}`}
                />
              )}
            </>
          ) : (
            <div style={{ width: '100%', background: '#e2e8f0', borderRadius: '9999px' }} />
          )}
        </div>

        {/* Legend */}
        <div style={{ display: 'flex', gap: '1.25rem', marginTop: '1rem', flexWrap: 'wrap' }}>
          {[
            { label: 'At-Risk', color: '#f43f5e', count: counts['at-risk'] },
            { label: 'Dormant', color: '#64748b', count: counts['dormant'] },
            { label: 'Healthy', color: '#10b981', count: counts['healthy'] },
            { label: 'Power Users', color: '#8b5cf6', count: counts['power-user'] },
          ].map(t => {
            const pct = stats.length > 0 ? Math.round((t.count / stats.length) * 100) : 0;
            return (
              <div
                key={t.label}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  color: '#475569'
                }}
              >
                <div style={{ width: '10px', height: '10px', borderRadius: '3px', background: t.color, flexShrink: 0 }} />
                <span>{t.label}:</span>
                <span style={{ fontWeight: 800, color: '#0f172a' }}>{t.count}</span>
                <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 500 }}>({pct}%)</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ─── Search + Filter Bar ─── */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem'
        }}
      >
        {/* Search Bar */}
        <div style={{ position: 'relative', flex: '1 1 320px', maxWidth: '440px', minWidth: '280px' }}>
          <Search
            size={18}
            style={{
              position: 'absolute',
              left: '1.1rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#94a3b8',
              pointerEvents: 'none'
            }}
          />
          <input
            type="text"
            placeholder="Search clinic, doctor name, email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              height: '46px',
              padding: '0 2.5rem 0 2.75rem',
              borderRadius: '2rem',
              border: '1.5px solid rgba(0,0,0,0.08)',
              background: '#ffffff',
              fontSize: '0.92rem',
              fontWeight: 500,
              color: 'var(--on-surface, #0f172a)',
              outline: 'none',
              boxShadow: '0 2px 10px rgba(0,0,0,0.02)',
              transition: 'all 0.2s'
            }}
            onFocus={(e) => {
              e.currentTarget.style.boxShadow = '0 0 0 3px rgba(0, 97, 163, 0.12)';
              e.currentTarget.style.borderColor = 'var(--primary, #0061a3)';
            }}
            onBlur={(e) => {
              e.currentTarget.style.boxShadow = '0 2px 10px rgba(0,0,0,0.02)';
              e.currentTarget.style.borderColor = 'rgba(0,0,0,0.08)';
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              style={{
                position: 'absolute',
                right: '0.85rem',
                top: '50%',
                transform: 'translateY(-50%)',
                background: '#f1f5f9',
                border: 'none',
                borderRadius: '50%',
                width: '22px',
                height: '22px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: '#64748b'
              }}
            >
              <X size={12} />
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div
          style={{
            display: 'flex',
            gap: '0.35rem',
            alignItems: 'center',
            background: '#f1f5f9',
            padding: '0.35rem',
            borderRadius: '2rem',
            border: '1px solid rgba(0,0,0,0.04)'
          }}
        >
          {([
            { key: 'All' as const, label: 'All', color: '#0f172a' },
            { key: 'at-risk' as const, label: 'At-Risk', color: '#f43f5e' },
            { key: 'dormant' as const, label: 'Dormant', color: '#64748b' },
            { key: 'healthy' as const, label: 'Healthy', color: '#10b981' },
            { key: 'power-user' as const, label: 'Power Users', color: '#8b5cf6' },
          ]).map(pill => {
            const isSelected = filterPill === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => setFilterPill(pill.key)}
                style={{
                  background: isSelected ? '#ffffff' : 'transparent',
                  color: isSelected ? pill.color : '#64748b',
                  padding: '0.45rem 1rem',
                  borderRadius: '1.5rem',
                  border: isSelected ? '1px solid rgba(0,0,0,0.06)' : '1px solid transparent',
                  cursor: 'pointer',
                  fontSize: '0.82rem',
                  fontWeight: isSelected ? 800 : 600,
                  transition: 'all 0.18s cubic-bezier(0.16, 1, 0.3, 1)',
                  boxShadow: isSelected ? '0 2px 8px rgba(0,0,0,0.06)' : 'none',
                  whiteSpace: 'nowrap',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem'
                }}
              >
                <span>{pill.label}</span>
                {pill.key !== 'All' && (
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      opacity: isSelected ? 1 : 0.65,
                      background: isSelected ? `${pill.color}15` : 'transparent',
                      padding: '0.1rem 0.4rem',
                      borderRadius: '1rem'
                    }}
                  >
                    {counts[pill.key]}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ─── Modern Clinic Table ─── */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '1.5rem',
          overflow: 'hidden',
          boxShadow: '0 10px 30px -10px rgba(0,0,0,0.04)',
          border: '1px solid rgba(0,0,0,0.06)'
        }}
      >
        <div style={{ overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: '920px' }}>
            <thead>
              <tr>
                <SortableHeader field="clinicName" label="Clinic & Doctor" />
                <SortableHeader field="daysSinceSignup" label="Age" icon={<Clock size={12} />} />
                <SortableHeader field="patientCount" label="Patients" icon={<Users size={12} />} />
                <SortableHeader field="appointmentCount" label="Appointments" icon={<CalendarDays size={12} />} />
                <SortableHeader field="activityScore" label="Score" icon={<Activity size={12} />} />
                <SortableHeader field="lastSeen" label="Last Active" />
                <SortableHeader field="riskLevel" label="Risk Status" />
                <th
                  style={{
                    padding: '1rem 1.25rem',
                    background: '#f8fafc',
                    color: '#64748b',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    textAlign: 'right',
                    borderBottom: '2px solid rgba(0,0,0,0.05)'
                  }}
                >
                  Direct Outreach
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '4.5rem 2rem', color: '#94a3b8' }}>
                    <div
                      style={{
                        width: '56px',
                        height: '56px',
                        borderRadius: '50%',
                        background: '#f1f5f9',
                        color: '#94a3b8',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: '1rem'
                      }}
                    >
                      <Search size={26} />
                    </div>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, color: '#0f172a' }}>
                      No clinics match your filters
                    </h3>
                    <p style={{ fontSize: '0.85rem', marginTop: '0.35rem' }}>
                      Try adjusting your search query or reset risk category filter.
                    </p>
                    <button
                      type="button"
                      onClick={() => { setSearchQuery(''); setFilterPill('All'); }}
                      className="btn btn-sm"
                      style={{ marginTop: '1rem', background: '#f1f5f9', border: '1px solid #e2e8f0', borderRadius: '0.5rem' }}
                    >
                      Reset Filters
                    </button>
                  </td>
                </tr>
              ) : (
                sorted.map((item, idx) => {
                  const { stat: s, risk, score, daysSinceSignup, daysSinceLastSeen } = item;
                  const activity = getUserActivityStatus(s.lastSeenAt);
                  const whatsappPhone = s.phone || waPhone;
                  const whatsappMsg = getWhatsAppMessage(s, risk);
                  const isLast = idx === sorted.length - 1;

                  return (
                    <tr
                      key={`${s.clinicId}-${idx}`}
                      style={{
                        borderBottom: isLast ? 'none' : '1px solid rgba(0,0,0,0.04)',
                        transition: 'background 0.15s'
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = '#ffffff')}
                    >
                      {/* Clinic & Doctor */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                          <div style={{ position: 'relative' }}>
                            <div
                              style={{
                                width: '42px',
                                height: '42px',
                                borderRadius: '12px',
                                background: `linear-gradient(135deg, ${risk.bg}, ${risk.bg.replace('0.08', '0.18')})`,
                                color: risk.color,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 800,
                                fontSize: '0.95rem',
                                border: `1px solid ${risk.border}`
                              }}
                            >
                              {(s.clinicName || 'C').charAt(0).toUpperCase()}
                            </div>
                            <span
                              title={activity.isOnline ? 'Online now' : `Last active ${activity.label}`}
                              style={{
                                position: 'absolute',
                                bottom: '-2px',
                                right: '-2px',
                                width: '11px',
                                height: '11px',
                                borderRadius: '50%',
                                background: activity.isOnline ? '#10b981' : '#cbd5e1',
                                border: '2px solid #ffffff'
                              }}
                            />
                          </div>
                          <div>
                            <div
                              style={{
                                fontWeight: 700,
                                color: '#0f172a',
                                fontSize: '0.92rem',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.45rem'
                              }}
                            >
                              <span>{s.clinicName || 'Unnamed Clinic'}</span>
                              {activity.isOnline && (
                                <span
                                  style={{
                                    background: '#d1fae5',
                                    color: '#059669',
                                    padding: '0.12rem 0.45rem',
                                    borderRadius: '1rem',
                                    fontSize: '0.62rem',
                                    fontWeight: 800,
                                    letterSpacing: '0.04em'
                                  }}
                                >
                                  ACTIVE NOW
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 500, marginTop: '0.1rem' }}>
                              {s.name && <span style={{ fontWeight: 600, color: '#475569' }}>{s.name} • </span>}
                              {s.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Age (Days Since Signup) */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        {daysSinceSignup >= 0 ? (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                            <span
                              style={{
                                fontWeight: 800,
                                fontSize: '0.92rem',
                                color:
                                  daysSinceSignup <= 3
                                    ? '#10b981'
                                    : daysSinceSignup <= 7
                                    ? '#f59e0b'
                                    : daysSinceSignup <= 14
                                    ? '#f43f5e'
                                    : '#475569'
                              }}
                            >
                              {daysSinceSignup}d
                            </span>
                            <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 500 }}>ago</span>
                          </div>
                        ) : (
                          <span style={{ color: '#cbd5e1', fontWeight: 600 }}>—</span>
                        )}
                      </td>

                      {/* Patients with sleek mini-bar */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <span
                            style={{
                              fontWeight: 800,
                              fontSize: '0.95rem',
                              color: s.patientCount === 0 ? '#f43f5e' : '#0ea5e9',
                              minWidth: '24px'
                            }}
                          >
                            {s.patientCount}
                          </span>
                          <div
                            style={{
                              width: '54px',
                              height: '5px',
                              borderRadius: '3px',
                              background: '#f1f5f9',
                              overflow: 'hidden'
                            }}
                          >
                            <div
                              style={{
                                width: `${Math.max((s.patientCount / maxPatients) * 100, s.patientCount > 0 ? 8 : 0)}%`,
                                height: '100%',
                                borderRadius: '3px',
                                background: s.patientCount === 0 ? '#fca5a5' : 'linear-gradient(90deg, #0ea5e9, #38bdf8)',
                                transition: 'width 0.4s ease'
                              }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Appointments with sleek mini-bar */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          <span
                            style={{
                              fontWeight: 800,
                              fontSize: '0.95rem',
                              color: s.appointmentCount === 0 ? '#f43f5e' : '#10b981',
                              minWidth: '24px'
                            }}
                          >
                            {s.appointmentCount}
                          </span>
                          <div
                            style={{
                              width: '54px',
                              height: '5px',
                              borderRadius: '3px',
                              background: '#f1f5f9',
                              overflow: 'hidden'
                            }}
                          >
                            <div
                              style={{
                                width: `${Math.max((s.appointmentCount / maxAppointments) * 100, s.appointmentCount > 0 ? 8 : 0)}%`,
                                height: '100%',
                                borderRadius: '3px',
                                background: s.appointmentCount === 0 ? '#fca5a5' : 'linear-gradient(90deg, #10b981, #34d399)',
                                transition: 'width 0.4s ease'
                              }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Activity Score */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            fontWeight: 800,
                            fontSize: '0.86rem',
                            padding: '0.25rem 0.6rem',
                            borderRadius: '0.6rem',
                            background:
                              score >= 50
                                ? 'rgba(139, 92, 246, 0.1)'
                                : score >= 20
                                ? 'rgba(14, 165, 233, 0.1)'
                                : score >= 5
                                ? 'rgba(245, 158, 11, 0.1)'
                                : 'rgba(244, 63, 94, 0.1)',
                            color:
                              score >= 50
                                ? '#7c3aed'
                                : score >= 20
                                ? '#0284c7'
                                : score >= 5
                                ? '#d97706'
                                : '#e11d48'
                          }}
                        >
                          {score >= 50 && <Zap size={12} fill="currentColor" />}
                          {score} pts
                        </span>
                      </td>

                      {/* Last Active */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <span
                          style={{
                            fontSize: '0.82rem',
                            fontWeight: 600,
                            color: activity.isOnline
                              ? '#059669'
                              : daysSinceLastSeen > 7
                              ? '#f43f5e'
                              : '#64748b',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem'
                          }}
                        >
                          <span
                            style={{
                              width: '6px',
                              height: '6px',
                              borderRadius: '50%',
                              background: activity.isOnline
                                ? '#10b981'
                                : daysSinceLastSeen > 7
                                ? '#f43f5e'
                                : '#94a3b8'
                            }}
                          />
                          {activity.isOnline ? 'Online' : activity.label}
                        </span>
                      </td>

                      {/* Risk Level Badge */}
                      <td style={{ padding: '1rem 1.25rem' }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            background: risk.bg,
                            color: risk.color,
                            border: `1px solid ${risk.border}`,
                            padding: '0.3rem 0.75rem',
                            borderRadius: '2rem',
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            textTransform: 'uppercase',
                            letterSpacing: '0.04em',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {risk.icon}
                          <span>{risk.label}</span>
                        </span>
                      </td>

                      {/* WhatsApp Outreach CTA */}
                      <td style={{ padding: '1rem 1.25rem', textAlign: 'right' }}>
                        {whatsappPhone ? (
                          <a
                            href={buildWhatsAppUrl(whatsappPhone, whatsappMsg)}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.45rem',
                              background:
                                risk.level === 'power-user'
                                  ? 'linear-gradient(135deg, #8b5cf6, #7c3aed)'
                                  : risk.level === 'at-risk'
                                  ? '#fff1f2'
                                  : risk.level === 'dormant'
                                  ? '#f1f5f9'
                                  : '#ecfdf5',
                              color:
                                risk.level === 'power-user'
                                  ? '#ffffff'
                                  : risk.level === 'at-risk'
                                  ? '#e11d48'
                                  : risk.level === 'dormant'
                                  ? '#475569'
                                  : '#059669',
                              border:
                                risk.level === 'power-user'
                                  ? 'none'
                                  : risk.level === 'at-risk'
                                  ? '1px solid #fecdd3'
                                  : risk.level === 'dormant'
                                  ? '1px solid #e2e8f0'
                                  : '1px solid #a7f3d0',
                              padding: '0.45rem 0.95rem',
                              borderRadius: '2rem',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                              textDecoration: 'none',
                              whiteSpace: 'nowrap',
                              boxShadow:
                                risk.level === 'power-user'
                                  ? '0 4px 12px rgba(139, 92, 246, 0.3)'
                                  : 'none'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.transform = 'scale(1.04)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.transform = 'scale(1)';
                            }}
                            title={`Send message to ${s.name || s.clinicName}`}
                          >
                            <MessageCircle size={13} />
                            <span>
                              {risk.level === 'at-risk'
                                ? 'Check-in'
                                : risk.level === 'dormant'
                                ? 'Re-engage'
                                : risk.level === 'power-user'
                                ? 'Upsell Plan'
                                : 'Message'}
                            </span>
                            <ExternalLink size={10} style={{ opacity: 0.6 }} />
                          </a>
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: '#cbd5e1', fontStyle: 'italic' }}>
                            No phone
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer */}
        {sorted.length > 0 && (
          <div
            style={{
              padding: '0.9rem 1.4rem',
              borderTop: '1px solid rgba(0,0,0,0.05)',
              background: '#f8fafc',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '0.78rem',
              color: '#64748b',
              fontWeight: 600
            }}
          >
            <span>
              Showing <strong style={{ color: '#0f172a' }}>{sorted.length}</strong> of {stats.length} clinics
            </span>
            <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
              Risk algorithm = signup age + active usage ratio + last seen timestamp
            </span>
          </div>
        )}
      </div>

      {/* ─── Power User Spotlight ─── */}
      {powerUsers.length > 0 && (
        <div style={{ marginTop: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.1rem' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)',
                color: '#d97706',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(217, 119, 6, 0.2)'
              }}
            >
              <Crown size={20} strokeWidth={2.2} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0, color: '#0f172a', letterSpacing: '-0.02em' }}>
                ⚡ Power User Spotlight
              </h3>
              <p style={{ fontSize: '0.8rem', color: '#64748b', margin: 0, fontWeight: 500 }}>
                Top {powerUsers.length} most active clinics — prime candidates for Annual Plan upgrades
              </p>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.15rem' }}>
            {powerUsers.map((item, idx) => {
              const { stat: s, score } = item;
              const whatsappPhone = s.phone || waPhone;
              const whatsappMsg = getWhatsAppMessage(s, item.risk);
              const activity = getUserActivityStatus(s.lastSeenAt);

              return (
                <div
                  key={s.clinicId}
                  style={{
                    background: '#ffffff',
                    borderRadius: '1.35rem',
                    padding: '1.4rem',
                    boxShadow: '0 10px 30px -10px rgba(0,0,0,0.04)',
                    border: idx === 0 ? '2px solid rgba(245, 158, 11, 0.4)' : '1px solid rgba(0,0,0,0.06)',
                    position: 'relative',
                    overflow: 'hidden',
                    transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-3px)';
                    e.currentTarget.style.boxShadow = '0 15px 35px -10px rgba(139, 92, 246, 0.12)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = '0 10px 30px -10px rgba(0,0,0,0.04)';
                  }}
                >
                  {/* Rank badge */}
                  {idx === 0 ? (
                    <div
                      style={{
                        position: 'absolute',
                        top: '1rem',
                        right: '1rem',
                        background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                        color: '#ffffff',
                        padding: '0.2rem 0.65rem',
                        borderRadius: '1rem',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        boxShadow: '0 2px 8px rgba(217, 119, 6, 0.3)'
                      }}
                    >
                      <Sparkles size={11} /> #1 TOP CLINIC
                    </div>
                  ) : (
                    <div
                      style={{
                        position: 'absolute',
                        top: '1rem',
                        right: '1rem',
                        background: '#f1f5f9',
                        color: '#64748b',
                        padding: '0.2rem 0.55rem',
                        borderRadius: '1rem',
                        fontSize: '0.68rem',
                        fontWeight: 700
                      }}
                    >
                      #{idx + 1}
                    </div>
                  )}

                  {/* Clinic Info */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '1.25rem' }}>
                    <div
                      style={{
                        width: '46px',
                        height: '46px',
                        borderRadius: '14px',
                        background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.15), rgba(168, 85, 247, 0.15))',
                        color: '#7c3aed',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 800,
                        fontSize: '1.1rem',
                        border: '1px solid rgba(139, 92, 246, 0.2)'
                      }}
                    >
                      {(s.clinicName || 'C').charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div
                        style={{
                          fontWeight: 800,
                          color: '#0f172a',
                          fontSize: '1rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.4rem'
                        }}
                      >
                        {s.clinicName || 'Unnamed Clinic'}
                        {activity.isOnline && (
                          <span
                            style={{
                              width: '8px',
                              height: '8px',
                              borderRadius: '50%',
                              background: '#10b981',
                              display: 'inline-block'
                            }}
                          />
                        )}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 500 }}>
                        {s.email}
                      </div>
                    </div>
                  </div>

                  {/* Metrics Grid */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr 1fr',
                      gap: '0.5rem',
                      background: '#f8fafc',
                      borderRadius: '1rem',
                      padding: '0.85rem 0.5rem',
                      marginBottom: '1rem',
                      border: '1px solid rgba(0,0,0,0.03)'
                    }}
                  >
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0ea5e9', lineHeight: 1 }}>
                        {s.patientCount}
                      </div>
                      <div style={{ fontSize: '0.65rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', marginTop: '0.25rem' }}>
                        Patients
                      </div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#10b981', lineHeight: 1 }}>
                        {s.appointmentCount}
                      </div>
                      <div style={{ fontSize: '0.65rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', marginTop: '0.25rem' }}>
                        Appts
                      </div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#8b5cf6', lineHeight: 1 }}>
                        {score}
                      </div>
                      <div style={{ fontSize: '0.65rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', marginTop: '0.25rem' }}>
                        Score
                      </div>
                    </div>
                  </div>

                  {/* CTA Button */}
                  {whatsappPhone ? (
                    <a
                      href={buildWhatsAppUrl(whatsappPhone, whatsappMsg)}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.5rem',
                        width: '100%',
                        padding: '0.75rem',
                        background: 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)',
                        color: '#ffffff',
                        borderRadius: '0.85rem',
                        fontSize: '0.85rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        textDecoration: 'none',
                        boxShadow: '0 4px 15px rgba(139, 92, 246, 0.25)',
                        transition: 'all 0.2s'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.boxShadow = '0 6px 20px rgba(139, 92, 246, 0.4)';
                        e.currentTarget.style.transform = 'scale(1.02)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.boxShadow = '0 4px 15px rgba(139, 92, 246, 0.25)';
                        e.currentTarget.style.transform = 'scale(1)';
                      }}
                    >
                      <MessageCircle size={16} />
                      <span>Offer Annual Plan</span>
                      <ChevronRight size={14} style={{ opacity: 0.7 }} />
                    </a>
                  ) : (
                    <div style={{ textAlign: 'center', fontSize: '0.75rem', color: '#cbd5e1', padding: '0.65rem' }}>
                      No phone on file
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

    </div>
  );
}
