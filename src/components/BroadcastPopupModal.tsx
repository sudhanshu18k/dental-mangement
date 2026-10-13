'use client';

import React, { useState, useEffect } from 'react';
import { AlertTriangle, X, ChevronLeft, ChevronRight, Check } from 'lucide-react';
import { collection, onSnapshot, updateDoc, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useClinicStore } from '@/store';
import { InAppNotification } from '@/types';

export default function BroadcastPopupModal() {
  const activeClinicId = useClinicStore((s) => s.activeClinicId);
  const [popupNotifications, setPopupNotifications] = useState<InAppNotification[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [dismissing, setDismissing] = useState(false);
  const [hasCheckedOnce, setHasCheckedOnce] = useState(false);

  useEffect(() => {
    if (!activeClinicId) return;
    const unsub = onSnapshot(
      collection(db, 'clinics', activeClinicId, 'notifications'),
      (snap) => {
        const items = snap.docs
          .map(d => ({ ...(d.data() as InAppNotification), id: d.id }))
          .filter(n => n.showAsPopup && !n.popupDismissed)
          .sort((a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime());
        setPopupNotifications(items);
        setHasCheckedOnce(true);
      }
    );
    return () => unsub();
  }, [activeClinicId]);

  // Reset index if out of range
  useEffect(() => {
    if (currentIndex >= popupNotifications.length) {
      setCurrentIndex(Math.max(0, popupNotifications.length - 1));
    }
  }, [popupNotifications.length, currentIndex]);

  // Don't show until we've fetched at least once, and only if there are popup notifications
  if (!hasCheckedOnce || popupNotifications.length === 0) return null;

  const current = popupNotifications[currentIndex];
  if (!current) return null;

  const handleDismiss = async () => {
    if (!activeClinicId || dismissing) return;
    setDismissing(true);
    try {
      await updateDoc(doc(db, 'clinics', activeClinicId, 'notifications', current.id), {
        popupDismissed: true,
        isRead: true,
        readAt: new Date().toISOString(),
      });
    } catch (e) {
      console.error('Failed to dismiss popup notification:', e);
    }
    setDismissing(false);
  };

  const handleDismissAll = async () => {
    if (!activeClinicId || dismissing) return;
    setDismissing(true);
    try {
      await Promise.all(
        popupNotifications.map(n =>
          updateDoc(doc(db, 'clinics', activeClinicId, 'notifications', n.id), {
            popupDismissed: true,
            isRead: true,
            readAt: new Date().toISOString(),
          })
        )
      );
    } catch (e) {
      console.error('Failed to dismiss all popup notifications:', e);
    }
    setDismissing(false);
  };

  const timeAgo = (iso: string) => {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  return (
    <div className="broadcast-popup-overlay">
      <div className="broadcast-popup-modal">
        {/* Decorative gradient bar */}
        <div className="broadcast-popup-gradient-bar" />

        {/* Header */}
        <div className="broadcast-popup-header">
          <div className="broadcast-popup-icon-ring">
            <div className="broadcast-popup-icon-inner">
              <AlertTriangle size={24} />
            </div>
          </div>
          <div className="broadcast-popup-header-text">
            <h2 className="broadcast-popup-title">Critical Update</h2>
            <p className="broadcast-popup-subtitle">
              {popupNotifications.length === 1
                ? 'You have an important announcement'
                : `${popupNotifications.length} important announcements`}
            </p>
          </div>
          {popupNotifications.length === 1 && (
            <button className="broadcast-popup-close" onClick={handleDismiss} disabled={dismissing} aria-label="Dismiss">
              <X size={18} />
            </button>
          )}
        </div>

        {/* Content Card */}
        <div className="broadcast-popup-content">
          <div className="broadcast-popup-meta">
            <span className="broadcast-popup-badge">
              <AlertTriangle size={12} />
              Important
            </span>
            <span className="broadcast-popup-time">{timeAgo(current.sentAt)}</span>
          </div>

          <h3 className="broadcast-popup-content-title">{current.title}</h3>

          <div className="broadcast-popup-message">
            {current.message.split('\n').map((line, i) => (
              <p key={i} style={{ margin: line.trim() ? '0 0 0.5rem 0' : '0 0 0.25rem 0' }}>
                {line || '\u00A0'}
              </p>
            ))}
          </div>
        </div>

        {/* Pagination (if multiple) */}
        {popupNotifications.length > 1 && (
          <div className="broadcast-popup-pagination">
            <button
              className="broadcast-popup-page-btn"
              onClick={() => setCurrentIndex(Math.max(0, currentIndex - 1))}
              disabled={currentIndex === 0}
            >
              <ChevronLeft size={16} />
            </button>
            <div className="broadcast-popup-dots">
              {popupNotifications.map((_, i) => (
                <div
                  key={i}
                  className={`broadcast-popup-dot ${i === currentIndex ? 'active' : ''}`}
                  onClick={() => setCurrentIndex(i)}
                />
              ))}
            </div>
            <button
              className="broadcast-popup-page-btn"
              onClick={() => setCurrentIndex(Math.min(popupNotifications.length - 1, currentIndex + 1))}
              disabled={currentIndex === popupNotifications.length - 1}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}

        {/* Actions */}
        <div className="broadcast-popup-actions">
          <button
            className="broadcast-popup-dismiss-btn"
            onClick={handleDismiss}
            disabled={dismissing}
          >
            <Check size={16} />
            {dismissing ? 'Dismissing...' : 'Acknowledge & Dismiss'}
          </button>
          {popupNotifications.length > 1 && (
            <button
              className="broadcast-popup-dismiss-all-btn"
              onClick={handleDismissAll}
              disabled={dismissing}
            >
              Dismiss All ({popupNotifications.length})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
