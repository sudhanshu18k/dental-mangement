import type { Metadata } from 'next';
import '../../../app/globals.css';

export const metadata: Metadata = {
  title: 'Book an Appointment – SmileSync',
  description: 'Book your dental appointment online. Choose your preferred date, time, and treatment.',
};

export default function BookingLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 0, background: 'transparent' }}>
        {children}
      </body>
    </html>
  );
}
