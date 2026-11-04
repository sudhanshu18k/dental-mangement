'use client';

import React, { useState, useMemo } from 'react';
import {
  useLabOrdersStore,
  usePatientsStore,
  useAppointmentsStore,
  useClinicStore
} from '@/store';
import { useSyncLabOrders, useSyncPatients, useSyncAppointments } from '@/hooks/data';
import {
  FlaskConical,
  Plus,
  Search,
  Filter,
  Kanban,
  Table as TableIcon,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Phone,
  MessageCircle,
  RotateCcw,
  PackageCheck,
  ChevronRight,
  ExternalLink,
  Edit2,
  Trash2,
  X,
  Save,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Building2,
  User,
  Hash
} from 'lucide-react';
import {
  LabOrder,
  LabOrderStatus,
  Patient,
  VALID_LAB_STATUS_TRANSITIONS,
  isValidLabStatusTransition
} from '@/types';

const PROSTHETIC_TYPES = [
  'Crown (Zirconia)',
  'Crown (PFM)',
  'Crown (E-Max / Glass Ceramic)',
  'Bridge (Zirconia / PFM)',
  'Complete Denture (Upper/Lower)',
  'Removable Partial Denture (RPD)',
  'Cast Partial Denture (CPD)',
  'Clear Aligners',
  'Night Guard / Occlusal Splint',
  'Veneer (E-Max / Composite)',
  'Custom Implant Abutment & Crown',
  'Orthodontic Retainer',
  'Inlay / Onlay',
  'Other'
];

const SHADES = [
  'A1', 'A2', 'A3', 'A3.5', 'A4',
  'B1', 'B2', 'B3', 'B4',
  'C1', 'C2', 'C3', 'C4',
  'D2', 'D3', 'D4',
  'BL1 (Bleach)', 'BL2 (Bleach)', 'BL3 (Bleach)', 'BL4 (Bleach)'
];

const STATUS_DETAILS: Record<
  LabOrderStatus,
  { label: string; bg: string; color: string; border: string; icon: any }
> = {
  impression_sent: {
    label: 'Impression Sent',
    bg: '#eff6ff',
    color: '#1d4ed8',
    border: 'rgba(59, 130, 246, 0.3)',
    icon: Clock
  },
  in_fabrication: {
    label: 'In Fabrication',
    bg: '#fef3c7',
    color: '#b45309',
    border: 'rgba(245, 158, 11, 0.3)',
    icon: FlaskConical
  },
  received: {
    label: 'Received at Clinic',
    bg: '#ecfdf5',
    color: '#047857',
    border: 'rgba(16, 185, 129, 0.3)',
    icon: PackageCheck
  },
  trial_fitted: {
    label: 'Trial / Fitted',
    bg: '#f5f3ff',
    color: '#6d28d9',
    border: 'rgba(139, 92, 246, 0.3)',
    icon: Sparkles
  },
  completed: {
    label: 'Completed',
    bg: '#f0fdf4',
    color: '#15803d',
    border: 'rgba(34, 197, 94, 0.3)',
    icon: CheckCircle2
  },
  rework_needed: {
    label: 'Rework Needed',
    bg: '#fef2f2',
    color: '#b91c1c',
    border: 'rgba(239, 68, 68, 0.3)',
    icon: RotateCcw
  }
};

const KANBAN_STAGES: LabOrderStatus[] = [
  'impression_sent',
  'in_fabrication',
  'received',
  'trial_fitted',
  'rework_needed',
  'completed'
];

