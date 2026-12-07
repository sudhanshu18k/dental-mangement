export type Patient = {
  id: string;
  name: string;
  phone: string;
  email: string;
  dob: string;
  age?: string;
  gender: string;
  address: string;
  medicalHistory: string;
  bloodGroup?: string;
  allergies: string;
  notes?: string;
  createdAt?: string;
};

export type RxItem = {
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
};

export type Treatment = {
  id: string;
  toothNumber: string;
  notes: string;
  cost: number;
  followUpDate: string;
  qrCode?: string;
  qrCodes?: string[];
};

export type Appointment = {
  id: string;
  patientId: string;
  date: string;
  time: string;
  treatmentType: string;
  status: 'Scheduled' | 'Completed' | 'Cancelled';
  treatments: Treatment[];
  prescription?: RxItem[];
  diagnosis?: string;
  notes?: string;
  followUpDate?: string;
  source?: string;
};

export type InvoiceItem = {
  description: string;
  amount: number;
};

export type PaymentTransaction = {
  id: string;
  date: string;
  amount: number;
  method: 'UPI' | 'Cash' | 'Card' | 'Bank Transfer' | 'Other' | string;
  refNo?: string;
  collectedBy?: string;
  receiptNo?: string;
  notes?: string;
};

export type Invoice = {
  id: string;
  appointmentId?: string;
  patientId: string;
  treatmentCost: number;
  discount: number;
  tax: number;
  finalAmount: number;
  status: 'Paid' | 'Pending' | 'Partially Paid';
  date: string;
  items?: InvoiceItem[];
  notes?: string;
  patientGender?: string;
  patientAge?: string;
  amountInWords?: string;
  thankYouMessage?: string;
  amountPaid?: number;
  payments?: PaymentTransaction[];
};

export type ClinicRole = 'owner' | 'admin' | 'staff';

export type SubscriptionPlan = {
  id: string;
  name: string;
  monthlyPrice: number;
  yearlyPrice: number;
  features: string[];
  duration: number;
  maxPatients?: number;
  maxAppointments?: number;
  isActive: boolean;
  createdAt: string;
};

export type ClinicInvoiceSettings = {
  prefix?: string;
  includeYear?: boolean;
  nextNumber?: number;
  paddingDigits?: number;
  doctorName?: string;
  doctorRegNo?: string;
  clinicEmail?: string;
  gstin?: string;
};

export type Clinic = {
  id: string;
  name: string;
  ownerId?: string;
  joinCode?: string;
  primaryColor?: string;
  logoUrl?: string;
  phone?: string;
  address?: string;
  upi?: string;
  email?: string;
  doctorName?: string;
  doctorRegNo?: string;
  gstin?: string;
  invoiceSettings?: ClinicInvoiceSettings;
  subscriptionStatus: 'manual' | 'active' | 'inactive' | 'trial' | 'expired' | 'locked' | 'pending';
  subscriptionPlan?: string;
  subscriptionPlanId?: string;
  subscriptionEndDate?: string;
  subscriptionStartDate?: string;
  trialStartDate?: string;
  createdAt?: string;
  messagingTemplates?: {
    apptConfirm: string;
    followUp: string;
  };
  onlineBooking?: {
    enabled: boolean;
    startHour?: number;
    endHour?: number;
    slotDuration?: number;
    tagline?: string;
    description?: string;
    welcomeMessage?: string;
    address?: string;
    phone?: string;
    theme?: string;
    marqueeItems?: string[];
  };
  subscriptionPlanName?: string;
  subscriptionPlanCycle?: 'monthly' | 'yearly';
  subscriptionPlanPrice?: number;
  paymentDetailsSubmitted?: boolean;
  submittedUpiRef?: string;
  submittedPaymentMethod?: 'upi' | 'cash';
  submittedPaymentAmount?: number;
  submittedPaymentDate?: string;
  submittedPromoCode?: string;
};

export type UserData = {
  id: string;
  email: string;
  name?: string;
  phone?: string;
  isSuperAdmin?: boolean;
  isLocked?: boolean;
  lastSeenAt?: string;
  clinics: {
    clinicId: string;
    name: string;
    role: ClinicRole;
  }[];
};

export type SubscriptionHistoryEntry = {
  id: string;
  clinicId: string;
  email: string;
  action: 'plan_assigned' | 'activated' | 'deactivated' | 'locked' | 'expired' | 'trial_started' | 'plan_created' | 'plan_deleted';
  planName?: string;
  amount?: number;
  cycle?: string;
  note?: string;
  timestamp: string;
  performedBy: string;
};

