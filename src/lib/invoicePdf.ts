import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import QRCode from 'qrcode';
import { Invoice, Patient, Appointment } from '@/types';

export type InvoiceTemplateId = 'nexora' | 'novatech' | 'aura';

export interface InvoiceClinicSettings {
  clinicName: string;
  clinicAddress: string;
  clinicPhone: string;
  clinicUPI: string;
  clinicEmail?: string;
  doctorName?: string;
  doctorRegNo?: string;
  gstin?: string;
}

interface TemplatePalette {
  id: InvoiceTemplateId;
  headerBg: [number, number, number];
  headerText: [number, number, number];
  headerSubText: [number, number, number];
  accent: [number, number, number];
  accentSoft: [number, number, number];
  tableHeadBg: [number, number, number];
  tableHeadText: [number, number, number];
  totalBoxBg: [number, number, number];
  totalBoxText: [number, number, number];
  footerBg: [number, number, number];
  footerText: [number, number, number];
}

const PALETTES: Record<InvoiceTemplateId, TemplatePalette> = {
  nexora: {
    id: 'nexora',
    headerBg: [49, 46, 129],        // Deep Royal Indigo #312E81
    headerText: [255, 255, 255],
    headerSubText: [224, 231, 255],
    accent: [99, 102, 241],         // Indigo #6366F1
    accentSoft: [238, 242, 255],    // #EEF2FF
    tableHeadBg: [67, 56, 202],     // #4338CA
    tableHeadText: [255, 255, 255],
    totalBoxBg: [67, 56, 202],
    totalBoxText: [255, 255, 255],
    footerBg: [248, 250, 252],
    footerText: [100, 116, 139],
  },
  novatech: {
    id: 'novatech',
    headerBg: [15, 23, 42],         // Midnight Navy #0F172A
    headerText: [255, 255, 255],
    headerSubText: [203, 213, 225],
    accent: [16, 185, 129],         // Emerald #10B981
    accentSoft: [236, 253, 245],    // #ECFDF5
    tableHeadBg: [15, 23, 42],
    tableHeadText: [255, 255, 255],
    totalBoxBg: [15, 23, 42],
    totalBoxText: [255, 255, 255],
    footerBg: [15, 23, 42],
    footerText: [226, 232, 240],
  },
  aura: {
    id: 'aura',
    headerBg: [255, 255, 255],      // Clean White Clinical
    headerText: [15, 23, 42],
    headerSubText: [71, 85, 105],
    accent: [13, 148, 136],         // Clinical Teal #0D9488
    accentSoft: [240, 253, 250],    // #F0FDFA
    tableHeadBg: [13, 148, 136],
    tableHeadText: [255, 255, 255],
    totalBoxBg: [13, 148, 136],
    totalBoxText: [255, 255, 255],
    footerBg: [248, 250, 252],
    footerText: [100, 116, 139],
  },
};

export function convertNumberToWords(amount: number): string {
  if (!amount || amount <= 0) return 'Rupees Zero Only';

  const single = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const double = [
    '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety',
  ];

  function translate(n: number): string {
    let str = '';
    if (n > 99) {
      str += single[Math.floor(n / 100)] + ' Hundred ';
      n %= 100;
    }
    if (n > 19) {
      str += double[Math.floor(n / 10)] + ' ' + single[n % 10];
    } else if (n > 0) {
      str += single[n];
    }
    return str.trim();
  }

  let res = '';
  let temp = Math.floor(amount);

  const crores = Math.floor(temp / 10000000);
  temp %= 10000000;
  if (crores > 0) res += translate(crores) + ' Crore ';

  const lakhs = Math.floor(temp / 100000);
  temp %= 100000;
  if (lakhs > 0) res += translate(lakhs) + ' Lakh ';

  const thousands = Math.floor(temp / 1000);
  temp %= 1000;
  if (thousands > 0) res += translate(thousands) + ' Thousand ';

  if (temp > 0) res += translate(temp);

  const paise = Math.round((amount - Math.floor(amount)) * 100);
  const paiseText = paise > 0 ? ` and ${translate(paise)} Paise` : '';

  return 'Rupees ' + res.trim().replace(/\s+/g, ' ') + paiseText + ' Only';
}

