import { create } from 'zustand';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  updateDoc,
  getDocs,
  query,
  where,
  runTransaction
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  InventoryItem,
  InventoryBatch,
  InventoryMovement,
  InventoryCategory,
  InventoryMovementType
} from '@/types';
import { stripUndefined } from './helpers';
import { useClinicStore } from './useClinicStore';
import { useAuthStore } from './useAuthStore';

export interface InventoryState {
  items: InventoryItem[];
  batches: InventoryBatch[];
  movements: InventoryMovement[];
  isLoading: boolean;
  error: string | null;
  lastSyncedClinicId: string | null;
  setItems: (items: InventoryItem[]) => void;
  setBatches: (batches: InventoryBatch[]) => void;
  setMovements: (movements: InventoryMovement[]) => void;
  setIsLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
  clearStaleData: (newClinicId: string | null) => void;
  addItem: (
    item: Omit<InventoryItem, 'id' | 'createdAt' | 'updatedAt' | 'clinicId' | 'currentStock' | 'earliestExpiryDate'>,
    initialBatch?: {
      batchNumber: string;
      quantity: number;
      expiryDate: string;
      costPerUnit?: number;
      supplierName?: string;
    }
  ) => Promise<string | null>;
  updateItem: (id: string, updates: Partial<InventoryItem>) => Promise<boolean>;
  deleteItem: (id: string) => Promise<boolean>;
  incrementStock: (itemId: string, amount?: number) => Promise<boolean>;
  decrementStock: (itemId: string, amount?: number) => Promise<boolean>;
  recordStockMovement: (
    itemId: string,
    type: InventoryMovementType,
    quantity: number,
    notes?: string
  ) => Promise<boolean>;
  restockItem: (
    itemId: string,
    batchData: {
      batchNumber: string;
      quantity: number;
      expiryDate: string;
      costPerUnit?: number;
      supplierName?: string;
      notes?: string;
    }
  ) => Promise<boolean>;
  consumeStockFEFO: (itemId: string, quantityToConsume: number, notes?: string) => Promise<boolean>;
  adjustStock: (
    itemId: string,
    newTotalStock: number,
    reasonType: InventoryMovementType,
    notes?: string
  ) => Promise<boolean>;
  importStarterPresets: (
    presets: {
      name: string;
      category: InventoryCategory;
      unit: string;
      minThreshold: number;
      initialStock: number;
      defaultBatchNumber: string;
      expiryDate: string;
      location?: string;
    }[]
  ) => Promise<{ added: number; skipped: number }>;
  reset: () => void;
}

const initialState = {
  items: [] as InventoryItem[],
  batches: [] as InventoryBatch[],
  movements: [] as InventoryMovement[],
  isLoading: false,
  error: null as string | null,
  lastSyncedClinicId: null as string | null,
};

