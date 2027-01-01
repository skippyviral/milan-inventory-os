import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  Building2,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { initials, roleLabel, todayLong } from '../lib/format';
import { BrandLockup, LogoMark, cx } from './ui';
import { SearchPalette } from './SearchPalette';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Boxes;
  end?: boolean;
  adminOnly?: boolean;
  accent?: boolean;
}

const NAV_SECTIONS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: 'Workspace',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/stock', label: 'Stock on hand', icon: Boxes },
      { to: '/incoming', label: 'Incoming', icon: ArrowDownToLine },
      { to: '/outgoing', label: 'Outgoing', icon: ArrowUpFromLine },
    ],
  },
  {
    label: 'Relationships',
    items: [
      { to: '/suppliers', label: 'Suppliers', icon: Building2 },
      { to: '/customers', label: 'Customers', icon: Users },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { to: '/assistant', label: 'Milan Copilot', icon: Sparkles, accent: true },
      { to: '/audit', label: 'Audit trail', icon: ShieldCheck, adminOnly: true },
    ],
  },
];

const PAGE_TITLES: Array<{ match: RegExp; section: string; title: string }> = [
  { match: /^\/$/, section: 'Workspace', title: 'Dashboard' },
  { match: /^\/stock/, section: 'Workspace', title: 'Stock on hand' },
  { match: /^\/incoming/, section: 'Workspace', title: 'Incoming' },
  { match: /^\/outgoing/, section: 'Workspace', title: 'Outgoing' },
  { match: /^\/suppliers/, section: 'Relationships', title: 'Suppliers' },
  { match: /^\/customers/, section: 'Relationships', title: 'Customers' },
  { match: /^\/assistant/, section: 'Intelligence', title: 'Milan Copilot' },
  { match: /^\/audit/, section: 'Intelligence', title: 'Audit trail' },
  { match: /^\/settings/, section: 'Account', title: 'Settings' },
];

