import { Appointment, Patient, Clinic, Invoice, LabOrder } from '@/types';

export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function pad(n: number): string {
  return n.toString().padStart(2, '0');
}

export function toDateStr(y: number, m: number, d: number): string {
  return `${y}-${pad(m + 1)}-${pad(d)}`;
}

export function isToday(y: number, m: number, d: number): boolean {
  const t = new Date();
  return t.getFullYear() === y && t.getMonth() === m && t.getDate() === d;
}

export const SMART_INTERVALS: Record<string, { daysAfter: number; label: string }> = {
  'root canal':     { daysAfter: 7,   label: '7 days (healing check)' },
  'extraction':     { daysAfter: 1,   label: '1 day (post-op check)' },
  'wisdom tooth':   { daysAfter: 2,   label: '2 days (post-extraction)' },
  'surgery':        { daysAfter: 1,   label: '1 day (post-surgery)' },
  'gum surgery':    { daysAfter: 7,   label: '7 days (healing check)' },
  'implant':        { daysAfter: 7,   label: '7 days (implant check)' },
  'filling':        { daysAfter: 14,  label: '2 weeks (sensitivity check)' },
  'crown':          { daysAfter: 7,   label: '7 days (fit check)' },
  'bridge':         { daysAfter: 7,   label: '7 days (fit check)' },
  'veneer':         { daysAfter: 7,   label: '7 days (veneer check)' },
  'denture':        { daysAfter: 3,   label: '3 days (adjustment)' },
  'inlay':          { daysAfter: 14,  label: '2 weeks (check)' },
  'braces':         { daysAfter: 30,  label: '30 days (monthly adjustment)' },
  'aligner':        { daysAfter: 14,  label: '14 days (progress check)' },
  'retainer':       { daysAfter: 90,  label: '3 months (retainer check)' },
  'cleaning':       { daysAfter: 180, label: '6 months (routine recall)' },
  'scaling':        { daysAfter: 180, label: '6 months (routine recall)' },
  'polishing':      { daysAfter: 180, label: '6 months (routine recall)' },
  'deep cleaning':  { daysAfter: 30,  label: '1 month (re-evaluation)' },
  'whitening':      { daysAfter: 180, label: '6 months (touch-up)' },
  'bonding':        { daysAfter: 14,  label: '2 weeks (check)' },
  'fluoride':       { daysAfter: 180, label: '6 months (next application)' },
  'sealant':        { daysAfter: 180, label: '6 months (check)' },
  'consultation':   { daysAfter: 7,   label: '7 days (follow-up visit)' },
  'checkup':        { daysAfter: 180, label: '6 months (next checkup)' },
  'x-ray':          { daysAfter: 0,   label: '' },
};

export const getSmartFollowUpDate = (treatmentType: string, baseDate: string): { date: string; label: string } | null => {
  const lower = treatmentType.toLowerCase().trim();
  let match = SMART_INTERVALS[lower];
  if (!match) {
    for (const [key, val] of Object.entries(SMART_INTERVALS)) {
      if (lower.includes(key) || key.includes(lower)) { match = val; break; }
    }
  }
  if (!match || match.daysAfter === 0) return null;

  const base = new Date(baseDate + 'T00:00:00');
  base.setDate(base.getDate() + match.daysAfter);
  return { date: base.toISOString().split('T')[0], label: match.label };
};

export const treatmentColors: Record<string, string> = {
  'Cleaning': '#10b981', 'Scaling': '#10b981', 'Polishing': '#10b981',
  'Root Canal': '#e11d48', 'Extraction': '#dc2626', 'Surgery': '#dc2626', 'Wisdom Tooth': '#dc2626',
  'Filling': '#f59e0b', 'Crown': '#8b5cf6', 'Bridge': '#8b5cf6', 'Veneer': '#8b5cf6',
  'Braces': '#06b6d4', 'Aligner': '#06b6d4', 'Retainer': '#06b6d4',
  'Consultation': '#6366f1', 'Checkup': '#0ea5e9', 'Whitening': '#ec4899',
  'Implant': '#7c3aed', 'Denture': '#a855f7',
};

export const getTreatmentColor = (t: string): string => treatmentColors[t] || '#64748b';

