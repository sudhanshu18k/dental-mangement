import React, { useState, useMemo } from 'react';
import {
  Search,
  Users,
  CalendarDays,
  TrendingUp,
  TrendingDown,
  Activity,
  AlertTriangle,
  Zap,
  Eye,
  MessageCircle,
  ArrowUpDown,
  Crown,
  HeartPulse,
  Skull,
  Sparkles,
  ExternalLink,
  Clock,
  ChevronRight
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
    return { level: 'power-user', label: 'Power User', color: '#8b5cf6', bg: 'rgba(139,92,246,0.08)', icon: <Zap size={14} /> };
  }

  // At-Risk: 5-14 days old with no usage
  if (daysSinceSignup >= 5 && daysSinceSignup < 14 && hasNoUsage) {
    return { level: 'at-risk', label: 'At-Risk', color: '#ef4444', bg: 'rgba(239,68,68,0.08)', icon: <AlertTriangle size={14} /> };
  }

  // Dormant: 14+ days old with no usage OR last seen 14+ days ago
  if ((daysSinceSignup >= 14 && hasNoUsage) || (daysSinceLastSeen >= 14)) {
    return { level: 'dormant', label: 'Dormant', color: '#475569', bg: 'rgba(71,85,105,0.08)', icon: <Skull size={14} /> };
  }

  // Healthy
  return { level: 'healthy', label: 'Healthy', color: '#10b981', bg: 'rgba(16,185,129,0.08)', icon: <HeartPulse size={14} /> };
}

function getWhatsAppMessage(s: AdminStats, risk: RiskMeta): string {
  const name = s.name || s.clinicName || 'Doctor';
  switch (risk.level) {
    case 'at-risk':
      return `Hi ${name}! 👋 We noticed you signed up for SmileSync but haven't added any patients yet. Need help getting started? We'd love to give you a quick walkthrough — it only takes 2 minutes!`;
    case 'dormant':
      return `Hi ${name}, it's been a while since you logged into SmileSync. We've added some great features recently — would you like a quick walkthrough? We're here to help your clinic grow! 🚀`;
    case 'power-user':
      return `Hi ${name}! 🌟 Your clinic is thriving on SmileSync with ${s.patientCount} patients! Have you considered our Annual Plan for savings? Let's chat about how we can support your growth even further.`;
    default:
      return `Hi ${name}! 👋 How's everything going with SmileSync? Let us know if there's anything we can help with!`;
  }
}

