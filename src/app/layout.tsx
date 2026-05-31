import type { Metadata, Viewport } from 'next';
import { ClerkProvider } from '@clerk/nextjs';
import './globals.css';
import { StoreProvider } from '@/store';

export const metadata: Metadata = {
  title: 'SmileSync – Owner Edition',
  description: 'A premium dental clinic management system for clinic owners. Manage patients, appointments, treatments, and billing effortlessly.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="animate-fade-in" suppressHydrationWarning>
        <ClerkProvider>
          <StoreProvider>
            {children}
          </StoreProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
