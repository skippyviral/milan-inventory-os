import {
  useEffect,
  useId,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Loader2, X } from 'lucide-react';

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

/* --------------------------------- Button --------------------------------- */

type ButtonVariant = 'primary' | 'dark' | 'outline' | 'ghost' | 'danger' | 'lime' | 'soft';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: ReactNode;
  block?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  block = false,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx('btn', `btn--${variant}`, `btn--${size}`, block && 'btn--block', className)}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <Loader2 size={16} className="spin" aria-hidden="true" /> : icon ? <span className="btn__icon">{icon}</span> : null}
      {children ? <span>{children}</span> : null}
    </button>
  );
}

/* --------------------------------- Badge ---------------------------------- */

type BadgeTone = 'neutral' | 'blue' | 'lime' | 'orange' | 'red' | 'ink' | 'muted';

export function Badge({ tone = 'neutral', children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return <span className={cx('badge', `badge--${tone}`, className)}>{children}</span>;
}

/* -------------------------------- Segmented -------------------------------- */

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: Array<SegmentOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}) {
  return (
    <div className="segmented" role="tablist" aria-label={ariaLabel}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="tab"
          aria-selected={value === opt.value}
          className={cx('segmented__item', value === opt.value && 'is-active')}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
          {typeof opt.count === 'number' ? <span className="segmented__count">{opt.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

/* ---------------------------------- Field --------------------------------- */

export function Field({
  label,
  hint,
  error,
  optional,
  children,
  className,
  htmlFor,
}: {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  optional?: boolean;
  children: ReactNode;
  className?: string;
  htmlFor?: string;
}) {
  return (
    <div className={cx('field', error && 'field--error', className)}>
      <label className="field__label" htmlFor={htmlFor}>
        <span>{label}</span>
        {optional ? <span className="field__optional">optional</span> : null}
      </label>
      {children}
      {hint && !error ? <div className="field__hint">{hint}</div> : null}
      {error ? (
        <div className="field__error" role="alert">
          {error}
        </div>
      ) : null}
    </div>
  );
}

/* ---------------------------------- Sheet --------------------------------- */

export function Sheet({
  open,
  onClose,
  title,
  eyebrow,
  subtitle,
  size = 'md',
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  eyebrow?: ReactNode;
  subtitle?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  footer?: ReactNode;
  children: ReactNode;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="sheet-root">
      <div className="sheet-overlay" onClick={onClose} aria-hidden="true" />
      <section className={cx('sheet', `sheet--${size}`)} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="sheet__head">
          <div className="sheet__heading">
            {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
            <h2 id={titleId} className="sheet__title">
              {title}
            </h2>
            {subtitle ? <div className="sheet__subtitle">{subtitle}</div> : null}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close panel">
            <X size={20} />
          </button>
        </header>
        <div className="sheet__body">{children}</div>
        {footer ? <footer className="sheet__foot">{footer}</footer> : null}
      </section>
    </div>,
    document.body,
  );
}

/* ------------------------------- Empty state ------------------------------ */

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon?: ReactNode;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      {icon ? <div className="empty__icon">{icon}</div> : null}
      <div className="empty__title">{title}</div>
      {text ? <p className="empty__text">{text}</p> : null}
      {action ? <div className="empty__action">{action}</div> : null}
    </div>
  );
}

/* --------------------------------- Loading -------------------------------- */

export function LoadingBlock({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="loading-block" role="status">
      <Loader2 size={18} className="spin" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

/* ----------------------------------- Logo --------------------------------- */

export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect width="64" height="64" rx="18" fill="#2B55FF" />
      <g stroke="#FFFDF8" strokeWidth="3.2" strokeLinecap="round" opacity="0.92">
        <path d="M18 14v36M32 14v36M46 14v36M14 18h36M14 32h36M14 46h36" />
      </g>
      <circle cx="32" cy="32" r="7" fill="#D9F36A" stroke="#2B55FF" strokeWidth="2" />
    </svg>
  );
}

export function BrandLockup({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand">
      <LogoMark size={compact ? 32 : 38} />
      <span className="brand__text">
        <span className="brand__name">Milan Textile</span>
        {!compact ? <span className="brand__sub">Inventory OS · GIDC Anand</span> : null}
      </span>
    </span>
  );
}

/* ------------------------------- Formatting ------------------------------- */

/** Renders assistant text with simple line breaks and bullet styling. */
export function AssistantText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="assistant-text">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="assistant-text__gap" />;
        if (line.startsWith('• ')) {
          return (
            <div key={i} className="assistant-text__bullet">
              <span aria-hidden="true">•</span>
              <span>{line.slice(2)}</span>
            </div>
          );
        }
        return <p key={i}>{line}</p>;
      })}
    </div>
  );
}
