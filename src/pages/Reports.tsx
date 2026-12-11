import { useCallback, useEffect, useState } from 'react';
import { Bar, CartesianGrid, ComposedChart, Legend, Line, Pie, PieChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { treasuryService } from '../services/treasuryService';
import { EmptyState, ErrorState, PageHeader, Spinner } from '../components/ui';
import { getLanguage, useT } from '../lib/i18n';
import { errorMessage, inr, inrCompact, isoDay } from '../lib/format';

export default function Reports() {
  const { t, lang } = useT();
  const [from, setFrom] = useState(isoDay(new Date(Date.now() - 89 * 86400000)));
  const [to, setTo] = useState(isoDay(new Date()));
  const [groupBy, setGroupBy] = useState('month');
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await treasuryService.reportSummary({ from, to, groupBy }));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [from, to, groupBy]);
  useEffect(() => {
    load();
  }, [load]);

  const exportCsv = async () => {
    setExporting(true);
    try {
      const blob = await treasuryService.exportCsv({ from, to });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cash-flow-${from}-to-${to}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(t('reports.csvDownloaded'));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setExporting(false);
    }
  };

  const outCats = data?.byCategory.filter((c: any) => c.type === 'outflow') || [];
  const inCats = data?.byCategory.filter((c: any) => c.type === 'inflow') || [];

  const periodLabel = (p: any) => {
    const s = String(p);
    const loc = lang || getLanguage();
    try {
      if (/^\d{4}-\d{2}$/.test(s)) return new Date(`${s}-01T00:00:00Z`).toLocaleDateString(loc, { month: 'short', year: 'numeric', timeZone: 'UTC' });
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return new Date(`${s}T00:00:00Z`).toLocaleDateString(loc, { day: '2-digit', month: 'short', timeZone: 'UTC' });
    } catch { /* keep raw */ }
    return s;
  };
  const periods = (data?.byPeriod || []).map((p: any) => ({ ...p, period: periodLabel(p.period) }));

  return (
    <div className="animate-rise">
      <PageHeader title={t('reports.title')} subtitle={t('reports.subtitle')}
        actions={<button className="btn-primary" onClick={exportCsv} disabled={exporting}><Download className="h-4 w-4" /> {exporting ? t('reports.preparing') : t('reports.export')}</button>} />

      <div className="card mb-4 flex flex-wrap items-end gap-3 p-4">
        <label><span className="label">{t('reports.from')}</span><input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label><span className="label">{t('reports.to')}</span><input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <label><span className="label">{t('reports.groupBy')}</span><select className="input" value={groupBy} onChange={(e) => setGroupBy(e.target.value)}><option value="day">{t('reports.day')}</option><option value="week">{t('reports.week')}</option><option value="month">{t('reports.month')}</option></select></label>
      </div>

      {error ? <div className="card"><ErrorState message={error} onRetry={load} /></div> : !data ? <Spinner /> : data.totals.count === 0 ? <div className="card"><EmptyState title={t('reports.emptyTitle')} hint={t('reports.emptyHint')} /></div> : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <div className="card p-5"><p className="label">{t('reports.totalInflow')}</p><p className="num text-2xl font-semibold text-mint">{inr(data.totals.inflow)}</p></div>
            <div className="card p-5"><p className="label">{t('reports.totalOutflow')}</p><p className="num text-2xl font-semibold text-coral">{inr(data.totals.outflow)}</p></div>
            <div className="card p-5"><p className="label">{t('reports.net')}</p><p className="num text-2xl font-semibold">{data.totals.net < 0 ? '−' : '+'}{inr(Math.abs(data.totals.net))}</p><p className="text-xs text-ink-mute">{t('reports.transactions', { count: data.totals.count })}</p></div>
          </div>

          <div className="card mb-4 p-6">
            <h2 className="mb-3 font-bold">{t(groupBy === 'day' ? 'reports.byDay' : groupBy === 'week' ? 'reports.byWeek' : 'reports.byMonth')}</h2>
            <div className="h-72"><ResponsiveContainer width="100%" height="100%"><ComposedChart data={periods} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
              <CartesianGrid stroke="#E4E0D6" vertical={false} /><XAxis dataKey="period" tick={{ fontSize: 11, fill: '#8A9694' }} axisLine={false} tickLine={false} /><YAxis tickFormatter={inrCompact} tick={{ fontSize: 11, fill: '#8A9694' }} axisLine={false} tickLine={false} width={64} />
              <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E4E0D6' }} formatter={(v: any) => inr(v)} /><Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="inflow" name={t('reports.inflow')} fill="#1F9D6B" radius={[5, 5, 0, 0]} /><Bar dataKey="outflow" name={t('reports.outflow')} fill="#E0553F" radius={[5, 5, 0, 0]} /><Line dataKey="net" name={t('reports.netSeries')} stroke="#0E3B3A" strokeWidth={3} dot={{ r: 3 }} />
            </ComposedChart></ResponsiveContainer></div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {[{ title: t('reports.whereGoes'), list: outCats, total: data.totals.outflow }, { title: t('reports.whereFrom'), list: inCats, total: data.totals.inflow }].map((b) => (
              <div key={b.title} className="card p-6">
                <h2 className="mb-2 font-bold">{b.title}</h2>
                <div className="grid items-center gap-4 sm:grid-cols-[170px_1fr]">
                  <div className="h-40"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={b.list} dataKey="total" nameKey="name" innerRadius={42} outerRadius={70} paddingAngle={2} stroke="none">{b.list.map((c: any) => <Cell key={c.name} fill={c.color} />)}</Pie><Tooltip formatter={(v: any) => inr(v)} /></PieChart></ResponsiveContainer></div>
                  <ul className="space-y-2">{b.list.map((c: any) => (
                    <li key={c.name} className="flex items-center justify-between gap-3 text-sm"><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />{c.name}<span className="text-xs text-ink-mute">{Math.round((c.total / (b.total || 1)) * 100)}%</span></span><span className="num font-medium">{inr(c.total)}</span></li>
                  ))}</ul>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