export default function LabOrdersPage() {
  const activeClinicId = useClinicStore((s) => s.activeClinicId);
  const activeClinic = useClinicStore((s) => s.activeClinic);
  const isReadOnly = useClinicStore((s) => s.isReadOnly);

  // Scoped Real-time Listeners
  useSyncLabOrders(activeClinicId);
  useSyncPatients(activeClinicId);
  useSyncAppointments(activeClinicId);

  const labOrders = useLabOrdersStore((s) => s.labOrders);
  const addLabOrder = useLabOrdersStore((s) => s.addLabOrder);
  const updateLabOrder = useLabOrdersStore((s) => s.updateLabOrder);
  const updateStatus = useLabOrdersStore((s) => s.updateStatus);
  const deleteLabOrder = useLabOrdersStore((s) => s.deleteLabOrder);

  const patients = usePatientsStore((s) => s.patients);
  const appointments = useAppointmentsStore((s) => s.appointments);

  // View & Filter states
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | LabOrderStatus>('all');
  const [labFilter, setLabFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'tomorrow' | 'overdue'>('all');

  // Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [reworkModalOrder, setReworkModalOrder] = useState<LabOrder | null>(null);
  const [reworkReasonInput, setReworkReasonInput] = useState('');

  // Form Fields
  const [formPatientId, setFormPatientId] = useState('');
  const [formPatientName, setFormPatientName] = useState('');
  const [formPatientPhone, setFormPatientPhone] = useState('');
  const [formPatientSearch, setFormPatientSearch] = useState('');
  const [showPatientDropdown, setShowPatientDropdown] = useState(false);

  const [formToothNumber, setFormToothNumber] = useState('');
  const [formProstheticType, setFormProstheticType] = useState('Crown (Zirconia)');
  const [formMaterial, setFormMaterial] = useState('');
  const [formShade, setFormShade] = useState('A2');
  const [formShadeNotes, setFormShadeNotes] = useState('');

  const [formLabName, setFormLabName] = useState('');
  const [formLabPhone, setFormLabPhone] = useState('');
  const [formSentDate, setFormSentDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [formExpectedDate, setFormExpectedDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 5);
    return d.toISOString().split('T')[0];
  });
  const [formCost, setFormCost] = useState<number | ''>('');

  const [formStatus, setFormStatus] = useState<LabOrderStatus>('impression_sent');
  const [formAppointmentId, setFormAppointmentId] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const tomorrowStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  }, []);

  // Distinct Labs list for filters
  const uniqueLabs = useMemo(() => {
    const setLabs = new Set<string>();
    labOrders.forEach((o) => {
      if (o.labName) setLabs.add(o.labName.trim());
    });
    return Array.from(setLabs);
  }, [labOrders]);

  // Filtered Lab Orders
  const filteredOrders = useMemo(() => {
    return labOrders.filter((o) => {
      // Search query (patient name, order number, tooth, lab name)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          o.patientName?.toLowerCase().includes(q) ||
          o.labOrderNumber?.toLowerCase().includes(q) ||
          o.labName?.toLowerCase().includes(q) ||
          o.toothNumber?.toLowerCase().includes(q) ||
          o.prostheticType?.toLowerCase().includes(q);
        if (!matches) return false;
      }

      // Status filter
      if (statusFilter !== 'all' && o.status !== statusFilter) {
        return false;
      }

      // Lab filter
      if (labFilter !== 'all' && o.labName?.trim() !== labFilter) {
        return false;
      }

      // Date status filter
      if (dateFilter === 'today' && o.expectedDate !== todayStr) return false;
      if (dateFilter === 'tomorrow' && o.expectedDate !== tomorrowStr) return false;
      if (
        dateFilter === 'overdue' &&
        !(o.expectedDate < todayStr && o.status !== 'received' && o.status !== 'completed')
      ) {
        return false;
      }

      return true;
    });
  }, [labOrders, searchQuery, statusFilter, labFilter, dateFilter, todayStr, tomorrowStr]);

  // Derived KPI Counts
  const stats = useMemo(() => {
    const total = labOrders.length;
    const inFabrication = labOrders.filter(
      (o) => o.status === 'in_fabrication' || o.status === 'impression_sent'
    ).length;
    const received = labOrders.filter((o) => o.status === 'received').length;
    const overdue = labOrders.filter(
      (o) => o.expectedDate < todayStr && o.status !== 'received' && o.status !== 'completed'
    ).length;
    const rework = labOrders.filter((o) => o.status === 'rework_needed').length;
    return { total, inFabrication, received, overdue, rework };
  }, [labOrders, todayStr]);

  // Open Create Modal
  const openCreateModal = () => {
    setEditingOrderId(null);
    setFormPatientId('');
    setFormPatientName('');
    setFormPatientPhone('');
    setFormPatientSearch('');
    setFormToothNumber('');
    setFormProstheticType('Crown (Zirconia)');
    setFormMaterial('Multilayer Zirconia');
    setFormShade('A2');
    setFormShadeNotes('');
    setFormLabName('');
    setFormLabPhone('');
    setFormSentDate(new Date().toISOString().split('T')[0]);
    const d = new Date();
    d.setDate(d.getDate() + 5);
    setFormExpectedDate(d.toISOString().split('T')[0]);
    setFormCost('');
    setFormStatus('impression_sent');
    setFormAppointmentId('');
    setFormNotes('');
    setModalOpen(true);
  };

  // Open Edit Modal
  const openEditModal = (order: LabOrder) => {
    setEditingOrderId(order.id);
    setFormPatientId(order.patientId || '');
    setFormPatientName(order.patientName || '');
    setFormPatientPhone(order.patientPhone || '');
    setFormPatientSearch(order.patientName || '');
    setFormToothNumber(order.toothNumber || '');
    setFormProstheticType(order.prostheticType || 'Crown (Zirconia)');
    setFormMaterial(order.material || '');
    setFormShade(order.shade || 'A2');
    setFormShadeNotes(order.shadeNotes || '');
    setFormLabName(order.labName || '');
    setFormLabPhone(order.labPhone || '');
    setFormSentDate(order.sentDate || new Date().toISOString().split('T')[0]);
    setFormExpectedDate(order.expectedDate || '');
    setFormCost(order.cost || '');
    setFormStatus(order.status || 'impression_sent');
    setFormAppointmentId(order.appointmentId || '');
    setFormNotes(order.notes || '');
    setModalOpen(true);
  };

  // Handle Form Submit
  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formPatientName.trim()) {
      alert('Please select or specify a patient name.');
      return;
    }
    if (!formToothNumber.trim()) {
      alert('Please provide tooth number or range (e.g. 16, 21-23).');
      return;
    }
    if (!formLabName.trim()) {
      alert('Please provide the dental lab name.');
      return;
    }

    setIsSubmitting(true);
    try {
      const orderPayload = {
        patientId: formPatientId,
        patientName: formPatientName.trim(),
        patientPhone: formPatientPhone.trim() || undefined,
        appointmentId: formAppointmentId || undefined,
        toothNumber: formToothNumber.trim(),
        prostheticType: formProstheticType,
        material: formMaterial.trim() || undefined,
        shade: formShade,
        shadeNotes: formShadeNotes.trim() || undefined,
        labName: formLabName.trim(),
        labPhone: formLabPhone.trim() || undefined,
        sentDate: formSentDate,
        expectedDate: formExpectedDate,
        cost: formCost ? Number(formCost) : undefined,
        status: formStatus,
        notes: formNotes.trim() || undefined,
      };

      if (editingOrderId) {
        await updateLabOrder(editingOrderId, orderPayload);
      } else {
        await addLabOrder(orderPayload);
      }
      setModalOpen(false);
    } catch (err) {
      console.error('Failed to save lab order:', err);
      alert('Failed to save lab order. Please check inputs.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Safe WhatsApp Dispatch Follow-up
  const handleSendWhatsAppToLab = (order: LabOrder) => {
    if (!order.labPhone) {
      alert(`No phone number saved for laboratory "${order.labName}".`);
      return;
    }
    const clinicName = activeClinic?.name || 'SmileSync Dental Clinic';
    const message = [
      `*DENTAL LAB ORDER STATUS INQUIRY*`,
      `---------------------------------`,
      `Hello *${order.labName}*,`,
      ``,
      `Inquiring on progress for order *${order.labOrderNumber}*:`,
      `🦷 *Work:* ${order.prostheticType} (Tooth #${order.toothNumber})`,
      `🎨 *Shade:* ${order.shade} ${order.material ? `(${order.material})` : ''}`,
      `👤 *Patient:* ${order.patientName}`,
      `📅 *Sent Date:* ${order.sentDate}`,
      `⏳ *Expected Delivery:* ${order.expectedDate}`,
      ``,
      `From: *${clinicName}*`,
      `Please confirm if this order is ready for dispatch or current fabrication stage. Thank you!`
    ].join('\n');

    const cleanPhone = order.labPhone.replace(/[^0-9+]/g, '');
    const finalPhone = cleanPhone.startsWith('+')
      ? cleanPhone.slice(1)
      : cleanPhone.startsWith('91')
      ? cleanPhone
      : '91' + cleanPhone;

    window.open(`https://wa.me/${finalPhone}?text=${encodeURIComponent(message)}`, '_blank');
  };

  // Handle Rework Initiation
  const submitRework = async () => {
    if (!reworkModalOrder) return;
    if (!reworkReasonInput.trim()) {
      alert('Please specify clinical reason for rework (e.g. margin gap, shade mismatch).');
      return;
    }
    await updateStatus(reworkModalOrder.id, 'rework_needed', reworkReasonInput.trim());
    setReworkModalOrder(null);
    setReworkReasonInput('');
  };

  // Patient live suggestions
  const suggestedPatients = useMemo(() => {
    if (!formPatientSearch.trim()) return [];
    const q = formPatientSearch.toLowerCase();
    return patients
      .filter((p) => p.name.toLowerCase().includes(q) || p.phone?.includes(q))
      .slice(0, 6);
  }, [patients, formPatientSearch]);

  return (
    <div style={{ padding: '0.25rem 0.5rem' }}>
      {/* ── Executive Header ── */}
      <div
        style={{
          marginBottom: '1.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '1.25rem'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontSize: '0.7rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: '#7c3aed',
                background: '#f3e8ff',
                padding: '0.2rem 0.65rem',
                borderRadius: '2rem'
              }}
            >
              <FlaskConical size={12} /> Prosthetics & Lab Pipeline
            </span>
            <span style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>•</span>
            <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>
              {activeClinic?.name || 'SmileSync Dental'}
            </span>
          </div>

          <h1
            style={{
              fontSize: '2rem',
              fontWeight: 900,
              letterSpacing: '-0.03em',
              margin: '0 0 0.35rem 0',
              color: '#0f172a'
            }}
          >
            Dental Lab Orders
          </h1>
          <p style={{ fontSize: '0.88rem', color: '#64748b', margin: 0, fontWeight: 500 }}>
            Track crown, bridge, and aligner fabrication stages, expected delivery dates, and technician communication.
          </p>
        </div>

        {/* Action Controls */}
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          {/* View Switcher */}
          <div
            style={{
              display: 'inline-flex',
              background: '#f1f5f9',
              padding: '3px',
              borderRadius: '12px',
              border: '1px solid #e2e8f0'
            }}
          >
            <button
              onClick={() => setViewMode('kanban')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.5rem 0.85rem',
                borderRadius: '9px',
                border: 'none',
                background: viewMode === 'kanban' ? '#ffffff' : 'transparent',
                color: viewMode === 'kanban' ? '#0f172a' : '#64748b',
                fontWeight: viewMode === 'kanban' ? 800 : 600,
                fontSize: '0.82rem',
                cursor: 'pointer',
                boxShadow: viewMode === 'kanban' ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
                transition: 'all 0.15s ease'
              }}
            >
              <Kanban size={15} /> Kanban
            </button>
            <button
              onClick={() => setViewMode('table')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.5rem 0.85rem',
                borderRadius: '9px',
                border: 'none',
                background: viewMode === 'table' ? '#ffffff' : 'transparent',
                color: viewMode === 'table' ? '#0f172a' : '#64748b',
                fontWeight: viewMode === 'table' ? 800 : 600,
                fontSize: '0.82rem',
                cursor: 'pointer',
                boxShadow: viewMode === 'table' ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
                transition: 'all 0.15s ease'
              }}
            >
              <TableIcon size={15} /> Table
            </button>
          </div>

          <button
            className="btn btn-primary"
            onClick={openCreateModal}
          >
            <Plus size={18} /> New Lab Order
          </button>
        </div>
      </div>

      {/* ── KPI Highlight Metric Cards ── */}
      <div className="grid grid-4 gap-4 mb-6">
        {/* In Fabrication */}
        <div
          style={{
            background: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '1.25rem 1.35rem',
            boxShadow: '0 1px 3px rgba(0,0,0,0.03), 0 4px 12px rgba(0,0,0,0.02)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative',
            overflow: 'hidden',
            minHeight: '128px'
          }}
        >
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: '#d97706' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#64748b' }}>
                In Fabrication
              </span>
              <div style={{ fontSize: '2.1rem', fontWeight: 900, color: '#0f172a', lineHeight: 1.1, marginTop: '0.35rem', letterSpacing: '-0.02em' }}>
                {stats.inFabrication}
              </div>
            </div>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: '#fef3c7',
                color: '#d97706',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <FlaskConical size={22} strokeWidth={2.2} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.65rem', fontSize: '0.76rem', color: '#64748b', fontWeight: 600 }}>
            <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', background: '#d97706' }} />
            Active prosthetic jobs at lab
          </div>
        </div>

        {/* Overdue Delivery */}
        <div
          style={{
            background: stats.overdue > 0 ? '#fff1f2' : '#ffffff',
            borderRadius: '16px',
            border: `1px solid ${stats.overdue > 0 ? '#fecdd3' : '#e2e8f0'}`,
            padding: '1.25rem 1.35rem',
            boxShadow: '0 1px 3px rgba(0,0,0,0.03), 0 4px 12px rgba(0,0,0,0.02)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative',
            overflow: 'hidden',
            minHeight: '128px'
          }}
        >
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: stats.overdue > 0 ? '#ef4444' : '#e2e8f0' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: stats.overdue > 0 ? '#be123c' : '#64748b' }}>
                Overdue Delivery
              </span>
              <div style={{ fontSize: '2.1rem', fontWeight: 900, color: stats.overdue > 0 ? '#e11d48' : '#0f172a', lineHeight: 1.1, marginTop: '0.35rem', letterSpacing: '-0.02em' }}>
                {stats.overdue}
              </div>
            </div>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: stats.overdue > 0 ? '#ffe4e6' : '#f1f5f9',
                color: stats.overdue > 0 ? '#e11d48' : '#64748b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <AlertTriangle size={22} strokeWidth={2.2} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.65rem', fontSize: '0.76rem', color: stats.overdue > 0 ? '#e11d48' : '#64748b', fontWeight: 600 }}>
            <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', background: stats.overdue > 0 ? '#ef4444' : '#10b981' }} />
            {stats.overdue > 0 ? 'Requires immediate lab contact' : 'All jobs on schedule'}
          </div>
        </div>

        {/* Ready for Trial */}
        <div
          style={{
            background: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            padding: '1.25rem 1.35rem',
            boxShadow: '0 1px 3px rgba(0,0,0,0.03), 0 4px 12px rgba(0,0,0,0.02)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative',
            overflow: 'hidden',
            minHeight: '128px'
          }}
        >
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: '#059669' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#64748b' }}>
                Ready for Trial
              </span>
              <div style={{ fontSize: '2.1rem', fontWeight: 900, color: '#0f172a', lineHeight: 1.1, marginTop: '0.35rem', letterSpacing: '-0.02em' }}>
                {stats.received}
              </div>
            </div>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: '#ecfdf5',
                color: '#059669',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <PackageCheck size={22} strokeWidth={2.2} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.65rem', fontSize: '0.76rem', color: '#64748b', fontWeight: 600 }}>
            <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', background: '#059669' }} />
            Physically received at clinic
          </div>
        </div>

        {/* Under Rework */}
        <div
          style={{
            background: stats.rework > 0 ? '#fdf2f8' : '#ffffff',
            borderRadius: '16px',
            border: `1px solid ${stats.rework > 0 ? '#fbcfe8' : '#e2e8f0'}`,
            padding: '1.25rem 1.35rem',
            boxShadow: '0 1px 3px rgba(0,0,0,0.03), 0 4px 12px rgba(0,0,0,0.02)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'relative',
            overflow: 'hidden',
            minHeight: '128px'
          }}
        >
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: stats.rework > 0 ? '#db2777' : '#e2e8f0' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: stats.rework > 0 ? '#be185d' : '#64748b' }}>
                Under Rework
              </span>
              <div style={{ fontSize: '2.1rem', fontWeight: 900, color: stats.rework > 0 ? '#db2777' : '#0f172a', lineHeight: 1.1, marginTop: '0.35rem', letterSpacing: '-0.02em' }}>
                {stats.rework}
              </div>
            </div>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: stats.rework > 0 ? '#fce7f3' : '#f5f3ff',
                color: stats.rework > 0 ? '#db2777' : '#7c3aed',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <RotateCcw size={22} strokeWidth={2.2} />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.65rem', fontSize: '0.76rem', color: stats.rework > 0 ? '#db2777' : '#64748b', fontWeight: 600 }}>
            <span style={{ display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%', background: stats.rework > 0 ? '#db2777' : '#10b981' }} />
            {stats.rework > 0 ? 'Active remakes and adjustments' : 'Zero rework in pipeline'}
          </div>
        </div>
      </div>

      {/* ── Search & Filter Ribbon ── */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          marginBottom: '1.25rem',
          flexWrap: 'wrap'
        }}
      >
        <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '380px' }}>
          <Search size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input
            className="form-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search patient, order #, tooth, lab..."
            style={{ padding: '0 0.9rem 0 2.4rem', height: '42px', borderRadius: 'var(--radius-lg)', fontSize: '0.86rem' }}
          />
        </div>

        {/* Status Filter */}
        <select
          className="filter-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          style={{ width: 'auto', minWidth: '150px' }}
        >
          <option value="all">All Statuses</option>
          {Object.entries(STATUS_DETAILS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>

        {/* Lab Partner Filter */}
        {uniqueLabs.length > 0 && (
          <select
            className="filter-select"
            value={labFilter}
            onChange={(e) => setLabFilter(e.target.value)}
            style={{ width: 'auto', minWidth: '160px' }}
          >
            <option value="all">All Labs ({uniqueLabs.length})</option>
            {uniqueLabs.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        )}

        {/* Date Filter Pills */}
        <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
          {[
            { id: 'all', label: 'All Dates' },
            { id: 'today', label: 'Expected Today' },
            { id: 'tomorrow', label: 'Expected Tomorrow' },
            { id: 'overdue', label: 'Overdue' }
          ].map((pill) => (
            <button
              key={pill.id}
              onClick={() => setDateFilter(pill.id as any)}
              style={{
                padding: '0.45rem 0.8rem',
                borderRadius: 'var(--radius-lg)',
                border: '1px solid',
                borderColor: dateFilter === pill.id ? 'var(--primary, #0284c7)' : '#e2e8f0',
                background: dateFilter === pill.id ? 'rgba(14, 165, 233, 0.08)' : '#ffffff',
                color: dateFilter === pill.id ? 'var(--primary, #0369a1)' : '#64748b',
                fontWeight: 600,
                fontSize: '0.8rem',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Kanban View ── */}
      {viewMode === 'kanban' && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: '1rem',
            alignItems: 'start'
          }}
        >
          {KANBAN_STAGES.map((stage) => {
            const stageConfig = STATUS_DETAILS[stage];
            const stageOrders = filteredOrders.filter((o) => o.status === stage);

            return (
              <div
                key={stage}
                style={{
                  background: '#f8fafc',
                  borderRadius: '18px',
                  border: '1px solid #e2e8f0',
                  padding: '1rem',
                  minHeight: '400px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem'
                }}
              >
                {/* Column Header */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <div
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '8px',
                        background: stageConfig.bg,
                        color: stageConfig.color,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <stageConfig.icon size={15} />
                    </div>
                    <span style={{ fontWeight: 800, fontSize: '0.86rem', color: '#0f172a' }}>
                      {stageConfig.label}
                    </span>
                  </div>
                  <span
                    style={{
                      background: '#e2e8f0',
                      color: '#475569',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: '10px'
                    }}
                  >
                    {stageOrders.length}
                  </span>
                </div>

                {/* Cards List */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {stageOrders.length === 0 ? (
                    <div
                      style={{
                        padding: '2rem 1rem',
                        textAlign: 'center',
                        color: '#94a3b8',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        border: '1.5px dashed #e2e8f0',
                        borderRadius: '12px'
                      }}
                    >
                      No orders in this stage
                    </div>
                  ) : (
                    stageOrders.map((order) => {
                      const isOverdue =
                        order.expectedDate < todayStr &&
                        order.status !== 'received' &&
                        order.status !== 'completed';
                      const isDueToday = order.expectedDate === todayStr;
                      const isDueTomorrow = order.expectedDate === tomorrowStr;

                      return (
                        <div
                          key={order.id}
                          style={{
                            background: '#ffffff',
                            borderRadius: '16px',
                            border: `1px solid ${isOverdue ? '#fca5a5' : '#e2e8f0'}`,
                            padding: '1rem',
                            boxShadow: '0 2px 10px rgba(0,0,0,0.04)',
                            transition: 'all 0.15s ease',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.65rem'
                          }}
                        >
                          {/* Card Top: Order ID & Secondary Action Icons (Rework & Edit) */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                              <span
                                style={{
                                  fontFamily: 'ui-monospace, monospace',
                                  fontWeight: 700,
                                  fontSize: '0.74rem',
                                  color: '#475569',
                                  background: '#f1f5f9',
                                  padding: '2px 7px',
                                  borderRadius: '6px',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {order.labOrderNumber}
                              </span>
                              {order.reworkHistory && order.reworkHistory.length > 0 && (
                                <span
                                  style={{
                                    fontSize: '0.68rem',
                                    fontWeight: 700,
                                    background: '#fee2e2',
                                    color: '#dc2626',
                                    padding: '2px 6px',
                                    borderRadius: '6px',
                                    whiteSpace: 'nowrap',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px'
                                  }}
                                  title={`Undergone ${order.reworkHistory.length} rework(s)`}
                                >
                                  <RotateCcw size={10} /> Remake #{order.reworkHistory.length}
                                </span>
                              )}
                            </div>

                            {/* Sleek top-corner action icons for Edit & Rework */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                              {order.status !== 'completed' && order.status !== 'rework_needed' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReworkModalOrder(order);
                                    setReworkReasonInput('');
                                  }}
                                  title="Request prosthetic rework"
                                  style={{
                                    width: '28px',
                                    height: '28px',
                                    borderRadius: '7px',
                                    border: '1px solid #fee2e2',
                                    background: '#fff1f2',
                                    color: '#e11d48',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                  }}
                                >
                                  <RotateCcw size={13} />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditModal(order)}
                                title="Edit lab order details"
                                style={{
                                  width: '28px',
                                  height: '28px',
                                  borderRadius: '7px',
                                  border: '1px solid #e2e8f0',
                                  background: '#ffffff',
                                  color: '#64748b',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: 'pointer',
                                  transition: 'all 0.15s ease'
                                }}
                              >
                                <Edit2 size={13} />
                              </button>
                            </div>
                          </div>

                          {/* Patient Profile & Prosthetic Type */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            <div
                              style={{
                                width: '38px',
                                height: '38px',
                                borderRadius: '50%',
                                background: 'linear-gradient(135deg, #0284c7, #0369a1)',
                                color: '#ffffff',
                                fontWeight: 800,
                                fontSize: '0.92rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                                boxShadow: '0 2px 6px rgba(2, 132, 199, 0.2)'
                              }}
                            >
                              {order.patientName?.[0]?.toUpperCase() || 'P'}
                            </div>
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div
                                style={{
                                  fontWeight: 800,
                                  fontSize: '0.94rem',
                                  color: '#0f172a',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis'
                                }}
                                title={order.patientName}
                              >
                                {order.patientName}
                              </div>
                              <div
                                style={{
                                  fontSize: '0.78rem',
                                  color: '#64748b',
                                  fontWeight: 600,
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis'
                                }}
                                title={order.prostheticType}
                              >
                                {order.prostheticType}
                              </div>
                            </div>
                          </div>

                          {/* Specs Badges: Tooth, Shade, Material */}
                          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <span
                              style={{
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                color: '#0284c7',
                                background: '#e0f2fe',
                                padding: '2px 8px',
                                borderRadius: '6px',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              Tooth #{order.toothNumber}
                            </span>
                            <span
                              style={{
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                background: '#f1f5f9',
                                color: '#334155',
                                padding: '2px 8px',
                                borderRadius: '6px',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              Shade: {order.shade}
                            </span>
                            {order.material && (
                              <span
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 600,
                                  background: '#f8fafc',
                                  border: '1px solid #e2e8f0',
                                  color: '#64748b',
                                  padding: '2px 8px',
                                  borderRadius: '6px',
                                  whiteSpace: 'nowrap',
                                  maxWidth: '180px',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis'
                                }}
                                title={order.material}
                              >
                                {order.material}
                              </span>
                            )}
                          </div>

                          {/* Lab Partner & Delivery Box */}
                          <div
                            style={{
                              padding: '0.55rem 0.75rem',
                              borderRadius: '10px',
                              background: isOverdue ? '#fff1f2' : '#f8fafc',
                              border: `1px solid ${isOverdue ? '#fecdd3' : '#f1f5f9'}`,
                              fontSize: '0.76rem',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.3rem'
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#64748b' }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                <Building2 size={13} style={{ flexShrink: 0 }} />
                                <strong style={{ color: '#334155' }}>{order.labName}</strong>
                              </span>
                              {order.cost ? (
                                <span style={{ fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap' }}>
                                  ₹{order.cost.toLocaleString('en-IN')}
                                </span>
                              ) : null}
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: isOverdue ? '#e11d48' : '#64748b' }}>
                                <Calendar size={13} style={{ flexShrink: 0 }} />
                                <span style={{ fontWeight: 600 }}>{order.expectedDate}</span>
                              </div>
                              {isOverdue && (
                                <span style={{ fontSize: '0.65rem', fontWeight: 800, color: '#be123c', background: '#ffe4e6', padding: '1px 6px', borderRadius: '4px', whiteSpace: 'nowrap' }}>
                                  OVERDUE
                                </span>
                              )}
                              {isDueToday && (
                                <span style={{ fontSize: '0.65rem', fontWeight: 800, color: '#b45309', background: '#fef3c7', padding: '1px 6px', borderRadius: '4px', whiteSpace: 'nowrap' }}>
                                  DUE TODAY
                                </span>
                              )}
                              {isDueTomorrow && (
                                <span style={{ fontSize: '0.65rem', fontWeight: 800, color: '#0369a1', background: '#e0f2fe', padding: '1px 6px', borderRadius: '4px', whiteSpace: 'nowrap' }}>
                                  TOMORROW
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Action Row: WhatsApp Follow-up + Prominent Next-Stage Button */}
                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', paddingTop: '0.2rem' }}>
                            <button
                              type="button"
                              onClick={() => handleSendWhatsAppToLab(order)}
                              title="Send WhatsApp inquiry to lab technician"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem',
                                padding: '0.45rem 0.75rem',
                                borderRadius: '8px',
                                border: '1px solid rgba(22, 163, 74, 0.3)',
                                background: '#f0fdf4',
                                color: '#16a34a',
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                whiteSpace: 'nowrap',
                                flexShrink: 0,
                                transition: 'all 0.15s ease'
                              }}
                            >
                              <MessageCircle size={14} /> Ask Lab
                            </button>

                            {order.status === 'impression_sent' && (
                              <button
                                className="btn btn-sm"
                                onClick={() => updateStatus(order.id, 'in_fabrication')}
                                style={{
                                  flex: 1,
                                  fontSize: '0.76rem',
                                  padding: '0.45rem 0.75rem',
                                  borderRadius: '8px',
                                  background: '#fef3c7',
                                  color: '#b45309',
                                  border: '1px solid rgba(245, 158, 11, 0.4)',
                                  fontWeight: 700,
                                  whiteSpace: 'nowrap',
                                  justifyContent: 'center'
                                }}
                              >
                                In Fabrication ➔
                              </button>
                            )}
                            {order.status === 'in_fabrication' && (
                              <button
                                className="btn btn-sm"
                                onClick={() => updateStatus(order.id, 'received')}
                                style={{
                                  flex: 1,
                                  fontSize: '0.76rem',
                                  padding: '0.45rem 0.75rem',
                                  borderRadius: '8px',
                                  background: '#ecfdf5',
                                  color: '#047857',
                                  border: '1px solid rgba(16, 185, 129, 0.4)',
                                  fontWeight: 700,
                                  whiteSpace: 'nowrap',
                                  justifyContent: 'center'
                                }}
                              >
                                Mark Received ➔
                              </button>
                            )}
                            {order.status === 'received' && (
                              <button
                                className="btn btn-sm"
                                onClick={() => updateStatus(order.id, 'trial_fitted')}
                                style={{
                                  flex: 1,
                                  fontSize: '0.76rem',
                                  padding: '0.45rem 0.75rem',
                                  borderRadius: '8px',
                                  background: '#f5f3ff',
                                  color: '#6d28d9',
                                  border: '1px solid rgba(139, 92, 246, 0.4)',
                                  fontWeight: 700,
                                  whiteSpace: 'nowrap',
                                  justifyContent: 'center'
                                }}
                              >
                                Trial / Fitted ➔
                              </button>
                            )}
                            {order.status === 'trial_fitted' && (
                              <button
                                className="btn btn-sm"
                                onClick={() => updateStatus(order.id, 'completed')}
                                style={{
                                  flex: 1,
                                  fontSize: '0.76rem',
                                  padding: '0.45rem 0.75rem',
                                  borderRadius: '8px',
                                  background: '#f0fdf4',
                                  color: '#15803d',
                                  border: '1px solid rgba(34, 197, 94, 0.4)',
                                  fontWeight: 700,
                                  whiteSpace: 'nowrap',
                                  justifyContent: 'center'
                                }}
                              >
                                Complete ✓
                              </button>
                            )}
                            {order.status === 'rework_needed' && (
                              <button
                                className="btn btn-sm"
                                onClick={() => updateStatus(order.id, 'in_fabrication')}
                                style={{
                                  flex: 1,
                                  fontSize: '0.76rem',
                                  padding: '0.45rem 0.75rem',
                                  borderRadius: '8px',
                                  background: '#fff1f2',
                                  color: '#be123c',
                                  border: '1px solid rgba(225, 29, 72, 0.4)',
                                  fontWeight: 700,
                                  whiteSpace: 'nowrap',
                                  justifyContent: 'center'
                                }}
                                title="Resend reworked prosthetic back to lab"
                              >
                                Resend to Lab ➔
                              </button>
                            )}
                            {order.status === 'completed' && (
                              <div
                                style={{
                                  flex: 1,
                                  fontSize: '0.76rem',
                                  padding: '0.45rem 0.75rem',
                                  borderRadius: '8px',
                                  background: '#f8fafc',
                                  color: '#15803d',
                                  fontWeight: 700,
                                  textAlign: 'center',
                                  border: '1px solid #e2e8f0',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                Completed ✓
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Table View ── */}
      {viewMode === 'table' && (
        <div
          style={{
            background: '#ffffff',
            borderRadius: '18px',
            border: '1px solid #e2e8f0',
            overflow: 'hidden',
            boxShadow: '0 2px 8px rgba(0,0,0,0.03)'
          }}
        >
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#64748b', fontWeight: 700, fontSize: '0.74rem', textTransform: 'uppercase' }}>
                  <th style={{ padding: '0.85rem 1rem' }}>Order #</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Patient</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Prosthetic & Tooth</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Shade</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Laboratory</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Sent Date</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Expected Date</th>
                  <th style={{ padding: '0.85rem 1rem' }}>Status</th>
                  <th style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>
                      No lab orders found. Click "+ New Lab Order" to create one.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((o) => {
                    const st = STATUS_DETAILS[o.status] || STATUS_DETAILS.impression_sent;
                    const isOverdue =
                      o.expectedDate < todayStr && o.status !== 'received' && o.status !== 'completed';

                    return (
                      <tr key={o.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '0.85rem 1rem', fontFamily: 'monospace', fontWeight: 800, color: '#6d28d9' }}>
                          {o.labOrderNumber}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: 800, color: '#0f172a' }}>
                          {o.patientName}
                        </td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <span style={{ fontWeight: 700, color: '#1e293b' }}>{o.prostheticType}</span>
                          <span style={{ marginLeft: '0.4rem', color: '#0284c7', fontWeight: 800, fontSize: '0.78rem' }}>
                            (#{o.toothNumber})
                          </span>
                        </td>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: 700, color: '#475569' }}>
                          {o.shade} {o.material ? `• ${o.material}` : ''}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: 600, color: '#334155' }}>
                          {o.labName}
                        </td>
                        <td style={{ padding: '0.85rem 1rem', color: '#64748b' }}>{o.sentDate}</td>
                        <td style={{ padding: '0.85rem 1rem', fontWeight: 700, color: isOverdue ? '#e11d48' : '#0f172a' }}>
                          {o.expectedDate} {isOverdue ? '⚠️' : ''}
                        </td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <span
                            style={{
                              padding: '0.25rem 0.65rem',
                              borderRadius: '2rem',
                              fontSize: '0.74rem',
                              fontWeight: 800,
                              background: st.bg,
                              color: st.color,
                              border: `1px solid ${st.border}`
                            }}
                          >
                            {st.label}
                          </span>
                        </td>
                        <td style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '0.35rem' }}>
                            <button
                              onClick={() => handleSendWhatsAppToLab(o)}
                              className="btn btn-sm btn-icon"
                              title="Ask Lab via WhatsApp"
                              style={{ background: '#f0fdf4', color: '#16a34a' }}
                            >
                              <MessageCircle size={15} />
                            </button>
                            {o.status !== 'completed' && o.status !== 'rework_needed' && (
                              <button
                                onClick={() => {
                                  setReworkModalOrder(o);
                                  setReworkReasonInput('');
                                }}
                                className="btn btn-sm btn-icon"
                                title="Request Rework"
                                style={{ background: '#fff1f2', color: '#e11d48' }}
                              >
                                <RotateCcw size={15} />
                              </button>
                            )}
                            <button
                              onClick={() => openEditModal(o)}
                              className="btn btn-sm btn-icon"
                              title="Edit"
                              style={{ background: '#f1f5f9', color: '#475569' }}
                            >
                              <Edit2 size={15} />
                            </button>
                            <button
                              onClick={() => {
                                if (confirm(`Delete lab order ${o.labOrderNumber}?`)) {
                                  deleteLabOrder(o.id);
                                }
                              }}
                              className="btn btn-sm btn-icon"
                              title="Delete"
                              style={{ background: '#fee2e2', color: '#dc2626' }}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── 4-Section Create / Edit Modal ── */}
      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(10px)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#ffffff',
              borderRadius: '22px',
              width: '100%',
              maxWidth: '680px',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 25px 60px rgba(0,0,0,0.25)',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '1.25rem 1.5rem',
                borderBottom: '1px solid #f1f5f9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '10px',
                    background: '#f3e8ff',
                    color: '#7c3aed',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <FlaskConical size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>
                    {editingOrderId ? 'Edit Lab Order' : 'Create New Dental Lab Order'}
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>
                    Record crown, bridge, or aligner prosthetic details for the dental technician.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSaveOrder} style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {/* SECTION 1: Patient Information */}
              <div style={{ border: '1px solid #e2e8f0', borderRadius: '14px', padding: '1rem', background: '#f8fafc' }}>
                <div style={{ fontWeight: 800, fontSize: '0.86rem', color: '#1e293b', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <User size={16} color="#7c3aed" /> 1. Patient Information
                </div>

                <div style={{ position: 'relative' }}>
                  <label className="form-label">Search / Select Patient *</label>
                  <input
                    className="form-input"
                    value={formPatientSearch}
                    placeholder="Type patient name or phone..."
                    onChange={(e) => {
                      setFormPatientSearch(e.target.value);
                      setFormPatientName(e.target.value);
                      setShowPatientDropdown(true);
                    }}
                    onFocus={() => setShowPatientDropdown(true)}
                  />

                  {showPatientDropdown && suggestedPatients.length > 0 && (
                    <div
                      style={{
                        position: 'absolute',
                        top: '100%',
                        left: 0,
                        right: 0,
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '12px',
                        boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
                        zIndex: 50,
                        marginTop: '4px',
                        overflow: 'hidden'
                      }}
                    >
                      {suggestedPatients.map((p) => (
                        <div
                          key={p.id}
                          onClick={() => {
                            setFormPatientId(p.id);
                            setFormPatientName(p.name);
                            setFormPatientPhone(p.phone || '');
                            setFormPatientSearch(p.name);
                            setShowPatientDropdown(false);
                          }}
                          style={{
                            padding: '0.65rem 1rem',
                            cursor: 'pointer',
                            borderBottom: '1px solid #f1f5f9',
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: '0.85rem'
                          }}
                          onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                          onMouseLeave={(e) => (e.currentTarget.style.background = '#ffffff')}
                        >
                          <span style={{ fontWeight: 700, color: '#0f172a' }}>{p.name}</span>
                          <span style={{ color: '#64748b', fontSize: '0.78rem' }}>{p.phone}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {formPatientPhone && (
                  <div style={{ fontSize: '0.76rem', color: '#047857', fontWeight: 600, marginTop: '0.4rem' }}>
                    ✓ Linked phone: {formPatientPhone}
                  </div>
                )}
              </div>

              {/* SECTION 2: Clinical Information */}
              <div style={{ border: '1px solid #e2e8f0', borderRadius: '14px', padding: '1rem', background: '#f8fafc' }}>
                <div style={{ fontWeight: 800, fontSize: '0.86rem', color: '#1e293b', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <FlaskConical size={16} color="#7c3aed" /> 2. Clinical Prosthetic Details
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                  <div>
                    <label className="form-label">Prosthetic Type *</label>
                    <select
                      className="form-input"
                      value={formProstheticType}
                      onChange={(e) => setFormProstheticType(e.target.value)}
                    >
                      {PROSTHETIC_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Tooth # / Site *</label>
                    <input
                      className="form-input"
                      value={formToothNumber}
                      onChange={(e) => setFormToothNumber(e.target.value)}
                      placeholder="e.g. 16, 21-23, Upper"
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                  <div>
                    <label className="form-label">Shade Guide *</label>
                    <select
                      className="form-input"
                      value={formShade}
                      onChange={(e) => setFormShade(e.target.value)}
                    >
                      {SHADES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Material Description</label>
                    <input
                      className="form-input"
                      value={formMaterial}
                      onChange={(e) => setFormMaterial(e.target.value)}
                      placeholder="e.g. Multilayer Zirconia, E-Max"
                    />
                  </div>
                </div>

                <div>
                  <label className="form-label">Shade & Characterization Notes</label>
                  <input
                    className="form-input"
                    value={formShadeNotes}
                    onChange={(e) => setFormShadeNotes(e.target.value)}
                    placeholder="e.g. Translucent incisal 1/3, warm cervical A3"
                  />
                </div>
              </div>

              {/* SECTION 3: Laboratory Information */}
              <div style={{ border: '1px solid #e2e8f0', borderRadius: '14px', padding: '1rem', background: '#f8fafc' }}>
                <div style={{ fontWeight: 800, fontSize: '0.86rem', color: '#1e293b', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Building2 size={16} color="#7c3aed" /> 3. Dental Laboratory & Dispatch Dates
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                  <div>
                    <label className="form-label">Lab Partner Name *</label>
                    <input
                      className="form-input"
                      value={formLabName}
                      onChange={(e) => setFormLabName(e.target.value)}
                      placeholder="e.g. Apex Dental Art Lab"
                    />
                  </div>
                  <div>
                    <label className="form-label">Lab Technician Phone</label>
                    <input
                      className="form-input"
                      value={formLabPhone}
                      onChange={(e) => setFormLabPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem' }}>
                  <div>
                    <label className="form-label">Impression Sent Date</label>
                    <input
                      type="date"
                      className="form-input"
                      value={formSentDate}
                      onChange={(e) => setFormSentDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="form-label">Expected Delivery *</label>
                    <input
                      type="date"
                      className="form-input"
                      value={formExpectedDate}
                      onChange={(e) => setFormExpectedDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="form-label">Lab Fee / Cost (₹)</label>
                    <input
                      type="number"
                      className="form-input"
                      value={formCost}
                      onChange={(e) => setFormCost(e.target.value === '' ? '' : Number(e.target.value))}
                      placeholder="1500"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 4: Tracking & Internal Notes */}
              <div style={{ border: '1px solid #e2e8f0', borderRadius: '14px', padding: '1rem', background: '#f8fafc' }}>
                <div style={{ fontWeight: 800, fontSize: '0.86rem', color: '#1e293b', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <ShieldCheck size={16} color="#7c3aed" /> 4. Tracking & Special Instructions
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                  <div>
                    <label className="form-label">Initial Status</label>
                    <select
                      className="form-input"
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value as any)}
                    >
                      {Object.entries(STATUS_DETAILS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Link to Patient Appointment</label>
                    <select
                      className="form-input"
                      value={formAppointmentId}
                      onChange={(e) => setFormAppointmentId(e.target.value)}
                    >
                      <option value="">None / Manual Scheduling</option>
                      {appointments
                        .filter((a) => !formPatientId || a.patientId === formPatientId)
                        .slice(0, 10)
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.date} ({a.time}) - {a.treatmentType}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="form-label">Clinical Notes & Technician Instructions</label>
                  <textarea
                    className="form-input"
                    rows={2}
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="e.g. Check canine guidance; tight contacts on mesial 16..."
                  />
                </div>
              </div>

              {/* Submit Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', borderTop: '1px solid #f1f5f9', paddingTop: '1rem' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setModalOpen(false)}
                  style={{ background: '#f1f5f9', color: '#475569', fontWeight: 700 }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isReadOnly}
                  className="btn btn-primary"
                  style={{
                    background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
                    fontWeight: 800,
                    padding: '0.65rem 1.75rem'
                  }}
                >
                  {isSubmitting ? 'Saving...' : editingOrderId ? 'Update Lab Order' : 'Create Lab Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Rework Confirmation Modal ── */}
      {reworkModalOrder && (
        <div
          onClick={() => setReworkModalOrder(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(10px)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#ffffff',
              borderRadius: '20px',
              width: '100%',
              maxWidth: '480px',
              padding: '1.5rem',
              boxShadow: '0 25px 60px rgba(0,0,0,0.25)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#dc2626', marginBottom: '0.5rem' }}>
              <RotateCcw size={20} />
              <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.1rem' }}>
                Initiate Rework / Remake
              </h3>
            </div>
            <p style={{ fontSize: '0.82rem', color: '#64748b', lineHeight: 1.5, margin: '0 0 1rem' }}>
              This moves <strong>{reworkModalOrder.labOrderNumber}</strong> for <strong>{reworkModalOrder.patientName}</strong> into the rework pipeline while safely preserving its history.
            </p>

            <div style={{ marginBottom: '1.25rem' }}>
              <label className="form-label">Clinical Rework Reason *</label>
              <textarea
                className="form-input"
                rows={3}
                value={reworkReasonInput}
                onChange={(e) => setReworkReasonInput(e.target.value)}
                placeholder="e.g. Open margin on lingual side; shade too opaque; occlusion high..."
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button
                type="button"
                className="btn"
                onClick={() => setReworkModalOrder(null)}
                style={{ background: '#f1f5f9', color: '#475569', fontWeight: 700 }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn"
                onClick={submitRework}
                style={{ background: '#dc2626', color: '#ffffff', fontWeight: 800 }}
              >
                Confirm Rework
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

