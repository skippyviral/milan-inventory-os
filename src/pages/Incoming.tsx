import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownToLine,
  Ban,
  Boxes,
  Building2,
  CalendarDays,
  FileText,
  PencilLine,
  Plus,
  ReceiptText,
  Search,
  X,
} from 'lucide-react';
import {
  COMMON_MESH,
  MATERIAL_SUGGESTIONS,
  MESH_MAX,
  MESH_MIN,
  type Receipt,
  type StockSpec,
  type Supplier,
} from '../../shared/types';
import { api, errorMessage } from '../lib/api';
import { useToast } from '../lib/toast';
import { fmtDate, fmtDateTime, fmtMtr, fmtMtrUnit, fmtMoney, fmtRate, num, sourceLabel, todayIso } from '../lib/format';
import { Badge, Button, EmptyState, Field, LoadingBlock, Segmented, Sheet, cx } from '../components/ui';

interface FormState {
  date: string;
  supplierMode: 'existing' | 'new';
  supplierId: string;
  supplierName: string;
  material: string;
  mesh: string;
  qtyMtr: string;
  ratePerMtr: string;
  invoiceNo: string;
  notes: string;
  reason: string;
}

function emptyForm(today: string): FormState {
  return {
    date: today,
    supplierMode: 'existing',
    supplierId: '',
    supplierName: '',
    material: '',
    mesh: '',
    qtyMtr: '',
    ratePerMtr: '',
    invoiceNo: '',
    notes: '',
    reason: '',
  };
}

function formFromReceipt(r: Receipt): FormState {
  return {
    date: r.date,
    supplierMode: 'existing',
    supplierId: String(r.supplierId),
    supplierName: r.supplierName,
    material: r.material,
    mesh: String(r.mesh),
    qtyMtr: String(r.qtyMtr),
    ratePerMtr: r.ratePerMtr ? String(r.ratePerMtr) : '',
    invoiceNo: r.invoiceNo,
    notes: r.notes,
    reason: '',
  };
}

