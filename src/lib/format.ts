import type { InputSource, StockStatus } from '../../shared/types';

const qtyFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 3 });
const moneyFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 0 });
const intFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export function fmtMtr(n: number): string {
  const rounded = Math.round((n + Number.EPSILON) * 1000) / 1000;
  return qtyFmt.format(rounded);
}

export function fmtMtrUnit(n: number): string {
  return `${fmtMtr(n)} Mtr`;
}

export function fmtMoney(n: number, decimals = false): string {
  const rounded = Math.round((n + Number.EPSILON) * 100) / 100;
  if (decimals) {
    return `₹${new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(rounded)}`;
  }
  return `₹${moneyFmt.format(rounded)}`;
}

export function fmtMoneyShort(n: number): string {
  if (Math.abs(n) >= 1_00_00_000) return `₹${(n / 1_00_00_000).toFixed(2)} Cr`;
  if (Math.abs(n) >= 1_00_000) return `₹${(n / 1_00_000).toFixed(2)} L`;
  if (Math.abs(n) >= 1_000) return `₹${intFmt.format(Math.round(n))}`;
  return fmtMoney(n);
}

export function fmtRate(n: number): string {
  return `${fmtMoney(n, true)}/Mtr`;
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(d);
}

export function fmtDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short' }).format(d);
}

export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);
}

export function fmtTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit' }).format(d);
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  if (Number.isNaN(diff)) return '';
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return fmtDate(iso);
}

export function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function stockStatusLabel(status: StockStatus): string {
  return status === 'out' ? 'Out of stock' : status === 'low' ? 'Low stock' : 'In stock';
}

export function sourceLabel(source: InputSource | string): string {
  if (source === 'assistant_voice') return 'Copilot · voice';
  if (source === 'assistant_text') return 'Copilot · chat';
  if (source === 'web') return 'Web';
  return 'Manual';
}

export function roleLabel(role: string): string {
  return role === 'admin' ? 'Administrator' : 'Operator';
}

export function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function todayLong(): string {
  return new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
}

export function num(v: string): number {
  return Number(String(v).replace(/,/g, '').trim());
}
