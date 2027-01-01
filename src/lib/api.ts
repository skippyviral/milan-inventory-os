/* Mock API wrapper for GitHub Pages demo mode.
   Returns structured sample data matching shared/types.ts so all pages render cleanly. */

import type {
  ActivityItem,
  AuditEvent,
  Customer,
  DashboardData,
  Dispatch,
  Receipt,
  SearchResult,
  StockMovement,
  StockSpec,
  Supplier,
  User,
} from '../../shared/types';

export class ApiError extends Error {
  status: number;
  code: string;
  details: unknown;

  constructor(message: string, status: number, code = 'ERROR', details: unknown = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let unauthorizedHandler: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null): void {
  unauthorizedHandler = fn;
}

export interface ApiOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

const now = new Date().toISOString();
const today = now.slice(0, 10);

const MOCK_STOCK: StockSpec[] = [
  { material: 'HDPE', mesh: 40, onHandMtr: 180, reorderLevelMtr: 100, avgRate: 94, value: 16920, status: 'in_stock', updatedAt: now },
  { material: 'HDPE', mesh: 80, onHandMtr: 420, reorderLevelMtr: 100, avgRate: 109, value: 45780, status: 'in_stock', updatedAt: now },
  { material: 'HDPE', mesh: 100, onHandMtr: 380, reorderLevelMtr: 100, avgRate: 118, value: 44840, status: 'in_stock', updatedAt: now },
  { material: 'HDPE', mesh: 200, onHandMtr: 240, reorderLevelMtr: 100, avgRate: 136, value: 32640, status: 'in_stock', updatedAt: now },
  { material: 'Nylon', mesh: 150, onHandMtr: 620, reorderLevelMtr: 200, avgRate: 205, value: 127100, status: 'in_stock', updatedAt: now },
  { material: 'Nylon', mesh: 100, onHandMtr: 0, reorderLevelMtr: 100, avgRate: 190, value: 0, status: 'out', updatedAt: now },
  { material: 'Polyester', mesh: 120, onHandMtr: 450, reorderLevelMtr: 150, avgRate: 165, value: 74250, status: 'in_stock', updatedAt: now },
  { material: 'PP', mesh: 80, onHandMtr: 90, reorderLevelMtr: 120, avgRate: 140, value: 12600, status: 'low', updatedAt: now },
];

const MOCK_SUPPLIERS: Supplier[] = [
  { id: 1, name: 'Shree Ram Polymers', contactPerson: 'Rajesh Patel', phone: '9825012345', city: 'Ahmedabad', gstin: '24AAECS1234F1Z5', notes: 'Primary nylon mesh supplier', createdAt: now, updatedAt: null, txCount: 5, totalMtr: 1200, totalValue: 246000, lastTxnDate: today },
  { id: 2, name: 'Gujarat Filaments', contactPerson: 'Kiran Desai', phone: '9898098765', city: 'Surat', gstin: '24ABCGF5678K1Z2', notes: 'Polyester & HDPE supplier', createdAt: now, updatedAt: null, txCount: 3, totalMtr: 750, totalValue: 118500, lastTxnDate: today },
];

const MOCK_CUSTOMERS: Customer[] = [
  { id: 1, name: 'Apex Dyeing Mills', contactPerson: 'Suresh Nair', phone: '9842211223', city: 'Tirupur', gstin: '33AAECA4321D1Z9', notes: 'Regular filter cloth buyer', createdAt: now, updatedAt: null, txCount: 4, totalMtr: 600, totalValue: 144000, lastTxnDate: today },
  { id: 2, name: 'Vardhman Textiles', contactPerson: 'Amit Shah', phone: '9824055667', city: 'Anand', gstin: '24AAECV8765B1Z4', notes: 'Local GIDC unit', createdAt: now, updatedAt: null, txCount: 2, totalMtr: 320, totalValue: 76800, lastTxnDate: today },
];

const MOCK_RECEIPTS: Receipt[] = [
  { id: 1, receiptNo: 'RCP-2027-001', date: today, supplierId: 1, supplierName: 'Shree Ram Polymers', material: 'Nylon', mesh: 150, qtyMtr: 300, ratePerMtr: 205, amount: 61500, invoiceNo: 'INV-442', notes: 'Demo incoming entry', status: 'posted', source: 'assistant_voice', createdAt: now, createdBy: 1, createdByName: 'Administrator', updatedAt: null, updatedByName: null, voidedAt: null, voidedByName: null, voidReason: null },
];

const MOCK_DISPATCHES: Dispatch[] = [
  { id: 1, dispatchNo: 'DSP-2027-001', date: today, customerId: 1, customerName: 'Apex Dyeing Mills', material: 'Nylon', sourceMesh: 150, soldAsMesh: 180, qtyMtr: 120, ratePerMtr: 240, amount: 28800, invoiceNo: 'OUT-901', notes: 'Substituted 150 mesh as 180', status: 'posted', isSubstitution: true, source: 'assistant_text', createdAt: now, createdBy: 1, createdByName: 'Administrator', updatedAt: null, updatedByName: null, voidedAt: null, voidedByName: null, voidReason: null },
];

const MOCK_ACTIVITY: ActivityItem[] = [
  { id: 'r-1', type: 'incoming', refNo: 'RCP-2027-001', at: now, date: today, partyName: 'Shree Ram Polymers', material: 'Nylon', qtyMtr: 300, sourceMesh: 150, soldAsMesh: 150, isSubstitution: false, source: 'assistant_voice', createdByName: 'Administrator' },
  { id: 'd-1', type: 'outgoing', refNo: 'DSP-2027-001', at: now, date: today, partyName: 'Apex Dyeing Mills', material: 'Nylon', qtyMtr: 120, sourceMesh: 150, soldAsMesh: 180, isSubstitution: true, source: 'assistant_text', createdByName: 'Administrator' },
];

const MOCK_DASHBOARD: DashboardData = {
  kpis: {
    onHandMtr: 2380,
    stockValue: 354130,
    specCount: MOCK_STOCK.length,
    todayIncomingMtr: 300,
    todayIncomingCount: 1,
    todayOutgoingMtr: 120,
    todayOutgoingCount: 1,
    lowStockCount: 1,
    outOfStockCount: 1,
    monthSubstitutionCount: 1,
    monthSubstitutionMtr: 120,
    monthOutgoingMtr: 120,
  },
  materialSummary: [
    { material: 'HDPE', qtyMtr: 1220, value: 140180, specs: 4, share: 51 },
    { material: 'Nylon', qtyMtr: 620, value: 127100, specs: 2, share: 26 },
    { material: 'Polyester', qtyMtr: 450, value: 74250, specs: 1, share: 19 },
    { material: 'PP', qtyMtr: 90, value: 12600, specs: 1, share: 4 },
  ],
  stock: MOCK_STOCK,
  attention: MOCK_STOCK.filter((s) => s.status !== 'in_stock'),
  recentActivity: MOCK_ACTIVITY,
  topCustomers: MOCK_CUSTOMERS.map((c) => ({ id: c.id, name: c.name, totalMtr: c.totalMtr, totalValue: c.totalValue, txCount: c.txCount })),
};

const MOCK_MOVEMENTS: StockMovement[] = [
  { id: 1, createdAt: now, createdByName: 'Administrator', movementType: 'receipt', refType: 'receipt', refId: 1, refNo: 'RCP-2027-001', material: 'Nylon', mesh: 150, qtyDeltaMtr: 300, note: 'Incoming stock', href: '/receipts' },
  { id: 2, createdAt: now, createdByName: 'Administrator', movementType: 'dispatch', refType: 'dispatch', refId: 1, refNo: 'DSP-2027-001', material: 'Nylon', mesh: 150, qtyDeltaMtr: -120, note: 'Sold as 180 mesh', href: '/dispatches' },
];

const MOCK_AUDIT: AuditEvent[] = [
  { id: 1, createdAt: now, actorId: 1, actorName: 'Administrator', actorRole: 'admin', category: 'auth', action: 'login', entityType: 'user', entityId: 1, entityLabel: 'admin@milan.in', summary: 'Signed in (Demo Mode)', before: null, after: null, source: 'manual', reason: null, ip: '127.0.0.1', userAgent: 'Browser' },
];

const MOCK_USERS: User[] = [
  { id: 1, name: 'Administrator', email: 'admin@milan.in', role: 'admin', active: true, createdAt: now, lastLoginAt: now },
  { id: 2, name: 'Operator', email: 'staff@milan.in', role: 'staff', active: true, createdAt: now, lastLoginAt: now },
];

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const cleanPath = path.split('?')[0];