function buildWhatsAppUrl(phone: string, message: string): string {
  const cleanPhone = phone.replace(/[^0-9+]/g, '');
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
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
  const [sortField, setSortField] = useState<SortField>('riskLevel');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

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
      const matchesSearch = (c.stat.clinicName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.stat.email || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.stat.name || '').toLowerCase().includes(searchQuery.toLowerCase());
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
        case 'clinicName': aVal = (a.stat.clinicName || '').toLowerCase(); bVal = (b.stat.clinicName || '').toLowerCase(); break;
        case 'daysSinceSignup': aVal = a.daysSinceSignup; bVal = b.daysSinceSignup; break;
        case 'patientCount': aVal = a.stat.patientCount; bVal = b.stat.patientCount; break;
        case 'appointmentCount': aVal = a.stat.appointmentCount; bVal = b.stat.appointmentCount; break;
        case 'activityScore': aVal = a.score; bVal = b.score; break;
        case 'lastSeen': aVal = a.daysSinceLastSeen; bVal = b.daysSinceLastSeen; break;
        case 'riskLevel': aVal = riskOrder[a.risk.level]; bVal = riskOrder[b.risk.level]; break;
      }
      if (typeof aVal === 'string') return sortDir === 'asc' ? aVal.localeCompare(bVal as string) : (bVal as string).localeCompare(aVal);
      return sortDir === 'asc' ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number);
    });
  }, [filtered, sortField, sortDir]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir(field === 'clinicName' ? 'asc' : 'desc');
    }
  };

  // Power user spotlight (top 5)
  const powerUsers = useMemo(() =>
    classified
      .filter(c => c.risk.level === 'power-user')
      .sort((a, b) => b.score - a.score)
      .slice(0, 5),
    [classified]
  );

  // Max metrics for progress bars
  const maxPatients = Math.max(...stats.map(s => s.patientCount), 1);
  const maxAppointments = Math.max(...stats.map(s => s.appointmentCount), 1);

  const SortableHeader = ({ field, label, icon }: { field: SortField; label: string; icon?: React.ReactNode }) => (
    <th
      onClick={() => handleSort(field)}
      style={{
        padding: '1.25rem 1.5rem', background: '#f8fafc', color: sortField === field ? '#0f172a' : '#64748b',
        fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em',
        textAlign: 'left', borderBottom: '2px solid rgba(0,0,0,0.04)', cursor: 'pointer',
        userSelect: 'none', transition: 'color 0.2s', whiteSpace: 'nowrap'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
        {icon}
        {label}
        <ArrowUpDown size={13} style={{ opacity: sortField === field ? 1 : 0.3 }} />
        {sortField === field && <span style={{ fontSize: '0.65rem', opacity: 0.6 }}>{sortDir === 'asc' ? '↑' : '↓'}</span>}
      </div>
    </th>
  );

  return (
    <div className="animate-slide-up" style={{ animation: 'fadeIn 0.5s ease', display: 'flex', flexDirection: 'column', gap: '2rem' }}>

      {/* ─── Header ─── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <div style={{
          width: '56px', height: '56px', borderRadius: '16px',
          background: 'linear-gradient(135deg, rgba(239,68,68,0.1), rgba(245,158,11,0.1))',
          color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          <HeartPulse size={28} />
        </div>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, color: 'var(--on-surface)' }}>
            Engagement & Churn-Risk Radar
          </h2>
          <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem', margin: '0.2rem 0 0 0' }}>
            Identify at-risk clinics before they churn and spotlight power users for upselling.
          </p>
        </div>
      </div>

      {/* ─── Risk Distribution Cards ─── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '1rem' }}>
        {([
          { key: 'at-risk' as RiskLevel, label: 'At-Risk', sublabel: 'Signed up 5-14d, no usage', color: '#ef4444', bg: 'rgba(239,68,68,0.08)', icon: <AlertTriangle size={24} /> },
          { key: 'dormant' as RiskLevel, label: 'Dormant', sublabel: '14+ days idle or no usage', color: '#475569', bg: 'rgba(71,85,105,0.08)', icon: <Skull size={24} /> },
          { key: 'healthy' as RiskLevel, label: 'Healthy', sublabel: 'Using the platform well', color: '#10b981', bg: 'rgba(16,185,129,0.08)', icon: <HeartPulse size={24} /> },
          { key: 'power-user' as RiskLevel, label: 'Power Users', sublabel: 'Score ≥ 50, prime for upsell', color: '#8b5cf6', bg: 'rgba(139,92,246,0.08)', icon: <Zap size={24} /> },
        ]).map(card => (
          <button
            key={card.key}
            onClick={() => setFilterPill(filterPill === card.key ? 'All' : card.key)}
            style={{
              background: filterPill === card.key ? card.bg : '#ffffff',
              borderRadius: '1.25rem',
              padding: '1.25rem 1.5rem',
              display: 'flex', alignItems: 'center', gap: '1rem',
              boxShadow: filterPill === card.key ? `0 4px 20px ${card.bg}` : '0 4px 20px rgba(0,0,0,0.02)',
              border: filterPill === card.key ? `2px solid ${card.color}` : '2px solid transparent',
              cursor: 'pointer', transition: 'all 0.25s ease', textAlign: 'left'
            }}
          >
            <div style={{
              width: '48px', height: '48px', borderRadius: '14px',
              background: card.bg, color: card.color,
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
            }}>
              {card.icon}
            </div>
            <div>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.15rem' }}>
                {card.label}
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: card.color, lineHeight: 1 }}>
                {counts[card.key]}
              </div>
              <div style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 500, marginTop: '0.2rem' }}>
                {card.sublabel}
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* ─── Risk Distribution Bar ─── */}
      <div style={{ background: '#ffffff', borderRadius: '1.25rem', padding: '1.25rem 1.5rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
        <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          Risk Distribution
        </div>
        <div style={{ display: 'flex', height: '12px', borderRadius: '6px', overflow: 'hidden', background: '#f1f5f9' }}>
          {stats.length > 0 && (<>
            <div style={{ width: `${(counts['at-risk'] / stats.length) * 100}%`, background: '#ef4444', transition: 'width 0.5s ease' }} title={`At-Risk: ${counts['at-risk']}`} />
            <div style={{ width: `${(counts['dormant'] / stats.length) * 100}%`, background: '#475569', transition: 'width 0.5s ease' }} title={`Dormant: ${counts['dormant']}`} />
            <div style={{ width: `${(counts['healthy'] / stats.length) * 100}%`, background: '#10b981', transition: 'width 0.5s ease' }} title={`Healthy: ${counts['healthy']}`} />
            <div style={{ width: `${(counts['power-user'] / stats.length) * 100}%`, background: '#8b5cf6', transition: 'width 0.5s ease' }} title={`Power Users: ${counts['power-user']}`} />
          </>)}
        </div>
        <div style={{ display: 'flex', gap: '1.5rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
          {[
            { label: 'At-Risk', color: '#ef4444', count: counts['at-risk'] },
            { label: 'Dormant', color: '#475569', count: counts['dormant'] },
            { label: 'Healthy', color: '#10b981', count: counts['healthy'] },
            { label: 'Power Users', color: '#8b5cf6', count: counts['power-user'] },
          ].map(t => (
            <div key={t.label} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>
              <div style={{ width: '10px', height: '10px', borderRadius: '3px', background: t.color }} />
              {t.label}: <span style={{ fontWeight: 800, color: 'var(--on-surface)' }}>{t.count}</span>
              <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                ({stats.length > 0 ? Math.round((t.count / stats.length) * 100) : 0}%)
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* ─── Search + Filters ─── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ position: 'relative', width: '100%', maxWidth: '400px' }}>
          <Search size={18} style={{ position: 'absolute', left: '1.25rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input
            type="text"
            placeholder="Search by clinic, doctor name, or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%', padding: '0.85rem 1.25rem 0.85rem 3rem',
              borderRadius: '2rem', border: '1px solid rgba(0,0,0,0.05)',
              background: '#ffffff', fontSize: '0.95rem', fontWeight: 500,
              color: 'var(--on-surface)', outline: 'none',
              boxShadow: '0 4px 15px rgba(0,0,0,0.03)', transition: 'all 0.2s'
            }}
            onFocus={(e) => { e.currentTarget.style.boxShadow = '0 4px 20px rgba(14,165,233,0.1)'; e.currentTarget.style.borderColor = 'rgba(14,165,233,0.2)'; }}
            onBlur={(e) => { e.currentTarget.style.boxShadow = '0 4px 15px rgba(0,0,0,0.03)'; e.currentTarget.style.borderColor = 'rgba(0,0,0,0.05)'; }}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', background: '#f8fafc', padding: '0.4rem', borderRadius: '2rem', border: '1px solid rgba(0,0,0,0.03)' }}>
          {([
            { key: 'All' as const, label: 'All', color: '#6366f1' },
            { key: 'at-risk' as const, label: 'At-Risk', color: '#ef4444' },
            { key: 'dormant' as const, label: 'Dormant', color: '#475569' },
            { key: 'healthy' as const, label: 'Healthy', color: '#10b981' },
            { key: 'power-user' as const, label: 'Power Users', color: '#8b5cf6' },
          ]).map(pill => (
            <button
              key={pill.key}
              onClick={() => setFilterPill(pill.key)}
              style={{
                background: filterPill === pill.key ? '#ffffff' : 'transparent',
                color: filterPill === pill.key ? pill.color : '#64748b',
                padding: '0.5rem 1.25rem', borderRadius: '1.5rem', border: 'none',
                cursor: 'pointer', fontSize: '0.85rem',
                fontWeight: filterPill === pill.key ? 800 : 600,
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                boxShadow: filterPill === pill.key ? '0 4px 15px rgba(0, 0, 0, 0.05)' : 'none',
                whiteSpace: 'nowrap'
              }}
            >
              {pill.label}
              {pill.key !== 'All' && <span style={{ marginLeft: '0.3rem', opacity: 0.6 }}>({counts[pill.key]})</span>}
            </button>
          ))}
        </div>
      </div>

      {/* ─── Main Table ─── */}
      <div style={{
        background: '#ffffff', borderRadius: '1.5rem', overflow: 'hidden',
        boxShadow: '0 10px 40px rgba(0,0,0,0.03)', border: '1px solid rgba(0,0,0,0.03)'
      }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: '1000px' }}>
            <thead>
              <tr>
                <SortableHeader field="clinicName" label="Clinic" />
                <SortableHeader field="daysSinceSignup" label="Age" icon={<Clock size={13} />} />
                <SortableHeader field="patientCount" label="Patients" icon={<Users size={13} />} />
                <SortableHeader field="appointmentCount" label="Appointments" icon={<CalendarDays size={13} />} />
                <SortableHeader field="activityScore" label="Score" icon={<Activity size={13} />} />
                <SortableHeader field="lastSeen" label="Last Active" />
                <SortableHeader field="riskLevel" label="Risk Level" />
                <th style={{
                  padding: '1.25rem 1.5rem', background: '#f8fafc', color: '#64748b',
                  fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em',
                  textAlign: 'right', borderBottom: '2px solid rgba(0,0,0,0.04)'
                }}>
                  Outreach
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '5rem 2rem', color: '#94a3b8' }}>
                    <HeartPulse size={48} style={{ marginBottom: '1rem', opacity: 0.15 }} />
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--on-surface)' }}>No Clinics Found</h3>
                    <p style={{ fontSize: '0.85rem', marginTop: '0.4rem' }}>Try adjusting your search or filter.</p>
                  </td>
                </tr>
              ) : sorted.map((item, idx) => {
                const { stat: s, risk, score, daysSinceSignup, daysSinceLastSeen } = item;
                const activity = getUserActivityStatus(s.lastSeenAt);
                const whatsappPhone = s.phone || waPhone;
                const whatsappMsg = getWhatsAppMessage(s, risk);
                const isLast = idx === sorted.length - 1;

                return (
                  <tr
                    key={`${s.clinicId}-${idx}`}
                    style={{
                      borderBottom: isLast ? 'none' : '1px solid rgba(0,0,0,0.03)',
                      transition: 'background 0.15s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = '#f8fafc'}
                    onMouseLeave={(e) => e.currentTarget.style.background = '#ffffff'}
                  >
                    {/* Clinic */}
                    <td style={{ padding: '1.1rem 1.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div style={{ position: 'relative' }}>
                          <div style={{
                            width: '38px', height: '38px', borderRadius: '10px',
                            background: `linear-gradient(135deg, ${risk.bg}, ${risk.bg.replace('0.08', '0.15')})`,
                            color: risk.color,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontWeight: 800, fontSize: '0.85rem'
                          }}>
                            {(s.clinicName || 'C').charAt(0).toUpperCase()}
                          </div>
                          <span
                            title={activity.isOnline ? 'Online' : `Last active ${activity.label}`}
                            style={{
                              position: 'absolute', bottom: '-2px', right: '-2px',
                              width: '10px', height: '10px', borderRadius: '50%',
                              background: activity.isOnline ? '#10b981' : '#cbd5e1',
                              border: '2px solid #ffffff'
                            }}
                          />
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, color: 'var(--on-surface)', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            {s.clinicName || 'Unnamed Clinic'}
                            {activity.isOnline && (
                              <span style={{
                                background: '#d1fae5', color: '#059669',
                                padding: '0.1rem 0.4rem', borderRadius: '1rem',
                                fontSize: '0.6rem', fontWeight: 800, textTransform: 'uppercase'
                              }}>
                                ACTIVE NOW
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 500 }}>
                            {s.name && <span style={{ fontWeight: 600 }}>{s.name} · </span>}
                            {s.email}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Days Since Signup */}
                    <td style={{ padding: '1.1rem 1.5rem' }}>
                      {daysSinceSignup >= 0 ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <span style={{
                            fontWeight: 800, fontSize: '0.95rem',
                            color: daysSinceSignup <= 3 ? '#10b981' : daysSinceSignup <= 7 ? '#f59e0b' : daysSinceSignup <= 14 ? '#ef4444' : '#475569'
                          }}>
                            {daysSinceSignup}d
                          </span>
                          <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 500 }}>ago</span>
                        </div>
                      ) : (
                        <span style={{ color: '#cbd5e1', fontWeight: 600 }}>—</span>
                      )}
                    </td>

                    {/* Patients */}
                    <td style={{ padding: '1.1rem 1.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <span style={{ fontWeight: 800, fontSize: '1rem', color: s.patientCount === 0 ? '#ef4444' : '#0ea5e9', minWidth: '30px' }}>
                          {s.patientCount}
                        </span>
                        <div style={{ flex: 1, height: '6px', borderRadius: '3px', background: '#f1f5f9', minWidth: '50px' }}>
                          <div style={{
                            width: `${(s.patientCount / maxPatients) * 100}%`, height: '100%', borderRadius: '3px',
                            background: s.patientCount === 0 ? '#fca5a5' : 'linear-gradient(90deg, #0ea5e9, #06b6d4)',
                            transition: 'width 0.5s ease'
                          }} />
                        </div>
                      </div>
                    </td>

                    {/* Appointments */}
                    <td style={{ padding: '1.1rem 1.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <span style={{ fontWeight: 800, fontSize: '1rem', color: s.appointmentCount === 0 ? '#ef4444' : '#10b981', minWidth: '30px' }}>
                          {s.appointmentCount}
                        </span>
                        <div style={{ flex: 1, height: '6px', borderRadius: '3px', background: '#f1f5f9', minWidth: '50px' }}>
                          <div style={{
                            width: `${(s.appointmentCount / maxAppointments) * 100}%`, height: '100%', borderRadius: '3px',
                            background: s.appointmentCount === 0 ? '#fca5a5' : 'linear-gradient(90deg, #10b981, #34d399)',
                            transition: 'width 0.5s ease'
                          }} />
                        </div>
                      </div>
                    </td>

                    {/* Activity Score */}
                    <td style={{ padding: '1.1rem 1.5rem' }}>
                      <span style={{
                        fontWeight: 800, fontSize: '1.1rem',
                        color: score >= 50 ? '#8b5cf6' : score >= 20 ? '#0ea5e9' : score >= 5 ? '#f59e0b' : '#ef4444'
                      }}>
                        {score}
                      </span>
                    </td>

                    {/* Last Active */}
                    <td style={{ padding: '1.1rem 1.5rem' }}>
                      <span style={{
                        fontSize: '0.85rem', fontWeight: 600,
                        color: activity.isOnline ? '#059669' : daysSinceLastSeen > 7 ? '#ef4444' : '#64748b'
                      }}>
                        {activity.isOnline ? '🟢 Online' : activity.label}
                      </span>
                    </td>

                    {/* Risk Level */}
                    <td style={{ padding: '1.1rem 1.5rem' }}>
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                        background: risk.bg, color: risk.color,
                        padding: '0.3rem 0.75rem', borderRadius: '2rem',
                        fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.03em',
                        whiteSpace: 'nowrap'
                      }}>
                        {risk.icon} {risk.label}
                      </span>
                    </td>

                    {/* WhatsApp Outreach */}
                    <td style={{ padding: '1.1rem 1.5rem', textAlign: 'right' }}>
                      {whatsappPhone ? (
                        <a
                          href={buildWhatsAppUrl(whatsappPhone, whatsappMsg)}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
                            background: risk.level === 'at-risk' ? '#fef2f2' : risk.level === 'dormant' ? '#f1f5f9' : risk.level === 'power-user' ? 'rgba(139,92,246,0.06)' : '#f0fdf4',
                            color: risk.level === 'at-risk' ? '#dc2626' : risk.level === 'dormant' ? '#475569' : risk.level === 'power-user' ? '#7c3aed' : '#059669',
                            border: 'none', padding: '0.5rem 1rem',
                            borderRadius: '2rem', fontSize: '0.78rem', fontWeight: 700,
                            cursor: 'pointer', transition: 'all 0.2s', textDecoration: 'none',
                            whiteSpace: 'nowrap'
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.04)'; e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.08)'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; e.currentTarget.style.boxShadow = 'none'; }}
                          title={`Send WhatsApp message to ${s.name || s.clinicName}`}
                        >
                          <MessageCircle size={14} />
                          {risk.level === 'at-risk' ? 'Check-in' : risk.level === 'dormant' ? 'Re-engage' : risk.level === 'power-user' ? 'Upsell' : 'Message'}
                          <ExternalLink size={11} style={{ opacity: 0.5 }} />
                        </a>
                      ) : (
                        <span style={{ fontSize: '0.75rem', color: '#cbd5e1', fontStyle: 'italic' }}>No phone</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        {sorted.length > 0 && (
          <div style={{
            padding: '1rem 1.5rem', borderTop: '1px solid rgba(0,0,0,0.04)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600
          }}>
            <span>Showing {sorted.length} of {stats.length} clinics</span>
            <span>Risk = signup age + usage data + activity recency</span>
          </div>
        )}
      </div>

      {/* ─── Power User Spotlight ─── */}
      {powerUsers.length > 0 && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
            <div style={{
              width: '40px', height: '40px', borderRadius: '12px',
              background: 'linear-gradient(135deg, rgba(139,92,246,0.1), rgba(168,85,247,0.1))',
              color: '#8b5cf6', display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <Crown size={20} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: 'var(--on-surface)' }}>
                ⚡ Power User Spotlight
              </h3>
              <p style={{ fontSize: '0.8rem', color: '#64748b', margin: 0 }}>
                Top {powerUsers.length} most active clinics — prime candidates for Annual Plan conversion
              </p>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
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
                    borderRadius: '1.25rem',
                    padding: '1.5rem',
                    boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
                    border: idx === 0 ? '2px solid rgba(139,92,246,0.2)' : '1px solid rgba(0,0,0,0.03)',
                    position: 'relative',
                    overflow: 'hidden',
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 8px 30px rgba(0,0,0,0.06)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 4px 20px rgba(0,0,0,0.03)'; }}
                >
                  {/* Rank badge */}
                  {idx === 0 && (
                    <div style={{
                      position: 'absolute', top: '0.75rem', right: '0.75rem',
                      background: 'linear-gradient(135deg, #f59e0b, #eab308)',
                      color: '#ffffff', padding: '0.2rem 0.6rem',
                      borderRadius: '1rem', fontSize: '0.65rem', fontWeight: 800,
                      display: 'flex', alignItems: 'center', gap: '0.25rem'
                    }}>
                      <Sparkles size={10} /> #1
                    </div>
                  )}
                  {idx > 0 && (
                    <div style={{
                      position: 'absolute', top: '0.75rem', right: '0.75rem',
                      background: '#f1f5f9', color: '#64748b', padding: '0.2rem 0.5rem',
                      borderRadius: '1rem', fontSize: '0.65rem', fontWeight: 700
                    }}>
                      #{idx + 1}
                    </div>
                  )}

                  {/* Clinic Info */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
                    <div style={{
                      width: '42px', height: '42px', borderRadius: '12px',
                      background: 'linear-gradient(135deg, rgba(139,92,246,0.15), rgba(168,85,247,0.15))',
                      color: '#8b5cf6',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontWeight: 800, fontSize: '1rem'
                    }}>
                      {(s.clinicName || 'C').charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div style={{ fontWeight: 800, color: 'var(--on-surface)', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        {s.clinicName || 'Unnamed Clinic'}
                        {activity.isOnline && <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{s.email}</div>
                    </div>
                  </div>

                  {/* Metrics */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem', marginBottom: '1.25rem' }}>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0ea5e9', lineHeight: 1 }}>{s.patientCount}</div>
                      <div style={{ fontSize: '0.65rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.03em', marginTop: '0.2rem' }}>Patients</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#10b981', lineHeight: 1 }}>{s.appointmentCount}</div>
                      <div style={{ fontSize: '0.65rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.03em', marginTop: '0.2rem' }}>Appts</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#8b5cf6', lineHeight: 1 }}>{score}</div>
                      <div style={{ fontSize: '0.65rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.03em', marginTop: '0.2rem' }}>Score</div>
                    </div>
                  </div>

                  {/* Activity bar */}
                  <div style={{ marginBottom: '1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                      <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Activity</span>
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#8b5cf6' }}>{Math.min(Math.round((score / 100) * 100), 100)}%</span>
                    </div>
                    <div style={{ height: '6px', borderRadius: '3px', background: '#f1f5f9' }}>
                      <div style={{
                        width: `${Math.min((score / 100) * 100, 100)}%`, height: '100%', borderRadius: '3px',
                        background: 'linear-gradient(90deg, #8b5cf6, #a78bfa)',
                        transition: 'width 0.5s ease'
                      }} />
                    </div>
                  </div>

                  {/* CTA */}
                  {whatsappPhone ? (
                    <a
                      href={buildWhatsAppUrl(whatsappPhone, whatsappMsg)}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                        width: '100%', padding: '0.75rem',
                        background: 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)',
                        color: '#ffffff', border: 'none',
                        borderRadius: '0.75rem', fontSize: '0.85rem', fontWeight: 700,
                        cursor: 'pointer', textDecoration: 'none',
                        boxShadow: '0 4px 15px rgba(139,92,246,0.2)',
                        transition: 'all 0.2s'
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.boxShadow = '0 6px 20px rgba(139,92,246,0.3)'; e.currentTarget.style.transform = 'scale(1.02)'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.boxShadow = '0 4px 15px rgba(139,92,246,0.2)'; e.currentTarget.style.transform = 'scale(1)'; }}
                    >
                      <MessageCircle size={16} />
                      Offer Annual Plan
                      <ChevronRight size={14} style={{ opacity: 0.7 }} />
                    </a>
                  ) : (
                    <div style={{ textAlign: 'center', fontSize: '0.75rem', color: '#cbd5e1', padding: '0.75rem' }}>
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
