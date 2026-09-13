'use client';

import React, { useState } from 'react';
import { Appointment, Patient, Clinic } from '@/types';
import { X, Printer } from 'lucide-react';
import { generatePrescriptionPDF } from '../utils/prescriptionPdf';

interface PrescriptionPdfModalProps {
  appointment: Appointment | null;
  patient?: Patient;
  activeClinic: Clinic | null;
  onClose: () => void;
}

export const PrescriptionPdfModal: React.FC<PrescriptionPdfModalProps> = ({
  appointment,
  patient,
  activeClinic,
  onClose,
}) => {
  const [pdfTheme, setPdfTheme] = useState<'blue' | 'green' | 'monochrome' | 'purple' | 'rose' | 'teal'>('blue');
  const [pdfWatermark, setPdfWatermark] = useState(true);

  if (!appointment || !patient) return null;

  const handleGenerate = async () => {
    await generatePrescriptionPDF(appointment, patient, activeClinic, pdfTheme, pdfWatermark);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ background: 'var(--scrim-color, rgba(15, 23, 42, 0.4))', backdropFilter: 'blur(8px)', zIndex: 1000 }}>
      <div className="modal-content" style={{ maxWidth: '400px', margin: '1rem', borderRadius: '1.5rem' }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title" style={{ fontSize: '1.25rem', fontWeight: 800 }}>Print Options</h2>
          <button className="btn btn-icon" onClick={onClose}><X size={20} /></button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
          <div className="form-group">
            <label className="form-label">Theme Color</label>
            <select className="form-select" value={pdfTheme} onChange={e => setPdfTheme(e.target.value as any)}>
              <option value="blue">Medical Blue (Default)</option>
              <option value="green">Mint Green</option>
              <option value="purple">Royal Purple</option>
              <option value="rose">Rose Gold</option>
              <option value="teal">Ocean Teal</option>
              <option value="monochrome">Minimal Monochrome</option>
            </select>
          </div>
          <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <input type="checkbox" id="watermarkCheck" checked={pdfWatermark} onChange={e => setPdfWatermark(e.target.checked)} style={{ cursor: 'pointer', width: '1.1rem', height: '1.1rem' }} />
            <label htmlFor="watermarkCheck" style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--on-surface)' }}>Add Clinic Watermark</label>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem' }}>
          <button className="btn" style={{ flex: 1, background: 'var(--surface-container-low)' }} onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleGenerate}>
            <Printer size={18} /> Generate PDF
          </button>
        </div>
      </div>
    </div>
  );
};
