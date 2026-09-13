'use client';

import React, { useState, useEffect } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Patient, Appointment, Invoice } from '@/types';
import { AdminStats } from '../types';
import { getUserActivityStatus } from './AdminUsersTab';
import { 
  BarChart3, 
  Users, 
  CalendarDays, 
  FileText, 
  Activity, 
  TrendingUp, 
  TrendingDown, 
  ArrowUpDown, 
  Search, 
  Eye, 
  X, 
  Loader2 
} from 'lucide-react';

type SortField = 'clinicName' | 'patientCount' | 'appointmentCount' | 'invoiceCount' | 'activityScore' | 'subStatus';
type SortDir = 'asc' | 'desc';

function getActivityScore(s: AdminStats): number {
  return s.patientCount * 2 + s.appointmentCount * 3 + s.invoiceCount * 1;
}

function getActivityTier(score: number): { label: string; color: string; bg: string; icon: React.ReactNode } {
  if (score >= 50) return { label: 'Power User', color: '#059669', bg: 'rgba(16,185,129,0.08)', icon: <TrendingUp size={14} /> };
  if (score >= 20) return { label: 'Active', color: '#0ea5e9', bg: 'rgba(14,165,233,0.08)', icon: <Activity size={14} /> };
  if (score >= 5)  return { label: 'Low Usage', color: '#f59e0b', bg: 'rgba(245,158,11,0.08)', icon: <TrendingDown size={14} /> };
  return { label: 'Dormant', color: '#ef4444', bg: 'rgba(239,68,68,0.08)', icon: <TrendingDown size={14} /> };
}

interface AdminAnalyticsTabProps {
  stats: AdminStats[];
}

