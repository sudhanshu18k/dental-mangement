'use client';

import React, { useState, useEffect } from 'react';
import { X, UserPlus } from 'lucide-react';
import { Patient } from '@/types';
import { usePatientsStore } from '@/store';

interface BillingAddPatientModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPatientAdded: (newPatient: Patient) => void;
  initialName?: string;
}

export default function BillingAddPatientModal({
  isOpen,
  onClose,
  onPatientAdded,
  initialName = '',
}: BillingAddPatientModalProps) {
  const addPatient = usePatientsStore((s) => s.addPatient);
  const [form, setForm] = useState<Partial<Patient>>({
    name: '',
    phone: '',
    email: '',
    dob: '',
    gender: '',
    address: '',
    medicalHistory: '',
    allergies: '',
    bloodGroup: '',
  });

  useEffect(() => {
    if (isOpen) {
      setForm({
        name: initialName,
        phone: '',
        email: '',
        dob: '',
        gender: '',
        address: '',
        medicalHistory: '',
        allergies: '',
        bloodGroup: '',
      });
    }
  }, [isOpen, initialName]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = (form.name || '').trim();
    if (!name) return;
    const newId = 'p' + Date.now() + Math.random().toString(36).slice(2, 6);
    const newPatient: Patient = {
      id: newId,
      name,
      phone: (form.phone || '').trim(),
      email: (form.email || '').trim(),
      dob: form.dob || '',
      gender: form.gender || 'Other',
      address: (form.address || '').trim(),
      medicalHistory: (form.medicalHistory || '').trim(),
      allergies: (form.allergies || '').trim(),
      age: '',
      bloodGroup: form.bloodGroup || '',
      createdAt: new Date().toISOString(),
    };
    addPatient(newPatient);
    onPatientAdded(newPatient);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1100 }}>
      <div
        className="modal-content"
        style={{ width: '600px', maxHeight: '90vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 className="modal-title">Add New Patient</h2>
          <button className="btn btn-icon" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="grid grid-2 gap-4">
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Full Name *</label>
              <input
                required
                className="form-input"
                value={form.name || ''}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Patient name"
                autoFocus
              />
            </div>
            <div className="form-group">
              <label className="form-label">Phone</label>
              <input
                className="form-input"
                value={form.phone || ''}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="9876543210"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                type="email"
                className="form-input"
                value={form.email || ''}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="patient@email.com"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Date of Birth</label>
              <input
                type="date"
                className="form-input"
                value={form.dob || ''}
                onChange={(e) => setForm({ ...form, dob: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Gender</label>
              <select
                className="form-select"
                value={form.gender || ''}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
              >
                <option value="">Select...</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Address</label>
              <input
                className="form-input"
                value={form.address || ''}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Full address"
              />
            </div>
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Medical History</label>
              <textarea
                className="form-textarea"
                rows={2}
                value={form.medicalHistory || ''}
                onChange={(e) => setForm({ ...form, medicalHistory: e.target.value })}
                placeholder="Pre-existing conditions..."
              />
            </div>
            <div className="form-group">
              <label className="form-label">Allergies</label>
              <input
                className="form-input"
                value={form.allergies || ''}
                onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                placeholder="Known allergies"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Blood Group</label>
              <select
                className="form-select"
                value={form.bloodGroup || ''}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
              >
                <option value="">Select...</option>
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.25rem' }}>
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              <UserPlus size={16} /> Add & Select Patient
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