export const getPatientBalance = (patientId: string, invoices: Invoice[]): number => {
  const patientInvoices = invoices.filter(i => i.patientId === patientId);
  return patientInvoices.reduce((sum, inv) => {
    const due = inv.status === 'Paid' 
      ? 0 
      : inv.status === 'Pending' 
        ? inv.finalAmount 
        : Math.max(0, inv.finalAmount - (inv.amountPaid || 0));
    return sum + due;
  }, 0);
};

export const sendWhatsAppReminder = (appt: Appointment, patient: Patient | undefined, activeClinic: Clinic | null) => {
  if (!patient?.phone) {
    alert('This patient has no phone number on file.');
    return;
  }

  let clinicLabel = activeClinic?.name || 'SmileSync Dental';
  let clinicAddress = activeClinic?.address || '';
  if (!activeClinic?.name && typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem('smilesync_clinic');
      if (saved) {
        const data = JSON.parse(saved);
        if (data.clinicName) clinicLabel = data.clinicName;
        if (data.clinicAddress) clinicAddress = data.clinicAddress;
      }
    } catch { /* fallback */ }
  }

  const dateObj = new Date(appt.date + 'T00:00:00');
  const dateLabel = dateObj.toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  const [h, m] = appt.time.split(':');
  const hour = parseInt(h);
  const timeLabel = `${hour > 12 ? hour - 12 : hour}:${m} ${hour >= 12 ? 'PM' : 'AM'}`;

  const customTemplate = activeClinic?.messagingTemplates?.apptConfirm;
  let message = '';
  
  if (customTemplate) {
    message = customTemplate
      .replace(/\[Patient Name\]/g, patient.name)
      .replace(/\[Date\]/g, dateLabel)
      .replace(/\[Time\]/g, timeLabel)
      .replace(/\[Treatment\]/g, appt.treatmentType || '');
  } else {
    message = [
      `*APPOINTMENT REMINDER*`,
      `--------------------------`,
      `Hello ${patient.name},`,
      ``,
      `Your dental visit at *${clinicLabel}* is scheduled for:`,
      ``,
      `📅  ${dateLabel}`,
      `⏰  ${timeLabel}`,
      appt.treatmentType ? `🦷  ${appt.treatmentType}` : '',
      ``,
      `📍 *Location:* ${clinicAddress || 'Our Clinic'}`,
      ``,
      `Please try to arrive 5–10 minutes early. We look forward to seeing you! ✨`,
      `--------------------------`,
      `_Reply to this message if you need to reschedule._`
    ].filter(Boolean).join('\n');
  }

  const cleanPhone = patient.phone.replace(/[^0-9+]/g, '');
  const whatsappPhone = cleanPhone.startsWith('+') ? cleanPhone.slice(1) : (cleanPhone.startsWith('91') ? cleanPhone : '91' + cleanPhone);
  const url = `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank');
};

export const getPendingLabOrderForAppointment = (
  appt: Appointment,
  labOrders: LabOrder[]
): LabOrder | null => {
  if (!appt || !labOrders || labOrders.length === 0) return null;

  // Only consider orders that are NOT yet received / completed
  const unreceivedOrders = labOrders.filter(
    (o) => o.status !== 'received' && o.status !== 'trial_fitted' && o.status !== 'completed'
  );

  // 1. Linked Appointment ID
  const linkedOrder = unreceivedOrders.find((o) => o.appointmentId === appt.id);
  if (linkedOrder) return linkedOrder;

  // 2. Patient match AND Tooth number match
  const apptToothNumbers = (appt.treatments || [])
    .map((t) => t.toothNumber?.trim())
    .filter(Boolean);

  if (apptToothNumbers.length > 0) {
    const toothMatch = unreceivedOrders.find(
      (o) =>
        o.patientId === appt.patientId &&
        apptToothNumbers.some((tn) => tn === o.toothNumber || o.toothNumber.includes(tn))
    );
    if (toothMatch) return toothMatch;
  }

  // 3. Patient match AND Treatment type relates to prosthetics
  const apptTreatment = (appt.treatmentType || '').toLowerCase();
  const prostheticKeywords = [
    'crown',
    'bridge',
    'veneer',
    'aligner',
    'denture',
    'implant',
    'inlay',
    'onlay',
    'prosthetic'
  ];
  const isProstheticAppt = prostheticKeywords.some((kw) => apptTreatment.includes(kw));

  if (isProstheticAppt) {
    const patientProstheticOrder = unreceivedOrders.find(
      (o) => o.patientId === appt.patientId
    );
    if (patientProstheticOrder) return patientProstheticOrder;
  }

  return null;
};

