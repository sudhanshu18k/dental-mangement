'use client';

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { db } from '@/lib/firebase';
import { collection, doc, setDoc } from 'firebase/firestore';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * Global error boundary that:
 * 1. Catches unhandled React errors and prevents full-page crashes
 * 2. Logs errors to Firestore for admin debugging
 * 3. Shows a user-friendly recovery UI
 */
export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Log to Firestore for admin visibility
    this.logErrorToFirestore(error, errorInfo);
    // Also log to console for dev debugging
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  private async logErrorToFirestore(error: Error, errorInfo: ErrorInfo) {
    try {
      const errorRef = doc(collection(db, 'errorLogs'));
      await setDoc(errorRef, {
        id: errorRef.id,
        level: 'error',
        severity: 'high',
        status: 'new',
        message: error.message,
        stack: error.stack?.substring(0, 2000) || '', // Truncate to save space
        componentStack: errorInfo.componentStack?.substring(0, 2000) || '',
        source: 'ErrorBoundary',
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
        url: typeof window !== 'undefined' ? window.location.href : '',
        timestamp: new Date().toISOString(),
      });
    } catch {
      // Silently fail — don't cause another error while logging
    }
  }

  private handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          padding: '2rem',
          background: 'var(--bg-primary, #0f172a)',
          color: 'var(--text-primary, #f8fafc)',
          fontFamily: 'Inter, system-ui, sans-serif',
        }}>
          <div style={{
            maxWidth: '480px',
            textAlign: 'center',
            padding: '2rem',
            borderRadius: '1rem',
            background: 'var(--card-bg, rgba(30, 41, 59, 0.8))',
            border: '1px solid var(--border-color, rgba(148, 163, 184, 0.1))',
          }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>😵</div>
            <h2 style={{ 
              fontSize: '1.5rem', 
              fontWeight: 700, 
              marginBottom: '0.75rem',
              background: 'linear-gradient(135deg, #f43f5e, #ec4899)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}>
              Something went wrong
            </h2>
            <p style={{ 
              color: 'var(--text-secondary, #94a3b8)', 
              marginBottom: '1.5rem',
              lineHeight: 1.6,
            }}>
              An unexpected error occurred. Your data is safe. 
              Try refreshing the page, or click retry below.
            </p>
            
            {process.env.NODE_ENV === 'development' && this.state.error && (
              <pre style={{
                textAlign: 'left',
                fontSize: '0.75rem',
                padding: '1rem',
                borderRadius: '0.5rem',
                background: 'rgba(0,0,0,0.3)',
                overflow: 'auto',
                maxHeight: '150px',
                marginBottom: '1.5rem',
                color: '#f87171',
              }}>
                {this.state.error.message}
              </pre>
            )}

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
              <button
                onClick={this.handleRetry}
                style={{
                  padding: '0.6rem 1.5rem',
                  borderRadius: '0.5rem',
                  border: '1px solid var(--border-color, rgba(148, 163, 184, 0.2))',
                  background: 'transparent',
                  color: 'var(--text-primary, #f8fafc)',
                  cursor: 'pointer',
                  fontSize: '0.875rem',
                  fontWeight: 500,
                }}
              >
                Retry
              </button>
              <button
                onClick={this.handleReload}
                style={{
                  padding: '0.6rem 1.5rem',
                  borderRadius: '0.5rem',
                  border: 'none',
                  background: 'linear-gradient(135deg, #0ea5e9, #a855f7)',
                  color: '#fff',
                  cursor: 'pointer',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                }}
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
