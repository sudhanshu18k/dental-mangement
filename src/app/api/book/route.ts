import { NextRequest, NextResponse } from 'next/server';
import { doc, setDoc, getDoc, collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { checkRateLimit } from '@/lib/rateLimit';

export async function POST(request: NextRequest) {
  try {
    // Rate limit: Max 5 booking submissions per IP per 5 minutes
    const rateLimit = checkRateLimit(request, {
      maxRequests: 5,
      windowMs: 5 * 60 * 1000,
    }, 'booking_post');

    if (!rateLimit.allowed) {
      const retryAfterSeconds = Math.ceil((rateLimit.resetTime - Date.now()) / 1000);
      return NextResponse.json(
        { error: 'Too many booking requests from your connection. Please wait a few minutes before trying again.' },
        {
          status: 429,
          headers: {
            'Retry-After': String(retryAfterSeconds),
            'X-RateLimit-Remaining': '0',
          },
        }
      );
    }

    const body = await request.json();
    const { clinicId, patientName, patientPhone, patientEmail, treatmentType, date, time, notes } = body;

    // Validate required fields
    if (!clinicId || !patientName || !patientPhone || !treatmentType || !date || !time) {
      return NextResponse.json(
        { error: 'Missing required fields: clinicId, patientName, patientPhone, treatmentType, date, time' },
        { status: 400 }
      );
    }

    // Verify clinic exists and has online booking enabled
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
      return NextResponse.json(
        { error: 'Online booking is unavailable because this clinic\'s subscription has expired.', isExpired: true },
        { status: 403 }
      );
    }

    if (clinicData.onlineBooking?.enabled === false) {
      return NextResponse.json({ error: 'Online booking is not enabled for this clinic' }, { status: 403 });
    }

    // Check if the time slot is already taken
    const existingApptsSnap = await getDocs(
      query(
        collection(db, 'clinics', clinicId, 'appointments'),
        where('date', '==', date)
      )
    );

    const isSlotTaken = existingApptsSnap.docs.some(d => {
      const data = d.data();
      return data.time === time && data.status === 'Scheduled';
    });

    if (isSlotTaken) {
      return NextResponse.json({ error: 'This time slot is already booked. Please choose another.' }, { status: 409 });
    }

    // Check if patient already exists by phone
    const patientsSnap = await getDocs(
      query(
        collection(db, 'clinics', clinicId, 'patients'),
        where('phone', '==', patientPhone)
      )
    );

    let patientId: string;

    if (!patientsSnap.empty) {
      // Use existing patient
      patientId = patientsSnap.docs[0].id;

      // Check if this patient already has an upcoming appointment
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      
      const upcomingApptsSnap = await getDocs(
        query(
          collection(db, 'clinics', clinicId, 'appointments'),
          where('patientId', '==', patientId)
        )
      );
      
      // Filter in memory to find any appointment from today onwards
      const hasUpcoming = upcomingApptsSnap.docs.some(d => {
        const data = d.data();
        return data.status === 'Scheduled' && data.date >= todayStr;
      });

      if (hasUpcoming) {
        return NextResponse.json({ error: 'You already have an upcoming appointment scheduled. Please contact the clinic if you need to reschedule.' }, { status: 409 });
      }

    } else {
      // Create new patient
      const patientRef = doc(collection(db, 'clinics', clinicId, 'patients'));
      patientId = patientRef.id;
      await setDoc(patientRef, {
        id: patientId,
        name: patientName.trim(),
        phone: patientPhone.trim(),
        email: (patientEmail || '').trim(),
        dob: '',
        gender: 'Other',
        address: '',
        medicalHistory: '',
        allergies: '',
        bloodGroup: '',
        notes: 'Added via Online Booking Widget',
        createdAt: new Date().toISOString(),
      });
    }

    // Create appointment
    const apptRef = doc(collection(db, 'clinics', clinicId, 'appointments'));
    const appointmentData = {
      id: apptRef.id,
      patientId,
      date,
      time,
      treatmentType: treatmentType.trim(),
      status: 'Scheduled',
      treatments: [],
      notes: notes ? `[Online Booking] ${notes.trim()}` : '[Online Booking]',
      createdAt: new Date().toISOString(),
      source: 'online_booking',
    };

    await setDoc(apptRef, appointmentData);

    // Return success with WhatsApp confirmation link
    const clinicName = clinicData.name || 'our clinic';
    const dateObj = new Date(date + 'T00:00:00');
    const dateLabel = dateObj.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    
    const [h, m] = time.split(':');
    const hour = parseInt(h);
    const timeLabel = `${hour > 12 ? hour - 12 : hour}:${m} ${hour >= 12 ? 'PM' : 'AM'}`;

    // Create an in-app notification for the clinic owner
    const notifRef = doc(collection(db, 'clinics', clinicId, 'notifications'));
    await setDoc(notifRef, {
      id: notifRef.id,
      broadcastId: 'online_booking',
      title: 'New Online Booking! 🎉',
      message: `${patientName} just booked an appointment for ${treatmentType} on ${dateLabel} at ${timeLabel}.`,
      sentAt: new Date().toISOString(),
      sentBy: 'System',
      isRead: false
    });

    return NextResponse.json({
      success: true,
      appointmentId: apptRef.id,
      message: 'Appointment booked successfully!',
      confirmation: {
        clinicName,
        date: dateLabel,
        time: timeLabel,
        treatment: treatmentType,
      }
    });

  } catch (error) {
    console.error('Booking API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'An unexpected error occurred. Please try again.' },
      { status: 500 }
    );
  }
}
