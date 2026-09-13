import { Appointment, Patient, Clinic } from '@/types';

export async function generatePrescriptionPDF(
  appt: Appointment,
  patient: Patient,
  activeClinic: Clinic | null,
  theme: string,
  watermark: boolean
) {
  const { default: jsPDF } = await import('jspdf');
  const { default: autoTable } = await import('jspdf-autotable');

  const doc = new jsPDF();
  const docWidth = doc.internal.pageSize.getWidth();
  const docHeight = doc.internal.pageSize.getHeight();

  let headerBg: number[];
  let accentColor: number[];
  if (theme === 'green') {
    headerBg = [6, 78, 59];
    accentColor = [16, 185, 129];
  } else if (theme === 'monochrome') {
    headerBg = [15, 15, 15];
    accentColor = [64, 64, 64];
  } else if (theme === 'purple') {
    headerBg = [88, 28, 135];
    accentColor = [147, 51, 234];
  } else if (theme === 'rose') {
    headerBg = [159, 18, 57];
    accentColor = [225, 29, 72];
  } else if (theme === 'teal') {
    headerBg = [19, 78, 74];
    accentColor = [13, 148, 136];
  } else {
    headerBg = [15, 23, 42]; // blue
    accentColor = [14, 165, 233];
  }

  // ── Clinic Branding (Firestore-first, localStorage fallback) ──
  let clinicName = activeClinic?.name || 'SmileSync Dental';
  let clinicAddress = activeClinic?.address || '';
  let clinicPhone = activeClinic?.phone || '';
  if (!activeClinic?.name && typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem('smilesync_clinic');
      if (saved) {
        const data = JSON.parse(saved);
        if (data.clinicName) clinicName = data.clinicName;
        if (data.clinicAddress) clinicAddress = data.clinicAddress;
        if (data.clinicPhone) clinicPhone = data.clinicPhone;
      }
    } catch { /* fallback */ }
  }

  // ======== HEADER BACKGROUND ========
  doc.setFillColor(headerBg[0], headerBg[1], headerBg[2]);
  doc.rect(0, 0, docWidth, 45, 'F');

  // ======== WATERMARK ========
  if (watermark) {
    doc.setTextColor(240, 240, 240);
    doc.setFontSize(50);
    doc.setFont("helvetica", "bold");
    doc.text((clinicName || 'CLINIC').toUpperCase(), docWidth / 2, docHeight / 2, { angle: 45, align: 'center' });
  }

  doc.setFontSize(24);
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.text(clinicName.toUpperCase(), 15, 25);
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(200, 200, 200);
  doc.text(clinicAddress || 'Address not set', 15, 31);
  doc.text(`Contact: ${clinicPhone || 'Not set'}`, 15, 36);

  // ── Patient Info ──
  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  doc.text(`Patient Name:`, 15, 52);
  doc.text(`Age / Gender:`, 15, 57);
  doc.text(`Date & Time:`, docWidth - 70, 52);

  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.text(patient.name, 45, 52);
  
  // Calculate age from DOB
  const birthDate = new Date(patient.dob);
  const today = new Date();
  let computedAge: string | number = 'N/A';
  if (!isNaN(birthDate.getTime())) {
    computedAge = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) computedAge--;
  }

  doc.text(`${computedAge} yrs / ${patient.gender}`, 45, 57);
  doc.text(`${new Date(appt.date).toLocaleDateString('en-IN')} ${appt.time}`, docWidth - 42, 52);
  
  doc.setDrawColor(240, 240, 240);
  doc.line(15, 65, docWidth - 15, 65);

  let currentY = 75;

  if (appt.diagnosis) {
    doc.setFontSize(11);
    doc.setTextColor(accentColor[0], accentColor[1], accentColor[2]);
    doc.setFont('helvetica', 'bold');
    doc.text('DIAGNOSIS', 15, currentY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(50, 50, 50);
    doc.setFontSize(10);
    const splitDiag = doc.splitTextToSize(appt.diagnosis, docWidth - 30);
    doc.text(splitDiag, 15, currentY + 7);
    currentY += doc.getTextDimensions(splitDiag).h + 15;
  }

  // ── Prescription (Rx) Symbol ──
  doc.setFontSize(32);
  doc.setTextColor(accentColor[0], accentColor[1], accentColor[2]);
  doc.setFont('helvetica', 'bold');
  doc.text('Rx', 15, currentY + 5);

  // ── Medicines Table ──
  autoTable(doc, {
    startY: currentY + 10,
    head: [['Medicine', 'Dosage', 'Frequency', 'Duration', 'Instructions']],
    body: (appt.prescription || []).map(item => [
      item.medicineName,
      item.dosage,
      item.frequency,
      item.duration,
      item.instructions
    ]),
    theme: 'grid',
    headStyles: { fillColor: [accentColor[0], accentColor[1], accentColor[2]], textColor: [255, 255, 255], fontStyle: 'bold' },
    styles: { fontSize: 9, cellPadding: 4, textColor: [50, 50, 50] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 50 },
      4: { cellWidth: 50 }
    }
  });

  // ── Notes ──
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const finalTableY = (doc as any).lastAutoTable?.finalY || currentY + 20;
  if (appt.notes) {
    const notesY = finalTableY + 15;
    doc.setFontSize(11);
    doc.setTextColor(accentColor[0], accentColor[1], accentColor[2]);
    doc.setFont('helvetica', 'bold');
    doc.text('CLINICAL NOTES', 15, notesY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(50, 50, 50);
    doc.setFontSize(10);
    const splitNotes = doc.splitTextToSize(appt.notes, docWidth - 30);
    doc.text(splitNotes, 15, notesY + 7);
  }

  // ── Signature Line ──
  const signatureY = doc.internal.pageSize.getHeight() - 45;
  doc.setDrawColor(200, 200, 200);
  doc.setLineWidth(0.5);
  doc.line(docWidth - 75, signatureY, docWidth - 15, signatureY);
  doc.setFontSize(10);
  doc.setTextColor(80, 80, 80);
  doc.setFont('helvetica', 'bold');
  doc.text("Doctor's Signature", docWidth - 75, signatureY + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('(Seal & Signature)', docWidth - 75, signatureY + 11);

  // ── Footer ──
  doc.setFontSize(8);
  doc.setTextColor(170, 170, 170);
  doc.text('Digital Identity: This is a computer-generated document, valid without a physical signature.', 15, doc.internal.pageSize.getHeight() - 15);
  doc.text(`Generated by SmileSync • ${new Date().toLocaleDateString('en-IN')}`, docWidth - 65, doc.internal.pageSize.getHeight() - 15);

  doc.save(`Prescription_${patient.name.replace(/\s+/g, '_')}_${appt.date}.pdf`);
}
