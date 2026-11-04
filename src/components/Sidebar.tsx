/* eslint-disable react-hooks/set-state-in-effect */
'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, Users, CalendarDays, Receipt, Shield, Settings, LogOut, Clock, AlertTriangle, Lock, CheckCircle, Bell, FlaskConical, Boxes } from 'lucide-react';
import { useUser, useClerk } from '@clerk/nextjs';
import { useState, useRef, useEffect, useMemo } from 'react';
import { useClinicStore, useAuthStore, useFollowUpsStore, useLabOrdersStore, useInventoryStore } from '@/store';
import { isSuperAdminEmail } from '@/lib/admin';

import { collection, query, where, getCountFromServer } from 'firebase/firestore';
import { db } from '@/lib/firebase';

const navItems = [
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { name: 'Patients', path: '/patients', icon: Users },
  { name: 'Appointments', path: '/appointments', icon: CalendarDays },
  { name: 'Follow-ups', path: '/follow-ups', icon: Bell },
  { name: 'Billing', path: '/billing', icon: Receipt },
  { name: 'Inventory', path: '/inventory', icon: Boxes },
  { name: 'Lab Orders', path: '/lab-orders', icon: FlaskConical },
  { name: 'Admin', path: '/settings', icon: Shield },
];

export default function Sidebar({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useUser();
  const { signOut } = useClerk();
  const activeClinic = useClinicStore((s) => s.activeClinic);
  const activeClinicId = useClinicStore((s) => s.activeClinicId);
  const isReadOnly = useClinicStore((s) => s.isReadOnly);
  const subscriptionDaysLeft = useClinicStore((s) => s.subscriptionDaysLeft);
  const userData = useAuthStore((s) => s.userData);
  const followUps = useFollowUpsStore((s) => s.followUps);

  const [mounted, setMounted] = useState(false);
  const [serverPendingCount, setServerPendingCount] = useState<number>(0);

  useEffect(() => setMounted(true), []);

  // Lightweight count query for pending follow-ups badge (0 doc reads/downloads)
  useEffect(() => {
    if (!activeClinicId || !mounted) return;
    let cancelled = false;

    const fetchCount = async () => {
      try {
        const now = new Date();
        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const q = query(
          collection(db, 'clinics', activeClinicId, 'followUps'),
          where('status', '==', 'pending'),
          where('dueDate', '<=', today)
        );
        const snapshot = await getCountFromServer(q);
        if (!cancelled) {
          setServerPendingCount(snapshot.data().count);
        }
      } catch (err) {
        console.warn('Error fetching pending follow-ups count (composite index may be building):', err);
      }
    };

    fetchCount();
    const interval = setInterval(fetchCount, 120000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [activeClinicId, mounted]);

  const pendingFollowUpCount = useMemo(() => {
    if (!mounted) return 0;
    if (followUps && followUps.length > 0) {
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      return followUps.filter(f => f.status === 'pending' && f.dueDate <= today).length;
    }
    return serverPendingCount;
  }, [followUps, serverPendingCount, mounted]);

  const labOrders = useLabOrdersStore((s) => s.labOrders);
  const inventoryItems = useInventoryStore((s) => s.items);

  const overdueLabOrdersCount = useMemo(() => {
    if (!mounted || !labOrders) return 0;
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return labOrders.filter(
      (o) => o.expectedDate < today && o.status !== 'received' && o.status !== 'completed'
    ).length;
  }, [labOrders, mounted]);

  const lowStockCount = useMemo(() => {
    if (!mounted || !inventoryItems) return 0;
    return inventoryItems.filter((i) => i.currentStock <= i.minThreshold).length;
  }, [inventoryItems, mounted]);
  
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menus on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const displayName = user?.fullName || user?.firstName || 'Clinic Owner';
  const email = user?.primaryEmailAddress?.emailAddress || '';
  const initials = displayName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  const isSuperAdmin = isSuperAdminEmail(email) || isSuperAdminEmail(userData?.email);

  const handleSignOut = () => {
    setMenuOpen(false);
    signOut({ redirectUrl: '/' });
  };

  // Subscription badge logic
  const status = activeClinic?.subscriptionStatus;
  const getBadge = () => {
    if (isSuperAdmin) {
      return { label: 'Active', color: '#059669', bg: '#d1fae5', icon: CheckCircle };
    }
    if (!status) return null;
    if (status === 'pending') {
      return { label: 'Pending', color: '#d97706', bg: '#fef3c7', icon: AlertTriangle };
    }
    if (status === 'expired' || status === 'locked' || isReadOnly) {
      return { label: status === 'locked' ? 'Locked' : 'Expired', color: '#dc2626', bg: '#fee2e2', icon: status === 'locked' ? Lock : AlertTriangle };
    }
    if (status === 'trial' && subscriptionDaysLeft !== null && subscriptionDaysLeft >= 0) {
      return { label: `Trial · ${subscriptionDaysLeft}d`, color: '#d97706', bg: '#fef3c7', icon: Clock };
    }
    if (status === 'active' || status === 'manual') {
      return { label: 'Active', color: '#059669', bg: '#d1fae5', icon: CheckCircle };
    }
    return null;
  };
  const badge = getBadge();

  return (
    <aside className="sidebar">
      {/* Brand & Clinic Switcher */}
      <div className="sidebar-brand">
        <div className="sidebar-logo">
          {activeClinic?.name?.slice(0, 1).toUpperCase() || 'S'}
        </div>
        <div className="sidebar-brand-text">
          {activeClinic?.name || 'SmileSync'}
        </div>
        {onClose && (
          <button className="mobile-close-btn" onClick={onClose} style={{ marginLeft: 'auto', background: 'transparent', border: 'none', color: 'var(--on-surface-variant)', cursor: 'pointer', display: 'none' }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        )}
      </div>

      {/* Subscription Badge */}
      {badge && (
        <div className="sidebar-sub-badge" style={{
          margin: '0 0.75rem 1.5rem',
          padding: '0.6rem 0.85rem',
          borderRadius: '1rem',
          background: badge.bg,
          color: badge.color,
          fontSize: '0.75rem',
          fontWeight: 800,
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          border: `1px solid ${badge.color}22`
        }}>
          <badge.icon size={14} strokeWidth={3} />
          <span>{badge.label}</span>
        </div>
      )}

      {/* Nav */}
      <nav className="sidebar-nav">
        {navItems.map((item) => {
          const isActive = pathname === item.path || pathname?.startsWith(item.path + '/');
          const itemName = item.name === 'Admin' ? 'Settings' : item.name;
          return (
            <Link
              key={item.path}
              href={item.path}
              className={`nav-link ${isActive ? 'active' : ''}`}
              onClick={onClose}
            >
              <item.icon size={20} strokeWidth={isActive ? 2.5 : 2} />
              <span className="nav-label">{itemName}</span>
              {item.name === 'Follow-ups' && pendingFollowUpCount > 0 && (
                <span className="sidebar-followup-badge" style={{
                  marginLeft: 'auto',
                  background: '#ef4444',
                  color: 'white',
                  fontSize: '0.7rem',
                  fontWeight: 900,
                  padding: '2px 6px',
                  borderRadius: '6px',
                  boxShadow: '0 4px 8px rgba(239, 68, 68, 0.3)'
                }}>
                  {pendingFollowUpCount}
                </span>
              )}
              {item.name === 'Lab Orders' && overdueLabOrdersCount > 0 && (
                <span className="sidebar-followup-badge" style={{
                  marginLeft: 'auto',
                  background: '#e11d48',
                  color: 'white',
                  fontSize: '0.7rem',
                  fontWeight: 900,
                  padding: '2px 6px',
                  borderRadius: '6px',
                  boxShadow: '0 4px 8px rgba(225, 29, 72, 0.3)'
                }}>
                  {overdueLabOrdersCount}
                </span>
              )}
              {item.name === 'Inventory' && lowStockCount > 0 && (
                <span className="sidebar-followup-badge" style={{
                  marginLeft: 'auto',
                  background: '#d97706',
                  color: 'white',
                  fontSize: '0.7rem',
                  fontWeight: 900,
                  padding: '2px 6px',
                  borderRadius: '6px',
                  boxShadow: '0 4px 8px rgba(217, 119, 6, 0.3)'
                }}>
                  {lowStockCount}
                </span>
              )}
            </Link>
          );
        })}
        
        {/* SUPER ADMIN CONTROL CENTER */}
        {isSuperAdmin && (
          <Link
            href="/admin"
            className={`nav-link ${pathname === '/admin' ? 'active' : ''}`}
            onClick={onClose}
            style={{ 
              marginTop: '2rem', 
              color: pathname === '/admin' ? '#ffffff' : '#f43f5e', 
              background: pathname === '/admin' ? 'linear-gradient(135deg, #f43f5e, #e11d48)' : 'rgba(244, 63, 94, 0.05)',
              border: pathname === '/admin' ? 'none' : '1px solid rgba(244, 63, 94, 0.15)',
              padding: '0.9rem 1.25rem'
            }}
          >
            <Shield size={20} strokeWidth={2.5} />
            <span className="nav-label" style={{ fontWeight: 800 }}>Admin Center</span>
          </Link>
        )}
      </nav>

      {/* User Card Footer */}
      <div className="sidebar-footer" ref={menuRef} style={{ border: 'none', paddingTop: 0 }}>
        <button
          className={`sidebar-user-tile ${menuOpen ? 'active' : ''}`}
          onClick={() => setMenuOpen(!menuOpen)}
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--outline-variant)',
            borderRadius: '1.25rem',
            padding: '0.85rem',
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            transition: 'var(--transition-fast)'
          }}
        >
          <div className="sidebar-avatar" style={{ 
            width: '40px', 
            height: '40px', 
            borderRadius: '10px', 
            background: 'var(--primary-container)', 
            color: 'white', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            fontWeight: 800,
            fontSize: '0.9rem'
          }}>
            {initials}
          </div>
          <div className="sidebar-user-info" style={{ textAlign: 'left', flex: 1 }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--on-surface)' }}>{displayName}</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--on-surface-variant)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '120px' }}>{email}</div>
          </div>
          <div className="sidebar-chevron" style={{ opacity: 0.5 }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m18 15-6-6-6 6"/></svg>
          </div>
        </button>

        {/* Popup Menu */}
        {menuOpen && (
          <div className="sidebar-popup-menu" style={{
            position: 'absolute',
            bottom: '100%',
            left: '1.25rem',
            right: '1.25rem',
            marginBottom: '0.75rem',
            background: 'white',
            borderRadius: '1.25rem',
            boxShadow: '0 20px 50px rgba(0,0,0,0.1)',
            border: '1px solid var(--outline-variant)',
            overflow: 'hidden',
            padding: '0.5rem',
            zIndex: 100
          }}>
            <button
              className="sidebar-popup-item"
              onClick={() => { setMenuOpen(false); router.push('/settings'); }}
              style={{
                width: '100%',
                padding: '0.75rem 1rem',
                borderRadius: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                border: 'none',
                background: 'transparent',
                color: 'var(--on-surface)',
                fontWeight: 600,
                fontSize: '0.9rem',
                cursor: 'pointer'
              }}
            >
              <Settings size={16} />
              <span>Settings</span>
            </button>
            <div className="sidebar-popup-divider" style={{ height: '1px', background: 'var(--outline-variant)', margin: '0.5rem' }} />
            <button
              className="sidebar-popup-item sidebar-popup-danger"
              onClick={handleSignOut}
              style={{
                width: '100%',
                padding: '0.75rem 1rem',
                borderRadius: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                border: 'none',
                background: 'transparent',
                color: '#ef4444',
                fontWeight: 600,
                fontSize: '0.9rem',
                cursor: 'pointer'
              }}
            >
              <LogOut size={16} />
              <span>Sign Out</span>
            </button>
          </div>
        )}
        
        <div className="sidebar-legal" style={{ marginTop: '1.5rem', fontSize: '0.65rem', textAlign: 'center', color: 'var(--on-surface-variant)', fontWeight: 600, opacity: 0.5, letterSpacing: '0.05em' }}>
          POWERED BY AEONS LAB
        </div>
      </div>
    </aside>
  );
}
