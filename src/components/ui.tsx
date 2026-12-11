import { useEffect, type ReactNode } from 'react';
import { AlertTriangle, Inbox, Loader2, Sparkles, X } from 'lucide-react';
import clsx from 'clsx';
import { useT } from '../lib/i18n';

export function Spinner({ label }: { label?: string }) {
  const { t } = useT();
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-ink-soft">
      <Loader2 className="h-4 w-4 animate-spin" /> {label || t('common.loading')}…
    </div>
  );
}

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 rounded-2xl bg-primary-50 p-3 text-primary"><Inbox className="h-6 w-6" /></div>
      <p className="font-semibold">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-sm text-ink-soft">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useT();
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 rounded-2xl bg-coral-soft p-3 text-coral"><AlertTriangle className="h-6 w-6" /></div>
      <p className="font-semibold">{t('common.couldNotLoad')}</p>
      <p className="mt-1 max-w-sm text-sm text-ink-soft">{message}</p>
      {onRetry && <button className="btn-ghost mt-4" onClick={onRetry}>{t('common.tryAgain')}</button>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-soft">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide, side }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean; side?: boolean }) {
  const { t } = useT();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className={clsx('fixed inset-0 z-50 flex bg-ink/40 backdrop-blur-[2px]', side ? 'justify-end' : 'items-center justify-center p-4')} onMouseDown={onClose}>
      <div
        className={clsx(
          'animate-rise flex max-h-full flex-col overflow-hidden bg-white shadow-2xl',
          side ? 'h-full w-full max-w-3xl' : clsx('w-full rounded-2xl', wide ? 'max-w-2xl' : 'max-w-lg')
        )}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={title}
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-ink-soft hover:bg-paper" aria-label={t('common.close')}><X className="h-5 w-5" /></button>
        </div>
        <div className="overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-mute">{hint}</span>}
    </label>
  );
}

export function AiBadge({ confidence, title }: { confidence?: number; title?: string }) {
  const { t } = useT();
  return (
    <span className="chip bg-amber-soft text-amber" title={title || t('common.suggestedByAi')}>
      <Sparkles className="h-3 w-3" />
      {confidence !== undefined ? `${Math.round(confidence * 100)}%` : t('common.ai')}
    </span>
  );
}

export function CategoryChip({ category }: { category?: any }) {
  const { t } = useT();
  if (!category) return <span className="chip bg-paper text-ink-mute">{t('common.uncategorised')}</span>;
  return (
    <span className="chip bg-paper text-ink">
      <span className="h-2 w-2 rounded-full" style={{ background: category.color || '#8A9694' }} />
      {category.name}
    </span>
  );
}

const statusStyles: Record<string, string> = {
  pending: 'bg-amber-soft text-amber',
  approved: 'bg-primary-50 text-primary',
  paid: 'bg-mint-soft text-mint',
  rejected: 'bg-coral-soft text-coral',
  active: 'bg-mint-soft text-mint',
  dormant: 'bg-amber-soft text-amber',
  closed: 'bg-paper text-ink-mute',
};
export function StatusChip({ status }: { status: string }) {
  const { t } = useT();
  const label = t(`common.status.${status}`);
  return <span className={clsx('chip', statusStyles[status] || 'bg-paper text-ink')}>{label === `common.status.${status}` ? status : label}</span>;
}

export function Amount({ value, type, className }: { value: number; type?: 'inflow' | 'outflow'; className?: string }) {
  const sign = type === 'inflow' ? '+' : type === 'outflow' ? '−' : '';
  return (
    <span className={clsx('num font-medium', type === 'inflow' && 'text-mint', type === 'outflow' && 'text-coral', className)}>
      {sign}₹{Math.round(Math.abs(Number(value) || 0)).toLocaleString('en-IN')}
    </span>
  );
}
