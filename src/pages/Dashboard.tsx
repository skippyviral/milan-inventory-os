import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  Boxes,
  Clock3,
  IndianRupee,
  Layers,
  Mic,
  PackageX,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { DashboardData } from '../../shared/types';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { fmtMtr, fmtMtrUnit, fmtMoney, fmtMoneyShort, greeting, timeAgo } from '../lib/format';
import { Badge, Button, EmptyState, LoadingBlock, cx } from '../components/ui';

const MATERIAL_COLORS = ['#2b55ff', '#111319', '#ff7a45', '#7f9cff', '#8a8d95', '#c5b44a', '#5b5f69', '#d7cfbd'];

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const res = await api<DashboardData>('/dashboard');
      setData(res);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (error && !data) {
    return (
      <div className="page-stack">
        <EmptyState
          icon={<AlertTriangle size={22} />}
          title="Dashboard didn’t load"
          text={error}
          action={<Button onClick={() => load()} icon={<RefreshCw size={16} />}>Try again</Button>}
        />
      </div>
    );
  }

  if (!data) return <LoadingBlock label="Loading today’s workspace…" />;

  const k = data.kpis;
  const firstName = user?.name.split(' ')[0] ?? 'there';
  const maxMaterial = Math.max(...data.materialSummary.map((m) => m.qtyMtr), 1);
  const maxCustomer = Math.max(...data.topCustomers.map((c) => c.totalMtr), 1);
  const subShare = k.monthOutgoingMtr > 0 ? Math.round((k.monthSubstitutionMtr / k.monthOutgoingMtr) * 100) : 0;

  return (
    <div className="page-stack">
      {/* Command bar */}
      <div className="page-head">
        <div>
          <div className="eyebrow">{greeting()}, {firstName}</div>
          <h1 className="page-title">
            Here’s your <em>godown</em> at a glance.
          </h1>
          <p className="page-sub">
            {k.specCount} mesh specifications tracked · {k.lowStockCount} low · {k.outOfStockCount} out of stock
          </p>
        </div>
        <div className="page-actions">
          <Button variant="outline" onClick={() => load(true)} loading={refreshing} icon={<RefreshCw size={16} />}>
            Refresh
          </Button>
          <Link to="/assistant?voice=1" className="btn btn--dark btn--md">
            <Mic size={16} aria-hidden="true" />
            <span>Record by voice</span>
          </Link>
        </div>
      </div>

      {/* Hero KPI + side stats */}
      <section className="dash-hero" aria-label="Key numbers">
        <div className="kpi-hero">
          <div className="kpi-hero__top">
            <span className="kpi-hero__label">Stock on hand</span>
            <Badge tone="lime">Live</Badge>
          </div>
          <div className="kpi-hero__value">
            {fmtMtr(k.onHandMtr)} <span>Mtr</span>
          </div>
          <div className="kpi-hero__meta">
            <span>
              <IndianRupee size={14} aria-hidden="true" /> {fmtMoney(k.stockValue)} stock value
            </span>
            <span>
              <Layers size={14} aria-hidden="true" /> {k.specCount} specs across {data.materialSummary.length} materials
            </span>
          </div>
          <div className="kpi-hero__mesh" aria-hidden="true" />
        </div>

        <div className="kpi-grid">
          <div className="kpi-card kpi-card--in">
            <div className="kpi-card__head">
              <span className="kpi-card__icon"><ArrowDownToLine size={17} /></span>
              <span>Today’s incoming</span>
            </div>
            <div className="kpi-card__value">{fmtMtr(k.todayIncomingMtr)} <small>Mtr</small></div>
            <div className="kpi-card__foot">
              {k.todayIncomingCount} {k.todayIncomingCount === 1 ? 'receipt' : 'receipts'} today
              <Link to="/incoming?new=1" className="kpi-card__link">Add <ArrowRight size={13} /></Link>
            </div>
          </div>

          <div className="kpi-card kpi-card--out">
            <div className="kpi-card__head">
              <span className="kpi-card__icon"><ArrowUpFromLine size={17} /></span>
              <span>Today’s outgoing</span>
            </div>
            <div className="kpi-card__value">{fmtMtr(k.todayOutgoingMtr)} <small>Mtr</small></div>
            <div className="kpi-card__foot">
              {k.todayOutgoingCount} {k.todayOutgoingCount === 1 ? 'dispatch' : 'dispatches'} today
              <Link to="/outgoing?new=1" className="kpi-card__link">Sell <ArrowRight size={13} /></Link>
            </div>
          </div>

          <div className={cx('kpi-card', k.lowStockCount + k.outOfStockCount > 0 ? 'kpi-card--warn' : '')}>
            <div className="kpi-card__head">
              <span className="kpi-card__icon"><AlertTriangle size={17} /></span>
              <span>Needs attention</span>
            </div>
            <div className="kpi-card__value">{k.lowStockCount + k.outOfStockCount} <small>specs</small></div>
            <div className="kpi-card__foot">
              {k.outOfStockCount} out · {k.lowStockCount} low
              <Link to="/stock?status=attention" className="kpi-card__link">View <ArrowRight size={13} /></Link>
            </div>
          </div>

          <div className="kpi-card kpi-card--sub">
            <div className="kpi-card__head">
              <span className="kpi-card__icon"><TrendingUp size={17} /></span>
              <span>Substitutions this month</span>
            </div>
            <div className="kpi-card__value">{fmtMtr(k.monthSubstitutionMtr)} <small>Mtr</small></div>
            <div className="kpi-card__foot">
              {k.monthSubstitutionCount} {k.monthSubstitutionCount === 1 ? 'sale' : 'sales'} · {subShare}% of month’s dispatches
            </div>
          </div>
        </div>
      </section>

      <div className="dash-grid">
        {/* Left column */}
        <div className="dash-col">
          <section className="panel">
            <div className="panel__head">
              <div>
                <h2 className="panel__title">Needs attention</h2>
                <p className="panel__sub">Specs that are out of stock or below their reorder level.</p>
              </div>
              <Link to="/stock?status=attention" className="text-link">All stock <ArrowRight size={14} /></Link>
            </div>
            {data.attention.length === 0 ? (
              <EmptyState
                icon={<Boxes size={22} />}
                title="Every mesh is above its reorder level"
                text="Nothing needs restocking right now."
              />
            ) : (
              <div className="attention-list">
                {data.attention.map((s) => (
                  <Link key={`${s.material}-${s.mesh}`} to={`/stock?spec=${encodeURIComponent(`${s.material}:${s.mesh}`)}`} className="attention-item">
                    <span className={cx('attention-item__icon', s.status === 'out' && 'is-out')}>
                      {s.status === 'out' ? <PackageX size={18} /> : <AlertTriangle size={18} />}
                    </span>
                    <span className="attention-item__text">
                      <span className="attention-item__name">
                        {s.material} · {s.mesh} mesh
                      </span>
                      <span className="attention-item__meta">
                        {s.status === 'out'
                          ? `Out of stock · reorder at ${fmtMtrUnit(s.reorderLevelMtr)}`
                          : `${fmtMtrUnit(s.onHandMtr)} left · reorder at ${fmtMtrUnit(s.reorderLevelMtr)}`}
                      </span>
                    </span>
                    <span className="attention-item__bar" aria-hidden="true">
                      <span
                        style={{ width: `${s.reorderLevelMtr > 0 ? Math.min(100, Math.round((s.onHandMtr / s.reorderLevelMtr) * 100)) : 0}%` }}
                      />
                    </span>
                    <Badge tone={s.status === 'out' ? 'red' : 'orange'}>{s.status === 'out' ? 'Out' : 'Low'}</Badge>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="panel">
            <div className="panel__head">
              <div>
                <h2 className="panel__title">Recent activity</h2>
                <p className="panel__sub">Latest posted receipts and dispatches.</p>
              </div>
              <Link to="/assistant" className="text-link">Ask Copilot <Sparkles size={14} /></Link>
            </div>
            {data.recentActivity.length === 0 ? (
              <EmptyState icon={<Clock3 size={22} />} title="No activity yet" text="Record your first receipt or dispatch to see it here." />
            ) : (
              <div className="activity-list">
                {data.recentActivity.map((a) => (
                  <Link
                    key={a.id}
                    to={a.type === 'incoming' ? `/incoming?open=${a.id.slice(2)}` : `/outgoing?open=${a.id.slice(2)}`}
                    className="activity-item"
                  >
                    <span className={cx('activity-item__icon', a.type === 'incoming' ? 'is-in' : 'is-out')}>
                      {a.type === 'incoming' ? <ArrowDownToLine size={17} /> : <ArrowUpFromLine size={17} />}
                    </span>
                    <span className="activity-item__main">
                      <span className="activity-item__line">
                        <strong>{a.partyName}</strong>
                        <span className="activity-item__ref">{a.refNo}</span>
                      </span>
                      <span className="activity-item__sub">
                        {a.type === 'incoming'
                          ? `Received ${a.material} ${a.sourceMesh} mesh`
                          : a.isSubstitution
                            ? `Sold as ${a.soldAsMesh} mesh · deducted from ${a.sourceMesh} mesh`
                            : `Sold ${a.material} ${a.soldAsMesh} mesh`}
                        {a.source !== 'manual' ? ' · via Copilot' : ''}
                      </span>
                    </span>
                    <span className="activity-item__right">
                      <strong className={a.type === 'incoming' ? 'num num--in' : 'num num--out'}>
                        {a.type === 'incoming' ? '+' : '−'}
                        {fmtMtr(a.qtyMtr)} Mtr
                      </strong>
                      <span>{timeAgo(a.at)}</span>
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right column */}
        <div className="dash-col">
          <section className="panel">
            <div className="panel__head">
              <div>
                <h2 className="panel__title">Stock by material</h2>
                <p className="panel__sub">Share of Mtr on hand.</p>
              </div>
            </div>
            <div className="mat-list">
              {data.materialSummary.map((m, i) => (
                <div key={m.material} className="mat-row">
                  <div className="mat-row__top">
                    <span className="mat-row__name">
                      <span className="mat-row__dot" style={{ background: MATERIAL_COLORS[i % MATERIAL_COLORS.length] }} />
                      {m.material}
                    </span>
                    <span className="mat-row__value">{fmtMtrUnit(m.qtyMtr)}</span>
                  </div>
                  <div className="mat-row__bar">
                    <span
                      style={{
                        width: `${Math.max(3, Math.round((m.qtyMtr / maxMaterial) * 100))}%`,
                        background: MATERIAL_COLORS[i % MATERIAL_COLORS.length],
                      }}
                    />
                  </div>
                  <div className="mat-row__foot">
                    <span>{fmtMoneyShort(m.value)} · {m.specs} {m.specs === 1 ? 'spec' : 'specs'}</span>
                    <span>{Math.round(m.share * 100)}%</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="panel">
            <div className="panel__head">
              <div>
                <h2 className="panel__title">Top customers</h2>
                <p className="panel__sub">By quantity dispatched (posted).</p>
              </div>
              <Link to="/customers" className="text-link">All <ArrowRight size={14} /></Link>
            </div>
            {data.topCustomers.length === 0 ? (
              <EmptyState title="No customers yet" text="Dispatch an order to see your best buyers." />
            ) : (
              <ol className="top-list">
                {data.topCustomers.map((c, i) => (
                  <li key={c.id} className="top-row">
                    <span className="top-row__rank">{i + 1}</span>
                    <span className="top-row__main">
                      <span className="top-row__name">{c.name}</span>
                      <span className="top-row__bar">
                        <span style={{ width: `${Math.max(6, Math.round((c.totalMtr / maxCustomer) * 100))}%` }} />
                      </span>
                      <span className="top-row__meta">{c.txCount} {c.txCount === 1 ? 'order' : 'orders'} · {fmtMoneyShort(c.totalValue)}</span>
                    </span>
                    <span className="top-row__value">{fmtMtrUnit(c.totalMtr)}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="copilot-card">
            <div className="copilot-card__glow" aria-hidden="true" />
            <div className="eyebrow eyebrow--lime"><Sparkles size={13} aria-hidden="true" /> Milan Copilot</div>
            <h3>Just say what happened.</h3>
            <p>“Sold 200 Mtr Nylon 150 mesh as 180 mesh to Kiran Traders at ₹310.” Copilot prepares the entry, shows which mesh stock leaves, and waits for your confirmation.</p>
            <Link to="/assistant?voice=1" className="btn btn--lime btn--md">
              <Mic size={16} aria-hidden="true" />
              <span>Talk to Copilot</span>
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