  // Auth endpoints
  if (cleanPath === '/auth/me') {
    const saved = localStorage.getItem('milan_demo_user');
    if (!saved) {
      unauthorizedHandler?.();
      throw new ApiError('Not signed in.', 401, 'UNAUTHORIZED');
    }
    return { user: JSON.parse(saved) } as T;
  }
  if (cleanPath === '/auth/logout' && method === 'POST') {
    localStorage.removeItem('milan_demo_user');
    return { ok: true } as T;
  }

  // Dashboard
  if (cleanPath.startsWith('/dashboard')) return MOCK_DASHBOARD as T;

  // Stock & Movements
  if (cleanPath.startsWith('/stock')) {
    return {
      items: MOCK_STOCK,
      stock: MOCK_STOCK,
      specs: MOCK_STOCK,
      rows: MOCK_STOCK,
      data: MOCK_STOCK,
      movements: MOCK_MOVEMENTS,
      materials: ['HDPE', 'Nylon', 'Polyester', 'PP'],
      materialSummary: MOCK_DASHBOARD.materialSummary,
      summary: MOCK_DASHBOARD.materialSummary,
      kpis: MOCK_DASHBOARD.kpis,
      attention: MOCK_STOCK.filter((s) => s.status !== 'in_stock'),
    } as T;
  }
  if (cleanPath.startsWith('/movements')) return { items: MOCK_MOVEMENTS, movements: MOCK_MOVEMENTS } as T;

