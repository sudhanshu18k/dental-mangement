import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import QRCode from 'qrcode';
import { Invoice, Patient, Appointment } from '@/types';

interface ClinicSettings {
  clinicName: string;
  clinicAddress: string;
  clinicPhone: string;
  clinicUPI: string;
}

export function convertNumberToWords(amount: number): string {
  if (amount === 0) return "Rupees Zero Only";
  
  const single = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const double = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  
  function translate(n: number): string {
    let str = "";
    if (n > 99) {
      str += single[Math.floor(n / 100)] + " Hundred ";
      n %= 100;
    }
    if (n > 19) {
      str += double[Math.floor(n / 10)] + " " + single[n % 10];
    } else if (n > 0) {
      str += single[n];
    }
    return str.trim();
  }
  
  let res = "";
  let temp = Math.floor(amount);
  
  const crores = Math.floor(temp / 10000000);
  temp %= 10000000;
  if (crores > 0) {
    res += translate(crores) + " Crore ";
  }
  
  const lakhs = Math.floor(temp / 100000);
  temp %= 100000;
  if (lakhs > 0) {
    res += translate(lakhs) + " Lakh ";
  }
  
  const thousands = Math.floor(temp / 1000);
  temp %= 1000;
  if (thousands > 0) {
    res += translate(thousands) + " Thousand ";
  }
  
  if (temp > 0) {
    res += translate(temp);
  }
  
  return "Rupees " + res.trim().replace(/\s+/g, ' ') + " Only";
}

function calculateAge(dobStr: string): string {
  try {
    const dob = new Date(dobStr);
    const diffMs = Date.now() - dob.getTime();
    const ageDt = new Date(diffMs);
    return Math.abs(ageDt.getUTCFullYear() - 1970).toString();
  } catch {
    return "";
  }
}

export const generateInvoicePDF = async (
  inv: Invoice,
  patient: Patient | undefined,
  appt: Appointment | null | undefined,
  clinicSettings: ClinicSettings,
  template: 'nexora' | 'novatech',
  watermark: boolean
) => {
  const doc = new jsPDF();
  const docWidth = doc.internal.pageSize.getWidth();
  const docHeight = doc.internal.pageSize.getHeight();

  const { clinicName, clinicAddress, clinicPhone, clinicUPI } = clinicSettings;

  // Add Watermark
  if (watermark) {
    doc.saveGraphicsState();
    doc.setTextColor(240, 240, 243);
    doc.setFontSize(55);
    doc.setFont('helvetica', 'bold');
    // Rotate watermark text
    doc.text((clinicName || 'CLINIC').toUpperCase(), docWidth / 2, docHeight / 2, {
      angle: 45,
      align: 'center',
    });
    doc.restoreGraphicsState();
  }

  if (template === 'nexora') {
    await drawNexoraTemplate(doc, inv, patient, appt, clinicSettings, docWidth, docHeight);
  } else {
    await drawNovaTechTemplate(doc, inv, patient, appt, clinicSettings, docWidth, docHeight);
  }

  const fileName = `${(clinicName || 'Clinic').replace(/\s+/g, '_')}_Invoice_${inv.id.slice(-6).toUpperCase()}.pdf`;
  doc.save(fileName);
};

