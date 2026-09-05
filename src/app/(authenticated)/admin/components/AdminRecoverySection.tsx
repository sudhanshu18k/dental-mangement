'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { db } from '@/lib/firebase';
import { collection, getDocs, doc, getDoc, updateDoc, setDoc, getCountFromServer } from 'firebase/firestore';
import { UserData, Clinic } from '@/types';
import { 
  Database, 
  RefreshCw, 
  Link2, 
  CheckCircle, 
  AlertTriangle, 
  Loader2, 
  Users, 
  ArrowRight, 
  FileText, 
  Calendar, 
  Layers
} from 'lucide-react';

interface OrphanClinic {
  id: string;
  name: string;
  ownerId?: string;
  ownerEmail?: string;
  ownerName?: string;
  subscriptionPlan?: string;
  subscriptionStatus?: string;
  patientCount: number;
  appointmentCount: number;
  invoiceCount: number;
}

interface UserOption {
  id: string;
  email: string;
  name?: string;
  clinics: { clinicId: string; name: string; role: string }[];
}

export function AdminRecoverySection() {
  const [loading, setLoading] = useState(false);
  const [orphans, setOrphans] = useState<OrphanClinic[]>([]);
  const [allUsers, setAllUsers] = useState<UserOption[]>([]);
  const [allClinics, setAllClinics] = useState<{ id: string; name: string }[]>([]);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Manual link state
  const [manualUserId, setManualUserId] = useState('');
  const [manualClinicId, setManualClinicId] = useState('');
  const [manualLinking, setManualLinking] = useState(false);

  // Merge state
  const [mergeSourceId, setMergeSourceId] = useState<string | null>(null);
  const [mergeTargetId, setMergeTargetId] = useState('');
  const [merging, setMerging] = useState(false);

  const scanForOrphans = useCallback(async () => {
    setLoading(true);
    setStatusMsg(null);
    try {
      // 1. Fetch all users
      const usersSnap = await getDocs(collection(db, 'users'));
      const usersList: UserOption[] = [];
      const linkedClinicIds = new Set<string>();

      usersSnap.forEach(d => {
        const u = d.data() as UserData;
        const uClinics = (u.clinics || []).filter(c => c.clinicId && c.clinicId !== 'null');
        uClinics.forEach(c => linkedClinicIds.add(c.clinicId));
        usersList.push({
          id: d.id,
          email: u.email || '',
          name: u.name || '',
          clinics: uClinics
        });
      });
      setAllUsers(usersList);

      // 2. Fetch all clinics
      const clinicsSnap = await getDocs(collection(db, 'clinics'));
      const orphanList: OrphanClinic[] = [];
      const clinicsList: { id: string; name: string }[] = [];

      for (const cDoc of clinicsSnap.docs) {
        const cData = cDoc.data() as Clinic;
        clinicsList.push({ id: cDoc.id, name: cData.name || 'Unnamed Clinic' });

        // If not in any user's clinics array, it is orphaned!
        if (!linkedClinicIds.has(cDoc.id)) {
          let pCount = 0;
          let aCount = 0;
          let iCount = 0;

          try {
            const p = await getCountFromServer(collection(db, 'clinics', cDoc.id, 'patients'));
            pCount = p.data().count;
          } catch {}

          try {
            const a = await getCountFromServer(collection(db, 'clinics', cDoc.id, 'appointments'));
            aCount = a.data().count;
          } catch {}

          try {
            const i = await getCountFromServer(collection(db, 'clinics', cDoc.id, 'invoices'));
            iCount = i.data().count;
          } catch {}

          const matchedUser = usersList.find(u => u.id === cData.ownerId);

          orphanList.push({
            id: cDoc.id,
            name: cData.name || 'Unnamed Clinic',
            ownerId: cData.ownerId,
            ownerEmail: matchedUser?.email,
            ownerName: matchedUser?.name,
            subscriptionPlan: cData.subscriptionPlan,
            subscriptionStatus: cData.subscriptionStatus,
            patientCount: pCount,
            appointmentCount: aCount,
            invoiceCount: iCount
          });
        }
      }

      setAllClinics(clinicsList);
      setOrphans(orphanList);
    } catch (e: any) {
      console.error('Error scanning for orphaned clinics:', e);
      setStatusMsg({ type: 'error', text: `Failed to scan: ${e?.message || 'Unknown error'}` });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    scanForOrphans();
  }, [scanForOrphans]);

  // Re-link orphaned clinic to its original owner
  const handleRelinkToOwner = async (orphan: OrphanClinic) => {
    if (!orphan.ownerId) {
      setStatusMsg({ type: 'error', text: 'This clinic does not have an ownerId. Please use manual linking.' });
      return;
    }

    setActionLoadingId(orphan.id);
    setStatusMsg(null);
    try {
      const userRef = doc(db, 'users', orphan.ownerId);
      const userSnap = await getDoc(userRef);

      if (!userSnap.exists()) {
        setStatusMsg({ type: 'error', text: `User ${orphan.ownerId} does not exist in Firestore.` });
        return;
      }

      const uData = userSnap.data() as UserData;
      const currentClinics = uData.clinics || [];

      // Check if already present
      if (currentClinics.some(c => c.clinicId === orphan.id)) {
        setStatusMsg({ type: 'error', text: `Clinic ${orphan.name} is already linked to user.` });
        return;
      }

      const updatedClinics = [
        ...currentClinics,
        {
          clinicId: orphan.id,
          name: orphan.name,
          role: 'owner'
        }
      ];

      await updateDoc(userRef, { clinics: updatedClinics });
      setStatusMsg({ type: 'success', text: `Successfully re-linked "${orphan.name}" (${orphan.id}) to ${uData.email}!` });
      await scanForOrphans();
    } catch (e: any) {
      console.error('Error re-linking clinic:', e);
      setStatusMsg({ type: 'error', text: `Failed to re-link: ${e?.message || 'Unknown error'}` });
    } finally {
      setActionLoadingId(null);
    }
  };

  // Re-link orphaned clinic to a selected user
  const handleAssignToUser = async (orphanId: string, orphanName: string, targetUserId: string) => {
    if (!targetUserId) return;
    setActionLoadingId(orphanId);
    setStatusMsg(null);
    try {
      const userRef = doc(db, 'users', targetUserId);
      const userSnap = await getDoc(userRef);

      if (!userSnap.exists()) {
        setStatusMsg({ type: 'error', text: 'Target user not found.' });
        return;
      }

      const uData = userSnap.data() as UserData;
      const currentClinics = uData.clinics || [];

      if (currentClinics.some(c => c.clinicId === orphanId)) {
        setStatusMsg({ type: 'error', text: 'Clinic is already linked to this user.' });
        return;
      }

      const updatedClinics = [
        ...currentClinics,
        {
          clinicId: orphanId,
          name: orphanName,
          role: 'owner'
        }
      ];

      await updateDoc(userRef, { clinics: updatedClinics });
      // Also update clinic ownerId
      await updateDoc(doc(db, 'clinics', orphanId), { ownerId: targetUserId });

      setStatusMsg({ type: 'success', text: `Assigned "${orphanName}" to ${uData.email}!` });
      await scanForOrphans();
    } catch (e: any) {
      console.error('Error assigning clinic:', e);
      setStatusMsg({ type: 'error', text: `Failed to assign: ${e?.message || 'Unknown error'}` });
    } finally {
      setActionLoadingId(null);
    }
  };

  // Manual linking tool
  const handleManualLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualUserId || !manualClinicId.trim()) {
      setStatusMsg({ type: 'error', text: 'Please select a user and enter a clinic ID.' });
      return;
    }

    setManualLinking(true);
    setStatusMsg(null);
    try {
      const userRef = doc(db, 'users', manualUserId);
      const userSnap = await getDoc(userRef);

      if (!userSnap.exists()) {
        setStatusMsg({ type: 'error', text: 'User not found in Firestore.' });
        return;
      }

      const clinicRef = doc(db, 'clinics', manualClinicId.trim());
      const clinicSnap = await getDoc(clinicRef);

      if (!clinicSnap.exists()) {
        setStatusMsg({ type: 'error', text: `Clinic ID "${manualClinicId.trim()}" not found in Firestore.` });
        return;
      }

      const clinicData = clinicSnap.data() as Clinic;
      const uData = userSnap.data() as UserData;
      const currentClinics = uData.clinics || [];

      if (currentClinics.some(c => c.clinicId === clinicSnap.id)) {
        setStatusMsg({ type: 'error', text: 'Clinic is already linked to this user.' });
        return;
      }

      const updatedClinics = [
        ...currentClinics,
        {
          clinicId: clinicSnap.id,
          name: clinicData.name || 'Clinic',
          role: 'owner'
        }
      ];

      await updateDoc(userRef, { clinics: updatedClinics });
      await updateDoc(clinicRef, { ownerId: manualUserId });

      setStatusMsg({ type: 'success', text: `Linked "${clinicData.name}" (${clinicSnap.id}) to ${uData.email}!` });
      setManualClinicId('');
      await scanForOrphans();
    } catch (e: any) {
      console.error('Error in manual link:', e);
      setStatusMsg({ type: 'error', text: `Error linking: ${e?.message || 'Unknown error'}` });
    } finally {
      setManualLinking(false);
    }
  };

  // Merge data from source clinic into target clinic
  const handleExecuteMerge = async () => {
    if (!mergeSourceId || !mergeTargetId || mergeSourceId === mergeTargetId) {
      setStatusMsg({ type: 'error', text: 'Please select valid source and destination clinics.' });
      return;
    }

    if (!confirm(`Are you sure you want to copy all patients, appointments, and invoices from clinic "${mergeSourceId}" into "${mergeTargetId}"? This cannot be undone.`)) {
      return;
    }

    setMerging(true);
    setStatusMsg(null);
    try {
      // 1. Merge patients
      const pSnap = await getDocs(collection(db, 'clinics', mergeSourceId, 'patients'));
      for (const pDoc of pSnap.docs) {
        await setDoc(doc(db, 'clinics', mergeTargetId, 'patients', pDoc.id), pDoc.data(), { merge: true });
      }

      // 2. Merge appointments
      const aSnap = await getDocs(collection(db, 'clinics', mergeSourceId, 'appointments'));
      for (const aDoc of aSnap.docs) {
        await setDoc(doc(db, 'clinics', mergeTargetId, 'appointments', aDoc.id), aDoc.data(), { merge: true });
      }

      // 3. Merge invoices
      const iSnap = await getDocs(collection(db, 'clinics', mergeSourceId, 'invoices'));
      for (const iDoc of iSnap.docs) {
        await setDoc(doc(db, 'clinics', mergeTargetId, 'invoices', iDoc.id), iDoc.data(), { merge: true });
      }

      setStatusMsg({ 
        type: 'success', 
        text: `Successfully merged ${pSnap.docs.length} patients, ${aSnap.docs.length} appointments, and ${iSnap.docs.length} invoices into destination clinic!` 
      });
      setMergeSourceId(null);
      setMergeTargetId('');
      await scanForOrphans();
    } catch (e: any) {
      console.error('Error merging clinics:', e);
      setStatusMsg({ type: 'error', text: `Merge failed: ${e?.message || 'Unknown error'}` });
    } finally {
      setMerging(false);
    }
  };

  return (
    <div style={{ background: '#ffffff', borderRadius: '1.5rem', padding: '2.5rem', boxShadow: '0 10px 40px rgba(0,0,0,0.03)', border: '1px solid rgba(0,0,0,0.04)' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '14px', background: 'rgba(234, 88, 12, 0.1)', color: '#ea580c', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Database size={24} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0 }}>
              Orphaned Clinics & Data Recovery
            </h3>
            <p style={{ fontSize: '0.85rem', color: '#64748b', margin: '0.2rem 0 0 0' }}>
              Detect and restore clinics disconnected from user accounts due to network blips or cache resets.
            </p>
          </div>
        </div>

        <button
          onClick={scanForOrphans}
          disabled={loading}
          style={{
            padding: '0.75rem 1.25rem',
            borderRadius: '1rem',
            border: '1px solid #e2e8f0',
            background: '#f8fafc',
            color: 'var(--on-surface)',
            fontSize: '0.85rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            transition: 'all 0.2s'
          }}
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          {loading ? 'Scanning Firestore...' : 'Re-scan Database'}
        </button>
      </div>

      {/* Alert banner */}
      {statusMsg && (
        <div style={{
          marginBottom: '1.5rem',
          padding: '0.85rem 1.25rem',
          borderRadius: '1rem',
          fontSize: '0.85rem',
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          gap: '0.6rem',
          background: statusMsg.type === 'success' ? '#dcfce7' : '#fee2e2',
          color: statusMsg.type === 'success' ? '#15803d' : '#b91c1c',
          border: `1px solid ${statusMsg.type === 'success' ? '#bbf7d0' : '#fecaca'}`
        }}>
          {statusMsg.type === 'success' ? <CheckCircle size={18} /> : <AlertTriangle size={18} />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Disconnected Clinics List */}
      <div style={{ marginBottom: '2.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
          <h4 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--on-surface)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span>Unlinked / Orphaned Clinics in Firestore</span>
            <span style={{
              background: orphans.length > 0 ? '#fee2e2' : '#f1f5f9',
              color: orphans.length > 0 ? '#dc2626' : '#64748b',
              padding: '0.15rem 0.6rem',
              borderRadius: '1rem',
              fontSize: '0.75rem',
              fontWeight: 800
            }}>
              {orphans.length}
            </span>
          </h4>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#64748b', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
            <Loader2 size={28} className="animate-spin" style={{ color: '#0ea5e9' }} />
            <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Analyzing all Firestore collections and user mappings...</span>
          </div>
        ) : orphans.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2.5rem 1rem', background: '#f8fafc', borderRadius: '1rem', border: '1px dashed #cbd5e1' }}>
            <CheckCircle size={32} style={{ color: '#10b981', margin: '0 auto 0.75rem auto' }} />
            <p style={{ margin: 0, fontWeight: 700, color: '#1e293b' }}>All clinics are linked to user accounts!</p>
            <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.8rem', color: '#64748b' }}>No orphaned or disconnected clinic documents were found in the database.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {orphans.map(orphan => (
              <div 
                key={orphan.id} 
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '1rem',
                  padding: '1.25rem 1.5rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '1rem'
                }}
              >
                <div style={{ flex: '1 1 320px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.25rem' }}>
                    <span style={{ fontWeight: 800, fontSize: '1rem', color: '#0f172a' }}>{orphan.name}</span>
                    <span style={{ fontSize: '0.75rem', fontFamily: 'monospace', background: '#e2e8f0', color: '#475569', padding: '0.15rem 0.45rem', borderRadius: '0.35rem' }}>
                      ID: {orphan.id}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', marginTop: '0.5rem', flexWrap: 'wrap', fontSize: '0.8rem', color: '#64748b' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600, color: orphan.patientCount > 0 ? '#0369a1' : '#64748b' }}>
                      <Users size={14} /> <strong>{orphan.patientCount}</strong> Patients
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}>
                      <Calendar size={14} /> <strong>{orphan.appointmentCount}</strong> Appointments
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontWeight: 600 }}>
                      <FileText size={14} /> <strong>{orphan.invoiceCount}</strong> Invoices
                    </span>
                    <span style={{
                      padding: '0.15rem 0.5rem',
                      borderRadius: '0.5rem',
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      background: orphan.subscriptionStatus === 'active' ? '#dcfce7' : '#f1f5f9',
                      color: orphan.subscriptionStatus === 'active' ? '#15803d' : '#64748b'
                    }}>
                      {orphan.subscriptionPlan || 'No Plan'} ({orphan.subscriptionStatus || 'unknown'})
                    </span>
                  </div>

                  {orphan.ownerEmail && (
                    <div style={{ marginTop: '0.4rem', fontSize: '0.75rem', color: '#059669', fontWeight: 600 }}>
                      ✓ Recognized Owner: {orphan.ownerName ? `${orphan.ownerName} (${orphan.ownerEmail})` : orphan.ownerEmail}
                    </div>
                  )}
                </div>

                {/* Actions for this orphan */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {orphan.ownerId && (
                    <button
                      onClick={() => handleRelinkToOwner(orphan)}
                      disabled={actionLoadingId === orphan.id}
                      style={{
                        padding: '0.55rem 1rem',
                        borderRadius: '0.75rem',
                        border: 'none',
                        background: '#0ea5e9',
                        color: 'white',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        boxShadow: '0 2px 8px rgba(14,165,233,0.25)'
                      }}
                    >
                      {actionLoadingId === orphan.id ? <Loader2 size={14} className="animate-spin" /> : <Link2 size={14} />}
                      Re-link to Owner
                    </button>
                  )}

                  {/* Assign to another user dropdown */}
                  <select
                    defaultValue=""
                    onChange={e => {
                      if (e.target.value) {
                        handleAssignToUser(orphan.id, orphan.name, e.target.value);
                        e.target.value = '';
                      }
                    }}
                    disabled={actionLoadingId === orphan.id}
                    style={{
                      padding: '0.55rem 0.85rem',
                      borderRadius: '0.75rem',
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      color: '#334155',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      outline: 'none',
                      cursor: 'pointer'
                    }}
                  >
                    <option value="" disabled>Assign to User...</option>
                    {allUsers.map(u => (
                      <option key={u.id} value={u.id}>
                        {u.email} ({u.name || 'No name'})
                      </option>
                    ))}
                  </select>

                  {/* Merge into another clinic */}
                  <button
                    onClick={() => {
                      setMergeSourceId(orphan.id);
                      setMergeTargetId('');
                    }}
                    style={{
                      padding: '0.55rem 0.85rem',
                      borderRadius: '0.75rem',
                      border: '1px solid #cbd5e1',
                      background: '#ffffff',
                      color: '#475569',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                    title="Merge patients and data from this clinic into another clinic"
                  >
                    <Layers size={14} /> Merge Data
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Merge Modal / Box if active */}
      {mergeSourceId && (
        <div style={{
          marginBottom: '2rem',
          padding: '1.5rem',
          borderRadius: '1rem',
          background: 'linear-gradient(135deg, #fff7ed, #ffedd5)',
          border: '1px solid #fdba74'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
            <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: '#9a3412', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Layers size={18} /> Merge Clinic Data
            </h4>
            <button
              onClick={() => setMergeSourceId(null)}
              style={{ background: 'transparent', border: 'none', color: '#9a3412', cursor: 'pointer', fontWeight: 700, fontSize: '0.8rem' }}
            >
              Cancel
            </button>
          </div>

          <p style={{ fontSize: '0.85rem', color: '#7c2d12', margin: '0 0 1rem 0', lineHeight: 1.5 }}>
            You are merging data from Source Clinic: <strong style={{ fontFamily: 'monospace' }}>{mergeSourceId}</strong> into a target clinic.
            All patients, appointments, and invoices will be copied seamlessly into the destination clinic.
          </p>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 300px' }}>
              <select
                value={mergeTargetId}
                onChange={e => setMergeTargetId(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.85rem 1rem',
                  borderRadius: '0.75rem',
                  border: '1px solid #fdba74',
                  background: '#ffffff',
                  fontSize: '0.9rem',
                  fontWeight: 600,
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                <option value="">Select Destination Clinic...</option>
                {allClinics.filter(c => c.id !== mergeSourceId).map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.id})
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={handleExecuteMerge}
              disabled={merging || !mergeTargetId}
              style={{
                padding: '0.85rem 1.75rem',
                borderRadius: '0.75rem',
                border: 'none',
                background: '#ea580c',
                color: 'white',
                fontSize: '0.9rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                boxShadow: '0 4px 12px rgba(234, 88, 12, 0.3)'
              }}
            >
              {merging ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />}
              {merging ? 'Merging Data...' : 'Confirm & Merge Now'}
            </button>
          </div>
        </div>
      )}

      {/* Manual Clinic Linker Tool */}
      <div style={{ borderTop: '1px solid rgba(0,0,0,0.06)', paddingTop: '2rem' }}>
        <h4 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--on-surface)', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Link2 size={18} style={{ color: '#0ea5e9' }} /> Manual Clinic Linker
        </h4>
        <p style={{ fontSize: '0.85rem', color: '#64748b', margin: '0 0 1.25rem 0' }}>
          Attach any existing clinic in Firestore directly to a user account by ID.
        </p>

        <form onSubmit={handleManualLink} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', alignItems: 'flex-end' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
              Target User
            </label>
            <select
              value={manualUserId}
              onChange={e => setManualUserId(e.target.value)}
              style={{
                width: '100%',
                padding: '0.85rem 1rem',
                borderRadius: '0.75rem',
                border: '1px solid #e2e8f0',
                background: '#f8fafc',
                fontSize: '0.85rem',
                fontWeight: 600,
                color: 'var(--on-surface)',
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              <option value="">Select User...</option>
              {allUsers.map(u => (
                <option key={u.id} value={u.id}>
                  {u.email} ({u.name || 'User'}) - Currently has {u.clinics.length} clinic(s)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
              Clinic ID to Attach
            </label>
            <input
              type="text"
              value={manualClinicId}
              onChange={e => setManualClinicId(e.target.value)}
              placeholder="e.g. nFbSnPtd3BtLQ4W5ZRO9"
              style={{
                width: '100%',
                padding: '0.85rem 1rem',
                borderRadius: '0.75rem',
                border: '1px solid #e2e8f0',
                background: '#f8fafc',
                fontSize: '0.85rem',
                fontWeight: 600,
                color: 'var(--on-surface)',
                outline: 'none'
              }}
            />
          </div>

          <div>
            <button
              type="submit"
              disabled={manualLinking || !manualUserId || !manualClinicId.trim()}
              style={{
                width: '100%',
                padding: '0.85rem 1.5rem',
                borderRadius: '0.75rem',
                border: 'none',
                background: '#0ea5e9',
                color: 'white',
                fontSize: '0.85rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                boxShadow: '0 4px 12px rgba(14, 165, 233, 0.25)',
                transition: 'all 0.2s'
              }}
            >
              {manualLinking ? <Loader2 size={16} className="animate-spin" /> : <Link2 size={16} />}
              {manualLinking ? 'Linking...' : 'Link Clinic to User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
