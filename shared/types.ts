/* Shared types for the Milan Textile inventory app (browser + server). */

export type Role = 'admin' | 'staff';
export type InputSource = 'manual' | 'assistant_text' | 'assistant_voice';
export type StockStatus = 'in_stock' | 'low' | 'out';
export type PartyKind = 'supplier' | 'customer';
export type MaterialName = string;

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface StockSpec {
  material: string;
  mesh: number;
  onHandMtr: number;
  reorderLevelMtr: number;
  avgRate: number;
  value: number;
  status: StockStatus;
  updatedAt: string | null;
}

export interface Receipt {
  id: number;
  receiptNo: string;
  date: string;
  supplierId: number;
  supplierName: string;
  material: string;
  mesh: number;
  qtyMtr: number;
  ratePerMtr: number;
  amount: number;
  invoiceNo: string;
  notes: string;
  status: 'posted' | 'void';
  source: InputSource;
  createdAt: string;
  createdBy: number;
  createdByName: string;
  updatedAt: string | null;
  updatedByName: string | null;
  voidedAt: string | null;
  voidedByName: string | null;
  voidReason: string | null;
}

export interface Dispatch {
  id: number;
  dispatchNo: string;
  date: string;
  customerId: number;
  customerName: string;
  material: string;
  sourceMesh: number;
  soldAsMesh: number;
  qtyMtr: number;
  ratePerMtr: number;
  amount: number;
  invoiceNo: string;
  notes: string;
  status: 'posted' | 'void';
  isSubstitution: boolean;
  source: InputSource;
  createdAt: string;
  createdBy: number;
  createdByName: string;
  updatedAt: string | null;
  updatedByName: string | null;
  voidedAt: string | null;
  voidedByName: string | null;
  voidReason: string | null;
}

export interface Supplier {
  id: number;
  name: string;
  contactPerson: string;
  phone: string;
  city: string;
  gstin: string;
  notes: string;
  createdAt: string;
  updatedAt: string | null;
  txCount: number;
  totalMtr: number;
  totalValue: number;
  lastTxnDate: string | null;
}

export interface Customer {
  id: number;
  name: string;
  contactPerson: string;
  phone: string;
  city: string;
  gstin: string;
  notes: string;
  createdAt: string;
  updatedAt: string | null;
  txCount: number;
  totalMtr: number;
  totalValue: number;
  lastTxnDate: string | null;
}

export interface StockMovement {
  id: number;
  createdAt: string;
  createdByName: string;
  movementType: string;
  refType: 'receipt' | 'dispatch';
  refId: number;
  refNo: string;
  material: string;
  mesh: number;
  qtyDeltaMtr: number;
  note: string;
  href: string;
}

export interface ActivityItem {
  id: string;
  type: 'incoming' | 'outgoing';
  refNo: string;
  at: string;
  date: string;
  partyName: string;
  material: string;
  qtyMtr: number;
  sourceMesh: number;
  soldAsMesh: number;
  isSubstitution: boolean;
  source: InputSource;
  createdByName: string;
}

export interface DashboardData {
  kpis: {
    onHandMtr: number;
    stockValue: number;
    specCount: number;
    todayIncomingMtr: number;
    todayIncomingCount: number;
    todayOutgoingMtr: number;
    todayOutgoingCount: number;
    lowStockCount: number;
    outOfStockCount: number;
    monthSubstitutionCount: number;
    monthSubstitutionMtr: number;
    monthOutgoingMtr: number;
  };
  materialSummary: Array<{
    material: string;
    qtyMtr: number;
    value: number;
    specs: number;
    share: number;
  }>;
  stock: StockSpec[];
  attention: StockSpec[];
  recentActivity: ActivityItem[];
  topCustomers: Array<{ id: number; name: string; totalMtr: number; totalValue: number; txCount: number }>;
}

