import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertOctagon, AlertTriangle, ArrowDownLeft, ArrowRight, ArrowUpRight, CheckCircle2, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import clsx from 'clsx';
import { treasuryService } from '../services/treasuryService';
import { Amount, EmptyState, ErrorState, PageHeader, Spinner, StatusChip } from '../components/ui';
import { useT } from '../lib/i18n';
import { errorMessage, inr, inrCompact, shortDate } from '../lib/format';

const levelStyle: Record<string, { box: string; icon: any; label: string }> = {
  critical: { box: 'border-coral/30 bg-coral-soft', icon: AlertOctagon, label: 'text-coral' },
  warning: { box: 'border-amber/30 bg-amber-soft', icon: AlertTriangle, label: 'text-amber' },
  info: { box: 'border-mint/30 bg-mint-soft', icon: CheckCircle2, label: 'text-mint' },
};

export default function Dashboard() {
  const { t } = useT();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await treasuryService.dashboard());
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return <Spinner label={t('dashboard.loading')} />;

  const d = data;
  const accountsTotal = d.accounts.reduce((s: number, a: any) => s + Math.max(a.balance, 0), 0) || 1;
  const trend = d.trend.map((t: any) => ({ ...t, label: shortDate(t.date) }));
  const first = d.trend[0]?.balance || 0;
  const change30 = d.totalBalance - first;
  const fc = d.forecastPreview.map((w: any) => ({ label: shortDate(w.start), closing: w.closing, low: w.low, high: w.high }));

  return (
    <div className="animate-rise">
      <PageHeader title={t('dashboard.title')} subtitle={t('dashboard.subtitle', { count: d.accounts.length })} />

      {/* AI insights strip */}
      <section className="mb-6">
        <div className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber"><Sparkles className="h-4 w-4" /> {t('dashboard.insights')}</div>
        <div className="grid gap-3 lg:grid-cols-2">
          {d.alerts.map((a: any) => {
            const s = levelStyle[a.level] || levelStyle.info;
            return (
              <div key={a.id} className={clsx('flex gap-3 rounded-2xl border p-4', s.box)}>
                <s.icon className={clsx('mt-0.5 h-5 w-5 shrink-0', s.label)} />
                <div>
                  <p className="font-semibold leading-snug">{a.title}</p>
                  <p className="mt-1 text-sm text-ink-soft">{a.message}</p>
                  {a.id === 'anomalies-open' && <Link to="/admin/payments?status=pending" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary">{t('dashboard.reviewPayments')} <ArrowRight className="h-3.5 w-3.5 rtl:-scale-x-100" /></Link>}
                  {a.id.startsWith('shortage') && <Link to="/admin/forecast" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary">{t('dashboard.openForecast')} <ArrowRight className="h-3.5 w-3.5 rtl:-scale-x-100" /></Link>}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bento grid */}
      <div className="grid gap-4 lg:grid-cols-6">
        <div className="card relative overflow-hidden bg-primary p-6 text-white lg:col-span-4">
          <p className="text-sm font-medium text-white/70">{t('dashboard.totalCash')}</p>
          <p className="num mt-1 text-4xl font-semibold md:text-5xl">{inr(d.totalBalance)}</p>
          <p className={clsx('mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', change30 >= 0 ? 'bg-white/10 text-[#7BE0B5]' : 'bg-white/10 text-[#FFB4A6]')}>
            {change30 >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
            {t(change30 >= 0 ? 'dashboard.change.up' : 'dashboard.change.down', { amount: inrCompact(Math.abs(change30)) })}
          </p>
          <div className="mt-4 h-44">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ left: 0, right: 0, top: 6, bottom: 0 }}>
                <defs><linearGradient id="cash" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#7BE0B5" stopOpacity={0.45} /><stop offset="1" stopColor="#7BE0B5" stopOpacity={0} /></linearGradient></defs>
                <XAxis dataKey="label" tick={{ fill: 'rgba(255,255,255,.55)', fontSize: 11 }} axisLine={false} tickLine={false} interval={6} />
                <YAxis hide domain={['dataMin - 200000', 'dataMax + 200000']} />
                <Tooltip contentStyle={{ borderRadius: 12, border: 'none' }} formatter={(v: any) => [inr(v), t('dashboard.balance')]} />
                <Area dataKey="balance" stroke="#7BE0B5" strokeWidth={2.5} fill="url(#cash)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid gap-4 lg:col-span-2">
          <div className="card p-5">
            <div className="flex items-center justify-between"><p className="label !mb-0">{t('dashboard.inflowToday')}</p><span className="rounded-lg bg-mint-soft p-1.5 text-mint"><ArrowDownLeft className="h-4 w-4" /></span></div>
            <p className="num mt-2 text-2xl font-semibold text-mint">{inr(d.today.inflow)}</p>
            <p className="mt-1 text-xs text-ink-mute">{t('dashboard.yesterday', { amount: inrCompact(d.yesterday.inflow) })}</p>
          </div>
          <div className="card p-5">
            <div className="flex items-center justify-between"><p className="label !mb-0">{t('dashboard.outflowToday')}</p><span className="rounded-lg bg-coral-soft p-1.5 text-coral"><ArrowUpRight className="h-4 w-4" /></span></div>
            <p className="num mt-2 text-2xl font-semibold text-coral">{inr(d.today.outflow)}</p>
            <p className="mt-1 text-xs text-ink-mute">{t('dashboard.yesterday', { amount: inrCompact(d.yesterday.outflow) })}</p>
          </div>
          <div className="card p-5">
            <p className="label">{t('dashboard.netToday')}</p>
            <p className={clsx('num text-2xl font-semibold', d.today.net >= 0 ? 'text-mint' : 'text-coral')}>{d.today.net >= 0 ? '+' : '−'}{inr(Math.abs(d.today.net))}</p>
            <p className="mt-1 text-xs text-ink-mute">{t('dashboard.transactions', { count: d.today.count })}</p>
          </div>
        </div>

        <div className="card p-6 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <div><h2 className="font-bold">{t('dashboard.outlook.title')}</h2><p className="text-xs text-ink-mute">{t('dashboard.outlook.hint')}</p></div>
            <Link to="/admin/forecast" className="inline-flex items-center gap-1 text-sm font-semibold text-primary">{t('dashboard.outlook.details')} <ArrowRight className="h-4 w-4 rtl:-scale-x-100" /></Link>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={fc} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                <CartesianGrid stroke="#E4E0D6" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8A9694' }} axisLine={false} tickLine={false} interval={1} />
                <YAxis tickFormatter={inrCompact} tick={{ fontSize: 11, fill: '#8A9694' }} axisLine={false} tickLine={false} width={64} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E4E0D6' }} formatter={(v: any, n: any) => [inr(v), n === 'closing' ? t('dashboard.outlook.expected') : n === 'low' ? t('dashboard.outlook.lowCase') : t('dashboard.outlook.highCase')]} />
                <Line dataKey="high" stroke="#B9D9CE" strokeDasharray="4 4" dot={false} strokeWidth={1.5} />
                <Line dataKey="low" stroke="#F0B5A9" strokeDasharray="4 4" dot={false} strokeWidth={1.5} />
                <Line dataKey="closing" stroke="#0E3B3A" strokeWidth={3} dot={false} />
                <ReferenceLine y={d.threshold} stroke="#D98A12" strokeDasharray="6 4" label={{ value: t('dashboard.outlook.safetyLine'), fill: '#D98A12', fontSize: 11, position: 'insideTopRight' }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold">{t('dashboard.dueSoon.title')}</h2>
            <span className="text-xs text-ink-mute">{t('dashboard.dueSoon.open', { count: d.upcomingCount, amount: inrCompact(d.upcomingTotal) })}</span>
          </div>
          {d.upcomingPayments.length === 0 ? (
            <EmptyState title={t('dashboard.dueSoon.emptyTitle')} hint={t('dashboard.dueSoon.emptyHint')} />
          ) : (
            <ul className="divide-y divide-line">
              {d.upcomingPayments.map((p: any) => (
                <li key={p._id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0"><p className="truncate text-sm font-semibold">{p.payee}</p><p className="text-xs text-ink-mute">{shortDate(p.dueDate)} · <StatusChip status={p.status} /></p></div>
                  <Amount value={p.amount} />
                </li>
              ))}
            </ul>
          )}
          <Link to="/admin/payments" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary">{t('dashboard.dueSoon.all')} <ArrowRight className="h-4 w-4 rtl:-scale-x-100" /></Link>
        </div>

        <div className="card p-6 lg:col-span-6">
          <h2 className="mb-4 font-bold">{t('dashboard.whereCashSits')}</h2>
          <div className="mb-4 flex h-3 overflow-hidden rounded-full bg-paper">
            {d.accounts.map((a: any) => <div key={a.id} title={a.name} style={{ width: `${(Math.max(a.balance, 0) / accountsTotal) * 100}%`, background: a.color }} />)}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {d.accounts.map((a: any) => (
              <Link to="/admin/accounts" key={a.id} className="rounded-xl border border-line p-3.5 transition hover:border-primary">
                <p className="flex items-center gap-2 text-sm font-semibold"><span className="h-2.5 w-2.5 rounded-full" style={{ background: a.color }} />{a.name}</p>
                <p className="text-xs text-ink-mute">{a.bankName}</p>
                <p className="num mt-2 text-lg font-semibold">{inr(a.balance)}</p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
