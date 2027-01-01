import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Mic, ShieldCheck, Sparkles, TrendingDown } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { errorMessage } from '../lib/api';
import { Button, Field, LogoMark } from '../components/ui';

const DEMO = [
  { label: 'Administrator', name: 'Milan Admin', email: 'admin@milan.in', password: 'Milan@2027' },
  { label: 'Operator', name: 'Priya Patel', email: 'staff@milan.in', password: 'Staff@2027' },
];

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const from = (location.state as { from?: string } | null)?.from || '/';

  if (user) return <Navigate to={from} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    try {
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function useDemo(d: (typeof DEMO)[number]) {
    setEmail(d.email);
    setPassword(d.password);
    setError(null);
  }

  return (
    <div className="login">
      <aside className="login__brand">
        <div className="login__brand-top">
          <span className="brand">
            <LogoMark size={40} />
            <span className="brand__text">
              <span className="brand__name">Milan Textile</span>
              <span className="brand__sub">Inventory OS · GIDC Anand</span>
            </span>
          </span>
          <span className="login__badge">
            <span className="login__badge-dot" aria-hidden="true" /> Live stock guardrail
          </span>
        </div>

        <div className="login__pitch">
          <div className="eyebrow eyebrow--lime">Made for mesh traders</div>
          <h1 className="login__headline">
            Speak it.
            <br />
            Confirm it.
            <br />
            <em>Stock stays right.</em>
          </h1>
          <p className="login__lede">
            Record incoming and outgoing mesh by voice or chat in seconds. When you sell 150 mesh as 180, Milan
            Copilot deducts <strong>150 mesh</strong> — never the mesh on the invoice.
          </p>
        </div>

        <ul className="login__points">
          <li>
            <span className="login__point-icon"><Mic size={17} /></span>
            <div>
              <strong>Record hands-free</strong>
              <span>“Received 300 Mtr Nylon 150 mesh from Shree Ram Polymers at ₹205.”</span>
            </div>
          </li>
          <li>
            <span className="login__point-icon"><TrendingDown size={17} /></span>
            <div>
              <strong>Source-mesh deduction</strong>
              <span>Sold-as mesh is kept for the invoice; stock always leaves the actual mesh.</span>
            </div>
          </li>
          <li>
            <span className="login__point-icon"><ShieldCheck size={17} /></span>
            <div>
              <strong>Every change on record</strong>
              <span>Append-only audit trail for entries, corrections, voids and sign-ins.</span>
            </div>
          </li>
        </ul>

        <div className="login__brand-foot">
          <Sparkles size={15} aria-hidden="true" /> Milan Copilot · English (India) voice
        </div>
      </aside>

      <main className="login__main">
        <div className="login__card">
          <div className="login__mobile-brand">
            <LogoMark size={34} />
            <span>Milan Textile</span>
          </div>
          <div className="eyebrow">Welcome back</div>
          <h2 className="login__title">Sign in to your workspace</h2>
          <p className="login__sub">Use your Milan Textile account. Sessions are protected with an HttpOnly cookie.</p>

          <form onSubmit={submit} className="login__form" noValidate>
            <Field label="Email address" htmlFor="login-email">
              <div className="input-icon">
                <Mail size={17} aria-hidden="true" />
                <input
                  id="login-email"
                  className="input"
                  type="email"
                  inputMode="email"
                  autoComplete="username"
                  placeholder="you@milan.in"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoFocus
                />
              </div>
            </Field>

            <Field label="Password" htmlFor="login-password">
              <div className="input-icon input-icon--action">
                <LockKeyhole size={17} aria-hidden="true" />
                <input
                  id="login-password"
                  className="input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="input-icon__btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </Field>

            {error ? (
              <div className="form-alert form-alert--error" role="alert">
                {error}
              </div>
            ) : null}

            <Button type="submit" size="lg" block loading={busy} icon={<ArrowRight size={17} />}>
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          <div className="login__demo">
            <div className="login__demo-head">
              <span>Demo accounts</span>
              <span className="login__demo-hint">Tap to fill</span>
            </div>
            <div className="login__demo-list">
              {DEMO.map((d) => (
                <button key={d.email} type="button" className="login__demo-item" onClick={() => useDemo(d)}>
                  <span className="login__demo-role">{d.label}</span>
                  <span className="login__demo-email">{d.email}</span>
                  <span className="login__demo-pass">{d.password}</span>
                </button>
              ))}
            </div>
          </div>

          <p className="login__legal">
            By signing in you agree that all actions are recorded in the audit trail. Forgot your password? Ask an
            administrator to reset it.
          </p>
        </div>
      </main>
    </div>
  );
}