export type SupportTicket = {
  id: string;
  clinicId: string;
  clinicName: string;
  userEmail: string;
  subject: string;
  description: string;
  status: 'open' | 'in_progress' | 'resolved';
  createdAt: string;
  updatedAt: string;
};

export type BroadcastNotification = {
  id: string;
  title: string;
  message: string;
  targetGroup: 'all' | 'active' | 'trial' | 'expiring' | 'expired';
  sentAt: string;
  sentBy: string;
  recipientCount: number;
  showAsPopup?: boolean;
};

export type PaymentRecord = {
  id: string;
  clinicId: string;
  clinicName: string;
  email: string;
  amount: number;
  paymentMethod: 'upi' | 'cash' | 'bank_transfer' | 'other';
  transactionId?: string;
  planName: string;
  paidAt: string;
  recordedBy: string;
  notes?: string;
  cycle?: 'monthly' | 'yearly';
};

export type InAppNotification = {
  id: string;
  broadcastId: string;
  title: string;
  message: string;
  sentAt: string;
  sentBy: string;
  isRead: boolean;
  readAt?: string;
  showAsPopup?: boolean;
  popupDismissed?: boolean;
};

export type FollowUpType = 'post_treatment' | 'routine_checkup' | 'missed_appointment';
export type FollowUpStatus = 'pending' | 'sent' | 'dismissed';

export type FollowUp = {
  id: string;
  patientId: string;
  appointmentId: string;
  type: FollowUpType;
  dueDate: string;
  status: FollowUpStatus;
  treatmentType?: string;
  notes?: string;
  createdAt: string;
  sentAt?: string;
  dismissedAt?: string;
  templateId?: string;
};

export type FollowUpTemplate = {
  id: string;
  name: string;
  type: FollowUpType;
  treatmentType?: string;
  message: string;
  isDefault: boolean;
  createdAt: string;
};

export type PromoCode = {
  id: string;
  code: string;
  discountPercentage: number;
  isActive: boolean;
  maxUses?: number;
  currentUses: number;
  validUntil?: string;
  applicableCycles?: ('monthly' | 'yearly')[];
  createdAt: string;
};

export type SystemErrorLog = {
  id: string;
  level: 'error' | 'warn' | 'info';
  severity?: 'low' | 'medium' | 'high' | 'critical';
  status?: 'new' | 'seen' | 'resolved';
  message: string;
  stack?: string;
  componentStack?: string;
  source?: string;
  userId?: string;
  userEmail?: string;
  clinicId?: string;
  clinicName?: string;
  userAgent?: string;
  url?: string;
  metadata?: Record<string, unknown>;
  timestamp: string;
};

// ── Dental Lab Orders ──
export type LabOrderStatus =
  | 'impression_sent'
  | 'in_fabrication'
  | 'received'
  | 'trial_fitted'
  | 'completed'
  | 'rework_needed';

export type LabReworkHistoryEntry = {
  date: string;
  reason: string;
  previousStatus: LabOrderStatus;
};

export type LabOrder = {
  id: string;
  clinicId: string;
  labOrderNumber: string; // e.g. "LAB-1024"
  patientId: string;
  patientName: string;
  patientPhone?: string;
  appointmentId?: string; // Links to fitting appointment
  toothNumber: string; // e.g. "16", "21-23", "Full Upper"
  prostheticType: string; // e.g. "Crown (Zirconia)", "Bridge", "Aligners"
  material?: string; // e.g. "Multilayer Zirconia", "E-Max"
  shade: string; // e.g. "A2", "B1", "BL2"
  shadeNotes?: string;
  labName: string;
  labPhone?: string;
  sentDate: string; // YYYY-MM-DD
  expectedDate: string; // YYYY-MM-DD
  dispatchDate?: string;
  receivedDate?: string; // Physical arrival at clinic
  trialDate?: string; // Planned trial date
  completedDate?: string; // Actual patient completion date
  status: LabOrderStatus;
  reworkReason?: string;
  reworkHistory?: LabReworkHistoryEntry[];
  cost?: number;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedBy?: string;
  updatedAt: string;
};