// ==========================================
// TEMPLATE A: NEXORA (Purple / Indigo Modern)
// ==========================================
const drawNexoraTemplate = async (
  doc: jsPDF,
  inv: Invoice,
  patient: Patient | undefined,
  appt: Appointment | null | undefined,
  clinicSettings: ClinicSettings,
  docWidth: number,
  docHeight: number
) => {
  const { clinicName, clinicAddress, clinicPhone, clinicUPI } = clinicSettings;

  // Colors
  const primaryPurple: [number, number, number] = [109, 74, 255]; // #6D4AFF
  const secondaryIndigo: [number, number, number] = [77, 54, 217]; // #4D36D9
  const textPrimary: [number, number, number] = [17, 24, 39]; // #111827
  const textSecondary: [number, number, number] = [107, 114, 128]; // #6B7280
  const borderGrey: [number, number, number] = [229, 231, 235]; // #E5E7EB
  const warningOrange: [number, number, number] = [251, 191, 36]; // #FBBF24
  const successGreen: [number, number, number] = [49, 197, 106]; // #31C56A

  // 1. Header Band
  doc.setFillColor(secondaryIndigo[0], secondaryIndigo[1], secondaryIndigo[2]);
  doc.rect(0, 0, docWidth, 40, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(255, 255, 255);
  doc.text(clinicName.toUpperCase(), 15, 25);

  // Clinic Details (Right side, white text)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  const cleanAddr = (clinicAddress || 'Address not set').split(',')[0];
  doc.text(cleanAddr, docWidth - 15, 15, { align: 'right' });
  
  doc.setFont('helvetica', 'normal');
  doc.text(`Phone: ${clinicPhone || 'Not set'}`, docWidth - 15, 21, { align: 'right' });
  doc.text(`UPI: ${clinicUPI || 'Not set'}`, docWidth - 15, 27, { align: 'right' });

  // 2. Invoice Details Card (Floating Card on the Right)
  doc.setFillColor(secondaryIndigo[0], secondaryIndigo[1], secondaryIndigo[2]);
  doc.roundedRect(docWidth - 85, 48, 70, 30, 3, 3, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text('Invoice No:', docWidth - 80, 56);
  doc.text('Invoice Date:', docWidth - 80, 63);
  doc.text('Status:', docWidth - 80, 70);

  doc.setFont('helvetica', 'normal');
  doc.text(`#INV-${inv.id.slice(-6).toUpperCase()}`, docWidth - 30, 56, { align: 'right' });
  doc.text(inv.date, docWidth - 30, 63, { align: 'right' });

  // Status Pill
  const statusColor = inv.status === 'Paid' ? successGreen : warningOrange;
  doc.setFillColor(statusColor[0], statusColor[1], statusColor[2]);
  doc.roundedRect(docWidth - 45, 66.5, 15, 5, 1, 1, 'F');
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.text(inv.status.toUpperCase(), docWidth - 37.5, 70, { align: 'center' });

  // 3. Invoice Title Block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.setTextColor(primaryPurple[0], primaryPurple[1], primaryPurple[2]);
  doc.text('INVOICE', 15, 58);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(secondaryIndigo[0], secondaryIndigo[1], secondaryIndigo[2]);
  doc.text(`#INV-${inv.id.slice(-6).toUpperCase()}`, 15, 65);

  // 4. BILL TO Card (Horizontal Card below Title/Details Card)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  let billDetails = [];
  if (patient?.phone) billDetails.push(`Phone: ${patient.phone}`);
  if (patient?.email) billDetails.push(`Email: ${patient.email}`);
  
  const genderVal = inv.patientGender || patient?.gender;
  const ageVal = inv.patientAge || patient?.age || (patient?.dob ? calculateAge(patient.dob) : '');
  if (genderVal) billDetails.push(`Gender: ${genderVal}`);
  if (ageVal) billDetails.push(`Age: ${ageVal}`);
  
  if (appt?.date) {
    let displayDate = appt.date;
    try {
      displayDate = new Date(appt.date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
    } catch {}
    billDetails.push(`Treatment Date: ${displayDate}`);
  }

  const splitText = doc.splitTextToSize(billDetails.join('   |   '), docWidth - 40);
  const cardHeight = 20 + (splitText.length - 1) * 5;

  doc.setDrawColor(borderGrey[0], borderGrey[1], borderGrey[2]);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(15, 88, docWidth - 30, cardHeight, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(primaryPurple[0], primaryPurple[1], primaryPurple[2]);
  doc.text('BILL TO', 20, 93);

  doc.setFontSize(11);
  doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
  doc.text(patient?.name || 'Unknown Patient', 20, 99);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(textSecondary[0], textSecondary[1], textSecondary[2]);
  doc.text(splitText, 20, 104);

  // 5. Itemized Table
  let tableData: any[] = [];
  if (appt) {
    tableData = appt.treatments.map((t, index) => [
      index + 1,
      `Tooth #${t.toothNumber} - ${t.notes}`,
      `Rs. ${t.cost.toLocaleString('en-IN')}`,
    ]);
  } else if (inv.items && inv.items.length > 0) {
    tableData = inv.items.map((item, index) => [
      index + 1,
      item.description || 'Service',
      `Rs. ${item.amount.toLocaleString('en-IN')}`,
    ]);
  } else {
    tableData = [[1, 'General Dental Treatment', `Rs. ${inv.treatmentCost.toLocaleString('en-IN')}`]];
  }

  autoTable(doc, {
    startY: 88 + cardHeight + 4,
    head: [['#', 'Item & Description of Services', 'Amount']],
    body: tableData,
    theme: 'plain',
    headStyles: {
      fillColor: primaryPurple,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'left',
    },
    columnStyles: {
      0: { cellWidth: 15, halign: 'center' },
      1: { halign: 'left' },
      2: { cellWidth: 45, halign: 'right', fontStyle: 'bold' },
    },
    styles: {
      font: 'helvetica',
      fontSize: 9.5,
      cellPadding: 6,
      textColor: textPrimary,
    },
    bodyStyles: {
      lineWidth: { bottom: 0.5 },
      lineColor: borderGrey,
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tableFinalY = (doc as any).lastAutoTable.finalY;

  // Amount in Words
  const wordsVal = inv.amountInWords || convertNumberToWords(inv.finalAmount);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(15, tableFinalY + 4, docWidth - 30, 8, 2, 2, 'FD');
  
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('AMOUNT IN WORDS:', 18, tableFinalY + 9.5);
  
  doc.setFont('helvetica', 'bolditalic');
  doc.setTextColor(15, 23, 42);
  doc.text(wordsVal.toUpperCase(), 18 + doc.getTextWidth('AMOUNT IN WORDS: ') + 2, tableFinalY + 9.5);

  let finalY = tableFinalY + 16;

  // 5. Page Break Check
  if (finalY + 75 > docHeight) {
    doc.addPage();
    finalY = 20;
  }

  // 6. Totals block (Right) & QR code (Left)
  let currentY = finalY;

  // Totals
  doc.setFontSize(9.5);
  doc.setTextColor(textSecondary[0], textSecondary[1], textSecondary[2]);
  doc.text('Subtotal:', docWidth - 75, currentY);
  doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
  doc.text(`Rs. ${inv.treatmentCost.toLocaleString('en-IN')}`, docWidth - 15, currentY, { align: 'right' });
  currentY += 7;

  if (inv.discount > 0) {
    const discAmt = (inv.treatmentCost * inv.discount) / 100;
    doc.setTextColor(textSecondary[0], textSecondary[1], textSecondary[2]);
    doc.text(`Discount (${inv.discount}%):`, docWidth - 75, currentY);
    doc.setTextColor(successGreen[0], successGreen[1], successGreen[2]);
    doc.text(`- Rs. ${discAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, docWidth - 15, currentY, { align: 'right' });
    currentY += 7;
  }

  if (inv.tax > 0) {
    const taxableAmount = inv.treatmentCost - ((inv.treatmentCost * inv.discount) / 100);
    const taxAmt = (taxableAmount * inv.tax) / 100;
    doc.setTextColor(textSecondary[0], textSecondary[1], textSecondary[2]);
    doc.text(`Taxes (${inv.tax}%):`, docWidth - 75, currentY);
    doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
    doc.text(`+ Rs. ${taxAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, docWidth - 15, currentY, { align: 'right' });
    currentY += 7;
  }

  currentY += 3;
  doc.setFillColor(primaryPurple[0], primaryPurple[1], primaryPurple[2]);
  doc.roundedRect(docWidth - 85, currentY, 70, 14, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text('Total Amount:', docWidth - 80, currentY + 9);
  doc.text(`Rs. ${inv.finalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, docWidth - 20, currentY + 9, { align: 'right' });

  // Add Amount Paid & Balance Due
  const pdfPaid = inv.status === 'Paid' ? inv.finalAmount : inv.status === 'Pending' ? 0 : (inv.amountPaid || 0);
  const pdfDue = inv.status === 'Paid' ? 0 : inv.status === 'Pending' ? inv.finalAmount : Math.max(0, inv.finalAmount - (inv.amountPaid || 0));

  currentY += 19;
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(successGreen[0], successGreen[1], successGreen[2]);
  doc.text('Amount Paid:', docWidth - 75, currentY);
  doc.text(`Rs. ${pdfPaid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, docWidth - 15, currentY, { align: 'right' });

  currentY += 6.5;
  doc.setTextColor(pdfDue > 0 ? warningOrange[0] : textSecondary[0], pdfDue > 0 ? warningOrange[1] : textSecondary[1], pdfDue > 0 ? warningOrange[2] : textSecondary[2]);
  doc.text('Balance Due:', docWidth - 75, currentY);
  doc.text(`Rs. ${pdfDue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, docWidth - 15, currentY, { align: 'right' });

  // QR Code (Left) - Only if clinic has configured their own UPI ID
  let leftY = finalY;
  const rawUPI = (clinicUPI || '').trim();
  const isUPIConfigured = Boolean(rawUPI && rawUPI.toLowerCase() !== 'smilesync@upi' && rawUPI.includes('@'));

  if (isUPIConfigured) {
    const upiId = rawUPI;
    const upiName = clinicName;
    const upiAmount = pdfDue > 0 ? pdfDue.toFixed(2) : inv.finalAmount.toFixed(2);
    const upiTxnNote = `INV-${inv.id.slice(-6).toUpperCase()}`;
    const upiUrl = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(upiName)}&am=${upiAmount}&cu=INR&tn=${encodeURIComponent(upiTxnNote)}`;

    try {
      const qrDataUrl = await QRCode.toDataURL(upiUrl, {
        width: 150,
        margin: 0,
        color: { dark: '#0f172a', light: '#ffffff' },
        errorCorrectionLevel: 'M',
      });

      doc.setFillColor(247, 248, 252); // Background Color
      doc.setDrawColor(borderGrey[0], borderGrey[1], borderGrey[2]);
      doc.roundedRect(15, leftY, 90, 36, 2, 2, 'FD');

      doc.addImage(qrDataUrl, 'PNG', 20, leftY + 5, 26, 26);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
      doc.text('Scan to Pay via UPI', 52, leftY + 12);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(textSecondary[0], textSecondary[1], textSecondary[2]);
      doc.text(`UPI ID: ${upiId}`, 52, leftY + 18);
      doc.text('GPay, PhonePe, Paytm accepted.', 52, leftY + 24);
    } catch (err) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
      doc.text(`Pay via UPI ID: ${upiId}`, 15, leftY + 10);
    }
  } else {
    doc.setFillColor(247, 248, 252);
    doc.setDrawColor(borderGrey[0], borderGrey[1], borderGrey[2]);
    doc.roundedRect(15, leftY, 90, 32, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
    doc.text('Payment Methods', 20, leftY + 11);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(textSecondary[0], textSecondary[1], textSecondary[2]);
    doc.text('Accepted: Cash, Card, or UPI at Clinic Reception', 20, leftY + 18);
    doc.text(`Contact: ${clinicPhone || 'Reception Desk'}`, 20, leftY + 24);
  }

  // Thank you message
  const thankYouMsg = inv.thankYouMessage || `Thank you for choosing ${clinicName}.`;
  doc.saveGraphicsState();
  doc.setFontSize(9);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
  doc.text(thankYouMsg, docWidth / 2, docHeight - 22, { align: 'center' });
  doc.restoreGraphicsState();

  // Footer Branding
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(textSecondary[0], textSecondary[1], textSecondary[2]);
  doc.text(`${clinicName} • Generated by SmileSync Management System`, docWidth / 2, docHeight - 15, { align: 'center' });
};

// ==========================================
// TEMPLATE B: NOVATECH (Navy / Green Sleek)
// ==========================================
const drawNovaTechTemplate = async (
  doc: jsPDF,
  inv: Invoice,
  patient: Patient | undefined,
  appt: Appointment | null | undefined,
  clinicSettings: ClinicSettings,
  docWidth: number,
  docHeight: number
) => {
  const { clinicName, clinicAddress, clinicPhone, clinicUPI } = clinicSettings;

  // Colors
  const deepNavy: [number, number, number] = [15, 23, 42]; // #0F172A
  const mintGreen: [number, number, number] = [49, 197, 106]; // #31C56A
  const textPrimary: [number, number, number] = [17, 24, 39]; // #111827
  const textSecondary: [number, number, number] = [107, 114, 128]; // #6B7280
  const borderGrey: [number, number, number] = [229, 231, 235]; // #E5E7EB

  // 1. Header: Navy bar with diagonal green slice
  // Navy background polygon
  doc.setFillColor(deepNavy[0], deepNavy[1], deepNavy[2]);
  doc.triangle(0, 0, docWidth * 0.65, 0, 0, 42, 'F');
  doc.rect(0, 0, docWidth * 0.65, 30, 'F');
  // Right diagonal Green slice
  doc.setFillColor(mintGreen[0], mintGreen[1], mintGreen[2]);
  doc.triangle(docWidth * 0.65, 0, docWidth, 0, docWidth, 42, 'F');
  doc.rect(docWidth * 0.65, 0, docWidth * 0.35, 30, 'F');

  // Let's refine the shape to prevent overlap gap:
  // Draw deepNavy rect
  doc.setFillColor(deepNavy[0], deepNavy[1], deepNavy[2]);
  doc.rect(0, 0, docWidth, 40, 'F');
  // Overwrite right side with green polygon:
  doc.setFillColor(mintGreen[0], mintGreen[1], mintGreen[2]);
  // Drawing a polygon: (docWidth * 0.6, 0) -> (docWidth, 0) -> (docWidth, 40) -> (docWidth * 0.7, 40)
  doc.saveGraphicsState();
  doc.moveTo(docWidth * 0.6, 0);
  doc.lineTo(docWidth, 0);
  doc.lineTo(docWidth, 40);
  doc.lineTo(docWidth * 0.7, 40);
  doc.fill();
  doc.restoreGraphicsState();

  // Left Content (Navy): Clinic Logo / Name
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(255, 255, 255);
  doc.text(clinicName.toUpperCase(), 15, 25);

  // Right Content (Green): Contact details
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  const cleanAddr = (clinicAddress || 'Address not set').split(',')[0];
  doc.text(cleanAddr, docWidth - 15, 15, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.text(`Phone: ${clinicPhone || 'Not set'}`, docWidth - 15, 21, { align: 'right' });
  doc.text(`UPI: ${clinicUPI || 'Not set'}`, docWidth - 15, 27, { align: 'right' });

  // 2. INVOICE Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.setTextColor(deepNavy[0], deepNavy[1], deepNavy[2]);
  doc.text('INVOICE', 15, 62);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(mintGreen[0], mintGreen[1], mintGreen[2]);
  doc.text(`#INV-${inv.id.slice(-6).toUpperCase()}`, 15, 69);

  // Right-side simple info card
  doc.setDrawColor(borderGrey[0], borderGrey[1], borderGrey[2]);
  doc.setFillColor(247, 248, 252);
  doc.roundedRect(docWidth - 75, 52, 60, 22, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(textSecondary[0], textSecondary[1], textSecondary[2]);
  doc.text('Invoice Date:', docWidth - 70, 60);
  doc.text('Status:', docWidth - 70, 67);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
  doc.text(inv.date, docWidth - 20, 60, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  const isPaid = inv.status === 'Paid';
  doc.setTextColor(isPaid ? mintGreen[0] : [245, 158, 11][0], isPaid ? mintGreen[1] : [245, 158, 11][1], isPaid ? mintGreen[2] : [245, 158, 11][2]);
  doc.text(inv.status.toUpperCase(), docWidth - 20, 67, { align: 'right' });

  // 3. Bill To Section (No From block, since clinic contact is in the header)
  doc.setDrawColor(borderGrey[0], borderGrey[1], borderGrey[2]);
  doc.line(15, 82, docWidth - 15, 82);

  // Bill To (Left)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(mintGreen[0], mintGreen[1], mintGreen[2]);
  doc.text('BILL TO:', 15, 90);

  doc.setFontSize(11);
  doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
  doc.text(patient?.name || 'Unknown Patient', 15, 96);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(textSecondary[0], textSecondary[1], textSecondary[2]);
  
  let billDetails = [];
  if (patient?.phone) billDetails.push(`Phone: ${patient.phone}`);
  if (patient?.email) billDetails.push(`Email: ${patient.email}`);
  
  const genderVal = inv.patientGender || patient?.gender;
  const ageVal = inv.patientAge || patient?.age || (patient?.dob ? calculateAge(patient.dob) : '');
  if (genderVal) billDetails.push(`Gender: ${genderVal}`);
  if (ageVal) billDetails.push(`Age: ${ageVal}`);
  
  if (appt?.date) {
    let displayDate = appt.date;
    try {
      displayDate = new Date(appt.date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
    } catch {}
    billDetails.push(`Treatment Date: ${displayDate}`);
  }

  const splitTextNova = doc.splitTextToSize(billDetails.join('   |   '), docWidth - 30);
  doc.text(splitTextNova, 15, 102);

  // 4. Table
  let tableData: any[] = [];
  if (appt) {
    tableData = appt.treatments.map((t, index) => [
      index + 1,
      `Tooth #${t.toothNumber} - ${t.notes}`,
      `Rs. ${t.cost.toLocaleString('en-IN')}`,
    ]);
  } else if (inv.items && inv.items.length > 0) {
    tableData = inv.items.map((item, index) => [
      index + 1,
      item.description || 'Service',
      `Rs. ${item.amount.toLocaleString('en-IN')}`,
    ]);
  } else {
    tableData = [[1, 'General Dental Treatment', `Rs. ${inv.treatmentCost.toLocaleString('en-IN')}`]];
  }

  autoTable(doc, {
    startY: 102 + (splitTextNova.length * 5) + 3,
    head: [['#', 'Item & Description', 'Amount']],
    body: tableData,
    theme: 'plain',
    headStyles: {
      fillColor: deepNavy,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'left',
    },
    columnStyles: {
      0: { cellWidth: 15, halign: 'center' },
      1: { halign: 'left' },
      2: { cellWidth: 45, halign: 'right', fontStyle: 'bold' },
    },
    styles: {
      font: 'helvetica',
      fontSize: 9,
      cellPadding: 5.5,
      textColor: textPrimary,
    },
    bodyStyles: {
      lineWidth: { bottom: 0.5 },
      lineColor: borderGrey,
    },
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tableFinalY = (doc as any).lastAutoTable.finalY;

  // Amount in Words
  const wordsVal = inv.amountInWords || convertNumberToWords(inv.finalAmount);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(15, tableFinalY + 4, docWidth - 30, 8, 2, 2, 'FD');
  
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('AMOUNT IN WORDS:', 18, tableFinalY + 9.5);
  
  doc.setFont('helvetica', 'bolditalic');
  doc.setTextColor(15, 23, 42);
  doc.text(wordsVal.toUpperCase(), 18 + doc.getTextWidth('AMOUNT IN WORDS: ') + 2, tableFinalY + 9.5);

  let finalY = tableFinalY + 16;

  // Page Break check
  if (finalY + 75 > docHeight) {
    doc.addPage();
    finalY = 20;
  }

  // 5. Bottom Section
  let currentY = finalY;

  // Totals (Right)
  doc.setFontSize(9);
  doc.setTextColor(textSecondary[0], textSecondary[1], textSecondary[2]);
  doc.text('Subtotal:', docWidth - 75, currentY);
  doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
  doc.text(`Rs. ${inv.treatmentCost.toLocaleString('en-IN')}`, docWidth - 15, currentY, { align: 'right' });
  currentY += 6.5;

  if (inv.discount > 0) {
    const discAmt = (inv.treatmentCost * inv.discount) / 100;
    doc.setTextColor(textSecondary[0], textSecondary[1], textSecondary[2]);
    doc.text(`Discount (${inv.discount}%):`, docWidth - 75, currentY);
    doc.setTextColor(mintGreen[0], mintGreen[1], mintGreen[2]);
    doc.text(`- Rs. ${discAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, docWidth - 15, currentY, { align: 'right' });
    currentY += 6.5;
  }

  if (inv.tax > 0) {
    const taxableAmount = inv.treatmentCost - ((inv.treatmentCost * inv.discount) / 100);
    const taxAmt = (taxableAmount * inv.tax) / 100;
    doc.setTextColor(textSecondary[0], textSecondary[1], textSecondary[2]);
    doc.text(`Taxes (${inv.tax}%):`, docWidth - 75, currentY);
    doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
    doc.text(`+ Rs. ${taxAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, docWidth - 15, currentY, { align: 'right' });
    currentY += 6.5;
  }

  currentY += 2;
  doc.setFillColor(deepNavy[0], deepNavy[1], deepNavy[2]);
  doc.rect(docWidth - 85, currentY, 70, 11, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(255, 255, 255);
  doc.text('Total:', docWidth - 80, currentY + 7);
  doc.text(`Rs. ${inv.finalAmount.toLocaleString('en-IN')}`, docWidth - 20, currentY + 7, { align: 'right' });

  // Add Amount Paid & Balance Due
  const pdfPaid = inv.status === 'Paid' ? inv.finalAmount : inv.status === 'Pending' ? 0 : (inv.amountPaid || 0);
  const pdfDue = inv.status === 'Paid' ? 0 : inv.status === 'Pending' ? inv.finalAmount : Math.max(0, inv.finalAmount - (inv.amountPaid || 0));

  currentY += 16;
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(mintGreen[0], mintGreen[1], mintGreen[2]);
  doc.text('Amount Paid:', docWidth - 75, currentY);
  doc.text(`Rs. ${pdfPaid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, docWidth - 15, currentY, { align: 'right' });

  currentY += 6.5;
  doc.setTextColor(pdfDue > 0 ? [220, 38, 38][0] : textSecondary[0], pdfDue > 0 ? [220, 38, 38][1] : textSecondary[1], pdfDue > 0 ? [220, 38, 38][2] : textSecondary[2]);
  doc.text('Balance Due:', docWidth - 75, currentY);
  doc.text(`Rs. ${pdfDue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, docWidth - 15, currentY, { align: 'right' });

  // QR Code (Left) - Only if clinic has configured their own UPI ID
  let leftY = finalY;
  const rawUPI = (clinicUPI || '').trim();
  const isUPIConfigured = Boolean(rawUPI && rawUPI.toLowerCase() !== 'smilesync@upi' && rawUPI.includes('@'));

  if (isUPIConfigured) {
    const upiId = rawUPI;
    const upiName = clinicName;
    const upiAmount = pdfDue > 0 ? pdfDue.toFixed(2) : inv.finalAmount.toFixed(2);
    const upiTxnNote = `INV-${inv.id.slice(-6).toUpperCase()}`;
    const upiUrl = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(upiName)}&am=${upiAmount}&cu=INR&tn=${encodeURIComponent(upiTxnNote)}`;

    try {
      const qrDataUrl = await QRCode.toDataURL(upiUrl, {
        width: 150,
        margin: 0,
        color: { dark: '#0f172a', light: '#ffffff' },
        errorCorrectionLevel: 'M',
      });

      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(borderGrey[0], borderGrey[1], borderGrey[2]);
      doc.roundedRect(15, leftY, 90, 32, 1.5, 1.5, 'FD');

      doc.addImage(qrDataUrl, 'PNG', 18, leftY + 3.5, 25, 25);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
      doc.text('Scan to Pay via UPI', 48, leftY + 10);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(textSecondary[0], textSecondary[1], textSecondary[2]);
      doc.text(`UPI ID: ${upiId}`, 48, leftY + 16);
      doc.text('GPay, PhonePe, Paytm accepted.', 48, leftY + 22);
    } catch (err) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
      doc.text(`Pay via UPI ID: ${upiId}`, 15, leftY + 10);
    }
  } else {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(borderGrey[0], borderGrey[1], borderGrey[2]);
    doc.roundedRect(15, leftY, 90, 32, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(textPrimary[0], textPrimary[1], textPrimary[2]);
    doc.text('Payment Methods', 20, leftY + 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(textSecondary[0], textSecondary[1], textSecondary[2]);
    doc.text('Accepted: Cash, Card, or UPI at Clinic Reception', 20, leftY + 16);
    doc.text(`Contact: ${clinicPhone || 'Reception Desk'}`, 20, leftY + 22);
  }

  // Footer bottom stripe
  const thankYouMsg = inv.thankYouMessage || `Thank you for choosing ${clinicName}.`;
  doc.setFillColor(deepNavy[0], deepNavy[1], deepNavy[2]);
  doc.rect(0, docHeight - 12, docWidth, 12, 'F');
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(255, 255, 255);
  doc.text(`${thankYouMsg}  •  ${clinicName} • Generated by SmileSync`, docWidth / 2, docHeight - 5.5, { align: 'center' });
};