export const useInventoryStore = create<InventoryState>((set, get) => ({
  ...initialState,

  setItems: (items) => set({ items, isLoading: false }),
  setBatches: (batches) => set({ batches }),
  setMovements: (movements) => set({ movements }),
  setIsLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),

  clearStaleData: (newClinicId) => {
    if (get().lastSyncedClinicId !== newClinicId) {
      set({
        items: [],
        batches: [],
        movements: [],
        lastSyncedClinicId: newClinicId,
        isLoading: true,
      });
    }
  },

  addItem: async (itemInput, initialBatch) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    const { userData } = useAuthStore.getState();
    if (!activeClinicId) return null;
    if (isReadOnly) {
      showReadOnlyToast();
      return null;
    }

    try {
      const itemsColRef = collection(db, 'clinics', activeClinicId, 'inventory');
      const itemRef = doc(itemsColRef);
      const now = new Date().toISOString();
      const currentUserName = userData?.name || 'Clinic Staff';

      const initialQty = initialBatch ? Math.max(0, initialBatch.quantity) : 0;
      const earliestExpiry = initialBatch?.expiryDate || undefined;

      const newItem: InventoryItem = {
        ...itemInput,
        id: itemRef.id,
        clinicId: activeClinicId,
        currentStock: initialQty,
        earliestExpiryDate: earliestExpiry,
        createdAt: now,
        updatedAt: now,
      };

      await setDoc(itemRef, stripUndefined(newItem));

      // Create initial batch and movement if provided
      if (initialBatch && initialQty > 0) {
        const batchRef = doc(collection(db, 'clinics', activeClinicId, 'inventoryBatches'));
        const batchData: InventoryBatch = {
          id: batchRef.id,
          clinicId: activeClinicId,
          itemId: itemRef.id,
          batchNumber: initialBatch.batchNumber || `LOT-${Date.now().toString().slice(-4)}`,
          quantityReceived: initialQty,
          quantityRemaining: initialQty,
          purchaseDate: now.split('T')[0],
          expiryDate: initialBatch.expiryDate,
          costPerUnit: initialBatch.costPerUnit,
          supplierName: initialBatch.supplierName,
          createdAt: now,
        };
        await setDoc(batchRef, stripUndefined(batchData));

        const movementRef = doc(collection(db, 'clinics', activeClinicId, 'inventoryMovements'));
        const movementData: InventoryMovement = {
          id: movementRef.id,
          clinicId: activeClinicId,
          itemId: itemRef.id,
          itemName: newItem.name,
          batchId: batchRef.id,
          type: 'restock',
          quantity: initialQty,
          previousStock: 0,
          newStock: initialQty,
          notes: 'Initial stock intake',
          createdBy: currentUserName,
          createdAt: now,
        };
        await setDoc(movementRef, stripUndefined(movementData));
      }

      return itemRef.id;
    } catch (err) {
      console.error('Failed to add inventory item:', err);
      return null;
    }
  },

  updateItem: async (id: string, updates: Partial<InventoryItem>) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return false;
    if (isReadOnly) {
      showReadOnlyToast();
      return false;
    }

    try {
      const itemRef = doc(db, 'clinics', activeClinicId, 'inventory', id);
      const payload = {
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      await updateDoc(itemRef, stripUndefined(payload));
      return true;
    } catch (err) {
      console.error('Failed to update inventory item:', err);
      return false;
    }
  },

  deleteItem: async (id: string) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    if (!activeClinicId) return false;
    if (isReadOnly) {
      showReadOnlyToast();
      return false;
    }

    try {
      await deleteDoc(doc(db, 'clinics', activeClinicId, 'inventory', id));
      return true;
    } catch (err) {
      console.error('Failed to delete inventory item:', err);
      return false;
    }
  },

  restockItem: async (itemId, batchData) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    const { userData } = useAuthStore.getState();
    if (!activeClinicId) return false;
    if (isReadOnly) {
      showReadOnlyToast();
      return false;
    }

    try {
      const itemRef = doc(db, 'clinics', activeClinicId, 'inventory', itemId);
      const batchRef = doc(collection(db, 'clinics', activeClinicId, 'inventoryBatches'));
      const movementRef = doc(collection(db, 'clinics', activeClinicId, 'inventoryMovements'));
      const now = new Date().toISOString();
      const currentUserName = userData?.name || 'Clinic Staff';

      await runTransaction(db, async (tx) => {
        const itemSnap = await tx.get(itemRef);
        if (!itemSnap.exists()) {
          throw new Error('Item not found');
        }
        const currentItem = itemSnap.data() as InventoryItem;
        const prevStock = currentItem.currentStock || 0;
        const addQty = Math.max(1, Number(batchData.quantity) || 1);
        const newStock = prevStock + addQty;

        // Recalculate earliest expiry
        let earliest = currentItem.earliestExpiryDate;
        if (!earliest || (batchData.expiryDate && batchData.expiryDate < earliest)) {
          earliest = batchData.expiryDate;
        }

        const newBatch: InventoryBatch = {
          id: batchRef.id,
          clinicId: activeClinicId,
          itemId,
          batchNumber: batchData.batchNumber.trim() || `LOT-${Date.now().toString().slice(-4)}`,
          quantityReceived: addQty,
          quantityRemaining: addQty,
          purchaseDate: now.split('T')[0],
          expiryDate: batchData.expiryDate,
          costPerUnit: batchData.costPerUnit,
          supplierName: batchData.supplierName,
          createdAt: now,
        };

        const movement: InventoryMovement = {
          id: movementRef.id,
          clinicId: activeClinicId,
          itemId,
          itemName: currentItem.name,
          batchId: batchRef.id,
          type: 'restock',
          quantity: addQty,
          previousStock: prevStock,
          newStock,
          notes: batchData.notes || 'Restocked batch',
          createdBy: currentUserName,
          createdAt: now,
        };

        tx.set(batchRef, stripUndefined(newBatch));
        tx.set(movementRef, stripUndefined(movement));
        tx.update(itemRef, {
          currentStock: newStock,
          earliestExpiryDate: earliest || null,
          updatedAt: now,
        });
      });

      return true;
    } catch (err) {
      console.error('Failed to restock item:', err);
      return false;
    }
  },

  consumeStockFEFO: async (itemId, quantityToConsume, notes) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    const { userData } = useAuthStore.getState();
    if (!activeClinicId) return false;
    if (isReadOnly) {
      showReadOnlyToast();
      return false;
    }

    try {
      const itemRef = doc(db, 'clinics', activeClinicId, 'inventory', itemId);
      const batchesQuery = query(
        collection(db, 'clinics', activeClinicId, 'inventoryBatches'),
        where('itemId', '==', itemId)
      );
      const movementRef = doc(collection(db, 'clinics', activeClinicId, 'inventoryMovements'));
      const now = new Date().toISOString();
      const currentUserName = userData?.name || 'Clinic Staff';

      const qtyNeeded = Math.max(1, Number(quantityToConsume) || 1);

      // Query candidate batches outside the transaction, then read & lock within transaction
      const batchesSnap = await getDocs(batchesQuery);
      const batchDocRefs = batchesSnap.docs.map((d) => d.ref);

      await runTransaction(db, async (tx) => {
        const itemSnap = await tx.get(itemRef);
        if (!itemSnap.exists()) throw new Error('Item not found');
        const item = itemSnap.data() as InventoryItem;

        // Perform all document reads inside transaction before any writes
        const batchSnaps = await Promise.all(batchDocRefs.map((r) => tx.get(r)));

        // Sort FEFO: earliest expiryDate first
        const availableBatches: InventoryBatch[] = batchSnaps
          .filter((s) => s.exists())
          .map((s) => ({ ...(s.data() as InventoryBatch), id: s.id }))
          .filter((b) => b.quantityRemaining > 0)
          .sort((a, b) => (a.expiryDate || '9999').localeCompare(b.expiryDate || '9999'));

        const prevStock = item.currentStock || 0;
        if (prevStock < qtyNeeded) {
          throw new Error(`Insufficient stock. Available: ${prevStock}, requested: ${qtyNeeded}`);
        }

        let remainingToDeduct = qtyNeeded;
        const consumedBatchIds: string[] = [];

        for (const batch of availableBatches) {
          if (remainingToDeduct <= 0) break;
          const bRef = doc(db, 'clinics', activeClinicId, 'inventoryBatches', batch.id);
          const deductFromThis = Math.min(batch.quantityRemaining, remainingToDeduct);
          const newRemaining = batch.quantityRemaining - deductFromThis;
          remainingToDeduct -= deductFromThis;
          consumedBatchIds.push(batch.id);

          tx.update(bRef, { quantityRemaining: newRemaining });
        }

        const newStock = Math.max(0, prevStock - qtyNeeded);

        // Find new earliest expiry date among remaining batches
        const allRemainingBatches = availableBatches
          .map((b) => (consumedBatchIds.includes(b.id) ? { ...b, quantityRemaining: b.quantityRemaining - Math.min(b.quantityRemaining, qtyNeeded) } : b))
          .filter((b) => b.quantityRemaining > 0);
        const earliest = allRemainingBatches.length > 0
          ? allRemainingBatches.sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))[0].expiryDate
          : null;

        const movement: InventoryMovement = {
          id: movementRef.id,
          clinicId: activeClinicId,
          itemId,
          itemName: item.name,
          type: 'consumption',
          quantity: -qtyNeeded,
          previousStock: prevStock,
          newStock,
          notes: notes || 'Clinical usage (FEFO)',
          createdBy: currentUserName,
          createdAt: now,
        };

        tx.set(movementRef, stripUndefined(movement));
        tx.update(itemRef, {
          currentStock: newStock,
          earliestExpiryDate: earliest,
          updatedAt: now,
        });
      });

      return true;
    } catch (err) {
      console.error('Failed to consume stock:', err);
      return false;
    }
  },

  adjustStock: async (itemId, newTotalStock, reasonType, notes) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    const { userData } = useAuthStore.getState();
    if (!activeClinicId) return false;
    if (isReadOnly) {
      showReadOnlyToast();
      return false;
    }

    try {
      const itemRef = doc(db, 'clinics', activeClinicId, 'inventory', itemId);
      const movementRef = doc(collection(db, 'clinics', activeClinicId, 'inventoryMovements'));
      const now = new Date().toISOString();
      const currentUserName = userData?.name || 'Clinic Staff';

      await runTransaction(db, async (tx) => {
        const itemSnap = await tx.get(itemRef);
        if (!itemSnap.exists()) throw new Error('Item not found');
        const item = itemSnap.data() as InventoryItem;

        const prevStock = item.currentStock || 0;
        const targetStock = Math.max(0, Number(newTotalStock) || 0);
        const diff = targetStock - prevStock;

        const movement: InventoryMovement = {
          id: movementRef.id,
          clinicId: activeClinicId,
          itemId,
          itemName: item.name,
          type: reasonType,
          quantity: diff,
          previousStock: prevStock,
          newStock: targetStock,
          notes: notes || `Stock adjusted via ${reasonType}`,
          createdBy: currentUserName,
          createdAt: now,
        };

        tx.set(movementRef, stripUndefined(movement));
        tx.update(itemRef, {
          currentStock: targetStock,
          updatedAt: now,
        });
      });

      return true;
    } catch (err) {
      console.error('Failed to adjust stock:', err);
      return false;
    }
  },

  incrementStock: async (itemId: string, amount = 1) => {
    const item = get().items.find((i) => i.id === itemId);
    if (!item) return false;
    return get().adjustStock(itemId, item.currentStock + amount, 'adjustment', `Quick increment (+${amount})`);
  },

  decrementStock: async (itemId: string, amount = 1) => {
    return get().consumeStockFEFO(itemId, amount, `Quick decrement (-${amount})`);
  },

  recordStockMovement: async (itemId: string, type: InventoryMovementType, quantity: number, notes?: string) => {
    const item = get().items.find((i) => i.id === itemId);
    if (!item) return false;
    const newStock = Math.max(0, item.currentStock + quantity);
    return get().adjustStock(itemId, newStock, type, notes);
  },

  importStarterPresets: async (presets) => {
    const { activeClinicId, isReadOnly, showReadOnlyToast } = useClinicStore.getState();
    const { userData } = useAuthStore.getState();
    if (!activeClinicId) return { added: 0, skipped: 0 };
    if (isReadOnly) {
      showReadOnlyToast();
      return { added: 0, skipped: 0 };
    }

    let added = 0;
    let skipped = 0;
    const currentItems = get().items;
    const currentUserName = userData?.name || 'Clinic Staff';
    const now = new Date().toISOString();

    for (const preset of presets) {
      // Check if already exists (case-insensitive name check)
      const exists = currentItems.some(
        (i) => i.name.trim().toLowerCase() === preset.name.trim().toLowerCase()
      );
      if (exists) {
        skipped++;
        continue;
      }

      try {
        const itemRef = doc(collection(db, 'clinics', activeClinicId, 'inventory'));
        const newItem: InventoryItem = {
          id: itemRef.id,
          clinicId: activeClinicId,
          name: preset.name.trim(),
          category: preset.category,
          currentStock: preset.initialStock,
          minThreshold: preset.minThreshold,
          unit: preset.unit,
          location: preset.location || undefined,
          earliestExpiryDate: preset.expiryDate,
          createdAt: now,
          updatedAt: now,
        };
        await setDoc(itemRef, stripUndefined(newItem));

        // Create initial batch
        if (preset.initialStock > 0) {
          const batchRef = doc(collection(db, 'clinics', activeClinicId, 'inventoryBatches'));
          const batchData: InventoryBatch = {
            id: batchRef.id,
            clinicId: activeClinicId,
            itemId: itemRef.id,
            batchNumber: preset.defaultBatchNumber,
            quantityReceived: preset.initialStock,
            quantityRemaining: preset.initialStock,
            purchaseDate: now.split('T')[0],
            expiryDate: preset.expiryDate,
            createdAt: now,
          };
          await setDoc(batchRef, stripUndefined(batchData));

          const movementRef = doc(collection(db, 'clinics', activeClinicId, 'inventoryMovements'));
          const movementData: InventoryMovement = {
            id: movementRef.id,
            clinicId: activeClinicId,
            itemId: itemRef.id,
            itemName: newItem.name,
            batchId: batchRef.id,
            type: 'restock',
            quantity: preset.initialStock,
            previousStock: 0,
            newStock: preset.initialStock,
            notes: 'Preset inventory import',
            createdBy: currentUserName,
            createdAt: now,
          };
          await setDoc(movementRef, stripUndefined(movementData));
        }

        added++;
      } catch (err) {
        console.error(`Failed to import preset ${preset.name}:`, err);
      }
    }

    return { added, skipped };
  },

  reset: () => set(initialState),
}));
