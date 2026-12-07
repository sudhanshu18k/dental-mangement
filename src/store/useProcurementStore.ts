import { create } from 'zustand';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  updateDoc,
  runTransaction
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  Supplier,
  SupplierCatalogItem,
  PurchaseOrder,
  PurchaseOrderItem,
  PurchaseOrderStatus,
  InventoryItem,
  InventoryBatch,
  InventoryMovement,
  isValidPOStatusTransition
} from '@/types';
import { stripUndefined } from './helpers';
import { useClinicStore } from './useClinicStore';
import { useAuthStore } from './useAuthStore';
import { useInventoryStore } from './useInventoryStore';

export interface ReceivePOItemInput {
  poItemId: string;
  quantityReceived: number;
  batchNumber: string;
  expiryDate: string;
  unitPrice?: number;
  createIfMissing?: boolean;
}

export interface ProcurementState {
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  isLoading: boolean;
  error: string | null;
  lastSyncedClinicId: string | null;
  setSuppliers: (suppliers: Supplier[]) => void;
  setPurchaseOrders: (purchaseOrders: PurchaseOrder[]) => void;
  setIsLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
  clearStaleData: (newClinicId: string | null) => void;

  // Supplier CRUD
  addSupplier: (
    supplier: Omit<Supplier, 'id' | 'clinicId' | 'createdAt' | 'updatedAt' | 'catalog'> & {
      catalog?: SupplierCatalogItem[];
    }
  ) => Promise<string | null>;
  updateSupplier: (id: string, updates: Partial<Supplier>) => Promise<boolean>;
  deleteSupplier: (id: string) => Promise<boolean>;

  // Supplier Catalog Management
  upsertCatalogItem: (
    supplierId: string,
    item: Omit<SupplierCatalogItem, 'id' | 'updatedAt'> & { id?: string }
  ) => Promise<boolean>;
  removeCatalogItem: (supplierId: string, catalogItemId: string) => Promise<boolean>;

  // Purchase Order CRUD & Lifecycle
  addPurchaseOrder: (
    po: Omit<PurchaseOrder, 'id' | 'clinicId' | 'poNumber' | 'createdBy' | 'createdAt' | 'updatedAt'>
  ) => Promise<string | null>;
  updatePurchaseOrder: (id: string, updates: Partial<PurchaseOrder>) => Promise<boolean>;
  updatePOStatus: (id: string, nextStatus: PurchaseOrderStatus) => Promise<boolean>;
  receivePurchaseOrder: (
    poId: string,
    receivedItems: ReceivePOItemInput[],
    notes?: string
  ) => Promise<{ success: boolean; restockedCount: number; createdItemsCount: number; error?: string }>;
  deletePurchaseOrder: (id: string) => Promise<boolean>;
  reset: () => void;
}

const initialState = {
  suppliers: [] as Supplier[],
  purchaseOrders: [] as PurchaseOrder[],
  isLoading: false,
  error: null as string | null,
  lastSyncedClinicId: null as string | null,
};

