import { getLanguage, tr } from './i18n';

export const inr = (n: any) =>
  '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');

// 3,24,000 -> ₹3.24L, 1,20,00,000 -> ₹1.20Cr
export const inrCompact = (n: any) => {
  const v = Number(n) || 0;
  const a = Math.abs(v);
  const s = v < 0 ? '-' : '';
  if (a >= 1e7) return `${s}₹${(a / 1e7).toFixed(2)}Cr`;
  if (a >= 1e5) return `${s}₹${(a / 1e5).toFixed(2)}L`;
  if (a >= 1e3) return `${s}₹${(a / 1e3).toFixed(1)}K`;
  return `${s}₹${Math.round(a)}`;
};

export const shortDate = (d: any) =>
  d ? new Date(d).toLocaleDateString(getLanguage(), { day: '2-digit', month: 'short', timeZone: 'UTC' }) : '';
export const longDate = (d: any) =>
  d ? new Date(d).toLocaleDateString(getLanguage(), { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';
export const isoDay = (d: any) => new Date(d).toISOString().slice(0, 10);

export const errorMessage = (err: any, fallback = '') =>
  err?.response?.data?.message || err?.message || fallback || tr('common.genericError');
