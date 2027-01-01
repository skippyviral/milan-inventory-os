import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  ChevronDown,
  FileClock,
  Filter,
  KeyRound,
  Search,
  ShieldCheck,
  Sparkles,
  UserCog,
  X,
} from 'lucide-react';
import type { AuditEvent } from '../../shared/types';
import { api, errorMessage } from '../lib/api';
import { fmtDateTime } from '../lib/format';
import { Badge, Button, EmptyState, LoadingBlock, Segmented, Sheet, cx } from '../components/ui';

const CATEGORIES: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'All events' },
  { value: 'auth', label: 'Sign-ins' },
  { value: 'incoming', label: 'Incoming' },
  { value: 'outgoing', label: 'Outgoing' },
  { value: 'inventory', label: 'Stock changes' },
  { value: 'assistant', label: 'Copilot' },
  { value: 'master', label: 'Parties' },
  { value: 'account', label: 'Accounts' },
];

const CATEGORY_TONE: Record<string, 'neutral' | 'blue' | 'lime' | 'orange' | 'red' | 'ink' | 'muted'> = {
  auth: 'muted',
  incoming: 'blue',
  outgoing: 'orange',
  inventory: 'lime',
  assistant: 'ink',
  master: 'neutral',
  account: 'muted',
};

function categoryLabel(c: string): string {
  return CATEGORIES.find((x) => x.value === c)?.label ?? c;
}

function actionIcon(action: string) {
  if (action.startsWith('auth.login_failed') || action.startsWith('auth.login_blocked')) return <KeyRound size={16} />;
  if (action.startsWith('auth.')) return <KeyRound size={16} />;
  if (action.startsWith('assistant.')) return <Sparkles size={16} />;
  if (action.startsWith('account.')) return <UserCog size={16} />;
  if (action.startsWith('incoming.') || action.startsWith('outgoing.')) return <FileClock size={16} />;
  return <Activity size={16} />;
}

const PAGE_SIZE = 40;

