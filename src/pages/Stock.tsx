import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  Boxes,
  History,
  PackageX,
  PencilLine,
  Search,
  X,
} from 'lucide-react';
import type { StockMovement, StockSpec } from '../../shared/types';
import { api, errorMessage } from '../lib/api';
import { useToast } from '../lib/toast';
import { fmtDateTime, fmtMtr, fmtMtrUnit, fmtMoney, fmtRate, num, stockStatusLabel } from '../lib/format';
import { Badge, Button, EmptyState, Field, LoadingBlock, Segmented, Sheet, cx } from '../components/ui';

type StatusFilter = 'all' | 'attention' | 'in_stock' | 'low' | 'out';

const MOVEMENT_LABEL: Record<string, string> = {
  receipt: 'Incoming receipt',
  receipt_void: 'Receipt voided',
  receipt_correction: 'Receipt correction',
  dispatch: 'Outgoing dispatch',
  dispatch_substitution: 'Outgoing · substitution',
  dispatch_void: 'Dispatch voided',
  dispatch_correction: 'Dispatch correction',
};

function statusTone(s: StockSpec['status']) {
  return s === 'out' ? 'red' : s === 'low' ? 'orange' : 'lime';
}

export function StockPage() {
  const [params, setParams] = useSearchParams();
  const { toast } = useToast();
  const [stock, setStock] = useState<StockSpec[] | null>(null);
  const [materials, setMaterials] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [material, setMaterial] = useState<string>('all');
  const status = (params.get('status') as StatusFilter) || 'all';
  const specParam = params.get('spec');

  const load = useCallback(async () => {
    try {
      const res = await api<{ stock: StockSpec[]; materials: string[] }>('/stock');
      setStock(res.stock);
      setMaterials(res.materials);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const list = stock ?? [];
    return {
      all: list.length,
      attention: list.filter((s) => s.status !== 'in_stock').length,
      in_stock: list.filter((s) => s.status === 'in_stock').length,
      low: list.filter((s) => s.status === 'low').length,
      out: list.filter((s) => s.status === 'out').length,
    };
  }, [stock]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (stock ?? [])
      .filter((s) => {
        if (status === 'attention' && s.status === 'in_stock') return false;
        if (status !== 'all' && status !== 'attention' && s.status !== status) return false;
        if (material !== 'all' && s.material !== material) return false;
        if (needle && !`${s.material} ${s.mesh} ${s.material}${s.mesh} mesh`.toLowerCase().includes(needle)) return false;
        return true;
      })
      .sort((a, b) => a.material.localeCompare(b.material) || a.mesh - b.mesh);
  }, [stock, status, material, q]);

  const selected = useMemo(() => {
    if (!specParam) return null;
    const [mat, meshStr] = specParam.split(':');
    const mesh = Number(meshStr);
    return (stock ?? []).find((s) => s.material === mat && s.mesh === mesh) ?? null;
  }, [specParam, stock]);

  function setStatus(next: StatusFilter) {
    const p = new URLSearchParams(params);
    if (next === 'all') p.delete('status');
    else p.set('status', next);
    setParams(p, { replace: true });
  }

  function openSpec(s: StockSpec) {
    const p = new URLSearchParams(params);
    p.set('spec', `${s.material}:${s.mesh}`);
    setParams(p);
  }

  function closeSpec() {
    const p = new URLSearchParams(params);
    p.delete('spec');
    setParams(p);
  }

  const totalMtr = filtered.reduce((sum, s) => sum + s.onHandMtr, 0);
  const totalValue = filtered.reduce((sum, s) => sum + s.value, 0);

  return (
    <div className="page-stack">
      <div className="page-head">
        <div>
          <div className="eyebrow">Workspace</div>
          <h1 className="page-title">Stock on hand</h1>
          <p className="page-sub">Every mesh specification, valued at purchase-weighted average rate.</p>
        </div>
        <div className="page-actions">
          <Link to="/incoming?new=1" className="btn btn--outline btn--md">
            <ArrowDownToLine size={16} aria-hidden="true" />
            <span>Record incoming</span>
          </Link>
          <Link to="/outgoing?new=1" className="btn btn--dark btn--md">
            <ArrowUpFromLine size={16} aria-hidden="true" />
            <span>Record outgoing</span>
          </Link>
        </div>
      </div>

      <div className="cmdbar">
        <div className="cmdbar__search">
          <Search size={17} aria-hidden="true" />
          <input
            className="cmdbar__input"
            placeholder="Filter by material or mesh…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Filter stock"
          />
          {q ? (
            <button type="button" className="cmdbar__clear" onClick={() => setQ('')} aria-label="Clear filter">
              <X size={15} />
            </button>
          ) : null}
        </div>
        <div className="cmdbar__scroll">
          <Segmented<StatusFilter>
            ariaLabel="Filter by stock status"
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'All', count: counts.all },
              { value: 'attention', label: 'Needs attention', count: counts.attention },
              { value: 'in_stock', label: 'In stock', count: counts.in_stock },
              { value: 'low', label: 'Low', count: counts.low },
              { value: 'out', label: 'Out', count: counts.out },
            ]}
          />
        </div>
      </div>

      {materials.length > 0 ? (
        <div className="chip-row" role="group" aria-label="Filter by material">
          <button type="button" className={cx('chip', material === 'all' && 'is-active')} onClick={() => setMaterial('all')}>
            All materials
          </button>
          {materials.map((m) => (
            <button key={m} type="button" className={cx('chip', material === m && 'is-active')} onClick={() => setMaterial(m)}>
              {m}
            </button>
          ))}
        </div>
      ) : null}

      {error ? (
        <div className="form-alert form-alert--error" role="alert">{error}</div>
      ) : !stock ? (
        <LoadingBlock label="Loading stock…" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Boxes size={22} />}
          title="No stock matches these filters"
          text="Clear the filters or record incoming stock to create a new specification."
          action={
            <Button variant="outline" onClick={() => { setQ(''); setMaterial('all'); setStatus('all'); }}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <>
          <div className="list-summary">
            <span>
              <strong>{filtered.length}</strong> {filtered.length === 1 ? 'specification' : 'specifications'}
            </span>
            <span><strong>{fmtMtr(totalMtr)} Mtr</strong> on hand</span>
            <span><strong>{fmtMoney(totalValue)}</strong> stock value</span>
          </div>

          {/* Desktop / tablet table */}
          <div className="table-wrap stock-table-wrap">
            <table className="table stock-table">
              <thead>
                <tr>
                  <th>Material &amp; mesh</th>
                  <th className="ta-right">On hand</th>
                  <th className="ta-right">Reorder level</th>
                  <th className="ta-right">Avg rate</th>
                  <th className="ta-right">Stock value</th>
                  <th>Status</th>
                  <th aria-label="Open" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={`${s.material}:${s.mesh}`} onClick={() => openSpec(s)} className="table-row--click">
                    <td>
                      <div className="spec-cell">
                        <span className="spec-cell__mesh">{s.mesh}</span>
                        <span>
                          <strong>{s.material}</strong>
                          <small>{s.mesh} mesh</small>
                        </span>
                      </div>
                    </td>
                    <td className="ta-right num">{fmtMtrUnit(s.onHandMtr)}</td>
                    <td className="ta-right num muted">{fmtMtrUnit(s.reorderLevelMtr)}</td>
                    <td className="ta-right num muted">{s.avgRate > 0 ? fmtRate(s.avgRate) : '—'}</td>
                    <td className="ta-right num">{fmtMoney(s.value)}</td>
                    <td>
                      <Badge tone={statusTone(s.status)}>{stockStatusLabel(s.status)}</Badge>
                    </td>
                    <td className="ta-right">
                      <ArrowRight size={16} className="row-arrow" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="card-list stock-cards">
            {filtered.map((s) => (
              <button key={`${s.material}:${s.mesh}`} type="button" className="stock-card" onClick={() => openSpec(s)}>
                <div className="stock-card__top">
                  <div className="spec-cell">
                    <span className="spec-cell__mesh">{s.mesh}</span>
                    <span>
                      <strong>{s.material}</strong>
                      <small>{s.mesh} mesh · avg {s.avgRate > 0 ? fmtRate(s.avgRate) : '—'}</small>
                    </span>
                  </div>
                  <Badge tone={statusTone(s.status)}>{stockStatusLabel(s.status)}</Badge>
                </div>
                <div className="stock-card__nums">
                  <div>
                    <span>On hand</span>
                    <strong>{fmtMtrUnit(s.onHandMtr)}</strong>
                  </div>
                  <div>
                    <span>Reorder at</span>
                    <strong>{fmtMtrUnit(s.reorderLevelMtr)}</strong>
                  </div>
                  <div>
                    <span>Value</span>
                    <strong>{fmtMoney(s.value)}</strong>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      <StockDetailSheet
        spec={selected}
        onClose={closeSpec}
        onUpdated={(next) => {
          setStock((prev) => (prev ? prev.map((s) => (s.material === next.material && s.mesh === next.mesh ? next : s)) : prev));
        }}
        onToast={toast}
      />
    </div>
  );
}

function StockDetailSheet({
  spec,
  onClose,
  onUpdated,
  onToast,
}: {
  spec: StockSpec | null;
  onClose: () => void;
  onUpdated: (s: StockSpec) => void;
  onToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}) {
  const [movements, setMovements] = useState<StockMovement[] | null>(null);
  const [movErr, setMovErr] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [reorder, setReorder] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setMovements(null);
    setMovErr(null);
    setEditing(false);
    if (!spec) return;
    setReorder(String(spec.reorderLevelMtr));
    let cancelled = false;
    api<{ movements: StockMovement[] }>(`/stock/movements?material=${encodeURIComponent(spec.material)}&mesh=${spec.mesh}`)
      .then((res) => {
        if (!cancelled) setMovements(res.movements);
      })
      .catch((err) => {
        if (!cancelled) setMovErr(errorMessage(err));
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec?.material, spec?.mesh]);

  if (!spec) return null;

  async function saveReorder() {
    const value = num(reorder);
    if (!Number.isFinite(value) || value < 0) {
      onToast('Enter a reorder level of 0 Mtr or more.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await api<{ stock: StockSpec }>('/stock/reorder', {
        method: 'PATCH',
        body: { material: spec!.material, mesh: spec!.mesh, reorderLevelMtr: value },
      });
      onUpdated(res.stock);
      setEditing(false);
      onToast(`Reorder level for ${spec!.material} ${spec!.mesh} mesh updated to ${fmtMtrUnit(value)}.`);
    } catch (err) {
      onToast(errorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  }

  const pct = spec.reorderLevelMtr > 0 ? Math.min(100, Math.round((spec.onHandMtr / spec.reorderLevelMtr) * 100)) : spec.onHandMtr > 0 ? 100 : 0;

  return (
    <Sheet
      open
      onClose={onClose}
      size="md"
      eyebrow="Stock specification"
      title={`${spec.material} · ${spec.mesh} mesh`}
      subtitle={spec.updatedAt ? `Last movement ${fmtDateTime(spec.updatedAt)}` : 'No stock movements yet'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Close</Button>
          <Link
            to={`/outgoing?new=1&material=${encodeURIComponent(spec.material)}&mesh=${spec.mesh}`}
            className="btn btn--dark btn--md"
          >
            <ArrowUpFromLine size={16} aria-hidden="true" />
            <span>Sell this mesh</span>
          </Link>
        </>
      }
    >
      <div className="spec-detail">
        <div className="spec-detail__hero">
          <div>
            <span className="spec-detail__label">On hand</span>
            <div className="spec-detail__value">{fmtMtr(spec.onHandMtr)} <span>Mtr</span></div>
          </div>
          <Badge tone={statusTone(spec.status)}>{stockStatusLabel(spec.status)}</Badge>
        </div>

        <div className="spec-detail__bar" aria-hidden="true">
          <span className={cx(spec.status === 'low' && 'is-low', spec.status === 'out' && 'is-out')} style={{ width: `${pct}%` }} />
        </div>

        <div className="stat-grid">
          <div className="stat-box">
            <span>Avg purchase rate</span>
            <strong>{spec.avgRate > 0 ? fmtRate(spec.avgRate) : '—'}</strong>
          </div>
          <div className="stat-box">
            <span>Stock value</span>
            <strong>{fmtMoney(spec.value)}</strong>
          </div>
          <div className="stat-box">
            <span>Reorder level</span>
            <strong>{fmtMtrUnit(spec.reorderLevelMtr)}</strong>
          </div>
        </div>

        {spec.status !== 'in_stock' ? (
          <div className={cx('callout', spec.status === 'out' ? 'callout--red' : 'callout--orange')}>
            {spec.status === 'out' ? <PackageX size={18} aria-hidden="true" /> : <AlertTriangle size={18} aria-hidden="true" />}
            <div>
              <strong>{spec.status === 'out' ? 'Out of stock' : 'Below reorder level'}</strong>
              <p>
                {spec.status === 'out'
                  ? 'You cannot dispatch this mesh until new stock is received. Copilot can offer an alternative mesh in stock.'
                  : `Only ${fmtMtrUnit(spec.onHandMtr)} left against a reorder level of ${fmtMtrUnit(spec.reorderLevelMtr)}. Plan a purchase soon.`}
              </p>
            </div>
          </div>
        ) : null}

        <div className="spec-detail__reorder">
          {editing ? (
            <div className="inline-edit">
              <Field label="Reorder level (Mtr)" htmlFor="reorder-input" className="inline-edit__field">
                <input
                  id="reorder-input"
                  className="input"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={reorder}
                  onChange={(e) => setReorder(e.target.value)}
                  autoFocus
                />
              </Field>
              <Button onClick={saveReorder} loading={saving} size="md">Save</Button>
              <Button variant="ghost" onClick={() => { setEditing(false); setReorder(String(spec.reorderLevelMtr)); }} size="md">Cancel</Button>
            </div>
          ) : (
            <Button variant="outline" size="sm" icon={<PencilLine size={15} />} onClick={() => setEditing(true)}>
              Change reorder level
            </Button>
          )}
        </div>

        <div className="section-head">
          <h3><History size={17} aria-hidden="true" /> Stock movements</h3>
          <span className="section-head__meta">Newest first</span>
        </div>

        {movErr ? (
          <div className="form-alert form-alert--error">{movErr}</div>
        ) : !movements ? (
          <LoadingBlock label="Loading movements…" />
        ) : movements.length === 0 ? (
          <EmptyState title="No movements yet" text="Receipts, dispatches, corrections and voids for this mesh will appear here." />
        ) : (
          <ul className="movement-list">
            {movements.map((m) => (
              <li key={m.id} className="movement">
                <span className={cx('movement__icon', m.qtyDeltaMtr >= 0 ? 'is-in' : 'is-out')}>
                  {m.qtyDeltaMtr >= 0 ? <ArrowDownToLine size={16} /> : <ArrowUpFromLine size={16} />}
                </span>
                <span className="movement__main">
                  <span className="movement__title">
                    {MOVEMENT_LABEL[m.movementType] ?? m.movementType}
                    <Link to={m.href} className="movement__ref">{m.refNo}</Link>
                  </span>
                  <span className="movement__meta">
                    {fmtDateTime(m.createdAt)} · {m.createdByName}
                  </span>
                  {m.note ? <span className="movement__note">{m.note}</span> : null}
                </span>
                <span className={cx('movement__qty', m.qtyDeltaMtr >= 0 ? 'num--in' : 'num--out')}>
                  {m.qtyDeltaMtr >= 0 ? '+' : '−'}{fmtMtr(Math.abs(m.qtyDeltaMtr))} Mtr
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  );
}
