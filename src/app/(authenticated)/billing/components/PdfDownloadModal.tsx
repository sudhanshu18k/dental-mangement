'use client';

import React, { useState } from 'react';
import { X, FileDown } from 'lucide-react';
import { Invoice } from '@/types';

interface PdfDownloadModalProps {
  invoice: Invoice | null;
  onClose: () => void;
  onDownload: (inv: Invoice, template: 'nexora' | 'novatech', watermark: boolean) => void;
}

export default function PdfDownloadModal({
  invoice,
  onClose,
  onDownload,
}: PdfDownloadModalProps) {
  const [pdfTemplate, setPdfTemplate] = useState<'nexora' | 'novatech'>('nexora');
  const [pdfWatermark, setPdfWatermark] = useState(true);

  if (!invoice) return null;

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      style={{
        background: 'var(--scrim-color, rgba(15, 23, 42, 0.4))',
        backdropFilter: 'blur(8px)',
      }}
    >
      <div
        className="modal-content"
        style={{ maxWidth: '400px', margin: '1rem', borderRadius: '1.5rem' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 className="modal-title" style={{ fontSize: '1.25rem', fontWeight: 800 }}>
            Print / Download Options
          </h2>
          <button className="btn btn-icon" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
          <div className="form-group">
            <label className="form-label">Invoice Template</label>
            <select
              className="form-select"
              value={pdfTemplate}
              onChange={(e) => setPdfTemplate(e.target.value as 'nexora' | 'novatech')}
            >
              <option value="nexora">Nexora (Modern Gradient - Purple/Indigo)</option>
              <option value="novatech">NovaTech (Sleek Clean - Navy/Green)</option>
            </select>
          </div>
          <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <input
              type="checkbox"
              id="watermarkCheck"
              checked={pdfWatermark}
              onChange={(e) => setPdfWatermark(e.target.checked)}
              style={{ cursor: 'pointer', width: '1.1rem', height: '1.1rem' }}
            />
            <label
              htmlFor="watermarkCheck"
              style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--on-surface)' }}
            >
              Add Clinic Watermark
            </label>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem' }}>
          <button
            className="btn"
            style={{ flex: 1, background: 'var(--surface-container-low)' }}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className="btn btn-primary"
            style={{ flex: 1 }}
            onClick={() => {
              onDownload(invoice, pdfTemplate, pdfWatermark);
              onClose();
            }}
          >
            <FileDown size={18} /> Download
          </button>
        </div>
      </div>
    </div>
  );
}
