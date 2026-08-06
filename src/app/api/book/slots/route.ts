import { NextRequest, NextResponse } from 'next/server';
import { doc, getDoc, collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';

// Simple in-memory rate limiter
const rateLimitMap = new Map<string, { count: number; lastReset: number }>();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute window
const MAX_REQUESTS = 30; // Max 30 requests per IP per window for slots

export async function GET(request: NextRequest) {
  try {
    // Rate limiting logic
    const ip = request.headers.get('x-forwarded-for') || 'unknown';
    if (ip !== 'unknown') {
      const now = Date.now();
      const rateData = rateLimitMap.get(ip) || { count: 0, lastReset: now };

      if (now - rateData.lastReset > RATE_LIMIT_WINDOW) {
        rateData.count = 1;
        rateData.lastReset = now;
      } else {
        rateData.count++;
      }

      rateLimitMap.set(ip, rateData);

      if (rateData.count > MAX_REQUESTS) {
        return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 });
      }
    }

    const { searchParams } = new URL(request.url);
    const clinicId = searchParams.get('clinicId');
    const date = searchParams.get('date'); // YYYY-MM-DD

    if (!clinicId || !date) {
      return NextResponse.json({ error: 'Missing clinicId or date' }, { status: 400 });
    }

    const clinicSnap = await getDoc(doc(db, 'clinics', clinicId));
    if (!clinicSnap.exists()) {
      return NextResponse.json({ error: 'Clinic not found' }, { status: 404 });
    }

    const clinicData = clinicSnap.data();
    
    // Check if clinic subscription is expired, locked, or pending approval
    const isExpired = clinicData.subscriptionStatus === 'expired' || 
                      clinicData.subscriptionStatus === 'locked' || 
                      clinicData.subscriptionStatus === 'pending' ||
                      (clinicData.subscriptionEndDate && new Date(clinicData.subscriptionEndDate).getTime() < Date.now());

    if (isExpired) {
      return NextResponse.json({ error: 'Online booking is temporarily unavailable because the clinic subscription has expired.', isExpired: true }, { status: 403 });
    }

    if (clinicData.onlineBooking?.enabled === false) {
      return NextResponse.json({ error: 'Online booking is disabled' }, { status: 403 });
    }

    // Default business hours: 9:00 AM to 6:00 PM, 30 min slots
    const startHour = clinicData.onlineBooking?.startHour || 9;
    const endHour = clinicData.onlineBooking?.endHour || 18;
    const slotDuration = clinicData.onlineBooking?.slotDuration || 30; // minutes

    // Generate all possible slots
    const allSlots: string[] = [];
    for (let h = startHour; h < endHour; h++) {
      for (let m = 0; m < 60; m += slotDuration) {
        const hStr = h.toString().padStart(2, '0');
        const mStr = m.toString().padStart(2, '0');
        allSlots.push(`${hStr}:${mStr}`);
      }
    }

    // Fetch existing appointments for the date
    const apptsSnap = await getDocs(
      query(
        collection(db, 'clinics', clinicId, 'appointments'),
        where('date', '==', date)
      )
    );

    const bookedTimes = apptsSnap.docs
      .filter(d => d.data().status === 'Scheduled')
      .map(d => d.data().time);

    // Filter out booked slots
    const availableSlots = allSlots.filter(slot => !bookedTimes.includes(slot));

    // Get current time in IST (Indian Standard Time) by default or use a specific locale
    const nowStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' });
    const now = new Date(nowStr);
    
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    
    let finalSlots = availableSlots;
    if (date === todayStr) {
      const currentHour = now.getHours();
      const currentMin = now.getMinutes();
      finalSlots = availableSlots.filter(slot => {
        const [sh, sm] = slot.split(':').map(Number);
        if (sh > currentHour) return true;
        if (sh === currentHour && sm > currentMin) return true;
        return false;
      });
    }

    return NextResponse.json({
      clinicName: clinicData.name || 'SmileSync Dental',
      tagline: clinicData.onlineBooking?.tagline || clinicData.tagline || '',
      description: clinicData.onlineBooking?.description || clinicData.description || '',
      address: clinicData.onlineBooking?.address || clinicData.address || '',
      phone: clinicData.onlineBooking?.phone || clinicData.phone || '',
      theme: clinicData.onlineBooking?.theme || 'purple_glass',
      availableSlots: finalSlots
    });

  } catch (error) {
    console.error('API /slots error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal Server Error' },
      { status: 500 }
    );
  }
}
