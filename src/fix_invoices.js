/* eslint-disable */
const fs = require('fs');

const billingPath = 'c:/Users/ASUS/OneDrive/Desktop/dental magement sofware/src/app/(authenticated)/billing/page.tsx';
const patientsPath = 'c:/Users/ASUS/OneDrive/Desktop/dental magement sofware/src/app/(authenticated)/patients/[id]/page.tsx';

let billingContent = fs.readFileSync(billingPath, 'utf8');
let patientsContent = fs.readFileSync(patientsPath, 'utf8');

const newPdfFuncBilling = `  /* ── PDF Download (shared) ── */
  const handleDownloadPDF = async (inv: Invoice) => {
    const patient = patients.find(p => p.id === inv.patientId);
    const appt = inv.appointmentId ? appointments.find(a => a.id === inv.appointmentId) : null;
    
    const doc = new jsPDF();
    const docWidth = doc.internal.pageSize.getWidth();
    
    // ======== HEADER BACKGROUND ========
    doc.setFillColor(15, 23, 42); // Dark Slate
    doc.rect(0, 0, docWidth, 45, 'F');
    
    // Clinic Name
    doc.setFont("helvetica", "bold");
    doc.setFontSize(26);
    doc.setTextColor(255, 255, 255);
    doc.text((clinicName || 'Clinic').toUpperCase(), 15, 22);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(148, 163, 184); // slate-400
    doc.text('DENTAL CARE & AESTHETICS', 15, 30);
    
    // Clinic Details (Right)
    doc.setFontSize(9);
    doc.setTextColor(203, 213, 225); // slate-300
    const addressStr = clinicAddress || 'Address not set';
    const addressLines = addressStr.split(',').map(s => s.trim());
    doc.text(addressLines[0] || '', docWidth - 15, 18, { align: 'right' });
    if (addressLines.length > 1) {
      doc.text(addressLines.slice(1).join(', '), docWidth - 15, 23, { align: 'right' });
    }
    doc.text(\`Phone: \${clinicPhone || 'Not set'}\`, docWidth - 15, 29, { align: 'right' });
    doc.text(\`UPI: \${clinicUPI || 'Not set'}\`, docWidth - 15, 35, { align: 'right' });

    // ======== INVOICE TITLE & DETAILS ========
    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(24);
    doc.text('INVOICE', 15, 65);
    
    doc.setFontSize(10);
    // Invoice details box
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(docWidth - 85, 55, 70, 30, 2, 2, 'FD');
    
    doc.setFont("helvetica", "bold");
    doc.setTextColor(100, 116, 139);
    doc.text('Invoice No:', docWidth - 80, 63);
    doc.text('Date:', docWidth - 80, 71);
    doc.text('Status:', docWidth - 80, 79);
    
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(\`#INV-\${inv.id.slice(-6).toUpperCase()}\`, docWidth - 45, 63);
    doc.text(new Date(inv.date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }), docWidth - 45, 71);
    
    doc.setFont("helvetica", "bold");
    const statusColor = inv.status === 'Paid' ? [16, 185, 129] : [245, 158, 11];
    doc.setTextColor(statusColor[0], statusColor[1], statusColor[2]);
    doc.text(inv.status.toUpperCase(), docWidth - 45, 79);

    // ======== BILL TO SECTION ========
    doc.setTextColor(100, 116, 139);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text('BILLED TO:', 15, 80);
    
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(12);
    doc.text(patient?.name || 'Unknown Patient', 15, 86);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    let billY = 92;
    if (patient?.phone) { doc.text(\`Phone: \${patient.phone}\`, 15, billY); billY += 5; }
    if (patient?.email) { doc.text(\`Email: \${patient.email}\`, 15, billY); billY += 5; }
    if (appt?.date) {
        let displayDate = appt.date;
        try {
            displayDate = new Date(appt.date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        } catch(e) { /* keep original */ }
        doc.text(\`Treatment Date: \${displayDate}\`, 15, billY);
    }

    // ======== ITEMS TABLE ========
    let tableData = [];

    if (appt) {
      tableData = appt.treatments.map((t, index) => [
        index + 1,
        \`Tooth #\${t.toothNumber} - \${t.notes}\`, 
        \`Rs. \${t.cost.toLocaleString('en-IN')}\`
      ]);
    } else if (inv.items && inv.items.length > 0) {
      tableData = inv.items.map((item, index) => [
        index + 1,
        item.description || 'Service',
        \`Rs. \${item.amount.toLocaleString('en-IN')}\`
      ]);
    } else {
      tableData = [[1, 'General Dental Treatment', \`Rs. \${inv.treatmentCost.toLocaleString('en-IN')}\`]];
    }

    autoTable(doc, {
      startY: 110,
      head: [['#', 'Description of Services', 'Amount']],
      body: tableData,
      theme: 'plain',
      headStyles: { 
        fillColor: [248, 250, 252], 
        textColor: [100, 116, 139],
        fontStyle: 'bold',
        halign: 'left',
        lineWidth: { bottom: 0.5 },
        lineColor: [226, 232, 240]
      },
      columnStyles: { 
        0: { cellWidth: 15, halign: 'center' },
        1: { halign: 'left' },
        2: { cellWidth: 45, halign: 'right', fontStyle: 'bold' } 
      },
      styles: { 
        font: 'helvetica',
        fontSize: 10, 
        cellPadding: 8,
        textColor: [15, 23, 42]
      },
      bodyStyles: {
        lineWidth: { bottom: 0.5 },
        lineColor: [241, 245, 249]
      }
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const finalY = (doc as any).lastAutoTable.finalY + 15;
    
    // ======== TOTALS SECTION ========
    doc.setFontSize(10);
    
    let currentY = finalY;
    
    doc.setTextColor(100, 116, 139);
    doc.text('Subtotal:', docWidth - 75, currentY);
    doc.setTextColor(15, 23, 42);
    doc.text(\`Rs. \${inv.treatmentCost.toLocaleString('en-IN')}\`, docWidth - 15, currentY, { align: 'right' });
    currentY += 8;
    
    if (inv.discount > 0) {
      const discAmt = (inv.treatmentCost * inv.discount) / 100;
      doc.setTextColor(100, 116, 139);
      doc.text(\`Discount (\${inv.discount}%):\`, docWidth - 75, currentY);
      doc.setTextColor(16, 185, 129);
      doc.text(\`- Rs. \${discAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\`, docWidth - 15, currentY, { align: 'right' });
      currentY += 8;
    }
    
    if (inv.tax > 0) {
      const taxableAmount = inv.treatmentCost - ((inv.treatmentCost * inv.discount) / 100);
      const taxAmt = (taxableAmount * inv.tax) / 100;
      doc.setTextColor(100, 116, 139);
      doc.text(\`Taxes (\${inv.tax}%):\`, docWidth - 75, currentY);
      doc.setTextColor(15, 23, 42);
      doc.text(\`+ Rs. \${taxAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\`, docWidth - 15, currentY, { align: 'right' });
      currentY += 8;
    }
    
    currentY += 4;
    doc.setFillColor(14, 165, 233);
    doc.roundedRect(docWidth - 85, currentY, 70, 14, 2, 2, 'F');
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(255, 255, 255);
    doc.text('Total Amount:', docWidth - 80, currentY + 9);
    doc.text(\`Rs. \${inv.finalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\`, docWidth - 20, currentY + 9, { align: 'right' });
    
    // ======== LEFT SIDE NOTES & QR ========
    let leftY = finalY;
    
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.setFont("helvetica", "normal");
    doc.text(\`Thank you for choosing \${clinicName || 'us'}.\`, 15, leftY);
    leftY += 6;
    if (inv.notes) {
      doc.setTextColor(15, 23, 42);
      doc.text(\`Note: \${inv.notes}\`, 15, leftY);
      leftY += 10;
    }

    const upiId = clinicUPI || 'smilesync@upi';
    const upiName = clinicName || 'Clinic';
    const upiAmount = inv.finalAmount.toFixed(2);
    const upiTxnNote = \`INV-\${inv.id.slice(-6).toUpperCase()}\`;
    const upiUrl = \`upi://pay?pa=\${upiId}&pn=\${encodeURIComponent(upiName)}&am=\${upiAmount}&cu=INR&tn=\${encodeURIComponent(upiTxnNote)}\`;

    try {
      const qrDataUrl = await QRCode.toDataURL(upiUrl, {
        width: 150,
        margin: 0,
        color: { dark: '#0f172a', light: '#ffffff' },
        errorCorrectionLevel: 'M',
      });

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(15, leftY, 90, 35, 2, 2, 'FD');
      
      doc.addImage(qrDataUrl, 'PNG', 20, leftY + 5, 25, 25);
      
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text('Scan to Pay via UPI', 50, leftY + 12);
      
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(\`UPI ID: \${upiId}\`, 50, leftY + 18);
      doc.text('GPay, PhonePe, Paytm accepted.', 50, leftY + 24);
      
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (err) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(\`Pay via UPI: \${upiId}\`, 15, leftY + 10);
    }
    
    // ======== FOOTER ========
    const pageHeight = doc.internal.pageSize.getHeight();
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(148, 163, 184);
    doc.text(\`\${clinicName || 'Clinic'} • Generated by SmileSync Management System\`, docWidth / 2, pageHeight - 15, { align: 'center' });

    doc.save(\`\${(clinicName || 'Clinic').replace(/\\s+/g, '_')}_Invoice_\${inv.id.slice(-6).toUpperCase()}.pdf\`);
  };`;

