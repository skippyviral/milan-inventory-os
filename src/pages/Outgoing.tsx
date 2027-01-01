import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  Ban,
  Boxes,
  CalendarDays,
  CheckCircle2,
  FileText,
  Info,
  PencilLine,
  Plus,
  ReceiptText,
  Replace,
  Search,
  Users,
  X,
} from 'lucide-react';
import {
  COMMON_MESH,
  MATERIAL_SUGGESTIONS,
  MESH_MAX,
  MESH_MIN,
  type Customer,
  type Dispatch,
  type StockSpec,
} from '../../shared/types';
import { api, errorMessage } from '../lib/api';
import { useToast } from '../lib/toast';
import { fmtDate, fmtDateTime, fmtMtr, fmtMtrUnit, fmtMoney, fmtRate, num, sourceLabel, todayIso } from '../lib/format';
import { Badge, Button, EmptyState, Field, LoadingBlock, Segmented, Sheet, cx } from '../components/ui';

interface FormState {
  date: string;
  customerMode: 'existing' | 'new';
  customerId: string;
  customerName: string;
  material: string;
  soldAsMesh: string;
  sourceMesh: string;
  sourceTouched: boolean;
  qtyMtr: string;
  ratePerMtr: string;
  invoiceNo: string;
  notes: string;
  reason: string;
}

function emptyForm(today: string, material = '', mesh = ''): FormState {
  return {
    date: today,
    customerMode: 'existing',
    customerId: '',
    customerName: '',
    material,
    soldAsMesh: mesh,
    sourceMesh: mesh,
    sourceTouched: false,
    qtyMtr: '',
    ratePerMtr: '',
    invoiceNo: '',
    notes: '',
    reason: '',
  };
}

function formFromDispatch(d: Dispatch): FormState {
  return {
    date: d.date,
    customerMode: 'existing',
    customerId: String(d.customerId),
    customerName: d.customerName,
    material: d.material,
    soldAsMesh: String(d.soldAsMesh),
    sourceMesh: String(d.sourceMesh),
    sourceTouched: true,
    qtyMtr: String(d.qtyMtr),
    ratePerMtr: d.ratePerMtr ? String(d.ratePerMtr) : '',
    invoiceNo: d.invoiceNo,
    notes: d.notes,
    reason: '',
  };
}