export function AuditPage() {
  const [events, setEvents] = useState<AuditEvent[] | null>(null);
  const [total, setTotal] = useState(0);
  const [category, setCategory] = useState('all');
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AuditEvent | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQ(q.trim()), 250);
    return () => window.clearTimeout(t);
  }, [q]);

  const load = useCallback(
    async (offset: number, append: boolean) => {
      if (append) setLoadingMore(true);
      try {
        const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
        if (category !== 'all') params.set('category', category);
        if (debouncedQ) params.set('q', debouncedQ);
        const res = await api<{ events: AuditEvent[]; total: number }>(`/audit?${params.toString()}`);
        setEvents((prev) => (append && prev ? [...prev, ...res.events] : res.events));
        setTotal(res.total);
        setError(null);
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoadingMore(false);
      }
    },
    [category, debouncedQ],
  );

  useEffect(() => {
    setEvents(null);
    void load(0, false);
  }, [load]);

  const hasFilters = category !== 'all' || q.trim() !== '';

  return (
    <div className="page-stack">
      <div className="page-head">
        <div>
          <div className="eyebrow">Intelligence</div>
          <h1 className="page-title">Audit <em>trail</em></h1>
          <p className="page-sub">
            Append-only record of every sign-in, entry, correction, void and Copilot action. Administrators only.
          </p>
        </div>
        <div className="page-actions">
          <Badge tone="ink"><ShieldCheck size={13} aria-hidden="true" /> Append-only</Badge>
        </div>
      </div>

      <div className="cmdbar">
        <div className="cmdbar__search">
          <Search size={17} aria-hidden="true" />
          <input
            className="cmdbar__input"
            placeholder="Search summary, document no., person, action…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search audit trail"
          />
          {q ? (
            <button type="button" className="cmdbar__clear" onClick={() => setQ('')} aria-label="Clear search">
              <X size={15} />
            </button>
          ) : null}
        </div>
        <div className="cmdbar__scroll">
          <Segmented<string> ariaLabel="Filter by category" value={category} onChange={setCategory} options={CATEGORIES.map((c) => ({ value: c.value, label: c.label }))} />
        </div>
      </div>

      {error ? (
        <div className="form-alert form-alert--error" role="alert">{error}</div>
      ) : !events ? (
        <LoadingBlock label="Loading audit trail…" />
      ) : events.length === 0 ? (
        <EmptyState
          icon={hasFilters ? <Filter size={22} /> : <ShieldCheck size={22} />}
          title="No audit events found"
          text={hasFilters ? 'Try a different category or search term.' : 'Actions will appear here as people use the workspace.'}
          action={hasFilters ? <Button variant="outline" onClick={() => { setCategory('all'); setQ(''); }}>Clear filters</Button> : undefined}
        />
      ) : (
        <>
          <div className="list-summary">
            <span>Showing <strong>{events.length}</strong> of <strong>{total}</strong> events</span>
            <span>Newest first</span>
          </div>

          <div className="audit-list">
            {events.map((e) => {
              const failed = e.action.includes('failed') || e.action.includes('blocked');
              return (
                <button key={e.id} type="button" className={cx('audit-row', failed && 'audit-row--failed')} onClick={() => setSelected(e)}>
                  <span className={cx('audit-row__icon', `audit-row__icon--${e.category}`)} aria-hidden="true">
                    {actionIcon(e.action)}
                  </span>
                  <span className="audit-row__main">
                    <span className="audit-row__summary">{e.summary}</span>
                    <span className="audit-row__meta">
                      <span className="audit-row__actor">{e.actorName}</span>
                      {e.actorRole ? <span className="audit-row__role">{e.actorRole}</span> : null}
                      <span className="audit-row__action mono">{e.action}</span>
                      {e.source !== 'manual' && e.source !== 'web' ? <span className="audit-row__source">{e.source}</span> : null}
                    </span>
                  </span>
                  <span className="audit-row__right">
                    <Badge tone={failed ? 'red' : CATEGORY_TONE[e.category] ?? 'neutral'}>{categoryLabel(e.category)}</Badge>
                    <span className="audit-row__time">{fmtDateTime(e.createdAt)}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {events.length < total ? (
            <div className="load-more">
              <Button variant="outline" onClick={() => void load(events.length, true)} loading={loadingMore} icon={<ChevronDown size={16} />}>
                Load {Math.min(PAGE_SIZE, total - events.length)} more
              </Button>
            </div>
          ) : null}
        </>
      )}

      {selected ? <AuditDetail event={selected} onClose={() => setSelected(null)} /> : null}
    </div>
  );
}

function AuditDetail({ event, onClose }: { event: AuditEvent; onClose: () => void }) {
  const docHref =
    event.entityType === 'receipt' && event.entityId
      ? `/incoming?open=${event.entityId}`
      : event.entityType === 'dispatch' && event.entityId
        ? `/outgoing?open=${event.entityId}`
        : null;
  const before = event.before !== null && event.before !== undefined ? JSON.stringify(event.before, null, 2) : null;
  const after = event.after !== null && event.after !== undefined ? JSON.stringify(event.after, null, 2) : null;

  return (
    <Sheet
      open
      onClose={onClose}
      size="lg"
      eyebrow={`Audit event #${event.id}`}
      title={event.summary}
      subtitle={fmtDateTime(event.createdAt)}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Close</Button>
          {docHref ? (
            <Link to={docHref} className="btn btn--dark btn--md" onClick={onClose}>
              <span>Open {event.entityLabel || 'record'}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          ) : null}
        </>
      }
    >
      <div className="detail">
        <div className="audit-detail__tags">
          <Badge tone={CATEGORY_TONE[event.category] ?? 'neutral'}>{categoryLabel(event.category)}</Badge>
          <Badge tone="ink" className="mono">{event.action}</Badge>
          <Badge tone="neutral">{event.source}</Badge>
        </div>

        {event.reason ? (
          <div className="callout callout--orange">
            <FileClock size={18} aria-hidden="true" />
            <div>
              <strong>Reason recorded</strong>
              <p>{event.reason}</p>
            </div>
          </div>
        ) : null}

        <dl className="detail-grid">
          <div>
            <dt>Performed by</dt>
            <dd>{event.actorName}{event.actorRole ? ` · ${event.actorRole}` : ''}</dd>
          </div>
          <div>
            <dt>When</dt>
            <dd>{fmtDateTime(event.createdAt)}</dd>
          </div>
          <div>
            <dt>Entity</dt>
            <dd>{event.entityType || '—'}{event.entityLabel ? ` · ${event.entityLabel}` : ''}</dd>
          </div>
          <div>
            <dt>Source</dt>
            <dd>{event.source}</dd>
          </div>
          <div>
            <dt>IP address</dt>
            <dd className="mono">{event.ip || '—'}</dd>
          </div>
          <div>
            <dt>Device / browser</dt>
            <dd className="audit-detail__ua">{event.userAgent || '—'}</dd>
          </div>
        </dl>

        {before || after ? (
          <div className="audit-diff">
            <div className="section-head">
              <h3>Before &amp; after snapshot</h3>
            </div>
            <div className="audit-diff__grid">
              <div>
                <div className="audit-diff__label">Before</div>
                <pre className="audit-diff__pre">{before ?? '— (no previous record)'}</pre>
              </div>
              <div>
                <div className="audit-diff__label audit-diff__label--after">After</div>
                <pre className="audit-diff__pre">{after ?? '— (no record)'}</pre>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </Sheet>
  );
}