export const AdminAnalyticsTab: React.FC<AdminAnalyticsTabProps> = ({ stats }) => {
  const [sortField, setSortField] = useState<SortField>('activityScore');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [analyticSearch, setAnalyticSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('All');
  const [selectedClinic, setSelectedClinic] = useState<AdminStats | null>(null);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const totalPatients = stats.reduce((a, s) => a + s.patientCount, 0);
  const totalAppointments = stats.reduce((a, s) => a + s.appointmentCount, 0);
  const totalInvoices = stats.reduce((a, s) => a + s.invoiceCount, 0);
  const maxPatients = Math.max(...stats.map(s => s.patientCount), 1);
  const maxAppointments = Math.max(...stats.map(s => s.appointmentCount), 1);
  const maxInvoices = Math.max(...stats.map(s => s.invoiceCount), 1);

  const scoredStats = stats.map(s => ({ ...s, activityScore: getActivityScore(s) }));

  const filtered = scoredStats.filter(s => {
    const matchesSearch = (s.clinicName || '').toLowerCase().includes(analyticSearch.toLowerCase()) ||
      (s.email || '').toLowerCase().includes(analyticSearch.toLowerCase());
    if (!matchesSearch) return false;
    if (tierFilter === 'All') return true;
    const tier = getActivityTier(s.activityScore);
    return tier.label === tierFilter;
  });

  const sorted = [...filtered].sort((a, b) => {
    let aVal: number | string = 0, bVal: number | string = 0;
    switch (sortField) {
      case 'clinicName': aVal = (a.clinicName || '').toLowerCase(); bVal = (b.clinicName || '').toLowerCase(); break;
      case 'patientCount': aVal = a.patientCount; bVal = b.patientCount; break;
      case 'appointmentCount': aVal = a.appointmentCount; bVal = b.appointmentCount; break;
      case 'invoiceCount': aVal = a.invoiceCount; bVal = b.invoiceCount; break;
      case 'activityScore': aVal = a.activityScore; bVal = b.activityScore; break;
      case 'subStatus': aVal = a.subStatus; bVal = b.subStatus; break;
    }
    if (typeof aVal === 'string') return sortDir === 'asc' ? aVal.localeCompare(bVal as string) : (bVal as string).localeCompare(aVal);
    return sortDir === 'asc' ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number);
  });

  const tierCounts = {
    'Power User': scoredStats.filter(s => getActivityTier(s.activityScore).label === 'Power User').length,
    'Active': scoredStats.filter(s => getActivityTier(s.activityScore).label === 'Active').length,
    'Low Usage': scoredStats.filter(s => getActivityTier(s.activityScore).label === 'Low Usage').length,
    'Dormant': scoredStats.filter(s => getActivityTier(s.activityScore).label === 'Dormant').length,
  };

  const SortableHeader = ({ field, label, icon }: { field: SortField; label: string; icon?: React.ReactNode }) => (
    <th
      onClick={() => handleSort(field)}
      style={{
        padding: '1.25rem 1.5rem', background: '#f8fafc', color: sortField === field ? '#0f172a' : '#64748b',
        fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em',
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
    <div className="animate-slide-up" style={{ animation: 'fadeIn 0.5s ease' }}>
      {/* Detail Modal */}
      {selectedClinic && (
        <ClinicDetailModal clinic={selectedClinic} onClose={() => setSelectedClinic(null)} />
      )}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
        <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: 'linear-gradient(135deg, rgba(14,165,233,0.1), rgba(6,182,212,0.1))', color: '#0ea5e9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <BarChart3 size={28} />
        </div>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, color: 'var(--on-surface)' }}>Clinic Usage Analytics</h2>
          <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.9rem', margin: '0.2rem 0 0 0' }}>Click on any clinic to view full detailed lists of Patients, Appointments, and Invoices.</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        <div style={{ background: '#ffffff', borderRadius: '1.25rem', padding: '1.25rem 1.5rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)', borderLeft: '4px solid #0ea5e9' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.5rem' }}>Total Patients</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#0ea5e9', lineHeight: 1 }}>{totalPatients.toLocaleString()}</div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.3rem' }}>across {stats.length} clinics</div>
        </div>
        <div style={{ background: '#ffffff', borderRadius: '1.25rem', padding: '1.25rem 1.5rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)', borderLeft: '4px solid #10b981' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.5rem' }}>Total Appointments</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#10b981', lineHeight: 1 }}>{totalAppointments.toLocaleString()}</div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.3rem' }}>scheduled + completed</div>
        </div>
        <div style={{ background: '#ffffff', borderRadius: '1.25rem', padding: '1.25rem 1.5rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)', borderLeft: '4px solid #8b5cf6' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.5rem' }}>Total Invoices</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#8b5cf6', lineHeight: 1 }}>{totalInvoices.toLocaleString()}</div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.3rem' }}>generated across platform</div>
        </div>
        <div style={{ background: '#ffffff', borderRadius: '1.25rem', padding: '1.25rem 1.5rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)', borderLeft: '4px solid #f59e0b' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.5rem' }}>Avg Score</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#f59e0b', lineHeight: 1 }}>{stats.length > 0 ? Math.round(scoredStats.reduce((a, s) => a + s.activityScore, 0) / stats.length) : 0}</div>
          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.3rem' }}>activity score per clinic</div>
        </div>
      </div>

      {/* Tier Distribution Bar */}
      <div style={{ background: '#ffffff', borderRadius: '1.25rem', padding: '1.25rem 1.5rem', marginBottom: '2rem', boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
        <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Usage Distribution</div>
        <div style={{ display: 'flex', height: '12px', borderRadius: '6px', overflow: 'hidden', background: '#f1f5f9' }}>
          {stats.length > 0 && (
            <>
              <div style={{ width: `${(tierCounts['Power User'] / stats.length) * 100}%`, background: '#059669', transition: 'width 0.5s ease' }} title={`Power Users: ${tierCounts['Power User']}`} />
              <div style={{ width: `${(tierCounts['Active'] / stats.length) * 100}%`, background: '#0ea5e9', transition: 'width 0.5s ease' }} title={`Active: ${tierCounts['Active']}`} />
              <div style={{ width: `${(tierCounts['Low Usage'] / stats.length) * 100}%`, background: '#f59e0b', transition: 'width 0.5s ease' }} title={`Low Usage: ${tierCounts['Low Usage']}`} />
              <div style={{ width: `${(tierCounts['Dormant'] / stats.length) * 100}%`, background: '#ef4444', transition: 'width 0.5s ease' }} title={`Dormant: ${tierCounts['Dormant']}`} />
            </>
          )}
        </div>
        <div style={{ display: 'flex', gap: '1.5rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
          {[
            { label: 'Power User', color: '#059669', count: tierCounts['Power User'] },
            { label: 'Active', color: '#0ea5e9', count: tierCounts['Active'] },
            { label: 'Low Usage', color: '#f59e0b', count: tierCounts['Low Usage'] },
            { label: 'Dormant', color: '#ef4444', count: tierCounts['Dormant'] },
          ].map(t => (
            <div key={t.label} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>
              <div style={{ width: '10px', height: '10px', borderRadius: '3px', background: t.color }} />
              {t.label}: <span style={{ fontWeight: 800, color: 'var(--on-surface)' }}>{t.count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Filters Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ position: 'relative' }}>
          <Search size={18} style={{ position: 'absolute', left: '1.25rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input
            type="text"
            placeholder="Search clinic or email..."
            value={analyticSearch}
            onChange={(e) => setAnalyticSearch(e.target.value)}
            style={{ width: '360px', padding: '0.75rem 1.25rem 0.75rem 3rem', borderRadius: 'var(--radius-full)', border: 'none', background: 'var(--surface-container-lowest)', fontSize: '0.9rem', color: 'var(--on-surface)', outline: 'none', boxShadow: '0 2px 10px rgba(0,0,0,0.02)' }}
          />
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '0.85rem', fontWeight: 600 }}>
          {['All', 'Power User', 'Active', 'Low Usage', 'Dormant'].map(pill => {
            const pillColors: Record<string, string> = { 'All': '#6366f1', 'Power User': '#059669', 'Active': '#0ea5e9', 'Low Usage': '#f59e0b', 'Dormant': '#ef4444' };
            return (
              <button
                key={pill}
                onClick={() => setTierFilter(pill)}
                style={{
                  background: tierFilter === pill ? pillColors[pill] : 'transparent',
                  color: tierFilter === pill ? '#ffffff' : '#64748b',
                  padding: '0.4rem 1rem',
                  borderRadius: 'var(--radius-full)',
                  border: tierFilter === pill ? 'none' : '1px solid rgba(0,0,0,0.06)',
                  cursor: 'pointer',
                  fontWeight: tierFilter === pill ? 700 : 600,
                  transition: 'all 0.2s ease',
                  fontSize: '0.8rem'
                }}
              >
                {pill} {pill !== 'All' && `(${tierCounts[pill as keyof typeof tierCounts] ?? 0})`}
              </button>
            );
          })}
        </div>
      </div>

      {/* Analytics Table */}
      <div style={{ background: '#ffffff', borderRadius: '1.5rem', overflow: 'hidden', boxShadow: '0 10px 40px rgba(0,0,0,0.03)' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: '900px' }}>
            <thead>
              <tr>
                <SortableHeader field="clinicName" label="Clinic" />
                <SortableHeader field="patientCount" label="Patients" icon={<Users size={14} />} />
                <SortableHeader field="appointmentCount" label="Appointments" icon={<CalendarDays size={14} />} />
                <SortableHeader field="invoiceCount" label="Invoices" icon={<FileText size={14} />} />
                <SortableHeader field="activityScore" label="Activity Score" icon={<Activity size={14} />} />
                <SortableHeader field="subStatus" label="Status" />
                <th style={{ padding: '1.25rem 1.5rem', background: '#f8fafc', color: '#64748b', fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sorted.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8' }}>
                    <BarChart3 size={48} style={{ marginBottom: '1rem', opacity: 0.15 }} />
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0, color: 'var(--on-surface)' }}>No Clinics Found</h3>
                    <p style={{ fontSize: '0.85rem', marginTop: '0.4rem' }}>Try adjusting your search or filter.</p>
                  </td>
                </tr>
              ) : sorted.map((s, idx) => {
                const tier = getActivityTier(s.activityScore);
                const statusColors: Record<string, { bg: string; text: string }> = {
                  active: { bg: '#d1fae5', text: '#059669' }, manual: { bg: '#d1fae5', text: '#059669' },
                  trial: { bg: '#fef3c7', text: '#d97706' }, expired: { bg: '#fee2e2', text: '#b91c1c' },
                  locked: { bg: '#fce7f3', text: '#be185d' }, pending: { bg: '#f1f5f9', text: '#64748b' },
                };
                const sc = statusColors[s.subStatus] || { bg: '#f1f5f9', text: '#64748b' };
                const activity = getUserActivityStatus(s.lastSeenAt);

                return (
                  <tr
                    key={idx}
                    onClick={() => setSelectedClinic(s)}
                    style={{ borderBottom: '1px solid rgba(0,0,0,0.03)', transition: 'background 0.15s', cursor: 'pointer' }}
                    onMouseEnter={(e) => e.currentTarget.style.background = '#f8fafc'}
                    onMouseLeave={(e) => e.currentTarget.style.background = '#ffffff'}
                  >
                    <td style={{ padding: '1.1rem 1.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div style={{ position: 'relative' }}>
                          <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'linear-gradient(135deg, rgba(14,165,233,0.1), rgba(6,182,212,0.1))', color: '#0ea5e9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 }}>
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
                            <span style={{
                              background: activity.isOnline ? '#d1fae5' : '#f1f5f9',
                              color: activity.isOnline ? '#059669' : '#64748b',
                              padding: '0.1rem 0.4rem', borderRadius: '1rem',
                              fontSize: '0.62rem', fontWeight: 800, textTransform: 'uppercase'
                            }}>
                              {activity.isOnline ? 'Active' : activity.label}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 500 }}>{s.email}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '1.1rem 1.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <span style={{ fontWeight: 800, fontSize: '1rem', color: '#0ea5e9', minWidth: '30px' }}>{s.patientCount}</span>
                        <div style={{ flex: 1, height: '6px', borderRadius: '3px', background: '#f1f5f9', minWidth: '60px' }}>
                          <div style={{ width: `${(s.patientCount / maxPatients) * 100}%`, height: '100%', borderRadius: '3px', background: 'linear-gradient(90deg, #0ea5e9, #06b6d4)', transition: 'width 0.5s ease' }} />
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '1.1rem 1.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <span style={{ fontWeight: 800, fontSize: '1rem', color: '#10b981', minWidth: '30px' }}>{s.appointmentCount}</span>
                        <div style={{ flex: 1, height: '6px', borderRadius: '3px', background: '#f1f5f9', minWidth: '60px' }}>
                          <div style={{ width: `${(s.appointmentCount / maxAppointments) * 100}%`, height: '100%', borderRadius: '3px', background: 'linear-gradient(90deg, #10b981, #34d399)', transition: 'width 0.5s ease' }} />
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '1.1rem 1.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <span style={{ fontWeight: 800, fontSize: '1rem', color: '#8b5cf6', minWidth: '30px' }}>{s.invoiceCount}</span>
                        <div style={{ flex: 1, height: '6px', borderRadius: '3px', background: '#f1f5f9', minWidth: '60px' }}>
                          <div style={{ width: `${(s.invoiceCount / maxInvoices) * 100}%`, height: '100%', borderRadius: '3px', background: 'linear-gradient(90deg, #8b5cf6, #a78bfa)', transition: 'width 0.5s ease' }} />
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '1.1rem 1.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <span style={{ fontWeight: 800, fontSize: '1.15rem', color: tier.color }}>{s.activityScore}</span>
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: '0.25rem',
                          background: tier.bg, color: tier.color,
                          padding: '0.2rem 0.6rem', borderRadius: '2rem',
                          fontSize: '0.68rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.03em'
                        }}>
                          {tier.icon} {tier.label}
                        </span>
                      </div>
                    </td>
                    <td style={{ padding: '1.1rem 1.5rem' }}>
                      <span style={{
                        background: sc.bg, color: sc.text,
                        padding: '0.2rem 0.65rem', borderRadius: '2rem',
                        fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase'
                      }}>
                        {s.subStatus}
                      </span>
                    </td>
                    <td style={{ padding: '1.1rem 1.5rem', textAlign: 'right' }}>
                      <button
                        onClick={(e) => { e.stopPropagation(); setSelectedClinic(s); }}
                        style={{
                          background: '#f1f5f9', border: 'none', color: '#475569', padding: '0.4rem 0.85rem',
                          borderRadius: '2rem', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer',
                          display: 'inline-flex', alignItems: 'center', gap: '0.3rem', transition: 'all 0.2s'
                        }}
                      >
                        View Full Data <Eye size={13} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {sorted.length > 0 && (
          <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid rgba(0,0,0,0.04)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600 }}>
            <span>Showing {sorted.length} of {stats.length} clinics</span>
            <span>Score = (Patients×2) + (Appointments×3) + (Invoices×1)</span>
          </div>
        )}
      </div>
    </div>
  );
};

// ─── Detailed Clinic View Modal ───
function ClinicDetailModal({ clinic, onClose }: { clinic: AdminStats; onClose: () => void }) {
  const [activeSubTab, setActiveSubTab] = useState<'patients' | 'appointments' | 'invoices'>('patients');
  const [patients, setPatients] = useState<Patient[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    async function loadDetails() {
      setLoading(true);
      try {
        const [pSnap, aSnap, iSnap] = await Promise.all([
          getDocs(collection(db, 'clinics', clinic.clinicId, 'patients')).catch(() => null),
          getDocs(collection(db, 'clinics', clinic.clinicId, 'appointments')).catch(() => null),
          getDocs(collection(db, 'clinics', clinic.clinicId, 'invoices')).catch(() => null),
        ]);
        if (isMounted) {
          if (pSnap) setPatients(pSnap.docs.map(d => ({ ...(d.data() as Patient), id: d.id })));
          if (aSnap) setAppointments(aSnap.docs.map(d => ({ ...(d.data() as Appointment), id: d.id })));
          if (iSnap) setInvoices(iSnap.docs.map(d => ({ ...(d.data() as Invoice), id: d.id })));
        }
      } catch (err) {
        console.error('Failed to load clinic analytics details:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadDetails();
    return () => { isMounted = false; };
  }, [clinic.clinicId]);

  const activity = getUserActivityStatus(clinic.lastSeenAt);

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(8px)',
      zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem'
    }}>
      <div style={{
        background: '#ffffff', borderRadius: '1.75rem', width: '100%', maxWidth: '950px',
        maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', animation: 'scaleUp 0.25s ease'
      }}>
        {/* Header */}
        <div style={{ padding: '1.5rem 2rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.25rem' }}>
              <h2 style={{ fontSize: '1.4rem', fontWeight: 800, margin: 0, color: 'var(--on-surface)' }}>{clinic.clinicName || 'Clinic Analytics'}</h2>
              <span style={{
                background: activity.isOnline ? '#d1fae5' : '#f1f5f9',
                color: activity.isOnline ? '#059669' : '#64748b',
                padding: '0.2rem 0.6rem', borderRadius: '1rem',
                fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase',
                display: 'inline-flex', alignItems: 'center', gap: '0.3rem'
              }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: activity.isOnline ? '#10b981' : '#94a3b8' }} />
                {activity.isOnline ? 'Active Now' : `Last active ${activity.label}`}
              </span>
            </div>
            <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 500 }}>
              Owner: {clinic.email} • Clinic ID: <code style={{ background: '#e2e8f0', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>{clinic.clinicId}</code>
            </div>
          </div>
          <button onClick={onClose} style={{ background: '#ffffff', border: '1px solid #e2e8f0', width: '38px', height: '38px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748b', transition: 'all 0.2s' }}>
            <X size={20} />
          </button>
        </div>

        {/* Navigation Sub-Tabs */}
        <div style={{ display: 'flex', padding: '0.75rem 2rem 0', background: '#ffffff', borderBottom: '1px solid #f1f5f9', gap: '1rem' }}>
          {[
            { id: 'patients' as const, label: `Patients (${patients.length})`, icon: <Users size={16} />, color: '#0ea5e9' },
            { id: 'appointments' as const, label: `Appointments (${appointments.length})`, icon: <CalendarDays size={16} />, color: '#10b981' },
            { id: 'invoices' as const, label: `Invoices (${invoices.length})`, icon: <FileText size={16} />, color: '#8b5cf6' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: '0.5rem',
                padding: '0.75rem 1.25rem', border: 'none', background: 'transparent',
                borderBottom: activeSubTab === tab.id ? `3px solid ${tab.color}` : '3px solid transparent',
                color: activeSubTab === tab.id ? tab.color : '#64748b',
                fontWeight: activeSubTab === tab.id ? 800 : 600,
                fontSize: '0.9rem', cursor: 'pointer', transition: 'all 0.2s'
              }}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>

        {/* Content Body */}
        <div style={{ padding: '1.5rem 2rem', flex: 1, overflowY: 'auto', background: '#ffffff' }}>
          {loading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '4rem' }}>
              <Loader2 size={36} color="var(--primary)" style={{ animation: 'spin 1s linear infinite' }} />
            </div>
          ) : (
            <>
              {/* PATIENTS TABLE */}
              {activeSubTab === 'patients' && (
                patients.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '3rem', color: '#94a3b8' }}>No patients found for this clinic.</div>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', color: '#64748b', textTransform: 'uppercase', fontSize: '0.7rem', fontWeight: 800 }}>
                        <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Patient Name</th>
                        <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Phone</th>
                        <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Email</th>
                        <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Gender</th>
                        <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Created At</th>
                      </tr>
                    </thead>
                    <tbody>
                      {patients.map((p, i) => (
                        <tr key={p.id || i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '0.75rem 1rem', fontWeight: 700, color: 'var(--on-surface)' }}>{p.name}</td>
                          <td style={{ padding: '0.75rem 1rem', color: '#475569' }}>{p.phone || '-'}</td>
                          <td style={{ padding: '0.75rem 1rem', color: '#475569' }}>{p.email || '-'}</td>
                          <td style={{ padding: '0.75rem 1rem', color: '#475569', textTransform: 'capitalize' }}>{p.gender || '-'}</td>
                          <td style={{ padding: '0.75rem 1rem', color: '#94a3b8' }}>{p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              )}

              {/* APPOINTMENTS TABLE */}
              {activeSubTab === 'appointments' && (
                appointments.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '3rem', color: '#94a3b8' }}>No appointments found for this clinic.</div>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', color: '#64748b', textTransform: 'uppercase', fontSize: '0.7rem', fontWeight: 800 }}>
                        <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Patient</th>
                        <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Date</th>
                        <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Time</th>
                        <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Treatment</th>
                        <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {appointments.map((a, i) => {
                        const pName = patients.find(p => p.id === a.patientId)?.name || a.patientId || 'Patient';
                        const isComp = a.status === 'Completed';
                        const isCanc = a.status === 'Cancelled';
                        return (
                          <tr key={a.id || i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '0.75rem 1rem', fontWeight: 700, color: 'var(--on-surface)' }}>{pName}</td>
                            <td style={{ padding: '0.75rem 1rem', color: '#475569' }}>{a.date}</td>
                            <td style={{ padding: '0.75rem 1rem', color: '#475569' }}>{a.time || '-'}</td>
                            <td style={{ padding: '0.75rem 1rem', color: '#475569' }}>{a.treatmentType || '-'}</td>
                            <td style={{ padding: '0.75rem 1rem' }}>
                              <span style={{
                                padding: '0.15rem 0.5rem', borderRadius: '1rem', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase',
                                background: isComp ? '#d1fae5' : isCanc ? '#fee2e2' : '#e0f2fe',
                                color: isComp ? '#059669' : isCanc ? '#dc2626' : '#0284c7'
                              }}>
                                {a.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )
              )}

              {/* INVOICES TABLE */}
              {activeSubTab === 'invoices' && (
                invoices.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '3rem', color: '#94a3b8' }}>No invoices found for this clinic.</div>
                ) : (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', color: '#64748b', textTransform: 'uppercase', fontSize: '0.7rem', fontWeight: 800 }}>
                        <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Invoice ID</th>
                        <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Patient</th>
                        <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Total Amount</th>
                        <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Paid Amount</th>
                        <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Status</th>
                        <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.map((inv, i) => {
                        const pName = patients.find(p => p.id === inv.patientId)?.name || inv.patientId || 'Patient';
                        const isPaid = inv.status === 'Paid';
                        const isPart = inv.status === 'Partially Paid';
                        return (
                          <tr key={inv.id || i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '0.75rem 1rem', fontWeight: 700, color: 'var(--on-surface)' }}>#{inv.id?.slice(0, 8)}</td>
                            <td style={{ padding: '0.75rem 1rem', color: '#475569' }}>{pName}</td>
                            <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 700, color: 'var(--on-surface)' }}>₹{(inv.finalAmount || 0).toLocaleString()}</td>
                            <td style={{ padding: '0.75rem 1rem', textAlign: 'right', color: '#10b981', fontWeight: 700 }}>₹{(inv.amountPaid || 0).toLocaleString()}</td>
                            <td style={{ padding: '0.75rem 1rem' }}>
                              <span style={{
                                padding: '0.15rem 0.5rem', borderRadius: '1rem', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase',
                                background: isPaid ? '#d1fae5' : isPart ? '#fef3c7' : '#fee2e2',
                                color: isPaid ? '#059669' : isPart ? '#d97706' : '#dc2626'
                              }}>
                                {inv.status}
                              </span>
                            </td>
                            <td style={{ padding: '0.75rem 1rem', color: '#94a3b8' }}>{inv.date ? new Date(inv.date).toLocaleDateString() : '-'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
