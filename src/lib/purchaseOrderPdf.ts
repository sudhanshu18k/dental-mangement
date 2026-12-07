import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PurchaseOrder, Supplier, Clinic } from '@/types';
import { convertNumberToWords } from './invoicePdf';

const STATUS_LABELS: Record<PurchaseOrder['status'], string> = {
  draft: 'DRAFT',
  ordered: 'ORDERED',
  shipped: 'SHIPPED / IN TRANSIT',
  received: 'RECEIVED',
  closed: 'CLOSED',
  cancelled: 'CANCELLED',
};

export const generatePurchaseOrderPDF = (
  po: PurchaseOrder,
  supplier: Supplier | undefined,
  clinic: Clinic | null
) => {
  const doc = new jsPDF();
  const docWidth = doc.internal.pageSize.getWidth();
  const docHeight = doc.internal.pageSize.getHeight();

  const clinicName = clinic?.name || 'SmileSync Dental Clinic';
  const clinicAddress = clinic?.address || '';
  const clinicPhone = clinic?.phone || '';
  const clinicEmail = clinic?.email || clinic?.invoiceSettings?.clinicEmail || '';
  const clinicGstin = clinic?.gstin || clinic?.invoiceSettings?.gstin || '';

  // Palette
  const primaryBlue: [number, number, number] = [2, 132, 199]; // #0284c7
  const darkNavy: [number, number, number] = [15, 23, 42]; // #0f172a
  const slateText: [number, number, number] = [100, 116, 139]; // #64748b
  const borderGrey: [number, number, number] = [226, 232, 240]; // #e2e8f0
  const softBg: [number, number, number] = [248, 250, 252]; // #f8fafc

  // 1. Top Accent Header Band
  doc.setFillColor(darkNavy[0], darkNavy[1], darkNavy[2]);
  doc.rect(0, 0, docWidth, 38, 'F');

  doc.setFillColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
  doc.rect(0, 38, docWidth, 2, 'F');

  // Clinic Name
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.setTextColor(255, 255, 255);
  doc.text(clinicName.toUpperCase(), 15, 19);

  // Clinic metadata line
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  const clinicMetaParts = [
    clinicAddress ? clinicAddress : null,
    clinicPhone ? `Ph: ${clinicPhone}` : null,
    clinicEmail ? clinicEmail : null,
  ].filter(Boolean);
  if (clinicMetaParts.length > 0) {
    const metaText = doc.splitTextToSize(clinicMetaParts.join('  |  '), docWidth - 85);
    doc.text(metaText, 15, 26);
  }
  if (clinicGstin) {
    doc.text(`GSTIN: ${clinicGstin}`, 15, 34);
  }

  // Right Title in Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(56, 189, 248);
  doc.text('PURCHASE ORDER', docWidth - 15, 19, { align: 'right' });

  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text(po.poNumber, docWidth - 15, 27, { align: 'right' });

  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(`Status: ${STATUS_LABELS[po.status] || po.status.toUpperCase()}`, docWidth - 15, 33, { align: 'right' });

  // 2. Two-Column Info Cards: Supplier Details (Left) & PO Metadata (Right)
  const cardTop = 48;
  const leftCardWidth = (docWidth - 36) * 0.56;
  const rightCardX = 15 + leftCardWidth + 6;
  const rightCardWidth = docWidth - 15 - rightCardX;

  const supplierLines: string[] = [];
  if (supplier?.contactPerson) supplierLines.push(`Attn: ${supplier.contactPerson}`);
  const supPhone = po.supplierPhone || supplier?.phone;
  const supEmail = po.supplierEmail || supplier?.email;
  if (supPhone) supplierLines.push(`Phone: ${supPhone}`);
  if (supEmail) supplierLines.push(`Email: ${supEmail}`);
  if (supplier?.address) supplierLines.push(`Address: ${supplier.address}`);
  if (supplier?.gstin) supplierLines.push(`GSTIN: ${supplier.gstin}`);
  if (supplier?.paymentTerms) supplierLines.push(`Terms: ${supplier.paymentTerms}`);

  const wrappedSupplierLines = doc.splitTextToSize(supplierLines.join('\n') || 'No contact info recorded', leftCardWidth - 10);
  const metaRowsCount = 4;
  const boxHeight = Math.max(36, 18 + wrappedSupplierLines.length * 4.5, 14 + metaRowsCount * 6.5);

  // Left Card (Vendor / Supplier)
  doc.setFillColor(softBg[0], softBg[1], softBg[2]);
  doc.setDrawColor(borderGrey[0], borderGrey[1], borderGrey[2]);
  doc.roundedRect(15, cardTop, leftCardWidth, boxHeight, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
  doc.text('VENDOR / SUPPLIER', 20, cardTop + 7);

  doc.setFontSize(11);
  doc.setTextColor(darkNavy[0], darkNavy[1], darkNavy[2]);
  doc.text(po.supplierName, 20, cardTop + 13.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(slateText[0], slateText[1], slateText[2]);
  doc.text(wrappedSupplierLines, 20, cardTop + 19.5);

  // Right Card (Order Metadata)
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(borderGrey[0], borderGrey[1], borderGrey[2]);
  doc.roundedRect(rightCardX, cardTop, rightCardWidth, boxHeight, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
  doc.text('ORDER DETAILS', rightCardX + 5, cardTop + 7);

  const metaPairs: [string, string][] = [
    ['PO Number:', po.poNumber],
    ['Issue Date:', po.orderedDate || po.createdAt.split('T')[0]],
    ['Expected By:', po.expectedDeliveryDate || 'As agreed'],
    ['Prepared By:', po.createdBy || 'Clinic Staff'],
  ];

  let metaY = cardTop + 14;
  metaPairs.forEach(([label, val]) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(slateText[0], slateText[1], slateText[2]);
    doc.text(label, rightCardX + 5, metaY);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(darkNavy[0], darkNavy[1], darkNavy[2]);
    doc.text(val, rightCardX + rightCardWidth - 5, metaY, { align: 'right' });
    metaY += 6.5;
  });

  // 3. Itemized Order Table
  const tableRows = po.items.map((item, idx) => [
    idx + 1,
    item.itemName + (item.category ? `\n(${item.category})` : ''),
    item.unit,
    item.quantityOrdered,
    `Rs. ${Number(item.unitPrice || 0).toLocaleString('en-IN')}`,
    `Rs. ${Number(item.totalPrice || 0).toLocaleString('en-IN')}`,
  ]);

  autoTable(doc, {
    startY: cardTop + boxHeight + 8,
    head: [['#', 'Item & Description', 'Unit', 'Qty', 'Unit Price', 'Line Total']],
    body: tableRows,
    theme: 'grid',
    headStyles: {
      fillColor: primaryBlue,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
      halign: 'left',
    },
    styles: {
      fontSize: 8.5,
      cellPadding: 3.5,
      textColor: darkNavy,
      lineColor: borderGrey,
      lineWidth: 0.2,
    },
    alternateRowStyles: {
      fillColor: softBg,
    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { halign: 'left' },
      2: { cellWidth: 26, halign: 'center' },
      3: { cellWidth: 16, halign: 'center', fontStyle: 'bold' },
      4: { cellWidth: 30, halign: 'right' },
      5: { cellWidth: 34, halign: 'right', fontStyle: 'bold' },
    },
  });

  // 4. Totals Summary & Amount in Words
  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 160;
  let summaryY = finalY + 8;

  if (summaryY + 55 > docHeight) {
    doc.addPage();
    summaryY = 20;
  }

  // Left: Notes & Amount in Words
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(slateText[0], slateText[1], slateText[2]);
  doc.text('AMOUNT IN WORDS', 15, summaryY + 4);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(darkNavy[0], darkNavy[1], darkNavy[2]);
  const wordsText = doc.splitTextToSize(convertNumberToWords(po.totalAmount), 100);
  doc.text(wordsText, 15, summaryY + 10);

  if (po.notes) {
    const notesY = summaryY + 14 + wordsText.length * 4.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(slateText[0], slateText[1], slateText[2]);
    doc.text('DELIVERY & ORDER NOTES', 15, notesY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(darkNavy[0], darkNavy[1], darkNavy[2]);
    const wrappedNotes = doc.splitTextToSize(po.notes, 100);
    doc.text(wrappedNotes, 15, notesY + 5);
  }

  // Right: Totals Card
  const totalsX = docWidth - 85;
  const totalsW = 70;
  doc.setFillColor(softBg[0], softBg[1], softBg[2]);
  doc.setDrawColor(borderGrey[0], borderGrey[1], borderGrey[2]);
  doc.roundedRect(totalsX, summaryY, totalsW, 34, 3, 3, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(slateText[0], slateText[1], slateText[2]);
  doc.text('Subtotal:', totalsX + 5, summaryY + 8);
  doc.text(`Rs. ${Number(po.subtotal || 0).toLocaleString('en-IN')}`, totalsX + totalsW - 5, summaryY + 8, { align: 'right' });

  doc.text('Tax / GST:', totalsX + 5, summaryY + 14.5);
  doc.text(`Rs. ${Number(po.tax || 0).toLocaleString('en-IN')}`, totalsX + totalsW - 5, summaryY + 14.5, { align: 'right' });

  doc.text('Shipping:', totalsX + 5, summaryY + 21);
  doc.text(`Rs. ${Number(po.shippingCost || 0).toLocaleString('en-IN')}`, totalsX + totalsW - 5, summaryY + 21, { align: 'right' });

  doc.setDrawColor(borderGrey[0], borderGrey[1], borderGrey[2]);
  doc.line(totalsX + 4, summaryY + 24, totalsX + totalsW - 4, summaryY + 24);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(primaryBlue[0], primaryBlue[1], primaryBlue[2]);
  doc.text('Grand Total:', totalsX + 5, summaryY + 30.5);
  doc.text(`Rs. ${Number(po.totalAmount || 0).toLocaleString('en-IN')}`, totalsX + totalsW - 5, summaryY + 30.5, { align: 'right' });

  // 5. Footer / Signature
  const footerY = docHeight - 24;
  doc.setDrawColor(borderGrey[0], borderGrey[1], borderGrey[2]);
  doc.line(15, footerY - 8, docWidth - 15, footerY - 8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(slateText[0], slateText[1], slateText[2]);
  doc.text(`Generated by ${clinicName} via SmileSync`, 15, footerY);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(darkNavy[0], darkNavy[1], darkNavy[2]);
  doc.text('Authorized Signature', docWidth - 15, footerY, { align: 'right' });

  const safeFile = `${po.poNumber}_${po.supplierName.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`;
  doc.save(safeFile);
};