export interface AuditEvent {
  id: number;
  createdAt: string;
  actorId: number | null;
  actorName: string;
  actorRole: string;
  category: string;
  action: string;
  entityType: string;
  entityId: number | null;
  entityLabel: string;
  summary: string;
  before: unknown;
  after: unknown;
  source: string;
  reason: string | null;
  ip: string;
  userAgent: string;
}

export interface SearchResult {
  type: 'stock' | 'receipt' | 'dispatch' | 'supplier' | 'customer';
  id: string;
  title: string;
  subtitle: string;
  href: string;
}

/* ----------------------------- Assistant ------------------------------ */

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  at: string;
  inputMode?: 'text' | 'voice';
  meta?: {
    entityType?: 'receipt' | 'dispatch';
    entityId?: number;
    entityNo?: string;
    href?: string;
    tone?: 'success' | 'info' | 'error';
    /** Set on read-only answers from the insights / planning engine (e.g. "plan", "sales", "logins"). */
    insight?: string;
    /** Follow-up links shown under an insight answer. */
    links?: Array<{ label: string; href: string }>;
  };
}

export interface DraftLine {
  label: string;
  value: string;
  tone?: 'default' | 'blue' | 'lime' | 'orange' | 'red' | 'muted';
}

export interface DraftImpact {
  material: string;
  mesh: number;
  deltaMtr: number;
  afterMtr: number;
  label?: string;
}

export interface DraftDiff {
  field: string;
  label: string;
  before: string;
  after: string;
  changed: boolean;
}

export interface DraftSourceOption {
  material: string;
  mesh: number;
  onHandMtr: number;
  sufficient: boolean;
  exact: boolean;
}

export interface PublicPending {
  kind: 'receipt' | 'dispatch' | 'correction' | 'void';
  canConfirm: boolean;
  preview: {
    kind: 'receipt' | 'dispatch' | 'correction' | 'void';
    badge: string;
    title: string;
    subtitle: string;
    lines: DraftLine[];
    impact: DraftImpact[];
    callout: { tone: 'info' | 'lime' | 'orange' | 'red'; title: string; text: string } | null;
    diff: DraftDiff[];
    missing: Array<{ key: string; label: string; prompt: string }>;
    issues: string[];
    suggestions: string[];
    sources: DraftSourceOption[];
    targetNo: string | null;
    ready: boolean;
  };
}

export interface AssistantSession {
  id: string;
  title: string;
  status: 'open' | 'closed';
  messages: AssistantMessage[];
  pending: PublicPending | null;
  updatedAt: string;
}

export interface AssistantTurnResponse {
  session: AssistantSession;
  result?: {
    entityType: 'receipt' | 'dispatch' | 'correction' | 'void';
    entityId: number;
    entityNo: string;
    href: string;
    summary: string;
  };
}

/* --------------------------- Form payloads ---------------------------- */

export interface ReceiptInput {
  date: string;
  supplierId: number;
  material: string;
  mesh: number;
  qtyMtr: number;
  ratePerMtr?: number;
  invoiceNo?: string;
  notes?: string;
}

export interface DispatchInput {
  date: string;
  customerId: number;
  material: string;
  sourceMesh: number;
  soldAsMesh: number;
  qtyMtr: number;
  ratePerMtr?: number;
  invoiceNo?: string;
  notes?: string;
}

export interface PartyInput {
  name: string;
  contactPerson?: string;
  phone?: string;
  city?: string;
  gstin?: string;
  notes?: string;
}

export const MATERIAL_SUGGESTIONS = [
  'Nylon',
  'Polyester',
  'HDPE',
  'LDPE',
  'PP',
  'PVC',
  'PTFE',
  'Cotton',
  'Silk',
] as const;

export const COMMON_MESH = [40, 60, 80, 100, 120, 150, 180, 200, 250, 300, 350, 400, 500, 600] as const;

export const MESH_MIN = 40;
export const MESH_MAX = 600;