export const useProcurementStore = create<ProcurementState>((set, get) => ({
  ...initialState,

  setSuppliers: (suppliers) => set({ suppliers, isLoading: false }),
  setPurchaseOrders: (purchaseOrders) => set({ purchaseOrders, isLoading: false }),
  setIsLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),

  clearStaleData: (newClinicId) => {
    if (get().lastSyncedClinicId !== newClinicId) {
      set({
        suppliers: [],
        purchaseOrders: [],
        lastSyncedClinicId: newClinicId,
        isLoading: true,
      });
    }
  },

  addSupplier: async (supplierInput) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return null;
    if (isReadOnly) {
      showReadOnlyToast();
      return null;
    }

    try {
      const colRef = collection(db, 'clinics', activeClinicId, 'suppliers');
      const docRef = doc(colRef);
      const now = new Date().toISOString();

      const newSupplier: Supplier = {
        ...supplierInput,
        id: docRef.id,
        clinicId: activeClinicId,
        catalog: supplierInput.catalog || [],
        createdAt: now,
        updatedAt: now,
      };

      await setDoc(docRef, stripUndefined(newSupplier));
      return docRef.id;
    } catch (err) {
      console.error('Failed to add supplier:', err);
      return null;
    }
  },

  updateSupplier: async (id, updates) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return false;
    if (isReadOnly) {
      showReadOnlyToast();
      return false;
    }

    try {
      const docRef = doc(db, 'clinics', activeClinicId, 'suppliers', id);
      await updateDoc(
        docRef,
        stripUndefined({
          ...updates,
          updatedAt: new Date().toISOString(),
        })
      );
      return true;
    } catch (err) {
      console.error('Failed to update supplier:', err);
      return false;
    }
  },

  deleteSupplier: async (id) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return false;
    if (isReadOnly) {
      showReadOnlyToast();
      return false;
    }

    try {
      await deleteDoc(doc(db, 'clinics', activeClinicId, 'suppliers', id));
      return true;
    } catch (err) {
      console.error('Failed to delete supplier:', err);
      return false;
    }
  },

  upsertCatalogItem: async (supplierId, itemInput) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return false;
    if (isReadOnly) {
      showReadOnlyToast();
      return false;
    }

    const supplier = get().suppliers.find((s) => s.id === supplierId);
    if (!supplier) return false;

    const now = new Date().toISOString();
    const existingCatalog = supplier.catalog || [];
    const itemId = itemInput.id || `CAT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const newCatalogItem: SupplierCatalogItem = {
      ...itemInput,
      id: itemId,
      updatedAt: now,
    };

    const idx = existingCatalog.findIndex((c) => c.id === itemId);
    const updatedCatalog =
      idx >= 0
        ? existingCatalog.map((c, i) => (i === idx ? newCatalogItem : c))
        : [...existingCatalog, newCatalogItem];

    return get().updateSupplier(supplierId, { catalog: updatedCatalog });
  },

  removeCatalogItem: async (supplierId, catalogItemId) => {
    const supplier = get().suppliers.find((s) => s.id === supplierId);
    if (!supplier) return false;

    const updatedCatalog = (supplier.catalog || []).filter((c) => c.id !== catalogItemId);
    return get().updateSupplier(supplierId, { catalog: updatedCatalog });
  },

  addPurchaseOrder: async (poInput) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    const { userData } = useAuthStore.getState();
    if (!activeClinicId) return null;
    if (isReadOnly) {
      showReadOnlyToast();
      return null;
    }

    const now = new Date().toISOString();
    const todayDate = now.split('T')[0];
    const currentUserName = userData?.name || 'Clinic Staff';

    try {
      const clinicRef = doc(db, 'clinics', activeClinicId);
      const poColRef = collection(db, 'clinics', activeClinicId, 'purchaseOrders');
      const newPoRef = doc(poColRef);

      let nextPoNumber = 'PO-1001';

      await runTransaction(db, async (transaction) => {
        const clinicSnap = await transaction.get(clinicRef);
        let currentSequence = 1000;
        if (clinicSnap.exists()) {
          const data = clinicSnap.data();
          if (typeof data.lastPurchaseOrderNumber === 'number') {
            currentSequence = data.lastPurchaseOrderNumber;
          }
        }
        currentSequence += 1;
        nextPoNumber = `PO-${currentSequence}`;

        transaction.update(clinicRef, { lastPurchaseOrderNumber: currentSequence });
      });

      const status = poInput.status || 'draft';
      const fullPO: PurchaseOrder = {
        ...poInput,
        id: newPoRef.id,
        clinicId: activeClinicId,
        poNumber: nextPoNumber,
        status,
        orderedDate: status === 'ordered' ? (poInput.orderedDate || todayDate) : poInput.orderedDate,
        createdBy: currentUserName,
        createdAt: now,
        updatedAt: now,
      };

      await setDoc(newPoRef, stripUndefined(fullPO));
      return newPoRef.id;
    } catch (err) {
      console.error('Failed to create purchase order via transaction, falling back:', err);
      try {
        const poColRef = collection(db, 'clinics', activeClinicId, 'purchaseOrders');
        const fallbackRef = doc(poColRef);
        const fallbackNum = `PO-${Date.now().toString().slice(-4)}`;
        const status = poInput.status || 'draft';

        const fullPO: PurchaseOrder = {
          ...poInput,
          id: fallbackRef.id,
          clinicId: activeClinicId,
          poNumber: fallbackNum,
          status,
          orderedDate: status === 'ordered' ? (poInput.orderedDate || todayDate) : poInput.orderedDate,
          createdBy: currentUserName,
          createdAt: now,
          updatedAt: now,
        };

        await setDoc(fallbackRef, stripUndefined(fullPO));
        return fallbackRef.id;
      } catch (innerErr) {
        console.error('Fallback purchase order creation failed:', innerErr);
        return null;
      }
    }
  },

  updatePurchaseOrder: async (id, updates) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return false;
    if (isReadOnly) {
      showReadOnlyToast();
      return false;
    }

    try {
      const poRef = doc(db, 'clinics', activeClinicId, 'purchaseOrders', id);
      await updateDoc(
        poRef,
        stripUndefined({
          ...updates,
          updatedAt: new Date().toISOString(),
        })
      );
      return true;
    } catch (err) {
      console.error('Failed to update purchase order:', err);
      return false;
    }
  },

  updatePOStatus: async (id, nextStatus) => {
    const po = get().purchaseOrders.find((p) => p.id === id);
    if (!po) return false;

    if (!isValidPOStatusTransition(po.status, nextStatus)) {
      console.warn(`Invalid PO status transition from ${po.status} to ${nextStatus}`);
      return false;
    }

    const todayDate = new Date().toISOString().split('T')[0];
    const updates: Partial<PurchaseOrder> = { status: nextStatus };

    if (nextStatus === 'ordered' && !po.orderedDate) updates.orderedDate = todayDate;
    if (nextStatus === 'shipped' && !po.shippedDate) updates.shippedDate = todayDate;
    if (nextStatus === 'received' && !po.receivedDate) updates.receivedDate = todayDate;
    if (nextStatus === 'closed' && !po.closedDate) updates.closedDate = todayDate;

    return get().updatePurchaseOrder(id, updates);
  },

  receivePurchaseOrder: async (poId, receivedItems, notes) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    const { userData } = useAuthStore.getState();
    if (!activeClinicId) {
      return { success: false, restockedCount: 0, createdItemsCount: 0, error: 'No active clinic' };
    }
    if (isReadOnly) {
      showReadOnlyToast();
      return { success: false, restockedCount: 0, createdItemsCount: 0, error: 'Read-only mode' };
    }

    try {
      const poRef = doc(db, 'clinics', activeClinicId, 'purchaseOrders', poId);
      const inventoryItems = useInventoryStore.getState().items;
      const now = new Date().toISOString();
      const todayDate = now.split('T')[0];
      const currentUserName = userData?.name || 'Clinic Staff';

      let restockedCount = 0;
      let createdItemsCount = 0;

      await runTransaction(db, async (tx) => {
        const poSnap = await tx.get(poRef);
        if (!poSnap.exists()) {
          throw new Error('Purchase order not found');
        }
        const poData = poSnap.data() as PurchaseOrder;

        // Match each PO item with its receive input and resolve existing inventory item ID (by id or exact name match)
        const resolvedLines = poData.items.map((poItem) => {
          const input = receivedItems.find((r) => r.poItemId === poItem.id);
          let targetInventoryId = poItem.inventoryItemId;

          if (!targetInventoryId) {
            const nameMatch = inventoryItems.find(
              (inv) => inv.name.trim().toLowerCase() === poItem.itemName.trim().toLowerCase()
            );
            if (nameMatch) {
              targetInventoryId = nameMatch.id;
            }
          }

          return { poItem, input, targetInventoryId };
        });

        // Perform all Firestore reads BEFORE any writes
        const uniqueInvIds = Array.from(
          new Set(
            resolvedLines
              .map((l) => l.targetInventoryId)
              .filter((id): id is string => Boolean(id))
          )
        );
        const invDocRefs = uniqueInvIds.map((id) =>
          doc(db, 'clinics', activeClinicId, 'inventory', id)
        );
        const invSnaps = await Promise.all(invDocRefs.map((ref) => tx.get(ref)));
        const invMap = new Map<string, InventoryItem>();
        invSnaps.forEach((snap) => {
          if (snap.exists()) {
            invMap.set(snap.id, { ...(snap.data() as InventoryItem), id: snap.id });
          }
        });

        const updatedPOItems: PurchaseOrderItem[] = [];

        for (const line of resolvedLines) {
          const { poItem, input, targetInventoryId } = line;
          const qtyReceived = input ? Math.max(0, Number(input.quantityReceived) || 0) : poItem.quantityOrdered;
          const batchNum =
            input?.batchNumber?.trim() ||
            poItem.batchNumber ||
            `PO-${poData.poNumber.replace(/[^0-9A-Z]/gi, '')}-${Date.now().toString().slice(-3)}`;
          const expiryDate = input?.expiryDate || poItem.expiryDate || '';
          const unitCost = input?.unitPrice !== undefined ? Number(input.unitPrice) : poItem.unitPrice;

          let finalInventoryId = targetInventoryId;

          if (qtyReceived > 0) {
            const existingInv = targetInventoryId ? invMap.get(targetInventoryId) : undefined;

            if (existingInv) {
              // Update existing inventory item
              const prevStock = existingInv.currentStock || 0;
              const newStock = prevStock + qtyReceived;
              let earliest = existingInv.earliestExpiryDate;
              if (expiryDate && (!earliest || expiryDate < earliest)) {
                earliest = expiryDate;
              }

              // Update local map in case two PO lines target the same inventory item
              invMap.set(existingInv.id, {
                ...existingInv,
                currentStock: newStock,
                earliestExpiryDate: earliest,
              });

              const invRef = doc(db, 'clinics', activeClinicId, 'inventory', existingInv.id);
              const batchRef = doc(collection(db, 'clinics', activeClinicId, 'inventoryBatches'));
              const movementRef = doc(collection(db, 'clinics', activeClinicId, 'inventoryMovements'));

              const newBatch: InventoryBatch = {
                id: batchRef.id,
                clinicId: activeClinicId,
                itemId: existingInv.id,
                batchNumber: batchNum,
                quantityReceived: qtyReceived,
                quantityRemaining: qtyReceived,
                purchaseDate: todayDate,
                expiryDate: expiryDate || todayDate,
                costPerUnit: unitCost,
                supplierName: poData.supplierName,
                createdAt: now,
              };

              const movement: InventoryMovement = {
                id: movementRef.id,
                clinicId: activeClinicId,
                itemId: existingInv.id,
                itemName: existingInv.name,
                batchId: batchRef.id,
                type: 'restock',
                quantity: qtyReceived,
                previousStock: prevStock,
                newStock,
                notes: `${poData.poNumber} received from ${poData.supplierName}`,
                createdBy: currentUserName,
                createdAt: now,
              };

              tx.set(batchRef, stripUndefined(newBatch));
              tx.set(movementRef, stripUndefined(movement));
              tx.update(invRef, stripUndefined({
                currentStock: newStock,
                earliestExpiryDate: earliest || null,
                supplierName: existingInv.supplierName || poData.supplierName,
                supplierPhone: existingInv.supplierPhone || poData.supplierPhone,
                updatedAt: now,
              }));

              restockedCount += 1;
            } else if (input?.createIfMissing !== false) {
              // Create brand new inventory item + batch + movement
              const newInvRef = doc(collection(db, 'clinics', activeClinicId, 'inventory'));
              const batchRef = doc(collection(db, 'clinics', activeClinicId, 'inventoryBatches'));
              const movementRef = doc(collection(db, 'clinics', activeClinicId, 'inventoryMovements'));

              finalInventoryId = newInvRef.id;

              const newInvItem: InventoryItem = {
                id: newInvRef.id,
                clinicId: activeClinicId,
                name: poItem.itemName,
                category: poItem.category || 'General',
                currentStock: qtyReceived,
                minThreshold: Math.max(1, Math.floor(qtyReceived / 3)),
                unit: poItem.unit || 'Units',
                supplierName: poData.supplierName,
                supplierPhone: poData.supplierPhone,
                earliestExpiryDate: expiryDate || undefined,
                createdAt: now,
                updatedAt: now,
              };

              const newBatch: InventoryBatch = {
                id: batchRef.id,
                clinicId: activeClinicId,
                itemId: newInvRef.id,
                batchNumber: batchNum,
                quantityReceived: qtyReceived,
                quantityRemaining: qtyReceived,
                purchaseDate: todayDate,
                expiryDate: expiryDate || todayDate,
                costPerUnit: unitCost,
                supplierName: poData.supplierName,
                createdAt: now,
              };

              const movement: InventoryMovement = {
                id: movementRef.id,
                clinicId: activeClinicId,
                itemId: newInvRef.id,
                itemName: newInvItem.name,
                batchId: batchRef.id,
                type: 'restock',
                quantity: qtyReceived,
                previousStock: 0,
                newStock: qtyReceived,
                notes: `${poData.poNumber} intake (new catalog item from ${poData.supplierName})`,
                createdBy: currentUserName,
                createdAt: now,
              };

              tx.set(newInvRef, stripUndefined(newInvItem));
              tx.set(batchRef, stripUndefined(newBatch));
              tx.set(movementRef, stripUndefined(movement));

              restockedCount += 1;
              createdItemsCount += 1;
            }
          }

          updatedPOItems.push({
            ...poItem,
            inventoryItemId: finalInventoryId,
            quantityReceived: qtyReceived,
            unitPrice: unitCost,
            totalPrice: poItem.quantityOrdered * unitCost,
            batchNumber: batchNum,
            expiryDate: expiryDate || poItem.expiryDate,
          });
        }

        const updatedNotes = notes
          ? poData.notes
            ? `${poData.notes}\n[Receiving Note]: ${notes}`
            : `[Receiving Note]: ${notes}`
          : poData.notes;

        tx.update(
          poRef,
          stripUndefined({
            status: 'received' as PurchaseOrderStatus,
            receivedDate: todayDate,
            items: updatedPOItems,
            notes: updatedNotes,
            updatedAt: now,
          })
        );
      });

      return { success: true, restockedCount, createdItemsCount };
    } catch (err: any) {
      console.error('Failed to receive purchase order:', err);
      return {
        success: false,
        restockedCount: 0,
        createdItemsCount: 0,
        error: err?.message || 'Transaction failed',
      };
    }
  },

  deletePurchaseOrder: async (id) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return false;
    if (isReadOnly) {
      showReadOnlyToast();
      return false;
    }

    try {
      await deleteDoc(doc(db, 'clinics', activeClinicId, 'purchaseOrders', id));
      return true;
    } catch (err) {
      console.error('Failed to delete purchase order:', err);
      return false;
    }
  },

  reset: () => set(initialState),
}));
