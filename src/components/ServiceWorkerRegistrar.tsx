'use client';

import { useEffect } from 'react';

export default function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Redirect to /offline.html only when device is genuinely offline
    const handleOffline = () => {
      if (!navigator.onLine && window.location.pathname !== '/offline.html') {
        try {
          sessionStorage.setItem('smilesync_last_online_path', window.location.pathname + window.location.search);
        } catch {
          // Ignore storage errors
        }
        window.location.href = '/offline.html';
      }
    };

    // If online and on /offline.html, return to previous page or dashboard
    const handleOnline = () => {
      if (navigator.onLine && window.location.pathname === '/offline.html') {
        const lastPath = sessionStorage.getItem('smilesync_last_online_path');
        const targetPath = (lastPath && lastPath !== '/offline.html') ? lastPath : '/dashboard';
        sessionStorage.removeItem('smilesync_last_online_path');
        window.location.href = targetPath;
      }
    };

    // Check on initial mount
    if (!navigator.onLine) {
      handleOffline();
    } else {
      handleOnline();
    }

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    // Register service worker if supported
    if ('serviceWorker' in navigator) {
      const registerSW = async () => {
        try {
          const registration = await navigator.serviceWorker.register('/sw.js', {
            scope: '/',
          });

          // Check for updates periodically (every 60 minutes)
          setInterval(() => {
            registration.update();
          }, 60 * 60 * 1000);

          // Listen for a new service worker waiting to activate
          registration.addEventListener('updatefound', () => {
            const newWorker = registration.installing;
            if (!newWorker) return;

            newWorker.addEventListener('statechange', () => {
              if (
                newWorker.state === 'installed' &&
                navigator.serviceWorker.controller
              ) {
                // New version available — notify user
                if (confirm('A new version of SmileSync is available. Reload to update?')) {
                  newWorker.postMessage({ type: 'SKIP_WAITING' });
                  window.location.reload();
                }
              }
            });
          });
        } catch (error) {
          console.error('Service worker registration failed:', error);
        }
      };

      registerSW();
    }

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  return null;
}
