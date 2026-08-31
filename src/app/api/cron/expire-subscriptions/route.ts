import { NextResponse } from 'next/server';

/**
 * POST /api/cron/expire-subscriptions
 * 
 * Server-side subscription expiration check.
 * This replaces the client-side auto-expire logic that was running in store.tsx,
 * which was problematic because:
 * 1. It only ran when a user was online
 * 2. It gave clients write access to subscription status
 * 3. It could be bypassed by a malicious client
 * 
 * Call this from a cron job (e.g., Vercel Cron, GitHub Actions, or Cloud Scheduler)
 * every hour or every day.
 * 
 * Security: Protected by CRON_SECRET environment variable.
 */

export async function POST(request: Request) {
  // Verify the cron secret to prevent unauthorized access
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // Use Firebase Admin SDK for server-side operations
    // We dynamically import to avoid bundling admin SDK in client code
    const { initializeApp, getApps, cert } = await import('firebase-admin/app');
    const { getFirestore } = await import('firebase-admin/firestore');

    // Initialize Firebase Admin if not already done
    if (getApps().length === 0) {
      const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
      if (serviceAccount) {
        initializeApp({
          credential: cert(JSON.parse(serviceAccount)),
        });
      } else {
        // Fallback: use default credentials (works in Cloud Functions / GCP)
        initializeApp();
      }
    }

    const adminDb = getFirestore();
    const now = new Date();
    let expiredCount = 0;
    let checkedCount = 0;

    // Query all clinics with active/trial status
    const clinicsSnapshot = await adminDb
      .collection('clinics')
      .where('subscriptionStatus', 'in', ['active', 'trial'])
      .get();

    checkedCount = clinicsSnapshot.size;

    const batch = adminDb.batch();
    const batchUpdates: string[] = [];

    clinicsSnapshot.forEach((doc) => {
      const data = doc.data();
      if (data.subscriptionEndDate) {
        const endDate = new Date(data.subscriptionEndDate);
        if (endDate < now) {
          batch.update(doc.ref, { subscriptionStatus: 'expired' });
          batchUpdates.push(doc.id);
          expiredCount++;

          // Log to subscription history
          const historyRef = adminDb.collection('subscriptionHistory').doc();
          batch.set(historyRef, {
            id: historyRef.id,
            clinicId: doc.id,
            email: data.ownerEmail || 'system',
            action: 'expired',
            planName: data.subscriptionPlan || 'Unknown',
            note: 'Auto-expired by system cron job',
            timestamp: now.toISOString(),
            performedBy: 'system',
          });
        }
      }
    });

    if (batchUpdates.length > 0) {
      await batch.commit();
    }

    return NextResponse.json({
      success: true,
      checked: checkedCount,
      expired: expiredCount,
      expiredClinicIds: batchUpdates,
      timestamp: now.toISOString(),
    });
  } catch (error) {
    console.error('Cron: expire-subscriptions error:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: String(error) },
      { status: 500 }
    );
  }
}

// Also support GET for manual testing
export async function GET(request: Request) {
  return POST(request);
}
