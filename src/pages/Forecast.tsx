import { Fragment, useCallback, useEffect, useState } from 'react';
import { Area, Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChevronDown, ChevronRight, Pencil, Plus, Repeat, Sparkles, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { treasuryService } from '../services/treasuryService';
import { Amount, EmptyState, ErrorState, Field, Modal, PageHeader, Spinner, StatusChip } from '../components/ui';
import { useT } from '../lib/i18n';
import { errorMessage, inr, inrCompact, isoDay, shortDate } from '../lib/format';

const blank = () => ({ title: '', type: 'inflow', amount: '', expectedDate: isoDay(new Date(Date.now() + 14 * 86400000)), category: '', recurrence: 'none', status: 'expected' });

export default function Forecast() {
  const { can } = useAuth();
  const { t } = useT();
  const canEdit = can('admin', 'treasurer');
  const [fc, setFc] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const [edit, setEdit] = useState<any>(null);
  const [thr, setThr] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const [a, b] = await Promise.all([treasuryService.forecast(), treasuryService.forecastItems()]);
      setFc(a);
      setItems(b.items);
      setThr(String(a.threshold));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);
  useEffect(() => {
    load();
    treasuryService.categories().then((r) => setCategories(r.items)).catch(() => {});
  }, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = { ...edit, amount: Number(edit.amount), category: edit.category || undefined };
      if (edit._id) await treasuryService.updateForecastItem(edit._id, body);
      else await treasuryService.createForecastItem(body);
      toast.success(t('forecast.toastSaved'));
      setEdit(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (i: any) => {
    if (!window.confirm(t('forecast.confirmDelete', { title: i.title }))) return;
    try {
      await treasuryService.deleteForecastItem(i._id);
      toast.success(t('forecast.toastDeleted'));
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const saveThreshold = async () => {
    try {
      await treasuryService.saveSettings({ alertThreshold: Number(thr) });
      toast.success(t('forecast.toastSafety'));
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!fc) return <Spinner label={t('forecast.building')} />;

  const chart = fc.weeks.map((w: any) => ({ label: shortDate(w.start), closing: w.closing, low: w.low, high: w.high, band: [w.low, w.high] }));
  const lowest = fc.weeks.reduce((m: any, w: any) => (w.closing < m.closing ? w : m), fc.weeks[0]);
  const acc = fc.accuracy.map((a: any) => ({ label: shortDate(a.start), forecast: a.forecastNet, actual: a.actualNet }));

  return (
    <div className="animate-rise">
      <PageHeader title={t('forecast.title')} subtitle={t('forecast.subtitle')}
        actions={can('admin') && (
          <div className="flex items-center gap-2 rounded-xl border border-line bg-white p-1.5 ps-3 text-sm">
            <span className="text-ink-soft">{t('forecast.safetyLine')}</span>
            <input className="num w-28 rounded-lg border border-line px-2 py-1 text-end" type="number" value={thr} onChange={(e) => setThr(e.target.value)} aria-label={t('forecast.safetyLine')} />
            <button className="btn-primary !px-3 !py-1.5" onClick={saveThreshold}>{t('forecast.set')}</button>
          </div>
        )} />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4"><p className="label">{t('forecast.startingCash')}</p><p className="num text-xl font-semibold">{inr(fc.startBalance)}</p></div>
        <div className="card p-4"><p className="label">{t('forecast.week13')}</p><p className="num text-xl font-semibold">{inr(fc.weeks[12].closing)}</p><p className="num text-xs text-ink-mute">{t('forecast.range', { low: inrCompact(fc.weeks[12].low), high: inrCompact(fc.weeks[12].high) })}</p></div>
        <div className={clsx('card p-4', lowest.closing < fc.threshold && 'border-coral/40 bg-coral-soft/60')}><p className="label">{t('forecast.lowestPoint')}</p><p className="num text-xl font-semibold">{inr(lowest.closing)}</p><p className="text-xs text-ink-mute">{t('forecast.weekOf', { date: shortDate(lowest.start) })}</p></div>
        <div className="card p-4"><p className="label">{t('forecast.accuracy')}</p><p className="num text-xl font-semibold">{fc.accuracyPct === null ? t('forecast.na') : `${Math.max(fc.accuracyPct, 0)}%`}</p><p className="text-xs text-ink-mute">{t('forecast.backtest')}</p></div>
      </div>

      <div className="card mb-4 p-6">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">{t('forecast.projected')}</h2>
          <div className="flex items-center gap-4 text-xs text-ink-soft"><span className="flex items-center gap-1.5"><span className="h-0.5 w-5 bg-primary" /> {t('forecast.legendExpected')}</span><span className="flex items-center gap-1.5"><span className="h-3 w-5 rounded bg-primary/15" /> {t('forecast.legendRange')}</span><span className="flex items-center gap-1.5"><span className="h-0.5 w-5 border-t-2 border-dashed border-amber" /> {t('forecast.safetyLine')}</span></div></div>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chart} margin={{ left: 0, right: 10, top: 10, bottom: 0 }}>
              <CartesianGrid stroke="#E4E0D6" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8A9694' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={inrCompact} tick={{ fontSize: 11, fill: '#8A9694' }} axisLine={false} tickLine={false} width={66} />
              <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E4E0D6' }} formatter={(v: any, n: any) => (Array.isArray(v) ? [t('forecast.range', { low: inr(v[0]), high: inr(v[1]) }), t('forecast.tooltipRange')] : [inr(v), n === 'closing' ? t('forecast.legendExpected') : n])} />
              <Area dataKey="band" stroke="none" fill="#0E3B3A" fillOpacity={0.12} />
              <Line dataKey="closing" stroke="#0E3B3A" strokeWidth={3} dot={{ r: 3, fill: '#0E3B3A' }} />
              <ReferenceLine y={fc.threshold} stroke="#D98A12" strokeDasharray="6 4" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-5">
        <div className="card min-w-0 overflow-hidden xl:col-span-3">
          <div className="border-b border-line px-6 py-4"><h2 className="font-bold">{t('forecast.weekByWeek')}</h2><p className="text-xs text-ink-mute">{t('forecast.weekByWeekHint')}</p></div>
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[620px] text-sm">
              <thead><tr className="bg-paper/60 text-start text-xs uppercase tracking-wider text-ink-soft"><th className="px-5 py-2.5">{t('forecast.colWeekOf')}</th><th className="px-3 py-2.5 text-end">{t('forecast.colIn')}</th><th className="px-3 py-2.5 text-end">{t('forecast.colOut')}</th><th className="px-3 py-2.5 text-end">{t('forecast.colClosing')}</th><th className="px-5 py-2.5 text-end">{t('forecast.colRange')}</th></tr></thead>
              <tbody>
                {fc.weeks.map((w: any) => (
                  <Fragment key={w.index}>
                    <tr onClick={() => setOpen(open === w.index ? null : w.index)} className={clsx('cursor-pointer border-t border-line hover:bg-paper/60', w.closing < fc.threshold && 'bg-coral-soft/40')}>
                      <td className="px-5 py-2.5 font-medium"><span className="inline-flex items-center gap-1.5">{open === w.index ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4 rtl:-scale-x-100" />}{shortDate(w.start)}</span></td>
                      <td className="num px-3 py-2.5 text-end text-mint">{inrCompact(w.inflow)}</td>
                      <td className="num px-3 py-2.5 text-end text-coral">{inrCompact(w.outflow)}</td>
                      <td className={clsx('num px-3 py-2.5 text-end font-semibold', w.closing < fc.threshold && 'text-coral')}>{inrCompact(w.closing)}</td>
                      <td className="num px-5 py-2.5 text-end text-xs text-ink-mute">{inrCompact(w.low)} – {inrCompact(w.high)}</td>
                    </tr>
                    {open === w.index && (
                      <tr className="bg-paper/50"><td colSpan={5} className="px-6 py-3">
                        {w.events.length === 0 ? <p className="text-xs text-ink-mute">{t('forecast.everydayOnly', { in: inr(w.baselineInflow), out: inr(w.baselineOutflow) })}</p> : (
                          <ul className="space-y-1.5">{w.events.map((e: any, i: number) => (
                            <li key={i} className="flex items-center justify-between gap-3 text-xs"><span className="flex items-center gap-2"><span className="num w-12 text-ink-mute">{shortDate(e.date)}</span>{e.label}<span className={clsx('chip', e.source === 'ai' ? 'bg-amber-soft text-amber' : 'bg-white text-ink-soft')}>{e.source === 'ai' && <Sparkles className="h-3 w-3" />}{t(`forecast.source.${e.source}`)}</span></span><Amount value={e.amount} type={e.type} /></li>
                          ))}<li className="flex justify-between border-t border-line pt-1.5 text-xs text-ink-mute"><span>{t('forecast.everydayAvg')}</span><span className="num">+{inr(w.baselineInflow)} / −{inr(w.baselineOutflow)}</span></li></ul>
                        )}
                      </td></tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-4 xl:col-span-2">
          <div className="card p-6">
            <h2 className="font-bold">{t('forecast.vsActual')}</h2><p className="mb-3 text-xs text-ink-mute">{t('forecast.vsActualHint')}</p>
            <div className="h-48"><ResponsiveContainer width="100%" height="100%"><BarChart data={acc} margin={{ left: 0, right: 0, top: 4, bottom: 0 }}>
              <CartesianGrid stroke="#E4E0D6" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 10, fill: '#8A9694' }} axisLine={false} tickLine={false} /><YAxis tickFormatter={inrCompact} tick={{ fontSize: 10, fill: '#8A9694' }} axisLine={false} tickLine={false} width={56} />
              <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E4E0D6' }} formatter={(v: any) => inr(v)} /><Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="forecast" name={t('forecast.seriesForecast')} fill="#B9D9CE" radius={[4, 4, 0, 0]} /><Bar dataKey="actual" name={t('forecast.seriesActual')} fill="#0E3B3A" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div>
          </div>
          <div className="card p-6">
            <h2 className="mb-1 flex items-center gap-2 font-bold"><Repeat className="h-4 w-4 text-amber" /> {t('forecast.patterns')}</h2>
            <p className="mb-3 text-xs text-ink-mute">{t('forecast.patternsHint')}</p>
            {fc.patterns.length === 0 ? <p className="text-sm text-ink-mute">{t('forecast.noPatterns')}</p> : (
              <ul className="divide-y divide-line">{fc.patterns.map((p: any) => (
                <li key={p.label + p.type} className="flex items-center justify-between gap-2 py-2 text-sm"><span><span className="font-medium">{p.label}</span><span className="ms-2 text-xs capitalize text-ink-mute">{t('forecast.patternMeta', { interval: p.interval, count: p.occurrences })}</span></span><Amount value={p.amount} type={p.type} /></li>
              ))}</ul>
            )}
          </div>
        </div>
      </div>

      <div className="card mt-4 overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-6 py-4"><div><h2 className="font-bold">{t('forecast.yourItems')}</h2><p className="text-xs text-ink-mute">{t('forecast.yourItemsHint')}</p></div>
          {canEdit && <button className="btn-primary" onClick={() => setEdit(blank())}><Plus className="h-4 w-4" /> {t('forecast.addItem')}</button>}</div>
        {items.length === 0 ? <EmptyState title={t('forecast.emptyTitle')} hint={t('forecast.emptyHint')} /> : (
          <div className="relative overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><tbody>
            {items.map((i) => (
              <tr key={i._id} className="border-t border-line first:border-0 hover:bg-paper/50">
                <td className="px-6 py-3"><p className="font-medium">{i.title}</p><p className="text-xs capitalize text-ink-mute">{i.category?.name || t('forecast.noCategory')}{i.recurrence !== 'none' && ` · ${t(i.recurrence === 'weekly' ? 'forecast.repeatsWeekly' : 'forecast.repeatsMonthly')}`}</p></td>
                <td className="px-3 py-3 text-ink-soft">{shortDate(i.expectedDate)}</td>
                <td className="px-3 py-3"><StatusChip status={i.status === 'expected' ? 'pending' : i.status === 'realized' ? 'paid' : 'closed'} /> <span className="sr-only">{t(`forecast.st.${i.status}`)}</span></td>
                <td className="px-3 py-3 text-end"><Amount value={i.amount} type={i.type} /></td>
                {canEdit && <td className="w-24 px-4 py-3"><span className="flex justify-end gap-1"><button className="rounded-lg p-1.5 text-ink-soft hover:bg-paper" aria-label={t('common.edit')} onClick={() => setEdit({ ...i, amount: String(i.amount), expectedDate: isoDay(i.expectedDate), category: i.category?._id || '' })}><Pencil className="h-4 w-4" /></button><button className="rounded-lg p-1.5 text-coral hover:bg-coral-soft" aria-label={t('common.delete')} onClick={() => remove(i)}><Trash2 className="h-4 w-4" /></button></span></td>}
              </tr>
            ))}
          </tbody></table></div>
        )}
      </div>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?._id ? t('forecast.modalEdit') : t('forecast.modalAdd')}>
        {edit && (
          <form onSubmit={save} className="space-y-4">
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-paper p-1">{['inflow', 'outflow'].map((k) => <button type="button" key={k} onClick={() => setEdit({ ...edit, type: k, category: '' })} className={`rounded-lg py-2 text-sm font-semibold ${edit.type === k ? 'bg-white shadow-card' : 'text-ink-soft'}`}>{k === 'inflow' ? t('forecast.expectedReceipt') : t('forecast.expectedPayment')}</button>)}</div>
            <Field label={t('forecast.fieldTitle')}><input className="input" required value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} placeholder={t('forecast.titlePlaceholder')} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('forecast.amount')}><input className="input num" type="number" min="1" required value={edit.amount} onChange={(e) => setEdit({ ...edit, amount: e.target.value })} /></Field>
              <Field label={t('forecast.expectedDate')}><input className="input" type="date" required value={edit.expectedDate} onChange={(e) => setEdit({ ...edit, expectedDate: e.target.value })} /></Field>
              <Field label={t('forecast.repeats')}><select className="input" value={edit.recurrence} onChange={(e) => setEdit({ ...edit, recurrence: e.target.value })}><option value="none">{t('forecast.rec.none')}</option><option value="weekly">{t('forecast.rec.weekly')}</option><option value="monthly">{t('forecast.rec.monthly')}</option></select></Field>
              <Field label={t('forecast.category')}><select className="input" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}><option value="">{t('forecast.none')}</option>{categories.filter((c) => c.type === edit.type).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select></Field>
            </div>
            {edit._id && <Field label={t('forecast.status')}><select className="input" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}><option value="expected">{t('forecast.st.expected')}</option><option value="realized">{t('forecast.st.realized')}</option><option value="cancelled">{t('forecast.st.cancelled')}</option></select></Field>}
            <div className="flex justify-end gap-2 pt-2"><button type="button" className="btn-ghost" onClick={() => setEdit(null)}>{t('common.cancel')}</button><button className="btn-primary" disabled={saving}>{saving ? t('forecast.saving') : t('common.save')}</button></div>
          </form>
        )}
      </Modal>
    </div>
  );
}
