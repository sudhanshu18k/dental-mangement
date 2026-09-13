import { Invoice, Patient } from '@/types';

export function sendWhatsAppPaymentReceipt(
  inv: Invoice,
  patient: Patient,
  clinicName: string,
  amountPaid: number,
  paymentMethod: string,
  receiptNo: string,
  remainingDue: number
) {
  if (!patient.phone) return;

  const cleanClinic = clinicName || 'SmileSync Dental Clinic';
  const dateStr = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const message = `*PAYMENT RECEIPT — ${cleanClinic.toUpperCase()}* 🧾\n\nDear *${patient.name}*,\n\nWe have successfully received your payment:\n\n` +
    `✅ *Amount Paid:* ₹${amountPaid.toLocaleString('en-IN')}\n` +
    `💳 *Payment Mode:* ${paymentMethod}\n` +
    `🧾 *Receipt No:* ${receiptNo}\n` +
    `📄 *Invoice No:* #INV-${inv.id.slice(-6).toUpperCase()}\n` +
    `📅 *Date:* ${dateStr}\n` +
    (remainingDue > 0 ? `⚠️ *Remaining Due:* ₹${remainingDue.toLocaleString('en-IN')}\n` : `🎉 *Payment Status:* FULLY PAID\n`) +
    `\nThank you for choosing ${cleanClinic}! 😊`;

  let phoneStr = patient.phone.replace(/[^0-9]/g, '');
  if (phoneStr.length === 10) phoneStr = '91' + phoneStr;
  const url = `https://wa.me/${phoneStr}?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank');
}

export function sendWhatsAppDueReminder(
  inv: Invoice,
  patient: Patient,
  clinicName: string,
  clinicUPI: string
) {
  if (!patient || !patient.phone) {
    alert("Patient phone number not found. Please update the patient's phone number.");
    return;
  }

  const paidAmount = inv.status === 'Paid' 
    ? Number(inv.finalAmount || 0) 
    : inv.status === 'Pending' 
      ? 0 
      : Number((inv.amountPaid !== undefined ? inv.amountPaid : (inv as any).paidAmount) ?? (inv.payments?.reduce((s, p) => s + (p.amount || 0), 0)) ?? 0);
  const dueAmount = Math.max(0, Number(inv.finalAmount || 0) - Number(paidAmount || 0));

  if (dueAmount <= 0) {
    sendWhatsAppFullReceipt(inv, patient, clinicName);
    return;
  }

  const totalBill = Number(inv.finalAmount || 0);
  const invoiceNo = inv.id.slice(-6).toUpperCase();
  const cleanClinic = clinicName || 'SmileSync Dental Clinic';

  let formattedDate = inv.date;
  try {
    if (inv.date) {
      const d = new Date(inv.date);
      if (!isNaN(d.getTime())) {
        formattedDate = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      }
    } else {
      formattedDate = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }
  } catch {
    formattedDate = inv.date || new Date().toISOString().split('T')[0];
  }

  const rawUPI = (clinicUPI || '').trim();
  const isUPIConfigured = Boolean(
    rawUPI && 
    rawUPI.toLowerCase() !== 'smilesync@upi' && 
    rawUPI.includes('@')
  );

  if (!isUPIConfigured) {
    alert("⚠️ Clinic UPI ID is not configured. Add it in Clinic Settings to enable 1-tap payment reminders.\n\nA reminder message will be sent without the direct UPI link.");
  }

  const upiDeepLink = isUPIConfigured
    ? `upi://pay?pa=${encodeURIComponent(rawUPI)}&pn=${encodeURIComponent(cleanClinic)}&am=${dueAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`Invoice #${invoiceNo}`)}`
    : '';

  const paymentSection = isUPIConfigured
    ? `💳 Pay instantly via UPI:\n${upiDeepLink}\n\nClinic UPI ID:\n${rawUPI}`
    : `💳 Payment Modes:\nCash, Card, or UPI at the clinic reception.`;

  const message = 
`🦷 ${cleanClinic}

Hello ${patient.name},

This is a friendly reminder regarding your pending dental bill.

Invoice: #${invoiceNo}
Date: ${formattedDate}

Total Bill: ₹${totalBill.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
Paid: ₹${paidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
Outstanding Due: ₹${dueAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}

${paymentSection}

Thank you!
${cleanClinic}`;

  let phoneStr = patient.phone.replace(/[^0-9]/g, '');
  if (phoneStr.length === 10) {
    phoneStr = '91' + phoneStr;
  }

  const encodedMessage = encodeURIComponent(message);
  const url = `https://wa.me/${phoneStr}?text=${encodedMessage}`;
  window.open(url, '_blank');
}

export function sendWhatsAppFullReceipt(
  inv: Invoice,
  patient: Patient,
  clinicName: string
) {
  if (!patient || !patient.phone) {
    alert("Patient phone number not found.");
    return;
  }

  let phoneStr = patient.phone.replace(/[^0-9]/g, '');
  if (phoneStr.length === 10) {
    phoneStr = '91' + phoneStr;
  }

  const cleanClinic = clinicName || 'SmileSync Dental Clinic';
  const totalBill = Number(inv.finalAmount || 0);
  const invoiceNo = inv.id.slice(-6).toUpperCase();

  let formattedDate = inv.date;
  try {
    if (inv.date) {
      const d = new Date(inv.date);
      if (!isNaN(d.getTime())) {
        formattedDate = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      }
    } else {
      formattedDate = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }
  } catch {
    formattedDate = inv.date || new Date().toISOString().split('T')[0];
  }

  const message = 
`🦷 ${cleanClinic}

Hello ${patient.name},

Thank you for your visit to ${cleanClinic}!

Invoice: #${invoiceNo}
Date: ${formattedDate}

Total Bill: ₹${totalBill.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
Paid: ₹${totalBill.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
Outstanding Due: ₹0.00

🧾 Payment Status: FULLY PAID

Thank you!
${cleanClinic}`;

  const encodedMessage = encodeURIComponent(message);
  const url = `https://wa.me/${phoneStr}?text=${encodedMessage}`;
  window.open(url, '_blank');
}

export function cancelPaymentTransaction(
  invoice: Invoice,
  paymentId: string,
  idx: number,
  updateInvoice: (id: string, partial: Partial<Invoice>) => void
) {
  if (!window.confirm("Are you sure you want to cancel this payment transaction? This will restore the balance due.")) return;

  const updatedPayments = (invoice.payments || []).filter((p, i) => {
    if (paymentId && p.id) {
      return p.id !== paymentId;
    }
    return i !== idx;
  });

  const newAmountPaid = updatedPayments.reduce((sum, p) => sum + p.amount, 0);
  const finalAmt = invoice.finalAmount;
  const newStatus: Invoice['status'] = newAmountPaid >= finalAmt 
    ? 'Paid' 
    : newAmountPaid > 0 
      ? 'Partially Paid' 
      : 'Pending';

  updateInvoice(invoice.id, {
    payments: updatedPayments,
    amountPaid: newAmountPaid,
    status: newStatus
  });
}