const newPdfFuncPatients = `  // PDF download (same as billing page)
  const handleDownloadPDF = async (inv: Invoice) => {
    let clinicName = 'SmileSync Dental';
    let clinicAddress = '';
    let clinicPhone = '';
    let clinicUPI = 'smilesync@upi';
    try {
      const saved = localStorage.getItem('smilesync_clinic');
      if (saved) {
        const data = JSON.parse(saved);
        if (data.clinicName) clinicName = data.clinicName;
        if (data.clinicAddress) clinicAddress = data.clinicAddress;
        if (data.clinicPhone) clinicPhone = data.clinicPhone;
        if (data.clinicUPI) clinicUPI = data.clinicUPI;
      }
    } catch { /* fallback */ }

    const appt = appointments.find(a => a.id === inv.appointmentId);
    
    const doc = new jsPDF();
    const docWidth = doc.internal.pageSize.getWidth();
    
    // ======== HEADER BACKGROUND ========
    doc.setFillColor(15, 23, 42); // Dark Slate
    doc.rect(0, 0, docWidth, 45, 'F');
    
    // Clinic Name
    doc.setFont("helvetica", "bold");
    doc.setFontSize(26);
    doc.setTextColor(255, 255, 255);
    doc.text(clinicName.toUpperCase(), 15, 22);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(148, 163, 184); // slate-400
    doc.text('DENTAL CARE & AESTHETICS', 15, 30);
    
    // Clinic Details (Right)
    doc.setFontSize(9);
    doc.setTextColor(203, 213, 225); // slate-300
    const addressStr = clinicAddress || 'Address not set';
    const addressLines = addressStr.split(',').map(s => s.trim());
    doc.text(addressLines[0] || '', docWidth - 15, 18, { align: 'right' });
    if (addressLines.length > 1) {
      doc.text(addressLines.slice(1).join(', '), docWidth - 15, 23, { align: 'right' });
    }
    doc.text(\`Phone: \${clinicPhone || 'Not set'}\`, docWidth - 15, 29, { align: 'right' });
    doc.text(\`UPI: \${clinicUPI}\`, docWidth - 15, 35, { align: 'right' });

    // ======== INVOICE TITLE & DETAILS ========
    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(24);
    doc.text('INVOICE', 15, 65);
    
    doc.setFontSize(10);
    // Invoice details box
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(docWidth - 85, 55, 70, 30, 2, 2, 'FD');
    
    doc.setFont("helvetica", "bold");
    doc.setTextColor(100, 116, 139);
    doc.text('Invoice No:', docWidth - 80, 63);
    doc.text('Date:', docWidth - 80, 71);
    doc.text('Status:', docWidth - 80, 79);
    
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(\`#INV-\${inv.id.slice(-6).toUpperCase()}\`, docWidth - 45, 63);
    doc.text(new Date(inv.date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' }), docWidth - 45, 71);
    
    doc.setFont("helvetica", "bold");
    const statusColor = inv.status === 'Paid' ? [16, 185, 129] : [245, 158, 11];
    doc.setTextColor(statusColor[0], statusColor[1], statusColor[2]);
    doc.text(inv.status.toUpperCase(), docWidth - 45, 79);

    // ======== BILL TO SECTION ========
    doc.setTextColor(100, 116, 139);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text('BILLED TO:', 15, 80);
    
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(12);
    doc.text(patient?.name || 'Unknown Patient', 15, 86);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    let billY = 92;
    if (patient?.phone) { doc.text(\`Phone: \${patient.phone}\`, 15, billY); billY += 5; }
    if (patient?.email) { doc.text(\`Email: \${patient.email}\`, 15, billY); billY += 5; }
    if (appt?.date) {
        let displayDate = appt.date;
        try {
            displayDate = new Date(appt.date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        } catch(e) { /* keep original */ }
        doc.text(\`Treatment Date: \${displayDate}\`, 15, billY);
    }

    // ======== ITEMS TABLE ========
    let tableData = [];

    if (appt) {
      tableData = appt.treatments.map((t, index) => [
        index + 1,
        \`Tooth #\${t.toothNumber} - \${t.notes}\`, 
        \`Rs. \${t.cost.toLocaleString('en-IN')}\`
      ]);
    } else if (inv.items && inv.items.length > 0) {
      tableData = inv.items.map((item, index) => [
        index + 1,
        item.description || 'Service',
        \`Rs. \${item.amount.toLocaleString('en-IN')}\`
      ]);
    } else {
      tableData = [[1, 'General Dental Treatment', \`Rs. \${inv.treatmentCost.toLocaleString('en-IN')}\`]];
    }

    autoTable(doc, {
      startY: 110,
      head: [['#', 'Description of Services', 'Amount']],
      body: tableData,
      theme: 'plain',
      headStyles: { 
        fillColor: [248, 250, 252], 
        textColor: [100, 116, 139],
        fontStyle: 'bold',
        halign: 'left',
        lineWidth: { bottom: 0.5 },
        lineColor: [226, 232, 240]
      },
      columnStyles: { 
        0: { cellWidth: 15, halign: 'center' },
        1: { halign: 'left' },
        2: { cellWidth: 45, halign: 'right', fontStyle: 'bold' } 
      },
      styles: { 
        font: 'helvetica',
        fontSize: 10, 
        cellPadding: 8,
        textColor: [15, 23, 42]
      },
      bodyStyles: {
        lineWidth: { bottom: 0.5 },
        lineColor: [241, 245, 249]
      }
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const finalY = (doc as any).lastAutoTable.finalY + 15;
    
    // ======== TOTALS SECTION ========
    doc.setFontSize(10);
    
    let currentY = finalY;
    
    doc.setTextColor(100, 116, 139);
    doc.text('Subtotal:', docWidth - 75, currentY);
    doc.setTextColor(15, 23, 42);
    doc.text(\`Rs. \${inv.treatmentCost.toLocaleString('en-IN')}\`, docWidth - 15, currentY, { align: 'right' });
    currentY += 8;
    
    if (inv.discount > 0) {
      const discAmt = (inv.treatmentCost * inv.discount) / 100;
      doc.setTextColor(100, 116, 139);
      doc.text(\`Discount (\${inv.discount}%):\`, docWidth - 75, currentY);
      doc.setTextColor(16, 185, 129);
      doc.text(\`- Rs. \${discAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\`, docWidth - 15, currentY, { align: 'right' });
      currentY += 8;
    }
    
    if (inv.tax > 0) {
      const taxableAmount = inv.treatmentCost - ((inv.treatmentCost * inv.discount) / 100);
      const taxAmt = (taxableAmount * inv.tax) / 100;
      doc.setTextColor(100, 116, 139);
      doc.text(\`Taxes (\${inv.tax}%):\`, docWidth - 75, currentY);
      doc.setTextColor(15, 23, 42);
      doc.text(\`+ Rs. \${taxAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\`, docWidth - 15, currentY, { align: 'right' });
      currentY += 8;
    }
    
    currentY += 4;
    doc.setFillColor(14, 165, 233);
    doc.roundedRect(docWidth - 85, currentY, 70, 14, 2, 2, 'F');
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(255, 255, 255);
    doc.text('Total Amount:', docWidth - 80, currentY + 9);
    doc.text(\`Rs. \${inv.finalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\`, docWidth - 20, currentY + 9, { align: 'right' });
    
    // ======== LEFT SIDE NOTES & QR ========
    let leftY = finalY;
    
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.setFont("helvetica", "normal");
    doc.text(\`Thank you for choosing \${clinicName}.\`, 15, leftY);
    leftY += 6;
    if (inv.notes) {
      doc.setTextColor(15, 23, 42);
      doc.text(\`Note: \${inv.notes}\`, 15, leftY);
      leftY += 10;
    }

    const upiId = clinicUPI;
    const upiName = clinicName;
    const upiAmount = inv.finalAmount.toFixed(2);
    const upiTxnNote = \`INV-\${inv.id.slice(-6).toUpperCase()}\`;
    const upiUrl = \`upi://pay?pa=\${upiId}&pn=\${encodeURIComponent(upiName)}&am=\${upiAmount}&cu=INR&tn=\${encodeURIComponent(upiTxnNote)}\`;

    try {
      const qrDataUrl = await QRCode.toDataURL(upiUrl, {
        width: 150,
        margin: 0,
        color: { dark: '#0f172a', light: '#ffffff' },
        errorCorrectionLevel: 'M',
      });

      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(15, leftY, 90, 35, 2, 2, 'FD');
      
      doc.addImage(qrDataUrl, 'PNG', 20, leftY + 5, 25, 25);
      
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text('Scan to Pay via UPI', 50, leftY + 12);
      
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(\`UPI ID: \${upiId}\`, 50, leftY + 18);
      doc.text('GPay, PhonePe, Paytm accepted.', 50, leftY + 24);
      
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (err) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(\`Pay via UPI: \${upiId}\`, 15, leftY + 10);
    }
    
    // ======== FOOTER ========
    const pageHeight = doc.internal.pageSize.getHeight();
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(148, 163, 184);
    doc.text(\`\${clinicName} • Generated by SmileSync Management System\`, docWidth / 2, pageHeight - 15, { align: 'center' });

    doc.save(\`\${clinicName.replace(/\\s+/g, '_')}_Invoice_\${inv.id.slice(-6).toUpperCase()}.pdf\`);
  };`;

const regexBilling = /\/\* ── PDF Download \(shared\) ── \*\/[\s\S]*?doc\.save\([^\)]+\);\n  \};/;
const regexPatients = /\/\/ PDF download \(same as billing page\)[\s\S]*?doc\.save\([^\)]+\);\n  \};/;

if (regexBilling.test(billingContent)) {
  billingContent = billingContent.replace(regexBilling, newPdfFuncBilling);
  fs.writeFileSync(billingPath, billingContent);
  console.log('Updated billing page.');
} else {
  console.log('Failed to match billing page.');
}

if (regexPatients.test(patientsContent)) {
  patientsContent = patientsContent.replace(regexPatients, newPdfFuncPatients);
  fs.writeFileSync(patientsPath, patientsContent);
  console.log('Updated patients page.');
} else {
  console.log('Failed to match patients page.');
}
