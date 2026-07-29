'use client';

import { useState, useEffect, useCallback } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

// Module-level state so we don't lose the beforeinstallprompt event when switching routes
let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    globalDeferredPrompt = e as BeforeInstallPromptEvent;
    listeners.forEach((cb) => cb());
  });

  window.addEventListener('appinstalled', () => {
    globalDeferredPrompt = null;
    listeners.forEach((cb) => cb());
  });
}

export function usePWAInstall() {
  const [canInstall, setCanInstall] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isSupportedBrowser, setIsSupportedBrowser] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Check if running in standalone mode
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    if (isStandalone) {
      setIsInstalled(true);
      setCanInstall(false);
      return;
    }

    // Check if Chromium browser (Chrome, Edge, Brave, Opera)
    const ua = navigator.userAgent;
    const isChromium =
      !!(window as unknown as { chrome?: unknown }).chrome ||
      ua.includes('Chrome') ||
      ua.includes('Edg') ||
      ua.includes('OPR');

    setIsSupportedBrowser(isChromium);

    // Update state based on globalDeferredPrompt or Chromium browser presence
    const updateState = () => {
      const standalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true;

      if (standalone) {
        setIsInstalled(true);
        setCanInstall(false);
      } else {
        setIsInstalled(false);
        // Can install if prompt is ready OR if running in supported browser on desktop
        setCanInstall(!!globalDeferredPrompt || isChromium);
      }
    };

    updateState();
    listeners.add(updateState);

    return () => {
      listeners.delete(updateState);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (globalDeferredPrompt) {
      try {
        await globalDeferredPrompt.prompt();
        const { outcome } = await globalDeferredPrompt.userChoice;
        if (outcome === 'accepted') {
          globalDeferredPrompt = null;
          setIsInstalled(true);
          setCanInstall(false);
          listeners.forEach((cb) => cb());
          return true;
        }
        return false;
      } catch {
        return false;
      }
    } else {
      // Fallback instructions if browser has prompt in address bar / menu
      alert(
        'To install SmileSync:\n\n1. Look at the right side of your browser address bar.\n2. Click the "Install" or "App Available" icon (computer screen icon with a down arrow).\n\nOr click the three dots menu (⋮) in Chrome/Edge -> "Save and share" -> "Install SmileSync".'
      );
      return false;
    }
  }, []);

  return { canInstall, isInstalled, isSupportedBrowser, hasPrompt: !!globalDeferredPrompt, promptInstall };
}
