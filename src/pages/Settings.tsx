import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  PencilLine,
  Plus,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react';
import type { Role, User } from '../../shared/types';
import { api, errorMessage } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { fmtDate, fmtDateTime, initials, roleLabel } from '../lib/format';
import { Badge, Button, Field, LoadingBlock, Sheet, cx } from '../components/ui';

export function SettingsPage() {
  const { user } = useAuth();
  if (!user) return null;
  const isAdmin = user.role === 'admin';

  return (
    <div className="page-stack">
      <div className="page-head">
        <div>
          <div className="eyebrow">Account</div>
          <h1 className="page-title">Settings &amp; <em>team</em></h1>
          <p className="page-sub">Your profile, password, and {isAdmin ? 'the people who can access this workspace.' : 'account security.'}</p>
        </div>
      </div>

      <div className="settings-grid">
        <ProfileCard user={user} />
        <ChangePasswordCard />
      </div>

      {isAdmin ? <TeamPanel currentUser={user} /> : null}
    </div>
  );
}

function ProfileCard({ user }: { user: User }) {
  return (
    <section className="panel">
      <div className="panel__head">
        <div>
          <h2 className="panel__title">Your profile</h2>
          <p className="panel__sub">Signed in with an HttpOnly session cookie.</p>
        </div>
      </div>
      <div className="profile">
        <span className="avatar avatar--xl avatar--ink">{initials(user.name)}</span>
        <div className="profile__main">
          <div className="profile__name">{user.name}</div>
          <div className="profile__email">{user.email}</div>
          <div className="profile__tags">
            <Badge tone={user.role === 'admin' ? 'ink' : 'blue'}>{user.role === 'admin' ? <ShieldCheck size={12} aria-hidden="true" /> : <UserRound size={12} aria-hidden="true" />} {roleLabel(user.role)}</Badge>
            <Badge tone="lime">Active</Badge>
          </div>
        </div>
      </div>
      <dl className="detail-grid">
        <div>
          <dt>Member since</dt>
          <dd>{fmtDate(user.createdAt)}</dd>
        </div>
        <div>
          <dt>Last sign-in</dt>
          <dd>{user.lastLoginAt ? fmtDateTime(user.lastLoginAt) : 'This is your first session'}</dd>
        </div>
      </dl>
      <div className="role-note">
        {user.role === 'admin'
          ? 'Administrators can record stock, correct and void entries, view the audit trail, and manage team accounts.'
          : 'Operators can record stock, correct and void entries and use Milan Copilot. Audit trail and team management are limited to administrators.'}
      </div>
    </section>
  );
}

