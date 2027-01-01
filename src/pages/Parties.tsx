import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Building2,
  MapPin,
  Phone,
  Plus,
  Search,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import type { Customer, PartyInput, Supplier } from '../../shared/types';
import { api, errorMessage } from '../lib/api';
import { useToast } from '../lib/toast';
import { fmtDate, fmtMtr, fmtMoneyShort, initials } from '../lib/format';
import { Badge, Button, EmptyState, Field, LoadingBlock, Sheet, cx } from '../components/ui';

interface PartyForm {
  name: string;
  contactPerson: string;
  phone: string;
  city: string;
  gstin: string;
  notes: string;
}

function emptyParty(): PartyForm {
  return { name: '', contactPerson: '', phone: '', city: '', gstin: '', notes: '' };
}

export function PartiesPage({ kind }: { kind: 'supplier' | 'customer' }) {
  const isSupplier = kind === 'supplier';
  const endpoint = isSupplier ? '/suppliers' : '/customers';
  const listKey = isSupplier ? 'suppliers' : 'customers';
  const singular = isSupplier ? 'supplier' : 'customer';
  const [params, setParams] = useSearchParams();
  const { toast } = useToast();

  const [rows, setRows] = useState<Array<Supplier | Customer> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<PartyForm>(emptyParty);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api<Record<string, Array<Supplier | Customer>>>(endpoint);
      setRows(res[listKey] ?? []);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [endpoint, listKey]);

  useEffect(() => {
    void load();
  }, [load]);

  const openId = params.get('open');
  const selected = useMemo(() => (rows ?? []).find((r) => String(r.id) === openId) ?? null, [rows, openId]);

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

  function startNew() {
    setEditingId(null);
    setForm(emptyParty());
    setFormError(null);
    setFormOpen(true);
  }

  function startEdit(p: Supplier | Customer) {
    setEditingId(p.id);
    setForm({ name: p.name, contactPerson: p.contactPerson, phone: p.phone, city: p.city, gstin: p.gstin, notes: p.notes });
    setFormError(null);
    setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;
    setFormOpen(false);
    setEditingId(null);
    setFormError(null);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (form.name.trim().length < 2) {
      setFormError('Enter a name of at least 2 characters.');
      return;
    }
    const payload: PartyInput = {
      name: form.name.trim(),
      contactPerson: form.contactPerson.trim(),
      phone: form.phone.trim(),
      city: form.city.trim(),
      gstin: form.gstin.trim().toUpperCase(),
      notes: form.notes.trim(),
    };
    setSaving(true);
    try {
      if (editingId) {
        await api(`${endpoint}/${editingId}`, { method: 'PATCH', body: payload });
        toast(`${isSupplier ? 'Supplier' : 'Customer'} updated.`);
      } else {
        const res = await api<Record<string, { id: number; name: string }>>(endpoint, { method: 'POST', body: payload });
        const created = res[singular];
        toast(`${isSupplier ? 'Supplier' : 'Customer'} “${created?.name ?? payload.name}” added.`);
        if (created) openDetail(created.id);
      }
      setFormOpen(false);
      setEditingId(null);
      await load();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (rows ?? []).filter((r) => {
      if (!needle) return true;
      return `${r.name} ${r.contactPerson} ${r.phone} ${r.city} ${r.gstin} ${r.notes}`.toLowerCase().includes(needle);
    });
  }, [rows, q]);

  const set = <K extends keyof PartyForm>(key: K, value: string) => setForm((f) => ({ ...f, [key]: value }));

  return (
    <div className="page-stack">
      <div className="page-head">
        <div>
          <div className="eyebrow">Relationships</div>
          <h1 className="page-title">{isSupplier ? 'Suppliers' : 'Customers'}</h1>
          <p className="page-sub">
            {isSupplier
              ? 'Yarn and mesh suppliers. New names mentioned to Copilot are added here automatically.'
              : 'Buyers of your mesh. New names mentioned to Copilot are added here automatically.'}
          </p>
        </div>
        <div className="page-actions">
          <Button variant="dark" icon={<Plus size={17} />} onClick={startNew}>
            New {singular}
          </Button>
        </div>
      </div>

      <div className="cmdbar">
        <div className="cmdbar__search">
          <Search size={17} aria-hidden="true" />
          <input
            className="cmdbar__input"
            placeholder={`Search ${listKey} by name, contact, city, GSTIN…`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label={`Search ${listKey}`}
          />
          {q ? (
            <button type="button" className="cmdbar__clear" onClick={() => setQ('')} aria-label="Clear search">
              <X size={15} />
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div className="form-alert form-alert--error" role="alert">{error}</div>
      ) : !rows ? (
        <LoadingBlock label={`Loading ${listKey}…`} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={isSupplier ? <Building2 size={22} /> : <Users size={22} />}
          title={rows.length === 0 ? `No ${listKey} yet` : `No ${listKey} match “${q.trim()}”`}
          text={rows.length === 0 ? `Add your first ${singular}, or simply mention a new name to Milan Copilot while recording.` : 'Try a shorter search.'}
          action={<Button variant="dark" icon={<Plus size={17} />} onClick={startNew}>New {singular}</Button>}
        />
      ) : (
        <>
          <div className="list-summary">
            <span><strong>{filtered.length}</strong> {filtered.length === 1 ? singular : listKey}</span>
            <span><strong>{fmtMtr(filtered.reduce((s, r) => s + r.totalMtr, 0))} Mtr</strong> {isSupplier ? 'received' : 'sold'} (posted)</span>
          </div>

          <div className="party-grid">
            {filtered.map((p) => (
              <button key={p.id} type="button" className="party-card" onClick={() => openDetail(p.id)}>
                <div className="party-card__top">
                  <span className={cx('avatar', isSupplier ? 'avatar--blue' : 'avatar--ink')}>{initials(p.name)}</span>
                  <span className="party-card__name">
                    <strong>{p.name}</strong>
                    <small>{p.city || (isSupplier ? 'Supplier' : 'Customer')}{p.gstin ? ` · ${p.gstin}` : ''}</small>
                  </span>
                </div>
                <div className="party-card__stats">
                  <div>
                    <span>{isSupplier ? 'Received' : 'Bought'}</span>
                    <strong>{fmtMtr(p.totalMtr)} Mtr</strong>
                  </div>
                  <div>
                    <span>Value</span>
                    <strong>{p.totalValue > 0 ? fmtMoneyShort(p.totalValue) : '—'}</strong>
                  </div>
                  <div>
                    <span>{isSupplier ? 'Receipts' : 'Dispatches'}</span>
                    <strong>{p.txCount}</strong>
                  </div>
                </div>
                <div className="party-card__foot">
                  <span>{p.contactPerson || p.phone || 'No contact saved'}</span>
                  <span>{p.lastTxnDate ? `Last ${fmtDate(p.lastTxnDate)}` : 'No transactions yet'}</span>
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      {/* Form */}
      <Sheet
        open={formOpen}
        onClose={closeForm}
        size="md"
        eyebrow={isSupplier ? 'Supplier master' : 'Customer master'}
        title={editingId ? `Edit ${singular}` : `New ${singular}`}
        subtitle="Name is the only required field. Details help you find and contact them later."
        footer={
          <>
            <Button variant="ghost" onClick={closeForm} disabled={saving}>Cancel</Button>
            <Button variant="dark" type="submit" form="party-form" loading={saving}>
              {editingId ? 'Save changes' : `Add ${singular}`}
            </Button>
          </>
        }
      >
        <form id="party-form" className="form" onSubmit={save} noValidate>
          <Field label="Business name" htmlFor="p-name">
            <input id="p-name" className="input" placeholder="e.g. Kiran Traders" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={120} autoFocus />
          </Field>
          <div className="form-grid form-grid--2">
            <Field label="Contact person" htmlFor="p-contact" optional>
              <input id="p-contact" className="input" placeholder="e.g. Kiranbhai Patel" value={form.contactPerson} onChange={(e) => set('contactPerson', e.target.value)} maxLength={80} />
            </Field>
            <Field label="Phone" htmlFor="p-phone" optional>
              <input id="p-phone" className="input" type="tel" placeholder="+91 98250 00000" value={form.phone} onChange={(e) => set('phone', e.target.value)} maxLength={24} />
            </Field>
          </div>
          <div className="form-grid form-grid--2">
            <Field label="City" htmlFor="p-city" optional>
              <input id="p-city" className="input" placeholder="e.g. Anand" value={form.city} onChange={(e) => set('city', e.target.value)} maxLength={60} />
            </Field>
            <Field label="GSTIN" htmlFor="p-gstin" optional hint="15-character GST number">
              <input id="p-gstin" className="input input--mono" placeholder="24ABCDE1234F1Z5" value={form.gstin} onChange={(e) => set('gstin', e.target.value.toUpperCase())} maxLength={15} autoCapitalize="characters" />
            </Field>
          </div>
          <Field label="Notes" htmlFor="p-notes" optional>
            <textarea id="p-notes" className="input input--textarea" rows={2} maxLength={500} placeholder="Payment terms, preferred meshes, delivery notes…" value={form.notes} onChange={(e) => set('notes', e.target.value)} />
          </Field>
          {formError ? <div className="form-alert form-alert--error" role="alert">{formError}</div> : null}
        </form>
      </Sheet>

      {/* Detail */}
      {selected ? (
        <Sheet
          open
          onClose={closeDetail}
          size="md"
          eyebrow={isSupplier ? 'Supplier' : 'Customer'}
          title={selected.name}
          subtitle={selected.city || (isSupplier ? 'Supplier' : 'Customer')}
          footer={
            <>
              <Button variant="ghost" onClick={closeDetail}>Close</Button>
              <Link
                to={isSupplier ? `/incoming?new=1` : `/outgoing?new=1`}
                className="btn btn--outline btn--md"
              >
                {isSupplier ? <ArrowDownToLine size={15} aria-hidden="true" /> : <ArrowUpFromLine size={15} aria-hidden="true" />}
                <span>{isSupplier ? 'Record receipt' : 'Record dispatch'}</span>
              </Link>
              <Button variant="dark" onClick={() => startEdit(selected)}>Edit details</Button>
            </>
          }
        >
          <div className="detail">
            <div className="party-detail__head">
              <span className={cx('avatar avatar--lg', isSupplier ? 'avatar--blue' : 'avatar--ink')}>{initials(selected.name)}</span>
              <div>
                <strong>{selected.name}</strong>
                <div className="party-detail__tags">
                  <Badge tone={isSupplier ? 'blue' : 'ink'}>{isSupplier ? 'Supplier' : 'Customer'}</Badge>
                  {selected.city ? <Badge tone="neutral"><MapPin size={11} aria-hidden="true" /> {selected.city}</Badge> : null}
                  {selected.gstin ? <Badge tone="neutral" className="mono">{selected.gstin}</Badge> : null}
                </div>
              </div>
            </div>

            <div className="stat-grid stat-grid--3">
              <div className="stat-box">
                <span>{isSupplier ? 'Total received' : 'Total bought'}</span>
                <strong>{fmtMtr(selected.totalMtr)} Mtr</strong>
              </div>
              <div className="stat-box">
                <span>{isSupplier ? 'Purchase value' : 'Sales value'}</span>
                <strong>{selected.totalValue > 0 ? fmtMoneyShort(selected.totalValue) : '—'}</strong>
              </div>
              <div className="stat-box">
                <span>{isSupplier ? 'Receipts' : 'Dispatches'}</span>
                <strong>{selected.txCount}</strong>
              </div>
            </div>

            <dl className="detail-grid">
              <div>
                <dt>Contact person</dt>
                <dd>{selected.contactPerson || '—'}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{selected.phone ? <><Phone size={14} aria-hidden="true" /> {selected.phone}</> : '—'}</dd>
              </div>
              <div>
                <dt>City</dt>
                <dd>{selected.city || '—'}</dd>
              </div>
              <div>
                <dt>GSTIN</dt>
                <dd className="mono">{selected.gstin || '—'}</dd>
              </div>
              <div>
                <dt>Added</dt>
                <dd>{fmtDate(selected.createdAt)}</dd>
              </div>
              <div>
                <dt>Last transaction</dt>
                <dd>{selected.lastTxnDate ? fmtDate(selected.lastTxnDate) : 'None yet'}</dd>
              </div>
            </dl>

            {selected.notes ? (
              <div className="detail-notes">
                <div className="detail-notes__label"><UserRound size={14} aria-hidden="true" /> Notes</div>
                <p>{selected.notes}</p>
              </div>
            ) : null}
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}