export const VALID_LAB_STATUS_TRANSITIONS: Record<LabOrderStatus, LabOrderStatus[]> = {
  impression_sent: ['in_fabrication', 'rework_needed'],
  in_fabrication: ['received', 'rework_needed'],
  received: ['trial_fitted', 'completed', 'rework_needed'],
  trial_fitted: ['completed', 'rework_needed'],
  rework_needed: ['in_fabrication', 'impression_sent'],
  completed: ['rework_needed'] // Allow rework if failed post-fitting
};

export function isValidLabStatusTransition(from: LabOrderStatus, to: LabOrderStatus): boolean {
  if (from === to) return true;
  return VALID_LAB_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

// ── Dental Consumables & Inventory Tracker ──
export type InventoryCategory =
  | 'Anesthetics'
  | 'Composites & Bonding'
  | 'PPE & Sterilization'
  | 'Endodontics'
  | 'Surgical & Implants'
  | 'Impression & Lab'
  | 'General';

export type InventoryMovementType =
  | 'restock'
  | 'consumption'
  | 'damaged'
  | 'expired'
  | 'adjustment';

export type InventoryBatch = {
  id: string;
  clinicId: string;
  itemId: string;
  batchNumber: string; // e.g. "LOT-9821"
  quantityReceived: number;
  quantityRemaining: number;
  purchaseDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  costPerUnit?: number;
  supplierName?: string;
  createdAt: string;
};

export type InventoryMovement = {
  id: string;
  clinicId: string;
  itemId: string;
  itemName: string;
  batchId?: string;
  type: InventoryMovementType;
  quantity: number; // positive or negative delta
  previousStock: number;
  newStock: number;
  notes?: string;
  createdBy: string;
  createdAt: string;
};

export type InventoryItem = {
  id: string;
  clinicId: string;
  name: string;
  category: InventoryCategory;
  currentStock: number;
  minThreshold: number;
  unit: string; // e.g. "Boxes", "Carpules", "Syringes", "Packs"
  location?: string; // Storage location, e.g. "Cabinet B • Drawer 2", "Operatory 1 Shelf"
  supplierName?: string;
  supplierPhone?: string;
  earliestExpiryDate?: string;
  createdAt: string;
  updatedAt: string;
};

// ── Supplier & Purchase Order Management ──
export type SupplierCatalogItem = {
  id: string;
  inventoryItemId?: string;
  itemName: string;
  category?: InventoryCategory;
  unit: string;
  unitPrice: number;
  sku?: string;
  leadTimeDays?: number;
  notes?: string;
  updatedAt: string;
};

export type Supplier = {
  id: string;
  clinicId: string;
  name: string;
  contactPerson?: string;
  phone: string;
  email?: string;
  address?: string;
  gstin?: string;
  paymentTerms?: string; // e.g. "Net 15", "COD", "Advance"
  notes?: string;
  catalog: SupplierCatalogItem[];
  createdAt: string;
  updatedAt: string;
};

export type PurchaseOrderStatus =
  | 'draft'
  | 'ordered'
  | 'shipped'
  | 'received'
  | 'closed'
  | 'cancelled';

export type PurchaseOrderItem = {
  id: string;
  inventoryItemId?: string;
  itemName: string;
  category?: InventoryCategory;
  unit: string;
  quantityOrdered: number;
  quantityReceived?: number;
  unitPrice: number;
  totalPrice: number;
  batchNumber?: string;
  expiryDate?: string;
};

export type PurchaseOrder = {
  id: string;
  clinicId: string;
  poNumber: string; // e.g. "PO-1001"
  supplierId: string;
  supplierName: string;
  supplierPhone?: string;
  supplierEmail?: string;
  status: PurchaseOrderStatus;
  items: PurchaseOrderItem[];
  subtotal: number;
  tax?: number;
  shippingCost?: number;
  totalAmount: number;
  expectedDeliveryDate?: string;
  orderedDate?: string;
  shippedDate?: string;
  receivedDate?: string;
  closedDate?: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

export const VALID_PO_STATUS_TRANSITIONS: Record<PurchaseOrderStatus, PurchaseOrderStatus[]> = {
  draft: ['ordered', 'cancelled'],
  ordered: ['shipped', 'received', 'cancelled'],
  shipped: ['received', 'cancelled'],
  received: ['closed'],
  closed: [],
  cancelled: ['draft'],
};

export function isValidPOStatusTransition(from: PurchaseOrderStatus, to: PurchaseOrderStatus): boolean {
  if (from === to) return true;
  return VALID_PO_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}