export function OutgoingPage() {
  const [params, setParams] = useSearchParams();
  const { toast } = useToast();
  const today = todayIso();
  const [dispatches, setDispatches] = useState<Dispatch[] | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [stock, setStock] = useState<StockSpec[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | 'posted' | 'void'>('all');
  const [subsOnly, setSubsOnly] = useState(params.get('subs') === '1');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Dispatch | null>(null);
  const [form, setForm] = useState<FormState>(() => emptyForm(today));
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const openId = params.get('open');
  const detail = useMemo(() => (dispatches ?? []).find((d) => String(d.id) === openId) ?? null, [dispatches, openId]);

  const load = useCallback(async () => {
    try {
      const [d, c, st] = await Promise.all([
        api<{ dispatches: Dispatch[] }>('/dispatches'),
        api<{ customers: Customer[] }>('/customers'),
        api<{ stock: StockSpec[] }>('/stock'),
      ]);
      setDispatches(d.dispatches);
      setCustomers(c.customers);
      setStock(st.stock);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openNew = useCallback(
    (prefill?: { material?: string; mesh?: string }) => {
      setEditing(null);
      setForm(emptyForm(today, prefill?.material ?? '', prefill?.mesh ?? ''));
      setFormError(null);
      setFormOpen(true);
    },
    [today],
  );

  useEffect(() => {
    if (params.get('new') !== '1') return;
    openNew({ material: params.get('material') ?? '', mesh: params.get('mesh') ?? '' });
    const p = new URLSearchParams(params);
    p.delete('new');
    p.delete('material');
    p.delete('mesh');
    setParams(p, { replace: true });
  }, [params, setParams, openNew]);

  const counts = useMemo(() => {
    const list = dispatches ?? [];
    return {
      all: list.length,
      posted: list.filter((d) => d.status === 'posted').length,
      void: list.filter((d) => d.status === 'void').length,
      subs: list.filter((d) => d.isSubstitution).length,
    };
  }, [dispatches]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (dispatches ?? []).filter((d) => {
      if (status !== 'all' && d.status !== status) return false;
      if (subsOnly && !d.isSubstitution) return false;
      if (needle && !`${d.dispatchNo} ${d.customerName} ${d.material} ${d.sourceMesh} mesh ${d.soldAsMesh} mesh ${d.invoiceNo} ${d.notes}`.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [dispatches, q, status, subsOnly]);

  const totalMtr = filtered.filter((d) => d.status === 'posted').reduce((s, d) => s + d.qtyMtr, 0);
  const totalValue = filtered.filter((d) => d.status === 'posted').reduce((s, d) => s + d.amount, 0);
  const subMtr = filtered.filter((d) => d.status === 'posted' && d.isSubstitution).reduce((s, d) => s + d.qtyMtr, 0);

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

  function startEdit(d: Dispatch) {
    setEditing(d);
    setForm(formFromDispatch(d));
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
    const soldAs = Number(form.soldAsMesh);
    const source = Number(form.sourceMesh);
    const qty = num(form.qtyMtr);
    if (!form.date) return setFormError('Choose the dispatch date.');
    if (form.customerMode === 'existing' && !form.customerId) return setFormError('Choose a customer, or switch to “New customer”.');
    if (form.customerMode === 'new' && form.customerName.trim().length < 2) return setFormError('Enter the new customer’s name.');
    if (!material) return setFormError('Enter the material.');
    if (!Number.isInteger(soldAs) || soldAs < MESH_MIN || soldAs > MESH_MAX) return setFormError(`Sold-as mesh must be a whole number between ${MESH_MIN} and ${MESH_MAX}.`);
    if (!Number.isInteger(source) || source < MESH_MIN || source > MESH_MAX) return setFormError('Choose which stock mesh to deduct from.');
    if (!Number.isFinite(qty) || qty <= 0) return setFormError('Enter a quantity greater than 0 Mtr.');
    if (form.ratePerMtr.trim() !== '' && (!Number.isFinite(num(form.ratePerMtr)) || num(form.ratePerMtr) < 0)) return setFormError('Rate per Mtr cannot be negative.');

    const payload: Record<string, unknown> = {
      date: form.date,
      material,
      sourceMesh: source,
      soldAsMesh: soldAs,
      qtyMtr: qty,
      ratePerMtr: form.ratePerMtr.trim() !== '' ? num(form.ratePerMtr) : 0,
      invoiceNo: form.invoiceNo.trim(),
      notes: form.notes.trim(),
    };
    if (form.customerMode === 'existing') payload.customerId = Number(form.customerId);
    else payload.customerName = form.customerName.trim();
    if (editing) payload.reason = form.reason.trim();

    setSaving(true);
    try {
      if (editing) {
        const res = await api<{ dispatch: Dispatch }>(`/dispatches/${editing.id}`, { method: 'PATCH', body: payload });
        await load();
        toast(`${res.dispatch.dispatchNo} corrected. Stock adjusted on the source mesh.`);
        setFormOpen(false);
        setEditing(null);
      } else {
        const res = await api<{ dispatch: Dispatch }>('/dispatches', { method: 'POST', body: payload });
        await load();
        toast(
          res.dispatch.isSubstitution
            ? `${res.dispatch.dispatchNo} posted · sold as ${res.dispatch.soldAsMesh} mesh, deducted ${fmtMtr(res.dispatch.qtyMtr)} Mtr from ${res.dispatch.sourceMesh} mesh.`
            : `${res.dispatch.dispatchNo} posted · ${fmtMtr(res.dispatch.qtyMtr)} Mtr deducted from ${res.dispatch.material} ${res.dispatch.sourceMesh} mesh.`,
        );
        setFormOpen(false);
        openDetail(res.dispatch.id);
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
          <h1 className="page-title">Outgoing <em>sales</em></h1>
          <p className="page-sub">Stock always leaves from the mesh you actually dispatch — even when the invoice says another mesh.</p>
        </div>
        <div className="page-actions">
          <Link to="/assistant?voice=1" className="btn btn--outline btn--md">
            <ArrowUpFromLine size={16} aria-hidden="true" />
            <span>Sell by voice</span>
          </Link>
          <Button variant="dark" icon={<Plus size={17} />} onClick={() => openNew()}>
            New dispatch
          </Button>
        </div>
      </div>

      <div className="rule-banner">
        <span className="rule-banner__icon"><Replace size={18} aria-hidden="true" /></span>
        <div>
          <strong>The source-mesh rule</strong>
          <p>
            A customer can be billed for 180 mesh while the goods come from your 150 mesh lot. Milan Textile records both:{' '}
            <em>sold as 180</em> on the invoice, <em>deducted from 150</em> in stock. The 180 mesh balance never moves.
          </p>
        </div>
      </div>

      <div className="cmdbar">
        <div className="cmdbar__search">
          <Search size={17} aria-hidden="true" />
          <input
            className="cmdbar__input"
            placeholder="Search DSP, customer, mesh, invoice…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search dispatches"
          />
          {q ? (
            <button type="button" className="cmdbar__clear" onClick={() => setQ('')} aria-label="Clear search">
              <X size={15} />
            </button>
          ) : null}
        </div>
        <div className="cmdbar__scroll">
          <Segmented<'all' | 'posted' | 'void'>
            ariaLabel="Filter dispatches by status"
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'All', count: counts.all },
              { value: 'posted', label: 'Posted', count: counts.posted },
              { value: 'void', label: 'Void', count: counts.void },
            ]}
          />
          <button
            type="button"
            className={cx('chip chip--toggle', subsOnly && 'is-active')}
            aria-pressed={subsOnly}
            onClick={() => setSubsOnly((v) => !v)}
          >
            <Replace size={14} aria-hidden="true" /> Substitutions only
            <span className="chip__count">{counts.subs}</span>
          </button>
        </div>
      </div>

      {error ? (
        <div className="form-alert form-alert--error" role="alert">{error}</div>
      ) : !dispatches ? (
        <LoadingBlock label="Loading dispatches…" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ReceiptText size={22} />}
          title={dispatches.length === 0 ? 'No dispatches yet' : 'No dispatches match these filters'}
          text={dispatches.length === 0 ? 'Record your first sale — choose the mesh on the invoice and the mesh stock leaves from.' : 'Try a different search, status or the substitutions filter.'}
          action={<Button variant="dark" icon={<Plus size={17} />} onClick={() => openNew()}>New dispatch</Button>}
        />
      ) : (
        <>
          <div className="list-summary">
            <span><strong>{filtered.length}</strong> {filtered.length === 1 ? 'dispatch' : 'dispatches'}</span>
            <span><strong>{fmtMtr(totalMtr)} Mtr</strong> posted</span>
            <span><strong>{fmtMoney(totalValue)}</strong> sales value</span>
            {subMtr > 0 ? <span><strong>{fmtMtr(subMtr)} Mtr</strong> via substitution</span> : null}
          </div>

          <div className="table-wrap doc-table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Dispatch</th>
                  <th>Customer</th>
                  <th>Material</th>
                  <th>Sold as</th>
                  <th>Stock deducted from</th>
                  <th className="ta-right">Qty</th>
                  <th className="ta-right">Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((d) => (
                  <tr key={d.id} className={cx('table-row--click', d.status === 'void' && 'is-void')} onClick={() => openDetail(d.id)}>
                    <td>
                      <div className="doc-cell">
                        <strong>{d.dispatchNo}</strong>
                        <small>{fmtDate(d.date)}{d.invoiceNo ? ` · Inv ${d.invoiceNo}` : ''}</small>
                      </div>
                    </td>
                    <td>
                      <div className="doc-cell">
                        <span>{d.customerName}</span>
                        <small>{sourceLabel(d.source)}</small>
                      </div>
                    </td>
                    <td><Badge tone="neutral">{d.material}</Badge></td>
                    <td>
                      <span className="mesh-pill mesh-pill--sold">{d.soldAsMesh} mesh</span>
                      {d.isSubstitution ? <span className="sub-tag"><Replace size={12} aria-hidden="true" /> Substitution</span> : null}
                    </td>
                    <td>
                      <span className="mesh-source">
                        <ArrowDownToLine size={14} aria-hidden="true" />
                        <span className="mesh-pill mesh-pill--source">{d.sourceMesh} mesh</span>
                      </span>
                    </td>
                    <td className="ta-right num">{fmtMtrUnit(d.qtyMtr)}</td>
                    <td className="ta-right num">{d.amount > 0 ? fmtMoney(d.amount) : '—'}</td>
                    <td>{d.status === 'void' ? <Badge tone="red">Void</Badge> : <Badge tone="lime">Posted</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card-list">
            {filtered.map((d) => (
              <button key={d.id} type="button" className={cx('doc-card', d.status === 'void' && 'is-void')} onClick={() => openDetail(d.id)}>
                <div className="doc-card__top">
                  <div className="doc-cell">
                    <strong>{d.dispatchNo}</strong>
                    <small>{fmtDate(d.date)} · {d.customerName}</small>
                  </div>
                  {d.status === 'void' ? <Badge tone="red">Void</Badge> : <Badge tone="lime">Posted</Badge>}
                </div>
                <div className="mesh-compare">
                  <div className="mesh-compare__side">
                    <span className="mesh-compare__label">Sold as</span>
                    <span className="mesh-pill mesh-pill--sold">{d.material} · {d.soldAsMesh} mesh</span>
                  </div>
                  <ArrowRight size={16} className="mesh-compare__arrow" aria-hidden="true" />
                  <div className="mesh-compare__side">
                    <span className="mesh-compare__label">Stock deducted from</span>
                    <span className="mesh-pill mesh-pill--source">{d.material} · {d.sourceMesh} mesh</span>
                  </div>
                </div>
                {d.isSubstitution ? (
                  <div className="sub-note">
                    <Replace size={14} aria-hidden="true" /> Substitution · {d.soldAsMesh} mesh balance untouched
                  </div>
                ) : null}
                <div className="doc-card__foot">
                  <span className="doc-card__qty num num--out">−{fmtMtrUnit(d.qtyMtr)}</span>
                  <span>{d.amount > 0 ? `${fmtRate(d.ratePerMtr)} · ${fmtMoney(d.amount)}` : sourceLabel(d.source)}</span>
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      <Sheet
        open={formOpen}
        onClose={closeForm}
        size="lg"
        eyebrow={editing ? `Correct ${editing.dispatchNo}` : 'New outgoing dispatch'}
        title={editing ? 'Correct dispatch' : 'Record outgoing sale'}
        subtitle={
          editing
            ? 'Only the deducted-from mesh and quantity move stock. Sold-as changes stay on the invoice.'
            : 'Sold as = what the customer is billed for. Deduct stock from = what physically leaves your godown.'
        }
        footer={
          <>
            <Button variant="ghost" onClick={closeForm} disabled={saving}>Cancel</Button>
            <Button variant="dark" type="submit" form="dispatch-form" loading={saving}>
              {editing ? 'Save correction' : 'Post dispatch'}
            </Button>
          </>
        }
      >
        <DispatchForm form={form} setForm={setForm} onSubmit={save} customers={customers} stock={stock} editing={editing} error={formError} />
      </Sheet>

      {detail ? (
        <DispatchDetail dispatch={detail} onClose={closeDetail} onEdit={() => startEdit(detail)} onChanged={load} toast={toast} />
      ) : null}
    </div>
  );
}

/* ------------------------------ Dispatch form ------------------------------ */

function DispatchForm({
  form,
  setForm,
  onSubmit,
  customers,
  stock,
  editing,
  error,
}: {
  form: FormState;
  setForm: (updater: (f: FormState) => FormState) => void;
  onSubmit: (e: FormEvent) => void;
  customers: Customer[];
  stock: StockSpec[];
  editing: Dispatch | null;
  error: string | null;
}) {
  const materialTrim = form.material.trim();
  const soldAsNum = Number(form.soldAsMesh);
  const soldAsValid = Number.isInteger(soldAsNum) && soldAsNum >= MESH_MIN && soldAsNum <= MESH_MAX;
  const sourceNum = Number(form.sourceMesh);
  const sourceValid = Number.isInteger(sourceNum) && sourceNum >= MESH_MIN && sourceNum <= MESH_MAX;
  const qtyNum = num(form.qtyMtr);
  const qtyValid = Number.isFinite(qtyNum) && qtyNum > 0;

  const knownMaterials = Array.from(new Set([...MATERIAL_SUGGESTIONS, ...stock.map((s) => s.material)]));

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  /** Typing the sold-as mesh keeps the deduction on the same mesh unless the user already chose another source. */
  function changeSoldAs(value: string) {
    setForm((f) => ({
      ...f,
      soldAsMesh: value,
      sourceMesh: f.sourceTouched ? f.sourceMesh : value,
    }));
  }

  function chooseSource(mesh: number) {
    setForm((f) => ({ ...f, sourceMesh: String(mesh), sourceTouched: true }));
  }

  function matchSoldAs() {
    setForm((f) => ({ ...f, sourceMesh: f.soldAsMesh, sourceTouched: false }));
  }

  /* Candidate stock specs for the same material, including the sold-as mesh even when it has no stock record. */
  const candidates = useMemo(() => {
    const mat = materialTrim.toLowerCase();
    const map = new Map<number, StockSpec | null>();
    if (soldAsValid) map.set(soldAsNum, stock.find((s) => s.material.toLowerCase() === mat && s.mesh === soldAsNum) ?? null);
    if (sourceValid && !map.has(sourceNum)) map.set(sourceNum, stock.find((s) => s.material.toLowerCase() === mat && s.mesh === sourceNum) ?? null);
    for (const s of stock) {
      if (s.material.toLowerCase() === mat && s.onHandMtr > 0 && !map.has(s.mesh)) map.set(s.mesh, s);
    }
    return [...map.entries()]
      .map(([mesh, spec]) => {
        const rawOnHand = spec?.onHandMtr ?? 0;
        const returned = editing && editing.material.toLowerCase() === mat && editing.sourceMesh === mesh ? editing.qtyMtr : 0;
        const available = rawOnHand + returned;
        return {
          mesh,
          onHandMtr: rawOnHand,
          available,
          status: spec?.status ?? ('out' as const),
          isSoldAs: soldAsValid && mesh === soldAsNum,
          sufficient: qtyValid ? available + 0.0005 >= qtyNum : true,
        };
      })
      .sort((a, b) => Number(b.isSoldAs) - Number(a.isSoldAs) || Number(b.sufficient) - Number(a.sufficient) || a.mesh - b.mesh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stock, materialTrim, soldAsNum, soldAsValid, qtyValid, qtyNum, editing]);

  const chosen = sourceValid ? candidates.find((c) => c.mesh === sourceNum) : undefined;
  const isSubstitution = soldAsValid && sourceValid && soldAsNum !== sourceNum;
  const shortBy = chosen && qtyValid && !chosen.sufficient ? Math.max(0, qtyNum - chosen.available) : 0;
  const exactCandidate = soldAsValid ? candidates.find((c) => c.isSoldAs) : undefined;
  const alternatives = candidates.filter((c) => !c.isSoldAs && c.sufficient && c.available > 0 && c.mesh !== sourceNum);
  const amount = qtyValid && form.ratePerMtr.trim() !== '' ? qtyNum * num(form.ratePerMtr) : 0;

  return (
    <form id="dispatch-form" className="form" onSubmit={onSubmit} noValidate>
      <div className="form-grid form-grid--2">
        <Field label="Dispatch date" htmlFor="d-date">
          <input id="d-date" className="input" type="date" value={form.date} max="2099-12-31" onChange={(e) => set('date', e.target.value)} />
        </Field>
        <Field label="Invoice / bill no." htmlFor="d-invoice" optional>
          <input id="d-invoice" className="input" placeholder="e.g. INV-2054" value={form.invoiceNo} onChange={(e) => set('invoiceNo', e.target.value)} maxLength={60} />
        </Field>
      </div>

      <div className="field">
        <div className="field__label">
          <span>Customer</span>
          <span className="segmented segmented--xs" role="tablist" aria-label="Customer type">
            <button type="button" role="tab" aria-selected={form.customerMode === 'existing'} className={cx('segmented__item', form.customerMode === 'existing' && 'is-active')} onClick={() => set('customerMode', 'existing')}>
              Existing
            </button>
            <button type="button" role="tab" aria-selected={form.customerMode === 'new'} className={cx('segmented__item', form.customerMode === 'new' && 'is-active')} onClick={() => set('customerMode', 'new')}>
              New customer
            </button>
          </span>
        </div>
        {form.customerMode === 'existing' ? (
          <div className="input-icon">
            <Users size={17} aria-hidden="true" />
            <select id="d-customer" className="input input--select" value={form.customerId} onChange={(e) => set('customerId', e.target.value)}>
              <option value="">Choose a customer…</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}{c.city ? ` · ${c.city}` : ''}</option>
              ))}
            </select>
          </div>
        ) : (
          <input className="input" placeholder="New customer name (added automatically)" value={form.customerName} onChange={(e) => set('customerName', e.target.value)} maxLength={120} />
        )}
      </div>

      <div className="form-grid form-grid--3">
        <Field label="Material" htmlFor="d-material">
          <input id="d-material" className="input" list="d-material-list" placeholder="Nylon, Polyester…" value={form.material} onChange={(e) => set('material', e.target.value)} maxLength={40} autoComplete="off" />
          <datalist id="d-material-list">
            {knownMaterials.map((m) => <option key={m} value={m} />)}
          </datalist>
        </Field>
        <Field label="Quantity (Mtr)" htmlFor="d-qty">
          <input id="d-qty" className="input" type="number" inputMode="decimal" min={0} step="any" placeholder="e.g. 200" value={form.qtyMtr} onChange={(e) => set('qtyMtr', e.target.value)} />
        </Field>
        <Field label="Rate per Mtr (₹)" htmlFor="d-rate" optional>
          <input id="d-rate" className="input" type="number" inputMode="decimal" min={0} step="any" placeholder="e.g. 310" value={form.ratePerMtr} onChange={(e) => set('ratePerMtr', e.target.value)} />
        </Field>
      </div>

      {/* ---------------------- Critical rule UI: two meshes ---------------------- */}
      <div className="mesh-picker">
        <div className="mesh-picker__section">
          <div className="mesh-picker__head">
            <span className="mesh-picker__step">1</span>
            <div>
              <h3>Sell as mesh <em>· customer invoice</em></h3>
              <p>The mesh size printed on the customer’s bill. This does not move stock by itself.</p>
            </div>
          </div>
          <div className="mesh-picker__input">
            <input
              id="d-sold-as"
              className="input"
              type="number"
              inputMode="numeric"
              list="d-mesh-list"
              min={MESH_MIN}
              max={MESH_MAX}
              step={1}
              placeholder="e.g. 180"
              value={form.soldAsMesh}
              onChange={(e) => changeSoldAs(e.target.value)}
              aria-label="Sell as mesh (customer invoice)"
            />
            <datalist id="d-mesh-list">
              {COMMON_MESH.map((m) => <option key={m} value={m} />)}
            </datalist>
            {COMMON_MESH.slice(0, 10).map((m) => (
              <button key={m} type="button" className={cx('mesh-quick', soldAsValid && soldAsNum === m && 'is-active')} onClick={() => changeSoldAs(String(m))}>
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="mesh-picker__section">
          <div className="mesh-picker__head">
            <span className="mesh-picker__step mesh-picker__step--source">2</span>
            <div>
              <h3>Deduct stock from <em>· actual godown mesh</em></h3>
              <p>
                Pick the mesh physically leaving the godown. <strong>This is the only stock that goes down.</strong>
              </p>
            </div>
          </div>

          {!materialTrim || !soldAsValid ? (
            <div className="mesh-picker__placeholder">
              <Boxes size={18} aria-hidden="true" />
              Enter the material and “Sell as mesh” first. We’ll show the stock available for that material.
            </div>
          ) : (
            <>
              {exactCandidate && qtyValid && !exactCandidate.sufficient ? (
                <div className="callout callout--orange mesh-picker__warn">
                  <AlertTriangle size={17} aria-hidden="true" />
                  <div>
                    <strong>{materialTrim} {soldAsNum} mesh is short by {fmtMtr(shortBy || qtyNum - exactCandidate.available)} Mtr</strong>
                    <p>
                      You asked to sell {fmtMtrUnit(qtyNum)} as {soldAsNum} mesh, but only {fmtMtrUnit(exactCandidate.available)} is on hand.
                      Choose another mesh below to deduct from — the invoice will still say {soldAsNum} mesh, and {soldAsNum} mesh stock will not move.
                    </p>
                  </div>
                </div>
              ) : null}

              <div className="source-options" role="radiogroup" aria-label="Deduct stock from">
                {candidates.map((c) => {
                  const active = sourceValid && sourceNum === c.mesh;
                  return (
                    <button
                      key={c.mesh}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={cx('source-option', active && 'is-active', !c.sufficient && 'is-short', c.isSoldAs && 'is-exact')}
                      onClick={() => chooseSource(c.mesh)}
                    >
                      <span className="source-option__radio" aria-hidden="true" />
                      <span className="source-option__main">
                        <span className="source-option__title">
                          {c.mesh} mesh
                          {c.isSoldAs ? <Badge tone="blue">Same as sold-as</Badge> : <Badge tone="orange">Substitute</Badge>}
                        </span>
                        <span className="source-option__meta">
                          {fmtMtrUnit(c.available)} available{c.available !== c.onHandMtr ? ` (incl. ${fmtMtrUnit(c.available - c.onHandMtr)} from this dispatch)` : ''}
                          {qtyValid ? (c.sufficient ? ` · enough for ${fmtMtrUnit(qtyNum)}` : ` · short by ${fmtMtrUnit(qtyNum - c.available)}`) : ''}
                        </span>
                      </span>
                      <span className="source-option__state">
                        {c.sufficient ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}
                      </span>
                    </button>
                  );
                })}
              </div>

              {sourceValid && sourceNum !== soldAsNum ? (
                <div className="mesh-picker__match">
                  <button type="button" className="text-link" onClick={matchSoldAs}>
                    Actually, deduct from {soldAsNum} mesh instead
                  </button>
                </div>
              ) : null}

              {sourceValid && candidates.find((c) => c.mesh === sourceNum && c.isSoldAs && qtyValid && !c.sufficient) && alternatives.length > 0 ? (
                <div className="alt-picker">
                  <div className="alt-picker__label">Or deduct from a mesh that has enough stock:</div>
                  <div className="alt-picker__list">
                    {alternatives.map((a) => (
                      <button key={a.mesh} type="button" className="alt-chip" onClick={() => chooseSource(a.mesh)}>
                        Use {a.mesh} mesh <small>{fmtMtrUnit(a.available)} on hand</small>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>

      {form.material && soldAsValid && sourceValid ? (
        <div className={cx('impact-preview', isSubstitution && 'impact-preview--sub')}>
          <div className="impact-preview__head">
            {isSubstitution ? <Replace size={16} aria-hidden="true" /> : <Boxes size={16} aria-hidden="true" />}
            <span>Stock impact · {form.material.trim()}</span>
          </div>
          {isSubstitution ? (
            <div className="impact-preview__row">
              <span>Sold as (invoice)</span>
              <strong>{form.material.trim()} {soldAsNum} mesh · no stock change</strong>
            </div>
          ) : null}
          <div className="impact-preview__row">
            <span>{isSubstitution ? `Deduct from ${sourceNum} mesh — now` : `Deduct from ${sourceNum} mesh — now`}</span>
            <strong>{fmtMtrUnit(chosen?.available ?? 0)}</strong>
          </div>
          <div className="impact-preview__row">
            <span>This dispatch</span>
            <strong className="num--out">−{fmtMtrUnit(qtyValid ? qtyNum : 0)}</strong>
          </div>
          <div className="impact-preview__row impact-preview__row--total">
            <span>{sourceNum} mesh after posting</span>
            <strong className={cx(shortBy > 0 && 'num--out')}>
              {fmtMtrUnit(Math.max(0, (chosen?.available ?? 0) - (qtyValid ? qtyNum : 0)))}
              {shortBy > 0 ? ` · short by ${fmtMtrUnit(shortBy)}` : ''}
            </strong>
          </div>
        </div>
      ) : null}

      {isSubstitution && soldAsValid && sourceValid && (!qtyValid || (chosen?.sufficient ?? false)) ? (
        <div className="callout callout--lime">
          <Info size={18} aria-hidden="true" />
          <div>
            <strong>Substitution sale: sold as {soldAsNum} mesh · deducted from {sourceNum} mesh</strong>
            <p>
              {form.material.trim()} {soldAsNum} mesh stock stays exactly as it is. {chosen && qtyValid ? `${fmtMtrUnit(qtyNum)} leaves the ${sourceNum} mesh lot.` : `The ${sourceNum} mesh lot goes down.`}
            </p>
          </div>
        </div>
      ) : null}

      {soldAsValid && sourceValid && soldAsNum === sourceNum && qtyValid && chosen?.sufficient ? (
        <div className="callout callout--blue">
          <Info size={18} aria-hidden="true" />
          <div>
            <strong>Direct sale: {soldAsNum} mesh</strong>
            <p>{fmtMtrUnit(qtyNum)} will be deducted from {form.material.trim()} {sourceNum} mesh stock.</p>
          </div>
        </div>
      ) : null}

      <Field label="Notes" htmlFor="d-notes" optional>
        <textarea id="d-notes" className="input input--textarea" rows={2} maxLength={1000} placeholder="Lot preference, vehicle, packing…" value={form.notes} onChange={(e) => set('notes', e.target.value)} />
      </Field>

      {editing ? (
        <Field label="Reason for correction" htmlFor="d-reason" hint="Stored on the audit trail with before and after values.">
          <input id="d-reason" className="input" placeholder="e.g. Customer confirmed 180 Mtr" value={form.reason} onChange={(e) => set('reason', e.target.value)} maxLength={300} />
        </Field>
      ) : null}

      {amount > 0 ? (
        <div className="form-calc">
          <span>Invoice value</span>
          <strong>{fmtMoney(amount)}</strong>
          <small>{fmtMtr(qtyNum)} Mtr × {fmtRate(num(form.ratePerMtr))}</small>
        </div>
      ) : null}

      {error ? <div className="form-alert form-alert--error" role="alert">{error}</div> : null}
    </form>
  );
}

/* ------------------------------ Dispatch detail ---------------------------- */

function DispatchDetail({
  dispatch,
  onClose,
  onEdit,
  onChanged,
  toast,
}: {
  dispatch: Dispatch;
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
  }, [dispatch.id]);

  async function confirmVoid() {
    setBusy(true);
    setErr(null);
    try {
      await api(`/dispatches/${dispatch.id}/void`, { method: 'POST', body: { reason: reason.trim() } });
      await onChanged();
      toast(`${dispatch.dispatchNo} voided · ${fmtMtr(dispatch.qtyMtr)} Mtr restored to ${dispatch.material} ${dispatch.sourceMesh} mesh.`);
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
      eyebrow="Outgoing dispatch"
      title={dispatch.dispatchNo}
      subtitle={`${fmtDate(dispatch.date)} · ${dispatch.customerName}`}
      footer={
        dispatch.status === 'posted' ? (
          <>
            <Button variant="ghost" onClick={onClose}>Close</Button>
            <Button variant="outline" icon={<Ban size={15} />} onClick={() => setVoiding((v) => !v)} disabled={busy}>
              {voiding ? 'Cancel void' : 'Void dispatch'}
            </Button>
            <Button variant="dark" icon={<PencilLine size={15} />} onClick={onEdit} disabled={busy}>
              Correct dispatch
            </Button>
          </>
        ) : (
          <Button variant="ghost" onClick={onClose}>Close</Button>
        )
      }
    >
      <div className="detail">
        {dispatch.status === 'void' ? (
          <div className="callout callout--red">
            <Ban size={18} aria-hidden="true" />
            <div>
              <strong>This dispatch was voided</strong>
              <p>
                {fmtDateTime(dispatch.voidedAt)}{dispatch.voidedByName ? ` by ${dispatch.voidedByName}` : ''}. Reason: {dispatch.voidReason || 'not recorded'}.
                Its {fmtMtrUnit(dispatch.qtyMtr)} was returned to {dispatch.material} {dispatch.sourceMesh} mesh.
              </p>
            </div>
          </div>
        ) : null}

        {voiding && dispatch.status === 'posted' ? (
          <div className="void-box">
            <div className="void-box__head">
              <AlertTriangle size={17} aria-hidden="true" />
              <strong>Void {dispatch.dispatchNo}?</strong>
            </div>
            <p>
              <strong>{fmtMtrUnit(dispatch.qtyMtr)}</strong> will be restored to {dispatch.material} {dispatch.sourceMesh} mesh stock
              {dispatch.isSubstitution ? ` — the mesh it was deducted from, not the sold-as ${dispatch.soldAsMesh} mesh` : ''}. The dispatch stays on record as void.
            </p>
            <Field label="Reason for voiding" htmlFor="void-reason-d" hint="Kept on the audit trail.">
              <input id="void-reason-d" className="input" placeholder="e.g. Order cancelled by customer" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} autoFocus />
            </Field>
            {err ? <div className="form-alert form-alert--error" role="alert">{err}</div> : null}
            <div className="void-box__actions">
              <Button variant="danger" onClick={confirmVoid} loading={busy}>Void dispatch</Button>
              <Button variant="ghost" onClick={() => { setVoiding(false); setErr(null); }} disabled={busy}>Keep dispatch</Button>
            </div>
          </div>
        ) : null}

        {dispatch.isSubstitution ? (
          <div className="sub-hero">
            <div className="sub-hero__side">
              <span className="sub-hero__label">Sold as · customer invoice</span>
              <strong>{dispatch.material} · {dispatch.soldAsMesh} mesh</strong>
              <small>Printed on the bill</small>
            </div>
            <div className="sub-hero__arrow" aria-hidden="true">
              <ArrowRight size={20} />
            </div>
            <div className="sub-hero__side sub-hero__side--source">
              <span className="sub-hero__label">Stock deducted from</span>
              <strong>{dispatch.material} · {dispatch.sourceMesh} mesh</strong>
              <small>Actual godown stock reduced</small>
            </div>
          </div>
        ) : null}

        <div className="detail-hero">
          <div>
            <span className="detail-hero__label">Quantity dispatched</span>
            <div className="detail-hero__value num--out">−{fmtMtr(dispatch.qtyMtr)} <span>Mtr</span></div>
          </div>
          <div className="detail-hero__side">
            {dispatch.isSubstitution ? <Badge tone="orange"><Replace size={12} aria-hidden="true" /> Substitution</Badge> : <Badge tone="blue">{dispatch.material} · {dispatch.sourceMesh} mesh</Badge>}
            {dispatch.status === 'void' ? <Badge tone="red">Void</Badge> : <Badge tone="lime">Posted</Badge>}
          </div>
        </div>

        {dispatch.isSubstitution ? (
          <div className="callout callout--orange">
            <Replace size={18} aria-hidden="true" />
            <div>
              <strong>{dispatch.soldAsMesh} mesh stock was not touched</strong>
              <p>
                This sale was billed as {dispatch.soldAsMesh} mesh and deducted {fmtMtrUnit(dispatch.qtyMtr)} from the{' '}
                {dispatch.sourceMesh} mesh lot. Voiding or correcting it only ever restores or adjusts {dispatch.sourceMesh} mesh.
              </p>
            </div>
          </div>
        ) : null}

        <dl className="detail-grid">
          <div>
            <dt>Customer</dt>
            <dd>{dispatch.customerName}</dd>
          </div>
          <div>
            <dt>Dispatch date</dt>
            <dd><CalendarDays size={14} aria-hidden="true" /> {fmtDate(dispatch.date)}</dd>
          </div>
          <div>
            <dt>Material</dt>
            <dd>{dispatch.material}</dd>
          </div>
          <div>
            <dt>Stock deducted from</dt>
            <dd><strong>{dispatch.sourceMesh} mesh</strong></dd>
          </div>
          <div>
            <dt>Sold as (invoice)</dt>
            <dd><strong>{dispatch.soldAsMesh} mesh</strong></dd>
          </div>
          <div>
            <dt>Rate per Mtr</dt>
            <dd>{dispatch.ratePerMtr > 0 ? fmtRate(dispatch.ratePerMtr) : '—'}</dd>
          </div>
          <div>
            <dt>Invoice value</dt>
            <dd>{dispatch.amount > 0 ? fmtMoney(dispatch.amount) : '—'}</dd>
          </div>
          <div>
            <dt>Invoice / bill no.</dt>
            <dd>{dispatch.invoiceNo || '—'}</dd>
          </div>
          <div>
            <dt>Recorded via</dt>
            <dd>{sourceLabel(dispatch.source)}</dd>
          </div>
          <div>
            <dt>Created</dt>
            <dd>{fmtDateTime(dispatch.createdAt)} · {dispatch.createdByName}</dd>
          </div>
          <div>
            <dt>Last corrected</dt>
            <dd>{dispatch.updatedAt ? `${fmtDateTime(dispatch.updatedAt)} · ${dispatch.updatedByName ?? ''}` : 'Not corrected'}</dd>
          </div>
        </dl>

        {dispatch.notes ? (
          <div className="detail-notes">
            <div className="detail-notes__label"><FileText size={14} aria-hidden="true" /> Notes</div>
            <p>{dispatch.notes}</p>
          </div>
        ) : null}
      </div>
    </Sheet>
  );
}
