'use client';

import React, { useState } from 'react';
import { X, FileDown, Check, Sparkles } from 'lucide-react';
import { Invoice } from '@/types';
import { InvoiceTemplateId } from '@/lib/invoicePdf';

interface PdfDownloadModalProps {
  invoice: Invoice | null;
  onClose: () => void;
  onDownload: (inv: Invoice, template: InvoiceTemplateId, watermark: boolean) => void;
}

const TEMPLATES: {
  id: InvoiceTemplateId;
  name: string;
  subtitle: string;
  headerBg: string;
  accent: string;
  softBg: string;
}[] = [
  {
    id: 'nexora',
    name: 'Nexora Royal',
    subtitle: 'Deep Indigo & Modern Cards',
    headerBg: '#312e81',
    accent: '#6366f1',
    softBg: '#eef2ff',
  },
  {
    id: 'novatech',
    name: 'NovaTech Midnight',
    subtitle: 'Midnight Navy & Emerald',
    headerBg: '#0f172a',
    accent: '#10b981',
    softBg: '#ecfdf5',
  },
  {
    id: 'aura',
    name: 'Aura Clinical',
    subtitle: 'Minimalist White & Teal',
    headerBg: '#ffffff',
    accent: '#0d9488',
    softBg: '#f0fdfa',
  },
];

export default function PdfDownloadModal({
  invoice,
  onClose,
  onDownload,
}: PdfDownloadModalProps) {
  const [pdfTemplate, setPdfTemplate] = useState<InvoiceTemplateId>('nexora');
  const [pdfWatermark, setPdfWatermark] = useState(true);

  if (!invoice) return null;

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      style={{
        background: 'rgba(15, 23, 42, 0.5)',
        backdropFilter: 'blur(10px)',
      }}
    >
      <div
        className="modal-content"
        style={{
          maxWidth: '500px',
          width: '100%',
          margin: '1rem',
          borderRadius: '24px',
          padding: 0,
          overflow: 'hidden',
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          boxShadow: '0 25px 70px rgba(15, 23, 42, 0.25)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '1.2rem 1.5rem',
            borderBottom: '1px solid #f1f5f9',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: 'rgba(var(--primary-rgb, 99, 102, 241), 0.1)',
                color: 'var(--primary, #4f46e5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Sparkles size={19} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 900, color: '#0f172a' }}>
                Export Invoice PDF
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: '#64748b' }}>
                #INV-{invoice.id.slice(-6).toUpperCase()} • Choose your preferred layout
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '10px',
              border: '1px solid #e2e8f0',
              background: '#f8fafc',
              color: '#64748b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={17} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '1.35rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1.15rem', background: '#fcfcfd' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 800, color: '#334155', marginBottom: '0.6rem' }}>
              Select Invoice Template
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
              {TEMPLATES.map((tpl) => {
                const isSelected = pdfTemplate === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setPdfTemplate(tpl.id)}
                    style={{
                      textAlign: 'left',
                      padding: '0.65rem',
                      borderRadius: '14px',
                      border: isSelected
                        ? `2px solid ${tpl.accent}`
                        : '1px solid #e2e8f0',
                      background: isSelected ? tpl.softBg : '#ffffff',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.55rem',
                      position: 'relative',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {isSelected && (
                      <span
                        style={{
                          position: 'absolute',
                          top: '8px',
                          right: '8px',
                          width: '18px',
                          height: '18px',
                          borderRadius: '999px',
                          background: tpl.accent,
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Check size={11} strokeWidth={3} />
                      </span>
                    )}

                    {/* Mini Visual Thumbnail */}
                    <div
                      style={{
                        width: '100%',
                        height: '58px',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                        background: '#ffffff',
                        overflow: 'hidden',
                        display: 'flex',
                        flexDirection: 'column',
                      }}
                    >
                      <div
                        style={{
                          height: '16px',
                          background: tpl.headerBg,
                          borderTop: tpl.id === 'aura' ? `3px solid ${tpl.accent}` : 'none',
                          borderBottom: `2px solid ${tpl.accent}`,
                        }}
                      />
                      <div style={{ padding: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div style={{ width: '55%', height: '4px', borderRadius: '2px', background: tpl.accent, opacity: 0.7 }} />
                        <div style={{ width: '90%', height: '3px', borderRadius: '2px', background: '#e2e8f0' }} />
                        <div style={{ width: '75%', height: '3px', borderRadius: '2px', background: '#e2e8f0' }} />
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0f172a' }}>
                        {tpl.name}
                      </div>
                      <div style={{ fontSize: '0.68rem', color: '#64748b', lineHeight: 1.25, marginTop: '2px' }}>
                        {tpl.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Watermark Option Card */}
          <label
            htmlFor="watermarkCheck"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0.8rem 1rem',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              background: '#ffffff',
              cursor: 'pointer',
            }}
          >
            <div>
              <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#0f172a' }}>
                Clinic Watermark
              </div>
              <div style={{ fontSize: '0.73rem', color: '#64748b' }}>
                Adds a subtle diagonal clinic name across the background
              </div>
            </div>
            <input
              type="checkbox"
              id="watermarkCheck"
              checked={pdfWatermark}
              onChange={(e) => setPdfWatermark(e.target.checked)}
              style={{ cursor: 'pointer', width: '1.15rem', height: '1.15rem', accentColor: 'var(--primary, #4f46e5)' }}
            />
          </label>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '1rem 1.5rem',
            borderTop: '1px solid #f1f5f9',
            background: '#ffffff',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.65rem',
          }}
        >
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            style={{ padding: '0.6rem 1.15rem', borderRadius: '12px', fontSize: '0.86rem' }}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: '0.6rem 1.35rem', borderRadius: '12px', fontSize: '0.86rem', fontWeight: 800 }}
            onClick={() => {
              onDownload(invoice, pdfTemplate, pdfWatermark);
              onClose();
            }}
          >
            <FileDown size={17} /> Download PDF
          </button>
        </div>
      </div>
    </div>
  );
}