function calculateAge(dobStr: string): string {
  try {
    if (!dobStr) return '';
    const dob = new Date(dobStr);
    if (Number.isNaN(dob.getTime())) return '';
    const diffMs = Date.now() - dob.getTime();
    if (diffMs <= 0) return '';
    const ageDt = new Date(diffMs);
    const years = Math.abs(ageDt.getUTCFullYear() - 1970);
    return years > 0 ? String(years) : '';
  } catch {
    return '';
  }
}

function formatRs(val: number): string {
  const num = Number(val) || 0;
  const hasDecimals = Math.abs(num - Math.round(num)) > 0.001;
  return `Rs. ${num.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

function formatDisplayDate(dateStr?: string): string {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

export const generateInvoicePDF = async (
  inv: Invoice,
  patient: Patient | undefined,
  appt: Appointment | null | undefined,
  clinicSettings: InvoiceClinicSettings,
  template: InvoiceTemplateId,
  watermark: boolean
) => {
  const doc = new jsPDF();
  const docWidth = doc.internal.pageSize.getWidth();
  const docHeight = doc.internal.pageSize.getHeight();

  const palette = PALETTES[template] || PALETTES.nexora;

  // Subtle diagonal clinic watermark behind content
  if (watermark) {
    doc.saveGraphicsState();
    doc.setTextColor(241, 245, 249);
    doc.setFontSize(50);
    doc.setFont('helvetica', 'bold');
    doc.text((clinicSettings.clinicName || 'CLINIC').toUpperCase(), docWidth / 2, docHeight / 2 + 10, {
      angle: 40,
      align: 'center',
    });
    doc.restoreGraphicsState();
  }

  await drawModernInvoice(doc, inv, patient, appt, clinicSettings, palette, docWidth, docHeight);

  const safeClinic = (clinicSettings.clinicName || 'Clinic').replace(/[^a-zA-Z0-9]+/g, '_');
  const fileName = `${safeClinic}_Invoice_${inv.id.slice(-6).toUpperCase()}.pdf`;
  doc.save(fileName);
};

const drawModernInvoice = async (
  doc: jsPDF,
  inv: Invoice,
  patient: Patient | undefined,
  appt: Appointment | null | undefined,
  clinic: InvoiceClinicSettings,
  palette: TemplatePalette,
  docWidth: number,
  docHeight: number
) => {
  const {
    clinicName,
    clinicAddress,
    clinicPhone,
    clinicUPI,
    clinicEmail,
    doctorName,
    doctorRegNo,
    gstin,
  } = clinic;

  const textPrimary: [number, number, number] = [15, 23, 42];     // #0F172A
  const textSecondary: [number, number, number] = [100, 116, 139]; // #64748B
  const borderGrey: [number, number, number] = [226, 232, 240];    // #E2E8F0
  const softBg: [number, number, number] = [248, 250, 252];        // #F8FAFC
  const successGreen: [number, number, number] = [5, 150, 105];    // #059669
  const warningAmber: [number, number, number] = [217, 119, 6];    // #D97706
  const dangerRed: [number, number, number] = [220, 38, 38];       // #DC2626

  const margin = 15;
  const contentWidth = docWidth - margin * 2;
  const invoiceCode = `#INV-${inv.id.slice(-6).toUpperCase()}`;

  const rawUPI = (clinicUPI || '').trim();
  const isUPIConfigured = Boolean(rawUPI && rawUPI.toLowerCase() !== 'smilesync@upi' && rawUPI.includes('@'));

  // ══════════════════════════════════════════════════
  // 1. DESIGNER HEADER BAND (Emblem + Layered Accents + Contact Card)
  // ══════════════════════════════════════════════════
  const statusColor =
    inv.status === 'Paid' ? successGreen : inv.status === 'Partially Paid' ? warningAmber : dangerRed;
  const statusSoftBg: [number, number, number] =
    inv.status === 'Paid' ? [209, 250, 229] : inv.status === 'Partially Paid' ? [254, 243, 199] : [254, 226, 226];

  const cleanClinicTitle = (clinicName || 'SmileSync Dental').trim();
  const monogram = cleanClinicTitle
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'SS';

  let yCursor = 0;

  if (palette.id === 'aura') {
    // Aura Clinical: Executive Minimalist White Header + Teal Accent Stripe + Brand Emblem
    doc.setFillColor(...palette.accent);
    doc.rect(0, 0, docWidth, 5, 'F');

    // Soft teal background tint strip
    doc.setFillColor(...palette.accentSoft);
    doc.rect(0, 5, docWidth, 39, 'F');

    // Clinic Monogram Emblem
    const emblemX = margin;
    const emblemY = 13;
    doc.setFillColor(...palette.accent);
    doc.roundedRect(emblemX, emblemY, 15, 15, 3, 3, 'F');
    // Small white medical cross badge in top-right corner of emblem
    doc.setFillColor(255, 255, 255);
    doc.circle(emblemX + 13.5, emblemY + 1.5, 2.3, 'F');
    doc.setFillColor(...palette.accent);
    doc.rect(emblemX + 13.1, emblemY + 0.3, 0.8, 2.4, 'F');
    doc.rect(emblemX + 12.3, emblemY + 1.1, 2.4, 0.8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(255, 255, 255);
    doc.text(monogram, emblemX + 7.5, emblemY + 9.5, { align: 'center' });

    // Clinic Title & Subtitle beside Emblem
    const textX = emblemX + 19;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17.5);
    doc.setTextColor(...palette.headerText);
    doc.text(cleanClinicTitle.toUpperCase(), textX, 19);

    const subLines: string[] = [];
    if (doctorName) {
      subLines.push(doctorRegNo ? `${doctorName}  •  Reg: ${doctorRegNo}` : doctorName);
    } else {
      subLines.push('DENTAL CARE & ORAL HEALTH CLINIC');
    }
    const contactParts = [
      clinicAddress ? clinicAddress.split('\n')[0] : null,
      clinicPhone ? `Ph: ${clinicPhone}` : null,
      clinicEmail ? clinicEmail : null,
    ].filter(Boolean);
    if (contactParts.length > 0) subLines.push(contactParts.join('  |  '));
    if (gstin) subLines.push(`GSTIN: ${gstin}`);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...palette.headerSubText);
    const wrappedSub = doc.splitTextToSize(subLines.join('\n'), 94);
    doc.text(wrappedSub, textX, 24.5);

    // Vertical Accent Divider
    doc.setDrawColor(...palette.accent);
    doc.setLineWidth(0.5);
    doc.line(docWidth - margin - 54, 12, docWidth - margin - 54, 37);

    // Right-side INVOICE Lockup + Status Pill
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(19);
    doc.setTextColor(...palette.accent);
    doc.text(gstin ? 'TAX INVOICE' : 'INVOICE', docWidth - margin, 19.5, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...textPrimary);
    doc.text(invoiceCode, docWidth - margin, 26, { align: 'right' });

    const statusLabel = inv.status.toUpperCase();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    const pillW = Math.max(24, doc.getTextWidth(statusLabel) + 8);
    doc.setFillColor(...statusSoftBg);
    doc.roundedRect(docWidth - margin - pillW, 29.5, pillW, 6.2, 3, 3, 'F');
    doc.setTextColor(...statusColor);
    doc.text(statusLabel, docWidth - margin - pillW / 2, 33.8, { align: 'center' });

    // Bottom Divider
    doc.setDrawColor(...palette.accent);
    doc.setLineWidth(0.6);
    doc.line(0, 44, docWidth, 44);
    yCursor = 52;
  } else {
    // Nexora & NovaTech: Layered Rich Geometric Header + Brand Emblem + Contact Panel
    const headerHeight = 48;
    doc.setFillColor(...palette.headerBg);
    doc.rect(0, 0, docWidth, headerHeight, 'F');

    // Subtle layered geometric background shapes clipped strictly within headerHeight
    if (palette.id === 'novatech') {
      // Mid-tone slate diagonal layer
      doc.setFillColor(30, 41, 59); // #1E293B
      doc.saveGraphicsState();
      doc.moveTo(docWidth * 0.48, 0);
      doc.lineTo(docWidth, 0);
      doc.lineTo(docWidth, headerHeight);
      doc.lineTo(docWidth * 0.56, headerHeight);
      doc.fill();
      doc.restoreGraphicsState();

      // Emerald diagonal accent ribbon on right edge
      doc.setFillColor(...palette.accent);
      doc.saveGraphicsState();
      doc.moveTo(docWidth * 0.92, 0);
      doc.lineTo(docWidth, 0);
      doc.lineTo(docWidth, headerHeight);
      doc.lineTo(docWidth * 0.96, headerHeight);
      doc.fill();
      doc.restoreGraphicsState();
    } else {
      // Nexora layered royal indigo geometric ribbon
      doc.setFillColor(67, 56, 202); // #4338CA
      doc.saveGraphicsState();
      doc.moveTo(docWidth * 0.52, 0);
      doc.lineTo(docWidth, 0);
      doc.lineTo(docWidth, headerHeight);
      doc.lineTo(docWidth * 0.62, headerHeight);
      doc.fill();
      doc.restoreGraphicsState();

      doc.setFillColor(...palette.accent);
      doc.saveGraphicsState();
      doc.moveTo(docWidth * 0.93, 0);
      doc.lineTo(docWidth, 0);
      doc.lineTo(docWidth, headerHeight);
      doc.lineTo(docWidth * 0.97, headerHeight);
      doc.fill();
      doc.restoreGraphicsState();
    }

    // Top & Bottom Accent Trim Lines
    doc.setFillColor(...palette.accent);
    doc.rect(0, 0, docWidth, 2.5, 'F');
    doc.rect(0, headerHeight, docWidth, 1.5, 'F');

    // Brand Emblem Badge (Left)
    const emblemX = margin;
    const emblemY = 12.5;
    doc.setFillColor(...palette.accent);
    doc.roundedRect(emblemX, emblemY, 16, 16, 3.2, 3.2, 'F');

    // Subtle white inner border + medical cross accent
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.3);
    doc.roundedRect(emblemX + 0.8, emblemY + 0.8, 14.4, 14.4, 2.5, 2.5, 'D');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(255, 255, 255);
    doc.text(monogram, emblemX + 8, emblemY + 10.2, { align: 'center' });

    // Small white medical cross badge at top-right of emblem
    doc.setFillColor(255, 255, 255);
    doc.circle(emblemX + 14.8, emblemY + 1.2, 2.2, 'F');
    doc.setFillColor(...palette.accent);
    doc.rect(emblemX + 14.4, emblemY + 0.1, 0.8, 2.2, 'F');
    doc.rect(emblemX + 13.7, emblemY + 0.8, 2.2, 0.8, 'F');

    // Clinic Title & Subtitle beside Emblem
    const titleX = emblemX + 20.5;
    const maxTitleW = docWidth * 0.44;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(...palette.headerText);
    const titleLines = doc.splitTextToSize(cleanClinicTitle.toUpperCase(), maxTitleW);
    doc.text(titleLines.slice(0, 2), titleX, titleLines.length > 1 ? 17.5 : 21);

    // Subtitle / Tagline / Doctor Credentials
    const subTagline = doctorName
      ? doctorRegNo
        ? `${doctorName}  •  Reg: ${doctorRegNo}`
        : doctorName
      : 'DENTAL CARE & ORAL HEALTH';
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...palette.accent);
    doc.text(subTagline.toUpperCase(), titleX, titleLines.length > 1 ? 30.5 : 27.5);

    if (gstin) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...palette.headerSubText);
      doc.text(`GSTIN: ${gstin}`, titleX, titleLines.length > 1 ? 35.5 : 32.5);
    }

    // Structured Contact Card on the Right of Header
    const contactLines: string[] = [];
    if (clinicAddress) contactLines.push(clinicAddress.split('\n')[0]);
    if (clinicPhone) contactLines.push(`Ph: ${clinicPhone}`);
    if (clinicEmail) contactLines.push(clinicEmail);
    if (isUPIConfigured) contactLines.push(`UPI: ${rawUPI}`);
    if (contactLines.length === 0) contactLines.push('Dental Care & Billing Desk');

    const contactBoxW = 68;
    const contactBoxX = docWidth - margin - contactBoxW - 3;
    const wrappedContact = doc.splitTextToSize(contactLines.join('\n'), contactBoxW - 8);
    const contactBoxH = Math.max(24, 9 + wrappedContact.length * 4.2);
    const contactBoxY = Math.max(9, (headerHeight - contactBoxH) / 2 + 1);

    doc.setFillColor(
      palette.id === 'novatech' ? 15 : 49,
      palette.id === 'novatech' ? 23 : 46,
      palette.id === 'novatech' ? 42 : 129
    );
    doc.setDrawColor(...palette.accent);
    doc.setLineWidth(0.35);
    doc.roundedRect(contactBoxX, contactBoxY, contactBoxW, contactBoxH, 2.2, 2.2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...palette.accent);
    doc.text('CLINIC CONTACT', contactBoxX + 4, contactBoxY + 5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(241, 245, 249);
    doc.text(wrappedContact, contactBoxX + 4, contactBoxY + 10);

    yCursor = headerHeight + 10;
  }

  // ══════════════════════════════════════════════════
  // 2. TITLE & STATUS BADGE ROW (for Nexora / NovaTech)
  // ══════════════════════════════════════════════════
  if (palette.id !== 'aura') {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...palette.accent);
    doc.text('OFFICIAL CLINICAL RECEIPT', margin, yCursor - 1);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(...textPrimary);
    doc.text(gstin ? 'TAX INVOICE' : 'INVOICE', margin, yCursor + 6.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...palette.accent);
    doc.text(invoiceCode, margin, yCursor + 13);

    // Status Pill on Right
    const statusLabel = inv.status.toUpperCase();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    const pillW = Math.max(26, doc.getTextWidth(statusLabel) + 10);
    doc.setFillColor(...statusSoftBg);
    doc.roundedRect(docWidth - margin - pillW, yCursor + 1, pillW, 7.5, 3.5, 3.5, 'F');
    doc.setTextColor(...statusColor);
    doc.text(statusLabel, docWidth - margin - pillW / 2, yCursor + 6.1, { align: 'center' });

    yCursor += 19;
  }

  // ══════════════════════════════════════════════════
  // 3. SIDE-BY-SIDE CARDS: BILL TO (Left) & INVOICE META (Right)
  // ══════════════════════════════════════════════════
  const leftCardW = contentWidth * 0.57;
  const gap = 6;
  const rightCardX = margin + leftCardW + gap;
  const rightCardW = contentWidth - leftCardW - gap;

  const patientMeta: string[] = [];
  if (patient?.phone) patientMeta.push(`Phone: ${patient.phone}`);
  if (patient?.email) patientMeta.push(`Email: ${patient.email}`);

  const genderVal = inv.patientGender || patient?.gender;
  const rawAge = inv.patientAge || patient?.age || (patient?.dob ? calculateAge(patient.dob) : '');
  const cleanAge = rawAge && Number(rawAge) > 0 ? String(rawAge) : '';
  const demographics = [
    genderVal ? `Gender: ${genderVal}` : null,
    cleanAge ? `Age: ${cleanAge} yrs` : null,
  ].filter(Boolean);
  if (demographics.length > 0) patientMeta.push(demographics.join('   •   '));
  if (patient?.address) patientMeta.push(patient.address);

  const wrappedPatientMeta = doc.splitTextToSize(patientMeta.join('\n') || 'Walk-in Patient', leftCardW - 10);
  const infoCardH = Math.max(30, 17 + wrappedPatientMeta.length * 4.4);

  // Left Card: BILL TO
  doc.setFillColor(...softBg);
  doc.setDrawColor(...borderGrey);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, yCursor, leftCardW, infoCardH, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...palette.accent);
  doc.text('BILLED TO', margin + 5, yCursor + 6.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...textPrimary);
  doc.text(patient?.name || 'Valued Patient', margin + 5, yCursor + 12.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...textSecondary);
  doc.text(wrappedPatientMeta, margin + 5, yCursor + 18);

  // Right Card: INVOICE DETAILS
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...borderGrey);
  doc.roundedRect(rightCardX, yCursor, rightCardW, infoCardH, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...palette.accent);
  doc.text('INVOICE DETAILS', rightCardX + 5, yCursor + 6.5);

  const metaRows: [string, string, [number, number, number]?][] = [
    ['Invoice Date:', formatDisplayDate(inv.date)],
    ['Treatment Date:', appt?.date ? formatDisplayDate(appt.date) : formatDisplayDate(inv.date)],
    ['Payment Status:', inv.status.toUpperCase(), statusColor],
  ];

  let metaY = yCursor + 13;
  metaRows.forEach(([label, value, customColor]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(...textSecondary);
    doc.text(label, rightCardX + 5, metaY);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...(customColor || textPrimary));
    doc.text(value, rightCardX + rightCardW - 5, metaY, { align: 'right' });
    metaY += 5.8;
  });

  yCursor += infoCardH + 7;

  // ══════════════════════════════════════════════════
  // 4. ITEMIZED SERVICES TABLE (Proper Alignment!)
  // ══════════════════════════════════════════════════
  let tableRows: (string | number)[][] = [];
  if (appt && appt.treatments && appt.treatments.length > 0) {
    tableRows = appt.treatments.map((t, index) => [
      index + 1,
      `Tooth #${t.toothNumber} — ${t.notes || 'Dental Treatment'}`,
      formatRs(t.cost),
    ]);
  } else if (inv.items && inv.items.length > 0) {
    tableRows = inv.items.map((item, index) => [
      index + 1,
      item.description || 'Dental Service',
      formatRs(item.amount),
    ]);
  } else {
    tableRows = [[1, 'General Dental Consultation & Treatment', formatRs(inv.treatmentCost)]];
  }

  autoTable(doc, {
    startY: yCursor,
    margin: { left: margin, right: margin },
    head: [['#', 'Description of Dental Services & Procedures', 'Amount']],
    body: tableRows,
    theme: 'grid',
    headStyles: {
      fillColor: palette.tableHeadBg,
      textColor: palette.tableHeadText,
      fontStyle: 'bold',
      fontSize: 9,
      cellPadding: { top: 4.5, right: 5, bottom: 4.5, left: 5 },
    },
    styles: {
      font: 'helvetica',
      fontSize: 9,
      cellPadding: { top: 4.5, right: 5, bottom: 4.5, left: 5 },
      textColor: textPrimary,
      lineColor: borderGrey,
      lineWidth: 0.2,
    },
    alternateRowStyles: {
      fillColor: softBg,
    },
    columnStyles: {
      0: { cellWidth: 14, halign: 'center' },
      1: { halign: 'left' },
      2: { cellWidth: 42, halign: 'right', fontStyle: 'bold' },
    },
    didParseCell: (hookData) => {
      if (hookData.section === 'head') {
        if (hookData.column.index === 0) hookData.cell.styles.halign = 'center';
        if (hookData.column.index === 2) hookData.cell.styles.halign = 'right';
      }
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tableFinalY = (doc as any).lastAutoTable.finalY as number;

  // ══════════════════════════════════════════════════
  // 5. AMOUNT IN WORDS BAR
  // ══════════════════════════════════════════════════
  const wordsVal = (inv.amountInWords || convertNumberToWords(inv.finalAmount)).toUpperCase();
  const wordsPrefix = 'AMOUNT IN WORDS: ';
  doc.setFontSize(8);
  const availableWordsW = contentWidth - 10 - doc.getTextWidth(wordsPrefix);
  const wrappedWords = doc.splitTextToSize(wordsVal, availableWordsW);
  const wordsBoxH = Math.max(9, 4.5 + wrappedWords.length * 4.2);

  doc.setFillColor(...palette.accentSoft);
  doc.setDrawColor(...borderGrey);
  doc.roundedRect(margin, tableFinalY + 4, contentWidth, wordsBoxH, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...palette.accent);
  doc.text(wordsPrefix, margin + 4, tableFinalY + 9.5);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...textPrimary);
  doc.text(wrappedWords, margin + 4 + doc.getTextWidth(wordsPrefix), tableFinalY + 9.5);

  let bottomY = tableFinalY + 4 + wordsBoxH + 7;

  // Page Break Check before Bottom Summary Block
  if (bottomY + 75 > docHeight - 16) {
    doc.addPage();
    bottomY = 20;
  }

  // ══════════════════════════════════════════════════
  // 6. BOTTOM TWO-COLUMN BLOCK: PAYMENT / QR (Left) & FINANCIAL SUMMARY (Right)
  // ══════════════════════════════════════════════════
  const pdfPaid =
    inv.status === 'Paid' ? inv.finalAmount : inv.status === 'Pending' ? 0 : inv.amountPaid || 0;
  const pdfDue =
    inv.status === 'Paid'
      ? 0
      : inv.status === 'Pending'
      ? inv.finalAmount
      : Math.max(0, inv.finalAmount - (inv.amountPaid || 0));

  const rightBoxW = 78;
  const rightBoxX = docWidth - margin - rightBoxW;
  const leftBoxW = contentWidth - rightBoxW - 6;

  // Compute height of totals summary card dynamically
  const hasDiscount = inv.discount > 0;
  const hasTax = inv.tax > 0;
  const lineCount = 1 + (hasDiscount ? 1 : 0) + (hasTax ? 1 : 0);
  const summaryCardH = 14 + lineCount * 6.5 + 14 + 14;

  // Right Card: Financial Summary
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...borderGrey);
  doc.roundedRect(rightBoxX, bottomY, rightBoxW, summaryCardH, 2.5, 2.5, 'FD');

  let totY = bottomY + 8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(...textSecondary);
  doc.text('Subtotal:', rightBoxX + 5, totY);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...textPrimary);
  doc.text(formatRs(inv.treatmentCost), rightBoxX + rightBoxW - 5, totY, { align: 'right' });
  totY += 6.5;

  if (hasDiscount) {
    const discAmt = (inv.treatmentCost * inv.discount) / 100;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...textSecondary);
    doc.text(`Discount (${inv.discount}%):`, rightBoxX + 5, totY);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...successGreen);
    doc.text(`- ${formatRs(discAmt)}`, rightBoxX + rightBoxW - 5, totY, { align: 'right' });
    totY += 6.5;
  }

  if (hasTax) {
    const taxableAmount = inv.treatmentCost - (inv.treatmentCost * inv.discount) / 100;
    const taxAmt = (taxableAmount * inv.tax) / 100;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...textSecondary);
    doc.text(`Tax / GST (${inv.tax}%):`, rightBoxX + 5, totY);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...textPrimary);
    doc.text(`+ ${formatRs(taxAmt)}`, rightBoxX + rightBoxW - 5, totY, { align: 'right' });
    totY += 6.5;
  }

  // Highlighted Grand Total Pill inside Card
  totY += 1.5;
  doc.setFillColor(...palette.totalBoxBg);
  doc.roundedRect(rightBoxX + 3.5, totY, rightBoxW - 7, 11.5, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...palette.totalBoxText);
  doc.text('Grand Total:', rightBoxX + 7, totY + 7.5);
  doc.text(formatRs(inv.finalAmount), rightBoxX + rightBoxW - 7, totY + 7.5, { align: 'right' });

  totY += 17;
  doc.setFontSize(8.8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...successGreen);
  doc.text('Amount Paid:', rightBoxX + 5, totY);
  doc.text(formatRs(pdfPaid), rightBoxX + rightBoxW - 5, totY, { align: 'right' });

  totY += 6;
  doc.setTextColor(...(pdfDue > 0 ? dangerRed : textSecondary));
  doc.text('Balance Due:', rightBoxX + 5, totY);
  doc.text(formatRs(pdfDue), rightBoxX + rightBoxW - 5, totY, { align: 'right' });

  // Left Card: UPI QR Code or Payment Methods + Recent Payments
  const leftCardH = summaryCardH;
  doc.setFillColor(...softBg);
  doc.setDrawColor(...borderGrey);
  doc.roundedRect(margin, bottomY, leftBoxW, leftCardH, 2.5, 2.5, 'FD');

  if (isUPIConfigured) {
    const upiId = rawUPI;
    const upiAmount = pdfDue > 0 ? pdfDue.toFixed(2) : inv.finalAmount.toFixed(2);
    const upiTxnNote = `INV-${inv.id.slice(-6).toUpperCase()}`;
    const upiUrl = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(clinicName)}&am=${upiAmount}&cu=INR&tn=${encodeURIComponent(upiTxnNote)}`;

    try {
      const qrDataUrl = await QRCode.toDataURL(upiUrl, {
        width: 160,
        margin: 0,
        color: { dark: '#0f172a', light: '#ffffff' },
        errorCorrectionLevel: 'M',
      });

      // White framing box for QR
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(...borderGrey);
      doc.roundedRect(margin + 5, bottomY + 5, 28, 28, 2, 2, 'FD');
      doc.addImage(qrDataUrl, 'PNG', margin + 6.5, bottomY + 6.5, 25, 25);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...textPrimary);
      doc.text('Scan & Pay via UPI', margin + 37, bottomY + 11.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...textSecondary);
      doc.text(`UPI ID: ${upiId}`, margin + 37, bottomY + 17.5);
      doc.text('GPay, PhonePe, Paytm & all UPI apps', margin + 37, bottomY + 22.8);
      if (pdfDue > 0) {
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...palette.accent);
        doc.text(`Payable: ${formatRs(pdfDue)}`, margin + 37, bottomY + 28.5);
      }
    } catch {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...textPrimary);
      doc.text(`Pay via UPI ID: ${upiId}`, margin + 5, bottomY + 12);
    }
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...palette.accent);
    doc.text('PAYMENT INFORMATION', margin + 5, bottomY + 8);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...textPrimary);
    doc.text('Accepted Methods', margin + 5, bottomY + 15);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(...textSecondary);
    doc.text('Cash, Debit/Credit Card, or UPI at Clinic Reception', margin + 5, bottomY + 21);
    if (clinicPhone) {
      doc.text(`Billing Desk: ${clinicPhone}`, margin + 5, bottomY + 26.5);
    }

    if (inv.payments && inv.payments.length > 0) {
      const latest = inv.payments[inv.payments.length - 1];
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(...successGreen);
      doc.text(
        `Last Payment: ${formatRs(latest.amount)} via ${latest.method} (${formatDisplayDate(latest.date)})`,
        margin + 5,
        bottomY + leftCardH - 5
      );
    }
  }

  // ══════════════════════════════════════════════════
  // 7. NOTES & AUTHORIZED SIGNATURE BLOCK
  // ══════════════════════════════════════════════════
  const sigY = Math.max(bottomY + summaryCardH + 14, docHeight - 36);
  if (sigY + 22 < docHeight) {
    if (inv.notes) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...textSecondary);
      doc.text('CLINICAL / BILLING NOTES:', margin, sigY - 4);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...textPrimary);
      const wrappedNotes = doc.splitTextToSize(inv.notes, leftBoxW);
      doc.text(wrappedNotes.slice(0, 2), margin, sigY + 1);
    }

    // Signature Line on Right
    doc.setDrawColor(...borderGrey);
    doc.setLineWidth(0.4);
    doc.line(docWidth - margin - 55, sigY + 6, docWidth - margin, sigY + 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...textPrimary);
    doc.text(doctorName || 'Authorized Signatory', docWidth - margin - 27.5, sigY + 11, {
      align: 'center',
    });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...textSecondary);
    doc.text(clinicName || 'Clinic Stamp & Signature', docWidth - margin - 27.5, sigY + 15.5, {
      align: 'center',
    });
  }

  // ══════════════════════════════════════════════════
  // 8. FOOTER BAR
  // ══════════════════════════════════════════════════
  const thankYouMsg = inv.thankYouMessage || `Thank you for choosing ${clinicName}.`;
  doc.setFillColor(...palette.footerBg);
  doc.rect(0, docHeight - 13, docWidth, 13, 'F');

  if (palette.id !== 'novatech') {
    doc.setDrawColor(...borderGrey);
    doc.line(0, docHeight - 13, docWidth, docHeight - 13);
  }

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...palette.footerText);
  doc.text(
    `${thankYouMsg}   •   ${clinicName}   •   Powered by SmileSync`,
    docWidth / 2,
    docHeight - 5.2,
    { align: 'center' }
  );
};
