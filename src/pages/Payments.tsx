import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, Check, CheckCircle2, ChevronLeft, ChevronRight, CircleDollarSign, Pencil, Plus, ShieldAlert, Sparkles, Trash2, X } from 'lucide-react';
import clsx from 'clsx';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { treasuryService } from '../services/treasuryService';
import { Amount, CategoryChip, EmptyState, ErrorState, Field, Modal, PageHeader, Spinner, StatusChip } from '../components/ui';
import { useT } from '../lib/i18n';
import { errorMessage, inrCompact, isoDay, longDate } from '../lib/format';

const tabs = ['all', 'pending', 'approved', 'paid', 'rejected'];
const steps = ['pending', 'approved', 'paid'];
const sev: Record<string, string> = { high: 'bg-coral-soft text-coral', medium: 'bg-amber-soft text-amber', low: 'bg-paper text-ink-soft' };

const blank = () => ({ payee: '', amount: '', dueDate: isoDay(new Date(Date.now() + 7 * 86400000)), account: '', category: '', notes: '' });

export default function Payments() {
  const { t } = useT();
  const { user, can } = useAuth();
  const canEdit = can('admin', 'treasurer');
  const [params, setParams] = useSearchParams();
  const status = tabs.includes(params.get('status') || '') ? params.get('status')! : 'all';
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [edit, setEdit] = useState<any>(null);
  const [flags, setFlags] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const query: any = { page, limit: 10 };
      if (status !== 'all') query.status = status;
      setData(await treasuryService.payments(query));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [page, status]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    treasuryService.accounts().then((r) => setAccounts(r.items.filter((a: any) => a.status !== 'closed'))).catch(() => {});
    treasuryService.categories().then((r) => setCategories(r.items.filter((c: any) => c.type === 'outflow'))).catch(() => {});
  }, []);

  // live AI check while the form is open
  useEffect(() => {
    if (!edit || !edit.payee || !Number(edit.amount)) return setFlags([]);
    const t = setTimeout(() => {
      treasuryService.checkPayment({ payee: edit.payee, amount: Number(edit.amount), dueDate: edit.dueDate, category: edit.category || undefined })
        .then((r) => setFlags(edit._id ? [] : r.flags))
        .catch(() => setFlags([]));
    }, 450);
    return () => clearTimeout(t);
  }, [edit?.payee, edit?.amount, edit?.dueDate, edit?.category]);

  const counts: Record<string, number> = {};
  (data?.summary || []).forEach((s: any) => (counts[s._id] = s.count));

  const act = async (fn: () => Promise<any>, ok: string) => {
    try {
      await fn();
      toast.success(ok);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = { ...edit, amount: Number(edit.amount), category: edit.category || undefined };
      if (edit._id) await treasuryService.updatePayment(edit._id, body);
      else await treasuryService.createPayment(body);
      toast.success(edit._id ? t('payments.toast.updated') : t('payments.toast.created'));
      setEdit(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (p: any) => {
    if (!window.confirm(t('payments.confirmDelete', { reference: p.reference, payee: p.payee }))) return;
    act(() => treasuryService.deletePayment(p._id), t('payments.toast.deleted'));
  };

  const pg = data?.pagination;

  return (
    <div className="animate-rise">
      <PageHeader title={t('payments.title')} subtitle={t('payments.subtitle')}
        actions={canEdit && <button className="btn-primary" onClick={() => { setEdit(blank()); setFlags([]); }}><Plus className="h-4 w-4" /> {t('payments.newPayment')}</button>} />

      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button key={tab} onClick={() => { setParams(tab === 'all' ? {} : { status: tab }); setPage(1); }} className={clsx('rounded-full border px-4 py-1.5 text-sm font-semibold first-letter:uppercase transition', status === tab ? 'border-primary bg-primary text-white' : 'border-line bg-white text-ink-soft hover:border-primary')}>
            {tab === 'all' ? t('payments.tabs.all') : t('common.status.' + tab)}{tab !== 'all' && counts[tab] !== undefined && <span className="ms-1.5 opacity-70">{counts[tab]}</span>}
          </button>
        ))}
      </div>

      {error ? <div className="card"><ErrorState message={error} onRetry={load} /></div> : !data ? <Spinner /> : data.items.length === 0 ? (
        <div className="card"><EmptyState title={t('payments.emptyTitle')} hint={t('payments.emptyHint')} /></div>
      ) : (
        <div className="space-y-3">
          {data.items.map((p: any) => {
            const mine = p.createdBy?._id === user?.id;
            const idx = steps.indexOf(p.status);
            return (
              <div key={p._id} className={clsx('card p-5', p.anomalies?.length && p.status !== 'paid' && 'border-amber/40')}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2"><p className="text-lg font-bold">{p.payee}</p><StatusChip status={p.status} /><span className="num text-xs text-ink-mute">{p.reference}</span></div>
                    <p className="mt-1 text-sm text-ink-soft">{p.notes || t('payments.noNote')}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-mute"><span>{t('payments.due', { date: longDate(p.dueDate) })}</span><span>·</span><span>{p.account?.name}</span><CategoryChip category={p.category} /><span>· {t(mine ? 'payments.byUserYou' : 'payments.byUser', { name: p.createdBy?.name })}</span></div>
                  </div>
                  <div className="text-end"><Amount value={p.amount} className="text-2xl" /></div>
                </div>

                {p.status !== 'rejected' && (
                  <div className="mt-4 flex items-center gap-2 text-xs font-semibold">
                    {steps.map((s, i) => (
                      <div key={s} className="flex flex-1 items-center gap-2">
                        <span className={clsx('flex h-6 w-6 items-center justify-center rounded-full', i <= idx ? 'bg-primary text-white' : 'bg-paper text-ink-mute')}>{i < idx || p.status === 'paid' ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
                        <span className={clsx('first-letter:uppercase', i <= idx ? 'text-ink' : 'text-ink-mute')}>{s === 'approved' && p.approvedBy ? t('payments.approvedBy', { name: p.approvedBy.name.split(' ')[0] }) : t('common.status.' + s)}</span>
                        {i < 2 && <span className={clsx('h-0.5 flex-1 rounded', i < idx ? 'bg-primary' : 'bg-line')} />}
                      </div>
                    ))}
                  </div>
                )}

                {p.anomalies?.length > 0 && p.status !== 'paid' && p.status !== 'rejected' && (
                  <div className="mt-4 space-y-1.5">
                    {p.anomalies.map((a: any, i: number) => (
                      <div key={i} className={clsx('flex items-start gap-2 rounded-xl px-3 py-2 text-sm', sev[a.severity])}>
                        {a.severity === 'high' ? <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}<span><b className="me-1.5 inline-flex items-center gap-1"><Sparkles className="h-3 w-3" /> {t('payments.aiFlag')}</b>{a.message}</span>
                      </div>
                    ))}
                  </div>
                )}

                {canEdit && (
                  <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-line pt-3">
                    {p.status === 'pending' && can('admin') && (
                      mine ? <span className="me-auto text-xs text-ink-mute">{t('payments.youCreated')}</span> : (
                        <>
                          <button className="btn-ghost !py-2 text-coral" onClick={() => act(() => treasuryService.rejectPayment(p._id), t('payments.toast.rejected'))}><X className="h-4 w-4" /> {t('payments.reject')}</button>
                          <button className="btn-primary !py-2" onClick={() => act(() => treasuryService.approvePayment(p._id), t('payments.toast.approved'))}><CheckCircle2 className="h-4 w-4" /> {t('payments.approve')}</button>
                        </>
                      )
                    )}
                    {p.status === 'pending' && !can('admin') && <span className="me-auto text-xs text-ink-mute">{t('payments.waitingAdmin')}</span>}
                    {p.status === 'approved' && <button className="btn-primary !py-2" onClick={() => act(() => treasuryService.payPayment(p._id), t('payments.toast.paid'))}><CircleDollarSign className="h-4 w-4" /> {t('payments.markPaid')}</button>}
                    {p.status === 'pending' && (
                      <>
                        <button className="rounded-lg p-2 text-ink-soft hover:bg-paper" aria-label={t('payments.edit')} onClick={() => { setEdit({ ...p, amount: String(p.amount), dueDate: isoDay(p.dueDate), account: p.account?._id, category: p.category?._id || '' }); setFlags([]); }}><Pencil className="h-4 w-4" /></button>
                        <button className="rounded-lg p-2 text-coral hover:bg-coral-soft" aria-label={t('payments.delete')} onClick={() => remove(p)}><Trash2 className="h-4 w-4" /></button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {pg && pg.pages > 1 && (
            <div className="flex items-center justify-between text-sm text-ink-soft"><span>{t('payments.pageInfo', { total: pg.total, page: pg.page, pages: pg.pages })}</span>
              <span className="flex gap-1"><button className="btn-ghost !px-2.5 !py-1.5" disabled={pg.page <= 1} onClick={() => setPage(page - 1)} aria-label={t('payments.prevPage')}><ChevronLeft className="h-4 w-4 rtl:-scale-x-100" /></button><button className="btn-ghost !px-2.5 !py-1.5" disabled={pg.page >= pg.pages} onClick={() => setPage(page + 1)} aria-label={t('payments.nextPage')}><ChevronRight className="h-4 w-4 rtl:-scale-x-100" /></button></span></div>
          )}
        </div>
      )}
      {data && <p className="mt-4 text-xs text-ink-mute">{t('payments.openTotal', { amount: inrCompact((data.summary || []).filter((s: any) => ['pending', 'approved'].includes(s._id)).reduce((sum: number, s: any) => sum + s.total, 0)) })}</p>}

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?._id ? t('payments.editTitle', { reference: edit.reference }) : t('payments.newPayment')}>
        {edit && (
          <form onSubmit={save} className="space-y-4">
            <Field label={t('payments.form.payee')}><input className="input" required value={edit.payee} onChange={(e) => setEdit({ ...edit, payee: e.target.value })} placeholder={t('payments.form.payeePlaceholder')} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('payments.form.amount')}><input className="input num" type="number" min="1" step="0.01" required value={edit.amount} onChange={(e) => setEdit({ ...edit, amount: e.target.value })} /></Field>
              <Field label={t('payments.form.dueDate')}><input className="input" type="date" required value={edit.dueDate} onChange={(e) => setEdit({ ...edit, dueDate: e.target.value })} /></Field>
              <Field label={t('payments.form.payFrom')}><select className="input" required value={edit.account} onChange={(e) => setEdit({ ...edit, account: e.target.value })}><option value="">{t('payments.form.choose')}</option>{accounts.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}</select></Field>
              <Field label={t('payments.form.category')}><select className="input" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}><option value="">{t('payments.form.letAi')}</option>{categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select></Field>
            </div>
            <Field label={t('payments.form.note')}><input className="input" value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} placeholder={t('payments.form.notePlaceholder')} /></Field>
            {flags.length > 0 && (
              <div className="space-y-1.5">{flags.map((a, i) => <div key={i} className={clsx('flex items-start gap-2 rounded-xl px-3 py-2 text-sm', sev[a.severity])}><Sparkles className="mt-0.5 h-4 w-4 shrink-0" />{a.message}</div>)}<p className="text-xs text-ink-mute">{t('payments.form.flagsHint')}</p></div>
            )}
            <div className="flex justify-end gap-2 pt-2"><button type="button" className="btn-ghost" onClick={() => setEdit(null)}>{t('payments.form.cancel')}</button><button className="btn-primary" disabled={saving}>{saving ? t('payments.form.saving') : edit._id ? t('payments.form.saveChanges') : t('payments.form.create')}</button></div>
          </form>
        )}
      </Modal>
    </div>
  );
}
