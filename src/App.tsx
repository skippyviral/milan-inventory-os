import { useEffect, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from './lib/auth';
import { Shell } from './components/Shell';
import { LogoMark } from './components/ui';
import { LoginPage } from './pages/Login';
import { DashboardPage } from './pages/Dashboard';
import { StockPage } from './pages/Stock';
import { IncomingPage } from './pages/Incoming';
import { OutgoingPage } from './pages/Outgoing';
import { PartiesPage } from './pages/Parties';
import { AssistantPage } from './pages/Assistant';
import { AuditPage } from './pages/Audit';
import { SettingsPage } from './pages/Settings';
import { Link } from 'react-router-dom';

function Splash() {
  return (
    <div className="splash" role="status" aria-label="Loading Milan Textile">
      <LogoMark size={46} />
      <span>Milan Textile</span>
    </div>
  );
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Splash />;
  if (!user) return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  return <>{children}</>;
}

function AdminOnly({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user?.role !== 'admin') {
    return (
      <div className="page-stack">
        <div className="forbidden">
          <span className="forbidden__icon"><ShieldAlert size={26} /></span>
          <h1>Administrators only</h1>
          <p>The audit trail is restricted to administrator accounts. Ask Milan Admin if you need access.</p>
          <Link to="/" className="btn btn--dark btn--md">Back to dashboard</Link>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          element={
            <RequireAuth>
              <Shell />
            </RequireAuth>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="/stock" element={<StockPage />} />
          <Route path="/incoming" element={<IncomingPage />} />
          <Route path="/outgoing" element={<OutgoingPage />} />
          <Route path="/suppliers" element={<PartiesPage kind="supplier" />} />
          <Route path="/customers" element={<PartiesPage kind="customer" />} />
          <Route path="/assistant" element={<AssistantPage />} />
          <Route
            path="/audit"
            element={
              <AdminOnly>
                <AuditPage />
              </AdminOnly>
            }
          />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </>
  );
}
