import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ArrowDownToLine, ArrowUpFromLine, Boxes, Building2, CornerDownLeft, Loader2, Search, Users, X } from 'lucide-react';
import type { SearchResult } from '../../shared/types';
import { api } from '../lib/api';

const TYPE_META: Record<SearchResult['type'], { label: string; icon: typeof Boxes }> = {
  stock: { label: 'Stock', icon: Boxes },
  receipt: { label: 'Incoming receipts', icon: ArrowDownToLine },
  dispatch: { label: 'Outgoing dispatches', icon: ArrowUpFromLine },
  supplier: { label: 'Suppliers', icon: Building2 },
  customer: { label: 'Customers', icon: Users },
};

const TYPE_ORDER: Array<SearchResult['type']> = ['stock', 'receipt', 'dispatch', 'supplier', 'customer'];

export function SearchPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setQ('');
    setResults([]);
    setActive(0);
    setLoading(false);
    const t = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const query = q.trim();
    if (!query) {
      setResults([]);
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    const t = window.setTimeout(async () => {
      try {
        const res = await api<{ results: SearchResult[] }>(`/search?q=${encodeURIComponent(query)}`, { signal: ctrl.signal });
        setResults(res.results);
        setActive(0);
        setLoading(false);
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          setResults([]);
          setLoading(false);
        }
      }
    }, 170);
    return () => {
      window.clearTimeout(t);
      ctrl.abort();
    };
  }, [q, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (results.length) setActive((a) => (a + 1) % results.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (results.length) setActive((a) => (a - 1 + results.length) % results.length);
      } else if (e.key === 'Enter') {
        const item = results[active];
        if (item) {
          e.preventDefault();
          go(item.href);
        }
      }
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, results, active, onClose]);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const grouped = useMemo(() => {
    const map = new Map<SearchResult['type'], Array<{ item: SearchResult; idx: number }>>();
    results.forEach((item, idx) => {
      const arr = map.get(item.type) ?? [];
      arr.push({ item, idx });
      map.set(item.type, arr);
    });
    return TYPE_ORDER.filter((t) => map.has(t)).map((t) => ({ type: t, items: map.get(t)! }));
  }, [results]);

  function go(href: string) {
    onClose();
    navigate(href);
  }

  if (!open) return null;

  return createPortal(
    <div className="palette-root" role="presentation">
      <div className="palette-overlay" onClick={onClose} aria-hidden="true" />
      <div className="palette" role="dialog" aria-modal="true" aria-label="Search Milan Textile">
        <div className="palette__search">
          <Search size={19} className="palette__search-icon" aria-hidden="true" />
          <input
            ref={inputRef}
            className="palette__input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search stock, GRN / DSP number, invoice, supplier or customer…"
            aria-label="Search"
            autoComplete="off"
            spellCheck={false}
          />
          {loading ? <Loader2 size={17} className="spin palette__spinner" aria-hidden="true" /> : null}
          <button type="button" className="icon-btn icon-btn--sm" onClick={onClose} aria-label="Close search">
            <X size={17} />
          </button>
        </div>

        <div className="palette__body" ref={listRef}>
          {!q.trim() ? (
            <div className="palette__hint">
              <div className="palette__hint-title">Search everything</div>
              <p>
                Try <button type="button" className="chip" onClick={() => setQ('Nylon 150')}>Nylon 150</button>{' '}
                <button type="button" className="chip" onClick={() => setQ('DSP-')}>DSP-</button>{' '}
                <button type="button" className="chip" onClick={() => setQ('Kiran')}>Kiran</button>{' '}
                <button type="button" className="chip" onClick={() => setQ('SRP-')}>SRP-</button>
              </p>
              <p className="palette__hint-small">Stock specifications, receipts, dispatches, suppliers and customers.</p>
            </div>
          ) : results.length === 0 && !loading ? (
            <div className="palette__empty">
              No matches for “{q.trim()}”. Try a mesh size, a party name, or a document number.
            </div>
          ) : (
            grouped.map((group) => {
              const meta = TYPE_META[group.type];
              const Icon = meta.icon;
              return (
                <div key={group.type} className="palette__group">
                  <div className="palette__group-label">{meta.label}</div>
                  {group.items.map(({ item, idx }) => (
                    <button
                      key={`${item.type}-${item.id}`}
                      type="button"
                      data-idx={idx}
                      className={`palette__item${idx === active ? ' is-active' : ''}`}
                      onMouseEnter={() => setActive(idx)}
                      onClick={() => go(item.href)}
                    >
                      <span className="palette__item-icon" aria-hidden="true">
                        <Icon size={17} />
                      </span>
                      <span className="palette__item-text">
                        <span className="palette__item-title">{item.title}</span>
                        <span className="palette__item-sub">{item.subtitle}</span>
                      </span>
                      {idx === active ? (
                        <span className="palette__enter" aria-hidden="true">
                          <CornerDownLeft size={14} />
                        </span>
                      ) : null}
                    </button>
                  ))}
                </div>
              );
            })
          )}
        </div>

        <div className="palette__foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
          <span><kbd>Enter</kbd> open</span>
          <span><kbd>Esc</kbd> close</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