export function Shell() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const isAdmin = user?.role === 'admin';
  const pageMeta = useMemo(
    () => PAGE_TITLES.find((p) => p.match.test(location.pathname)) ?? { section: 'Workspace', title: 'Milan Textile' },
    [location.pathname],
  );

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  const handleLogout = useCallback(async () => {
    await logout();
    navigate('/login', { replace: true });
  }, [logout, navigate]);

  if (!user) return null;

  const sections = NAV_SECTIONS.map((s) => ({
    ...s,
    items: s.items.filter((i) => !i.adminOnly || isAdmin),
  })).filter((s) => s.items.length);

  const sidebarContent = (variant: 'desktop' | 'drawer') => (
    <>
      <div className="sidebar__brand">
        <Link to="/" className="sidebar__brand-link" aria-label="Milan Textile home">
          {variant === 'desktop' ? (
            <BrandLockup />
          ) : (
            <span className="brand">
              <LogoMark size={34} />
              <span className="brand__text">
                <span className="brand__name">Milan Textile</span>
                <span className="brand__sub">Inventory OS · GIDC Anand</span>
              </span>
            </span>
          )}
        </Link>
      </div>

      <nav className="sidebar__nav" aria-label="Primary">
        {sections.map((section) => (
          <div key={section.label} className="sidebar__section">
            <div className="sidebar__label">{section.label}</div>
            {section.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => cx('side-link', isActive && 'is-active', item.accent && 'side-link--accent')}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span className="side-link__text">{item.label}</span>
                  {item.accent ? <span className="side-link__tag">Voice</span> : null}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="sidebar__foot">
        <div className="sidebar__note">
          <span className="sidebar__note-dot" aria-hidden="true" />
          <div>
            <div className="sidebar__note-title">Stock guardrail is on</div>
            <div className="sidebar__note-text">Sales always deduct the source mesh.</div>
          </div>
        </div>
        <div className="sidebar__user">
          <span className="avatar avatar--lime" aria-hidden="true">
            {initials(user.name)}
          </span>
          <span className="sidebar__user-text">
            <span className="sidebar__user-name">{user.name}</span>
            <span className="sidebar__user-role">{roleLabel(user.role)}</span>
          </span>
          <button type="button" className="sidebar__icon-btn" onClick={handleLogout} aria-label="Sign out" title="Sign out">
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <aside className="sidebar" aria-label="Sidebar">
        {sidebarContent('desktop')}
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar__left">
            <button
              type="button"
              className="icon-btn topbar__menu"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <Link to="/" className="topbar__mobile-brand" aria-label="Milan Textile home">
              <LogoMark size={30} />
            </Link>
            <div className="topbar__crumbs">
              <span className="topbar__section">{pageMeta.section}</span>
              <span className="topbar__slash">/</span>
              <span className="topbar__page">{pageMeta.title}</span>
            </div>
            <span className="topbar__date">{todayLong()}</span>
          </div>

          <div className="topbar__right">
            <button type="button" className="search-trigger" onClick={() => setSearchOpen(true)} aria-label="Search (Ctrl+K)">
              <Search size={17} aria-hidden="true" />
              <span className="search-trigger__text">Search stock, GRN, parties…</span>
              <kbd className="search-trigger__kbd">Ctrl K</kbd>
            </button>
            <button type="button" className="icon-btn topbar__search-mobile" onClick={() => setSearchOpen(true)} aria-label="Search">
              <Search size={19} />
            </button>
            <Link to="/assistant" className="topbar__copilot">
              <Sparkles size={16} aria-hidden="true" />
              <span>Ask Copilot</span>
            </Link>
            <Link to="/settings" className="avatar avatar--ink topbar__avatar" aria-label="Account settings" title={`${user.name} · ${roleLabel(user.role)}`}>
              {initials(user.name)}
            </Link>
          </div>
        </header>

        <main id="main" className="page" tabIndex={-1}>
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav className="mobile-nav" aria-label="Mobile navigation">
        <NavLink to="/" end className={({ isActive }) => cx('mobile-nav__item', isActive && 'is-active')}>
          <LayoutDashboard size={20} aria-hidden="true" />
          <span>Home</span>
        </NavLink>
        <NavLink to="/stock" className={({ isActive }) => cx('mobile-nav__item', isActive && 'is-active')}>
          <Boxes size={20} aria-hidden="true" />
          <span>Stock</span>
        </NavLink>
        <Link to="/assistant?voice=1" className="mobile-nav__fab" aria-label="Record by voice with Milan Copilot">
          <Mic size={24} aria-hidden="true" />
        </Link>
        <NavLink to="/assistant" end className={({ isActive }) => cx('mobile-nav__item', isActive && 'is-active')}>
          <Sparkles size={20} aria-hidden="true" />
          <span>Copilot</span>
        </NavLink>
        <button type="button" className="mobile-nav__item" onClick={() => setDrawerOpen(true)} aria-label="More options">
          <Menu size={20} aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile drawer */}
      {drawerOpen ? (
        <div className="drawer-root">
          <div className="drawer-overlay" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
          <aside className="drawer" role="dialog" aria-modal="true" aria-label="Navigation menu">
            <button type="button" className="icon-btn drawer__close" onClick={() => setDrawerOpen(false)} aria-label="Close menu">
              <X size={20} />
            </button>
            <div className="drawer__inner sidebar">{sidebarContent('drawer')}</div>
            <div className="drawer__extra">
              <NavLink to="/settings" className={({ isActive }) => cx('drawer__link', isActive && 'is-active')}>
                <Settings size={18} aria-hidden="true" /> Settings &amp; team
              </NavLink>
              <button type="button" className="drawer__link" onClick={handleLogout}>
                <LogOut size={18} aria-hidden="true" /> Sign out
              </button>
            </div>
          </aside>
        </div>
      ) : null}

      <SearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