export function IncomingPage() {
  const [params, setParams] = useSearchParams();
  const { toast } = useToast();
  const today = todayIso();
  const [receipts, setReceipts] = useState<Receipt[] | null>(null);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [stock, setStock] = useState<StockSpec[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | 'posted' | 'void'>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Receipt | null>(null);
  const [form, setForm] = useState<FormState>(() => emptyForm(today));
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const openId = params.get('open');
  const detail = useMemo(() => (receipts ?? []).find((r) => String(r.id) === openId) ?? null, [receipts, openId]);

  const load = useCallback(async () => {
    try {
      const [r, s, st] = await Promise.all([
        api<{ receipts: Receipt[] }>('/receipts'),
        api<{ suppliers: Supplier[] }>('/suppliers'),
        api<{ stock: StockSpec[] }>('/stock'),
      ]);
      setReceipts(r.receipts);
      setSuppliers(s.suppliers);
      setStock(st.stock);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openNew = useCallback(() => {
    setEditing(null);
    setForm(emptyForm(today));
    setFormError(null);
    setFormOpen(true);
  }, [today]);

  useEffect(() => {
    if (params.get('new') === '1') {
      openNew();
      const p = new URLSearchParams(params);
      p.delete('new');
      setParams(p, { replace: true });
    }
  }, [params, setParams, openNew]);

  const counts = useMemo(() => {
    const list = receipts ?? [];
    return {
      all: list.length,
      posted: list.filter((r) => r.status === 'posted').length,
      void: list.filter((r) => r.status === 'void').length,
    };
  }, [receipts]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (receipts ?? []).filter((r) => {
      if (status !== 'all' && r.status !== status) return false;
      if (needle && !`${r.receiptNo} ${r.supplierName} ${r.material} ${r.mesh} mesh ${r.invoiceNo} ${r.notes}`.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [receipts, q, status]);

  const totalMtr = filtered.filter((r) => r.status === 'posted').reduce((s, r) => s + r.qtyMtr, 0);
  const totalValue = filtered.filter((r) => r.status === 'posted').reduce((s, r) => s + r.amount, 0);

  function openDetail(id: number) {
    const p = new URLSearchParams(params);
    p.set('open', String(id));
    setParams(p);
  }

  function closeDetail() {
    const p = new URLSearchParams(params);
    p.delete('open');
    setParams(p);
  }

  function startEdit(r: Receipt) {
    setEditing(r);
    setForm(formFromReceipt(r));
    setFormError(null);
    setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;
    setFormOpen(false);
    setEditing(null);
    setFormError(null);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const material = form.material.trim();
    const mesh = Number(form.mesh);
    const qty = num(form.qtyMtr);
    if (!form.date) return setFormError('Choose the receipt date.');
    if (form.supplierMode === 'existing' && !form.supplierId) return setFormError('Choose a supplier, or switch to “New supplier”.');
    if (form.supplierMode === 'new' && form.supplierName.trim().length < 2) return setFormError('Enter the new supplier’s name.');
    if (!material) return setFormError('Enter the material (for example Nylon, Polyester, HDPE).');
    if (!Number.isInteger(mesh) || mesh < MESH_MIN || mesh > MESH_MAX) return setFormError(`Mesh must be a whole number between ${MESH_MIN} and ${MESH_MAX}.`);
    if (!Number.isFinite(qty) || qty <= 0) return setFormError('Enter a quantity greater than 0 Mtr.');
    if (form.ratePerMtr.trim() !== '' && (!Number.isFinite(num(form.ratePerMtr)) || num(form.ratePerMtr) < 0)) return setFormError('Rate per Mtr cannot be negative.');

    const payload: Record<string, unknown> = {
      date: form.date,
      material,
      mesh,
      qtyMtr: qty,
      ratePerMtr: form.ratePerMtr.trim() !== '' ? num(form.ratePerMtr) : 0,
      invoiceNo: form.invoiceNo.trim(),
      notes: form.notes.trim(),
    };
    if (form.supplierMode === 'existing') payload.supplierId = Number(form.supplierId);
    else payload.supplierName = form.supplierName.trim();
    if (editing) payload.reason = form.reason.trim();

    setSaving(true);
    try {
      if (editing) {
        const res = await api<{ receipt: Receipt }>(`/receipts/${editing.id}`, { method: 'PATCH', body: payload });
        await load();
        toast(`${res.receipt.receiptNo} corrected. Stock rolled forward.`);
        setFormOpen(false);
        setEditing(null);
      } else {
        const res = await api<{ receipt: Receipt }>('/receipts', { method: 'POST', body: payload });
        await load();
        toast(`${res.receipt.receiptNo} recorded · ${fmtMtr(res.receipt.qtyMtr)} Mtr of ${res.receipt.material} ${res.receipt.mesh} mesh added.`);
        setFormOpen(false);
        openDetail(res.receipt.id);
      }
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-head">
        <div>
          <div className="eyebrow">Workspace</div>
          <h1 className="page-title">Incoming <em>stock</em></h1>
          <p className="page-sub">Goods received from suppliers — every posted receipt adds to stock immediately.</p>
        </div>
        <div className="page-actions">
          <Link to="/assistant?voice=1" className="btn btn--outline btn--md">
            <ArrowDownToLine size={16} aria-hidden="true" />
            <span>Record by voice</span>
          </Link>
          <Button variant="dark" icon={<Plus size={17} />} onClick={openNew}>
            New receipt
          </Button>
        </div>
      </div>

      <div className="cmdbar">
        <div className="cmdbar__search">
          <Search size={17} aria-hidden="true" />
          <input
            className="cmdbar__input"
            placeholder="Search GRN, supplier, material, invoice…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search receipts"
          />
          {q ? (
            <button type="button" className="cmdbar__clear" onClick={() => setQ('')} aria-label="Clear search">
              <X size={15} />
            </button>
          ) : null}
        </div>
        <div className="cmdbar__scroll">
          <Segmented<'all' | 'posted' | 'void'>
            ariaLabel="Filter receipts by status"
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'All', count: counts.all },
              { value: 'posted', label: 'Posted', count: counts.posted },
              { value: 'void', label: 'Void', count: counts.void },
            ]}
          />
        </div>
      </div>

      {error ? (
        <div className="form-alert form-alert--error" role="alert">{error}</div>
      ) : !receipts ? (
        <LoadingBlock label="Loading receipts…" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ReceiptText size={22} />}
          title={receipts.length === 0 ? 'No receipts yet' : 'No receipts match these filters'}
          text={receipts.length === 0 ? 'Record your first incoming lot — or just tell Milan Copilot what arrived.' : 'Try a different search or status filter.'}
          action={<Button variant="dark" icon={<Plus size={17} />} onClick={openNew}>New receipt</Button>}
        />
      ) : (
        <>
          <div className="list-summary">
            <span><strong>{filtered.length}</strong> {filtered.length === 1 ? 'receipt' : 'receipts'}</span>
            <span><strong>{fmtMtr(totalMtr)} Mtr</strong> posted</span>
            <span><strong>{fmtMoney(totalValue)}</strong> purchase value</span>
          </div>

          <div className="table-wrap doc-table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Receipt</th>
                  <th>Supplier</th>
                  <th>Material &amp; mesh</th>
                  <th className="ta-right">Qty</th>
                  <th className="ta-right">Rate</th>
                  <th className="ta-right">Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} className={cx('table-row--click', r.status === 'void' && 'is-void')} onClick={() => openDetail(r.id)}>
                    <td>
                      <div className="doc-cell">
                        <strong>{r.receiptNo}</strong>
                        <small>{fmtDate(r.date)}{r.invoiceNo ? ` · Inv ${r.invoiceNo}` : ''}</small>
                      </div>
                    </td>
                    <td>
                      <div className="doc-cell">
                        <span>{r.supplierName}</span>
                        <small>{sourceLabel(r.source)}</small>
                      </div>
                    </td>
                    <td><Badge tone="blue">{r.material} · {r.mesh}</Badge></td>
                    <td className="ta-right num">{fmtMtrUnit(r.qtyMtr)}</td>
                    <td className="ta-right num muted">{r.ratePerMtr > 0 ? fmtRate(r.ratePerMtr) : '—'}</td>
                    <td className="ta-right num">{r.amount > 0 ? fmtMoney(r.amount) : '—'}</td>
                    <td>{r.status === 'void' ? <Badge tone="red">Void</Badge> : <Badge tone="lime">Posted</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card-list">
            {filtered.map((r) => (
              <button key={r.id} type="button" className={cx('doc-card', r.status === 'void' && 'is-void')} onClick={() => openDetail(r.id)}>
                <div className="doc-card__top">
                  <div className="doc-cell">
                    <strong>{r.receiptNo}</strong>
                    <small>{fmtDate(r.date)} · {r.supplierName}</small>
                  </div>
                  {r.status === 'void' ? <Badge tone="red">Void</Badge> : <Badge tone="lime">Posted</Badge>}
                </div>
                <div className="doc-card__mid">
                  <Badge tone="blue">{r.material} · {r.mesh} mesh</Badge>
                  <span className="doc-card__qty num num--in">+{fmtMtrUnit(r.qtyMtr)}</span>
                </div>
                <div className="doc-card__foot">
                  <span>{r.ratePerMtr > 0 ? `${fmtRate(r.ratePerMtr)} · ${fmtMoney(r.amount)}` : 'Rate not recorded'}</span>
                  <span>{sourceLabel(r.source)}</span>
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      {/* Create / edit form */}
      <Sheet
        open={formOpen}
        onClose={closeForm}
        size="md"
        eyebrow={editing ? `Correct ${editing.receiptNo}` : 'New incoming receipt'}
        title={editing ? 'Correct receipt' : 'Record incoming stock'}
        subtitle={editing ? 'Changes roll stock forward and are kept in the audit trail.' : 'A GRN number is generated from the receipt date.'}
        footer={
          <>
            <Button variant="ghost" onClick={closeForm} disabled={saving}>Cancel</Button>
            <Button variant="dark" type="submit" form="receipt-form" loading={saving}>
              {editing ? 'Save correction' : 'Post receipt'}
            </Button>
          </>
        }
      >
        <ReceiptForm
          form={form}
          setForm={setForm}
          onSubmit={save}
          suppliers={suppliers}
          stock={stock}
          editing={editing}
          error={formError}
        />
      </Sheet>

      {detail ? (
        <ReceiptDetail
          receipt={detail}
          onClose={closeDetail}
          onEdit={() => startEdit(detail)}
          onChanged={load}
          toast={toast}
        />
      ) : null}
    </div>
  );
}

/* ------------------------------- Receipt form ------------------------------ */

function ReceiptForm({
  form,
  setForm,
  onSubmit,
  suppliers,
  stock,
  editing,
  error,
}: {
  form: FormState;
  setForm: (updater: (f: FormState) => FormState) => void;
  onSubmit: (e: FormEvent) => void;
  suppliers: Supplier[];
  stock: StockSpec[];
  editing: Receipt | null;
  error: string | null;
}) {
  const meshNum = Number(form.mesh);
  const qtyNum = num(form.qtyMtr);
  const materialTrim = form.material.trim();
  const current = stock.find((s) => s.material.toLowerCase() === materialTrim.toLowerCase() && s.mesh === meshNum);
  const existing = editing && editing.material.toLowerCase() === materialTrim.toLowerCase() && editing.mesh === meshNum ? editing : null;
  const base = current?.onHandMtr ?? 0;
  const after = base - (existing ? existing.qtyMtr : 0) + (Number.isFinite(qtyNum) && qtyNum > 0 ? qtyNum : 0);
  const knownMaterials = Array.from(new Set([...MATERIAL_SUGGESTIONS, ...stock.map((s) => s.material)]));
  const amount = Number.isFinite(qtyNum) && form.ratePerMtr.trim() !== '' ? qtyNum * num(form.ratePerMtr) : 0;

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  return (
    <form id="receipt-form" className="form" onSubmit={onSubmit} noValidate>
      <div className="form-grid form-grid--2">
        <Field label="Receipt date" htmlFor="r-date">
          <input id="r-date" className="input" type="date" value={form.date} max="2099-12-31" onChange={(e) => set('date', e.target.value)} />
        </Field>
        <Field label="Invoice / bill no." htmlFor="r-invoice" optional>
          <input id="r-invoice" className="input" placeholder="e.g. SRP-9001" value={form.invoiceNo} onChange={(e) => set('invoiceNo', e.target.value)} maxLength={60} />
        </Field>
      </div>

      <div className="field">
        <div className="field__label">
          <span>Supplier</span>
          <span className="segmented segmented--xs" role="tablist" aria-label="Supplier type">
            <button type="button" role="tab" aria-selected={form.supplierMode === 'existing'} className={cx('segmented__item', form.supplierMode === 'existing' && 'is-active')} onClick={() => set('supplierMode', 'existing')}>
              Existing
            </button>
            <button type="button" role="tab" aria-selected={form.supplierMode === 'new'} className={cx('segmented__item', form.supplierMode === 'new' && 'is-active')} onClick={() => set('supplierMode', 'new')}>
              New supplier
            </button>
          </span>
        </div>
        {form.supplierMode === 'existing' ? (
          <div className="input-icon">
            <Building2 size={17} aria-hidden="true" />
            <select id="r-supplier" className="input input--select" value={form.supplierId} onChange={(e) => set('supplierId', e.target.value)}>
              <option value="">Choose a supplier…</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}{s.city ? ` · ${s.city}` : ''}</option>
              ))}
            </select>
          </div>
        ) : (
          <input className="input" placeholder="New supplier name (added automatically)" value={form.supplierName} onChange={(e) => set('supplierName', e.target.value)} maxLength={120} />
        )}
      </div>

      <div className="form-grid form-grid--2">
        <Field label="Material" htmlFor="r-material">
          <input id="r-material" className="input" list="material-list" placeholder="Nylon, Polyester, HDPE…" value={form.material} onChange={(e) => set('material', e.target.value)} maxLength={40} autoComplete="off" />
          <datalist id="material-list">
            {knownMaterials.map((m) => <option key={m} value={m} />)}
          </datalist>
        </Field>
        <Field label="Mesh" htmlFor="r-mesh" hint={`Whole number, ${MESH_MIN}–${MESH_MAX}`}>
          <input id="r-mesh" className="input" type="number" inputMode="numeric" list="mesh-list" min={MESH_MIN} max={MESH_MAX} step={1} placeholder="e.g. 150" value={form.mesh} onChange={(e) => set('mesh', e.target.value)} />
          <datalist id="mesh-list">
            {COMMON_MESH.map((m) => <option key={m} value={m} />)}
          </datalist>
        </Field>
      </div>

      <div className="form-grid form-grid--2">
        <Field label="Quantity (Mtr)" htmlFor="r-qty">
          <input id="r-qty" className="input" type="number" inputMode="decimal" min={0} step="any" placeholder="e.g. 300" value={form.qtyMtr} onChange={(e) => set('qtyMtr', e.target.value)} />
        </Field>
        <Field label="Rate per Mtr (₹)" htmlFor="r-rate" optional>
          <input id="r-rate" className="input" type="number" inputMode="decimal" min={0} step="any" placeholder="e.g. 205" value={form.ratePerMtr} onChange={(e) => set('ratePerMtr', e.target.value)} />
        </Field>
      </div>

      {form.material && form.ratePerMtr && amount > 0 ? (
        <div className="form-calc">
          <span>Invoice value</span>
          <strong>{fmtMoney(amount)}</strong>
          <small>{fmtMtr(qtyNum)} Mtr × {fmtRate(num(form.ratePerMtr))}</small>
        </div>
      ) : null}

      <Field label="Notes" htmlFor="r-notes" optional>
        <textarea id="r-notes" className="input input--textarea" rows={2} maxLength={1000} placeholder="Lot details, vehicle no., quality remarks…" value={form.notes} onChange={(e) => set('notes', e.target.value)} />
      </Field>

      {editing ? (
        <Field label="Reason for correction" htmlFor="r-reason" hint="Stored on the audit trail with before and after values.">
          <input id="r-reason" className="input" placeholder="e.g. Supplier invoice said 280 Mtr" value={form.reason} onChange={(e) => set('reason', e.target.value)} maxLength={300} />
        </Field>
      ) : null}

      {form.material && Number.isInteger(meshNum) && meshNum >= MESH_MIN && meshNum <= MESH_MAX ? (
        <div className="impact-preview">
          <div className="impact-preview__head">
            <Boxes size={16} aria-hidden="true" />
            <span>Stock impact · {form.material.trim()} {meshNum} mesh</span>
          </div>
          <div className="impact-preview__row">
            <span>On hand now</span>
            <strong>{fmtMtrUnit(base)}</strong>
          </div>
          {existing ? (
            <div className="impact-preview__row">
              <span>Less this receipt’s previous quantity</span>
              <strong className="num--out">−{fmtMtrUnit(existing.qtyMtr)}</strong>
            </div>
          ) : null}
          <div className="impact-preview__row">
            <span>{existing ? 'Plus corrected quantity' : 'This receipt'}</span>
            <strong className="num--in">+{fmtMtrUnit(Number.isFinite(qtyNum) && qtyNum > 0 ? qtyNum : 0)}</strong>
          </div>
          <div className="impact-preview__row impact-preview__row--total">
            <span>After posting</span>
            <strong>{fmtMtrUnit(Math.max(0, after))}</strong>
          </div>
        </div>
      ) : null}

      {error ? <div className="form-alert form-alert--error" role="alert">{error}</div> : null}
    </form>
  );
}

/* ------------------------------ Receipt detail ----------------------------- */

function ReceiptDetail({
  receipt,
  onClose,
  onEdit,
  onChanged,
  toast,
}: {
  receipt: Receipt;
  onClose: () => void;
  onEdit: () => void;
  onChanged: () => Promise<void>;
  toast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setVoiding(false);
    setReason('');
    setErr(null);
  }, [receipt.id]);

  async function confirmVoid() {
    setBusy(true);
    setErr(null);
    try {
      await api(`/receipts/${receipt.id}/void`, { method: 'POST', body: { reason: reason.trim() } });
      await onChanged();
      toast(`${receipt.receiptNo} voided · ${fmtMtr(receipt.qtyMtr)} Mtr removed from ${receipt.material} ${receipt.mesh} mesh stock.`);
      setVoiding(false);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      size="md"
      eyebrow="Incoming receipt"
      title={receipt.receiptNo}
      subtitle={`${fmtDate(receipt.date)} · ${receipt.supplierName}`}
      footer={
        receipt.status === 'posted' ? (
          <>
            <Button variant="ghost" onClick={onClose}>Close</Button>
            <Button variant="outline" icon={<Ban size={15} />} onClick={() => setVoiding((v) => !v)} disabled={busy}>
              {voiding ? 'Cancel void' : 'Void receipt'}
            </Button>
            <Button variant="dark" icon={<PencilLine size={15} />} onClick={onEdit} disabled={busy}>
              Correct receipt
            </Button>
          </>
        ) : (
          <Button variant="ghost" onClick={onClose}>Close</Button>
        )
      }
    >
      <div className="detail">
        {receipt.status === 'void' ? (
          <div className="callout callout--red">
            <Ban size={18} aria-hidden="true" />
            <div>
              <strong>This receipt was voided</strong>
              <p>
                {fmtDateTime(receipt.voidedAt)}{receipt.voidedByName ? ` by ${receipt.voidedByName}` : ''}. Reason: {receipt.voidReason || 'not recorded'}.
                Its {fmtMtrUnit(receipt.qtyMtr)} was removed from stock.
              </p>
            </div>
          </div>
        ) : null}

        {voiding && receipt.status === 'posted' ? (
          <div className="void-box">
            <div className="void-box__head">
              <AlertTriangle size={17} aria-hidden="true" />
              <strong>Void {receipt.receiptNo}?</strong>
            </div>
            <p>
              This removes <strong>{fmtMtrUnit(receipt.qtyMtr)}</strong> from {receipt.material} {receipt.mesh} mesh stock. If that stock
              has already been sold, the void will be refused until the sale is corrected. The receipt stays on record as void.
            </p>
            <Field label="Reason for voiding" htmlFor="void-reason" hint="Kept on the audit trail.">
              <input id="void-reason" className="input" placeholder="e.g. Lot returned to supplier" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} autoFocus />
            </Field>
            {err ? <div className="form-alert form-alert--error" role="alert">{err}</div> : null}
            <div className="void-box__actions">
              <Button variant="danger" onClick={confirmVoid} loading={busy}>Void receipt</Button>
              <Button variant="ghost" onClick={() => { setVoiding(false); setErr(null); }} disabled={busy}>Keep receipt</Button>
            </div>
          </div>
        ) : null}

        <div className="detail-hero">
          <div>
            <span className="detail-hero__label">Quantity received</span>
            <div className="detail-hero__value num--in">+{fmtMtr(receipt.qtyMtr)} <span>Mtr</span></div>
          </div>
          <div className="detail-hero__side">
            <Badge tone="blue">{receipt.material} · {receipt.mesh} mesh</Badge>
            {receipt.status === 'void' ? <Badge tone="red">Void</Badge> : <Badge tone="lime">Posted</Badge>}
          </div>
        </div>

        <dl className="detail-grid">
          <div>
            <dt>Supplier</dt>
            <dd>{receipt.supplierName}</dd>
          </div>
          <div>
            <dt>Receipt date</dt>
            <dd><CalendarDays size={14} aria-hidden="true" /> {fmtDate(receipt.date)}</dd>
          </div>
          <div>
            <dt>Rate per Mtr</dt>
            <dd>{receipt.ratePerMtr > 0 ? fmtRate(receipt.ratePerMtr) : '—'}</dd>
          </div>
          <div>
            <dt>Invoice value</dt>
            <dd>{receipt.amount > 0 ? fmtMoney(receipt.amount) : '—'}</dd>
          </div>
          <div>
            <dt>Invoice / bill no.</dt>
            <dd>{receipt.invoiceNo || '—'}</dd>
          </div>
          <div>
            <dt>Recorded via</dt>
            <dd>{sourceLabel(receipt.source)}</dd>
          </div>
          <div>
            <dt>Created</dt>
            <dd>{fmtDateTime(receipt.createdAt)} · {receipt.createdByName}</dd>
          </div>
          <div>
            <dt>Last corrected</dt>
            <dd>{receipt.updatedAt ? `${fmtDateTime(receipt.updatedAt)} · ${receipt.updatedByName ?? ''}` : 'Not corrected'}</dd>
          </div>
        </dl>

        {receipt.notes ? (
          <div className="detail-notes">
            <div className="detail-notes__label"><FileText size={14} aria-hidden="true" /> Notes</div>
            <p>{receipt.notes}</p>
          </div>
        ) : null}

      </div>
    </Sheet>
  );
}