  // Receipts & Dispatches
  if (cleanPath.startsWith('/receipts')) return { items: MOCK_RECEIPTS, receipts: MOCK_RECEIPTS } as T;
  if (cleanPath.startsWith('/dispatches')) return { items: MOCK_DISPATCHES, dispatches: MOCK_DISPATCHES } as T;

  // Parties
  if (cleanPath.startsWith('/suppliers')) return { items: MOCK_SUPPLIERS, suppliers: MOCK_SUPPLIERS } as T;
  if (cleanPath.startsWith('/customers')) return { items: MOCK_CUSTOMERS, customers: MOCK_CUSTOMERS } as T;

  // Audit & Users
  if (cleanPath.startsWith('/audit')) return { items: MOCK_AUDIT, events: MOCK_AUDIT } as T;
  if (cleanPath.startsWith('/users')) return { items: MOCK_USERS, users: MOCK_USERS } as T;

  // Search
  if (cleanPath.startsWith('/search')) {
    const results: SearchResult[] = MOCK_STOCK.map((s) => ({
      type: 'stock',
      id: `${s.material}-${s.mesh}`,
      title: `${s.material} ${s.mesh} mesh`,
      subtitle: `${s.onHandMtr} mtr on hand`,
      href: '/stock',
    }));
    return { results, items: results } as T;
  }

  console.warn(`[Demo API] Mocked ${method} /api${path}`);
  return (method === 'GET' ? { items: [] } : { ok: true }) as T;
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Something went wrong. Please try again.';
}