function ChangePasswordCard() {
  const { toast } = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!current || !next) return setError('Fill in your current and new password.');
    if (next.length < 8) return setError('New password must be at least 8 characters and include a letter and a number.');
    if (next !== confirm) return setError('The new password and confirmation do not match.');
    if (next === current) return setError('Choose a password different from your current one.');
    setBusy(true);
    try {
      await api('/auth/change-password', { method: 'POST', body: { currentPassword: current, newPassword: next } });
      toast('Password changed. Your other sessions were signed out.');
      setCurrent('');
      setNext('');
      setConfirm('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <div className="panel__head">
        <div>
          <h2 className="panel__title">Change password</h2>
          <p className="panel__sub">At least 8 characters, with a letter and a number.</p>
        </div>
      </div>
      <form className="form" onSubmit={submit} noValidate>
        <Field label="Current password" htmlFor="cp-current">
          <div className="input-icon input-icon--action">
            <LockKeyhole size={17} aria-hidden="true" />
            <input id="cp-current" className="input" type={show ? 'text' : 'password'} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
            <button type="button" className="input-icon__btn" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide passwords' : 'Show passwords'}>
              {show ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </Field>
        <div className="form-grid form-grid--2">
          <Field label="New password" htmlFor="cp-new">
            <input id="cp-new" className="input" type={show ? 'text' : 'password'} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
          </Field>
          <Field label="Confirm new password" htmlFor="cp-confirm">
            <input id="cp-confirm" className="input" type={show ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </Field>
        </div>
        {error ? <div className="form-alert form-alert--error" role="alert">{error}</div> : null}
        <div>
          <Button variant="dark" type="submit" loading={busy} icon={<KeyRound size={15} />}>Update password</Button>
        </div>
      </form>
    </section>
  );
}

/* --------------------------------- Team ----------------------------------- */

interface UserForm {
  name: string;
  email: string;
  role: Role;
  password: string;
  active: boolean;
}

const EMPTY_USER: UserForm = { name: '', email: '', role: 'staff', password: '', active: true };

function TeamPanel({ currentUser }: { currentUser: User }) {
  const { toast } = useToast();
  const [users, setUsers] = useState<User[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'new' | 'edit' | 'reset' | null>(null);
  const [target, setTarget] = useState<User | null>(null);
  const [form, setForm] = useState<UserForm>(EMPTY_USER);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api<{ users: User[] }>('/users');
      setUsers(res.users);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function openNew() {
    setTarget(null);
    setForm(EMPTY_USER);
    setFormError(null);
    setSheet('new');
  }

  function openEdit(u: User) {
    setTarget(u);
    setForm({ name: u.name, email: u.email, role: u.role, password: '', active: u.active });
    setFormError(null);
    setSheet('edit');
  }

  function openReset(u: User) {
    setTarget(u);
    setForm({ ...EMPTY_USER, name: u.name, email: u.email });
    setFormError(null);
    setSheet('reset');
  }

  function closeSheet() {
    if (saving) return;
    setSheet(null);
    setTarget(null);
    setFormError(null);
  }

  async function saveNew(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (form.name.trim().length < 2) return setFormError('Enter the person’s full name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setFormError('Enter a valid email address.');
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      return setFormError('Password must be at least 8 characters and include a letter and a number.');
    }
    setSaving(true);
    try {
      await api('/users', { method: 'POST', body: { name: form.name.trim(), email: form.email.trim(), password: form.password, role: form.role } });
      toast(`Account created for ${form.name.trim()}.`);
      setSheet(null);
      await load();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function saveEdit(e: FormEvent) {
    e.preventDefault();
    if (!target) return;
    setFormError(null);
    if (form.name.trim().length < 2) return setFormError('Enter the person’s full name.');
    setSaving(true);
    try {
      await api(`/users/${target.id}`, { method: 'PATCH', body: { name: form.name.trim(), role: form.role, active: form.active } });
      toast(`${form.name.trim()}’s account updated.`);
      setSheet(null);
      await load();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function saveReset(e: FormEvent) {
    e.preventDefault();
    if (!target) return;
    setFormError(null);
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      return setFormError('Password must be at least 8 characters and include a letter and a number.');
    }
    setSaving(true);
    try {
      await api(`/users/${target.id}/reset-password`, { method: 'POST', body: { password: form.password } });
      toast(`Password reset for ${target.name}. Their sessions were signed out.`);
      setSheet(null);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const isSelf = target?.id === currentUser.id;
  const activeCount = (users ?? []).filter((u) => u.active).length;

  return (
    <section className="panel">
      <div className="panel__head">
        <div>
          <h2 className="panel__title">Team accounts</h2>
          <p className="panel__sub">{users ? `${users.length} accounts · ${activeCount} active` : 'Loading…'}</p>
        </div>
        <Button variant="dark" icon={<Plus size={16} />} onClick={openNew}>Add user</Button>
      </div>

      {error ? (
        <div className="form-alert form-alert--error" role="alert">{error}</div>
      ) : !users ? (
        <LoadingBlock label="Loading team…" />
      ) : (
        <div className="team-list">
          {users.map((u) => {
            const self = u.id === currentUser.id;
            return (
              <div key={u.id} className={cx('team-row', !u.active && 'is-inactive')}>
                <span className={cx('avatar', u.role === 'admin' ? 'avatar--ink' : 'avatar--blue')}>{initials(u.name)}</span>
                <span className="team-row__main">
                  <span className="team-row__name">
                    {u.name}
                    {self ? <Badge tone="neutral">You</Badge> : null}
                    {!u.active ? <Badge tone="red">Deactivated</Badge> : null}
                  </span>
                  <span className="team-row__meta">{u.email}</span>
                  <span className="team-row__meta team-row__meta--dim">
                    {u.lastLoginAt ? `Last sign-in ${fmtDateTime(u.lastLoginAt)}` : 'Never signed in'} · Added {fmtDate(u.createdAt)}
                  </span>
                </span>
                <span className="team-row__role">
                  <Badge tone={u.role === 'admin' ? 'ink' : 'blue'}>{roleLabel(u.role)}</Badge>
                </span>
                <span className="team-row__actions">
                  <Button variant="ghost" size="sm" icon={<PencilLine size={14} />} onClick={() => openEdit(u)}>Edit</Button>
                  <Button variant="ghost" size="sm" icon={<KeyRound size={14} />} onClick={() => openReset(u)} disabled={self} title={self ? 'Use “Change password” above for your own account' : 'Reset password'}>
                    Reset
                  </Button>
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* New user */}
      <Sheet
        open={sheet === 'new'}
        onClose={closeSheet}
        size="sm"
        eyebrow="Team accounts"
        title="Add a team member"
        subtitle="They can sign in immediately with this email and password."
        footer={
          <>
            <Button variant="ghost" onClick={closeSheet} disabled={saving}>Cancel</Button>
            <Button variant="dark" type="submit" form="new-user-form" loading={saving}>Create account</Button>
          </>
        }
      >
        <form id="new-user-form" className="form" onSubmit={saveNew} noValidate>
          <Field label="Full name" htmlFor="nu-name">
            <input id="nu-name" className="input" placeholder="e.g. Ravi Shah" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} maxLength={80} autoFocus />
          </Field>
          <Field label="Email address" htmlFor="nu-email">
            <input id="nu-email" className="input" type="email" placeholder="ravi@milan.in" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} autoComplete="off" />
          </Field>
          <Field label="Role" htmlFor="nu-role" hint="Administrators also see the audit trail and can manage team accounts.">
            <div className="role-picker">
              {(['staff', 'admin'] as Role[]).map((r) => (
                <button key={r} type="button" className={cx('role-option', form.role === r && 'is-active')} aria-pressed={form.role === r} onClick={() => setForm((f) => ({ ...f, role: r }))}>
                  <strong>{roleLabel(r)}</strong>
                  <small>{r === 'staff' ? 'Record stock, corrections, voids, Copilot' : 'Everything in Operator + audit trail + team'}</small>
                </button>
              ))}
            </div>
          </Field>
          <Field label="Temporary password" htmlFor="nu-pass" hint="At least 8 characters, with a letter and a number. Share it securely.">
            <input id="nu-pass" className="input" type="text" placeholder="e.g. Milan@2027" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} autoComplete="new-password" />
          </Field>
          {formError ? <div className="form-alert form-alert--error" role="alert">{formError}</div> : null}
        </form>
      </Sheet>

      {/* Edit user */}
      <Sheet
        open={sheet === 'edit' && !!target}
        onClose={closeSheet}
        size="sm"
        eyebrow={target ? target.email : 'Team accounts'}
        title={target ? `Edit ${target.name}` : 'Edit account'}
        footer={
          <>
            <Button variant="ghost" onClick={closeSheet} disabled={saving}>Cancel</Button>
            <Button variant="dark" type="submit" form="edit-user-form" loading={saving}>Save changes</Button>
          </>
        }
      >
        <form id="edit-user-form" className="form" onSubmit={saveEdit} noValidate>
          <Field label="Full name" htmlFor="eu-name">
            <input id="eu-name" className="input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} maxLength={80} />
          </Field>
          <Field label="Role" htmlFor="eu-role" hint={isSelf ? 'You cannot change your own role.' : 'Changing the role signs the person out of other sessions.'}>
            <div className="role-picker">
              {(['staff', 'admin'] as Role[]).map((r) => (
                <button key={r} type="button" className={cx('role-option', form.role === r && 'is-active')} aria-pressed={form.role === r} disabled={isSelf} onClick={() => setForm((f) => ({ ...f, role: r }))}>
                  <strong>{roleLabel(r)}</strong>
                  <small>{r === 'staff' ? 'Record stock, corrections, voids, Copilot' : 'Everything in Operator + audit trail + team'}</small>
                </button>
              ))}
            </div>
          </Field>
          <div className="switch-row">
            <div>
              <strong>Account active</strong>
              <small>{isSelf ? 'You cannot deactivate your own account.' : 'Deactivated accounts cannot sign in and lose their sessions.'}</small>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.active}
              disabled={isSelf}
              className={cx('switch', form.active && 'is-on')}
              onClick={() => setForm((f) => ({ ...f, active: !f.active }))}
              aria-label="Account active"
            >
              <span />
            </button>
          </div>
          {formError ? <div className="form-alert form-alert--error" role="alert">{formError}</div> : null}
        </form>
      </Sheet>

      {/* Reset password */}
      <Sheet
        open={sheet === 'reset' && !!target}
        onClose={closeSheet}
        size="sm"
        eyebrow={target ? target.email : 'Team accounts'}
        title={target ? `Reset password for ${target.name}` : 'Reset password'}
        subtitle="Their existing sessions are signed out immediately. This action is logged in the audit trail."
        footer={
          <>
            <Button variant="ghost" onClick={closeSheet} disabled={saving}>Cancel</Button>
            <Button variant="dark" type="submit" form="reset-user-form" loading={saving} icon={<CheckCircle2 size={16} />}>Reset password</Button>
          </>
        }
      >
        <form id="reset-user-form" className="form" onSubmit={saveReset} noValidate>
          <Field label="New temporary password" htmlFor="ru-pass" hint="At least 8 characters, with a letter and a number.">
            <input id="ru-pass" className="input" type="text" placeholder="e.g. Milan@2027" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} autoComplete="new-password" autoFocus />
          </Field>
          {formError ? <div className="form-alert form-alert--error" role="alert">{formError}</div> : null}
        </form>
      </Sheet>
    </section>
  );
}
